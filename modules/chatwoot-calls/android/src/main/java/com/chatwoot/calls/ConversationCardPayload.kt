package com.chatwoot.calls

import java.net.URI
import java.util.Locale

internal fun cardOrigin(value: String): String? {
  return try {
    val uri = URI(value)
    val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: return null
    val host = uri.host?.lowercase(Locale.ROOT) ?: return null
    if (scheme !in listOf("http", "https") || uri.userInfo != null) return null
    val port = uri.port
    if (port > 65535) return null
    val suffix = if (port == -1 || (scheme == "http" && port == 80) || (scheme == "https" && port == 443)) "" else ":$port"
    "$scheme://$host$suffix"
  } catch (_: IllegalArgumentException) {
    null
  } catch (_: java.net.URISyntaxException) {
    null
  }
}

internal data class CardPreview(val id: String, val created: Long, val body: String)

internal fun mergeCardPreview(history: List<CardPreview>, incoming: CardPreview): List<CardPreview>? {
  if (history.any { it.id == incoming.id }) return null
  val merged = (history + incoming).sortedWith(
    compareBy<CardPreview> { it.created }.thenBy { it.id.length }.thenBy { it.id }
  ).takeLast(8)
  return merged.takeUnless { it == history }
}

internal fun pruneCardPreviews(
  history: List<CardPreview>, snapshot: Set<String>, seenBefore: Long
): List<CardPreview>? {
  val remaining = history.filterNot { it.id in snapshot && it.created < seenBefore }
  return remaining.takeUnless { it.size == history.size }
}

internal data class ConversationCardPayload(
  val account: String, val conversation: String, val message: String,
  val created: Long, val title: String, val body: String
) {
  val tag get() = "cw-card:$account:$conversation"

  companion object {
    fun parse(data: Map<String, String>, origin: String, recipient: String): ConversationCardPayload? {
      if (data["cw_card"] != "v1" || cardOrigin(data["cw_origin"] ?: return null) != origin || data["cw_recipient"] != recipient) return null
      fun id(key: String): String? = data[key]?.takeIf { it.matches(Regex("[1-9][0-9]*")) }
      return ConversationCardPayload(
        id("cw_account") ?: return null, id("cw_conversation") ?: return null,
        id("cw_message") ?: return null, data["cw_created_ms"]?.toLongOrNull()?.takeIf { it > 0 } ?: return null,
        data["cw_title"]?.takeIf { it.isNotBlank() } ?: return null,
        data["cw_body"]?.takeIf { it.isNotBlank() } ?: return null
      )
    }
  }
}
