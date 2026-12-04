package com.chatwoot.calls

fun main() {
  val data = mapOf(
    "cw_card" to "v1", "cw_origin" to "https://example.test", "cw_recipient" to "7",
    "cw_account" to "1", "cw_conversation" to "2", "cw_message" to "3",
    "cw_created_ms" to "1234", "cw_title" to "Alice", "cw_body" to "Hello"
  )
  val first = checkNotNull(ConversationCardPayload.parse(data, "https://example.test", "7"))
  check(first == ConversationCardPayload.parse(data, "https://example.test", "7"))
  check(first.tag == ConversationCardPayload.parse(data + ("cw_message" to "4"), "https://example.test", "7")?.tag)
  check(first.tag != ConversationCardPayload.parse(data + ("cw_account" to "9"), "https://example.test", "7")?.tag)
  check(ConversationCardPayload.parse(data, "https://other.test", "7") == null)
  check(ConversationCardPayload.parse(data, "https://example.test", "8") == null)
  check(ConversationCardPayload.parse(data + ("cw_message" to "0"), "https://example.test", "7") == null)
  check(cardOrigin("HTTPS://Example.TEST:443/a?x=1") == "https://example.test")
  check(cardOrigin("http://EXAMPLE.test:80") == "http://example.test")
  check(cardOrigin("https://example.test:8443") == "https://example.test:8443")
  check(cardOrigin("https://user@example.test") == null)
  check(ConversationCardPayload.parse(data + ("cw_origin" to "HTTPS://EXAMPLE.TEST:443"), "https://example.test", "7") != null)
  val newest = CardPreview("10", 100, "newest")
  val older = CardPreview("9", 100, "older")
  val firstMerge = checkNotNull(mergeCardPreview(emptyList(), newest))
  check(mergeCardPreview(firstMerge, newest) == null)
  val sorted = checkNotNull(mergeCardPreview(firstMerge, older))
  check(sorted == listOf(older, newest))
  val full = (1..8).map { CardPreview(it.toString(), it.toLong(), "$it") }
  check(mergeCardPreview(full, CardPreview("99", 0, "late")) == null)
  check(checkNotNull(mergeCardPreview(full, CardPreview("99", 9, "recent"))).map { it.id } ==
    listOf("2", "3", "4", "5", "6", "7", "8", "99"))
  val previews = listOf(
    CardPreview("1", 9999, "before"),
    CardPreview("2", 10000, "same second"),
    CardPreview("3", 10001, "after"),
    CardPreview("4", 9000, "arrived during request")
  )
  check(pruneCardPreviews(previews, setOf("1", "2", "3"), 10000) == previews.drop(1))
  check(pruneCardPreviews(previews, setOf("2", "3"), 10000) == null)
  check(pruneCardPreviews(listOf(previews[0]), setOf("1"), 10000) == emptyList<CardPreview>())
}
