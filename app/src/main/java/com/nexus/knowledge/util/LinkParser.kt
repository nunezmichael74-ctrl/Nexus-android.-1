package com.nexus.knowledge.util

/**
 * Enlaces entre notas con sintaxis wiki: `[[Título]]` o `[[Título|texto visible]]`.
 */
object LinkParser {
    sealed interface Segment {
        data class Text(val value: String) : Segment
        data class Link(val target: String, val label: String) : Segment
    }

    private val linkRegex = Regex("""\[\[([^\[\]|]+)(?:\|([^\[\]]+))?]]""")

    fun segments(text: String): List<Segment> {
        val result = mutableListOf<Segment>()
        var cursor = 0
        for (match in linkRegex.findAll(text)) {
            if (match.range.first > cursor) {
                result += Segment.Text(text.substring(cursor, match.range.first))
            }
            val target = match.groupValues[1].trim()
            val label = match.groupValues[2].trim().ifEmpty { target }
            result += Segment.Link(target, label)
            cursor = match.range.last + 1
        }
        if (cursor < text.length) result += Segment.Text(text.substring(cursor))
        return result
    }

    /** Títulos enlazados desde [text], sin duplicados. */
    fun targets(text: String): List<String> =
        linkRegex.findAll(text).map { it.groupValues[1].trim() }.distinctBy { it.lowercase() }.toList()

    fun linksTo(text: String, title: String): Boolean =
        targets(text).any { it.equals(title.trim(), ignoreCase = true) }
}
