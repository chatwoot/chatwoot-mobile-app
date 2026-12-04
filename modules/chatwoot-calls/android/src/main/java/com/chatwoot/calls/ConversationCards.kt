package com.chatwoot.calls

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.app.NotificationCompat
import android.service.notification.StatusBarNotification
import androidx.core.app.Person
import org.json.JSONArray
import org.json.JSONObject

internal object ConversationCards {
  private const val PREFS = "conversation_cards_session"
  private const val TAG_PREFIX = "cw-card:"
  private const val HISTORY = "com.chatwoot.card.history"
  private const val TITLE = "com.chatwoot.card.title"

  @Synchronized fun setSession(context: Context, origin: String, recipient: String): Boolean {
    val normalizedOrigin = cardOrigin(origin) ?: return false
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (prefs.getString("origin", null) != normalizedOrigin || prefs.getString("recipient", null) != recipient) {
      clear(context)
    }
    return prefs.edit().putString("origin", normalizedOrigin).putString("recipient", recipient).commit()
  }

  @Synchronized fun clearSession(context: Context) {
    clear(context)
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().commit()
  }

  private fun clear(context: Context) {
    val manager = context.getSystemService(NotificationManager::class.java)
    manager.activeNotifications.filter { it.tag?.startsWith(TAG_PREFIX) == true }
      .forEach {
        it.notification.contentIntent?.cancel()
        manager.cancel(it.tag, it.id)
      }
  }

  private fun matchesSession(context: Context, origin: String, recipient: String): Boolean {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    return prefs.getString("origin", null) == cardOrigin(origin) &&
      prefs.getString("recipient", null) == recipient
  }

  private fun active(context: Context, tag: String): StatusBarNotification? =
    context.getSystemService(NotificationManager::class.java).activeNotifications
      .firstOrNull { it.tag == tag && it.id == 0 }

  private fun history(notification: Notification?): List<CardPreview> {
    val entries = JSONArray(notification?.extras?.getString(HISTORY) ?: "[]")
    return (0 until entries.length()).map {
      val item = entries.getJSONObject(it)
      CardPreview(item.getString("id"), item.getLong("time"), item.getString("body"))
    }
  }

  @Synchronized fun snapshot(context: Context, origin: String, recipient: String, account: String, conversation: String): List<String> {
    if (!matchesSession(context, origin, recipient)) return emptyList()
    return history(active(context, "$TAG_PREFIX$account:$conversation")?.notification).map { it.id }
  }

  @Synchronized fun prune(context: Context, origin: String, recipient: String, account: String, conversation: String, ids: List<String>, seenBefore: Double) {
    if (ids.isEmpty() || !seenBefore.isFinite() || seenBefore <= 0 || !matchesSession(context, origin, recipient)) return
    val tag = "$TAG_PREFIX$account:$conversation"
    val notification = active(context, tag)?.notification ?: return
    val remaining = pruneCardPreviews(history(notification), ids.toSet(), seenBefore.toLong()) ?: return
    val manager = context.getSystemService(NotificationManager::class.java)
    if (remaining.isEmpty()) {
      manager.cancel(tag, 0)
      return
    }
    val title = notification.extras.getString(TITLE)
      ?: notification.extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: return
    val pending = notification.contentIntent ?: return
    post(context, tag, title, remaining, pending, true)
  }

  @Synchronized fun receive(context: Context, data: Map<String, String>) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val origin = prefs.getString("origin", null) ?: return
    val recipient = prefs.getString("recipient", null) ?: return
    val card = ConversationCardPayload.parse(data, origin, recipient) ?: return
    val previous = active(context, card.tag)
    val merged = mergeCardPreview(history(previous?.notification), CardPreview(card.message, card.created, card.body)) ?: return
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
    launch.action = Intent.ACTION_VIEW
    launch.data = Uri.parse("chatwootapp://push/conversation/${card.account}/${card.conversation}")
    launch.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val pending = PendingIntent.getActivity(context, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    post(context, card.tag, card.title, merged, pending, false)
  }

  private fun post(context: Context, tag: String, title: String, merged: List<CardPreview>, pending: PendingIntent, silent: Boolean) {
    val manager = context.getSystemService(NotificationManager::class.java)
    val history = JSONArray()
    val person = Person.Builder().setName(title).build()
    val style = NotificationCompat.MessagingStyle(Person.Builder().setName("Chatwoot").build())
      .setConversationTitle(title)
    for (item in merged) {
      history.put(JSONObject().put("id", item.id).put("time", item.created).put("body", item.body))
      style.addMessage(item.body, item.created, person)
    }
    val extras = android.os.Bundle().apply {
      putString(HISTORY, history.toString())
      putString(TITLE, title)
    }
    val notification = NotificationCompat.Builder(context, "default")
      .setSmallIcon(R.drawable.cw_notification_logo).setContentTitle(title)
      .setContentText(merged.last().body).setWhen(merged.last().created)
      .setStyle(style).setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setContentIntent(pending).setOnlyAlertOnce(silent).addExtras(extras).build()
    try { manager.notify(tag, 0, notification) } catch (_: SecurityException) { }
  }
}
