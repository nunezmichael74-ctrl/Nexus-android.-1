package com.nexus.knowledge.data

import java.text.Normalizer

data class NotesFilter(
    val query: String = "",
    val category: String? = null,
    val onlyFavorites: Boolean = false,
)

/** Lógica de búsqueda y repaso, sin dependencias de Android para poder probarla en JVM. */
object NoteQueries {
    private val diacritics = Regex("\\p{M}+")

    /** Minúsculas y sin tildes: «logistica» encuentra «Logística». */
    fun fold(text: String): String =
        diacritics.replace(Normalizer.normalize(text, Normalizer.Form.NFD), "").lowercase()

    fun filter(notes: List<Note>, filter: NotesFilter): List<Note> {
        val words = fold(filter.query).split(' ').filter { it.isNotBlank() }
        return notes.filter { note ->
            (!filter.onlyFavorites || note.isFavorite) &&
                (filter.category == null || note.category == filter.category) &&
                (words.isEmpty() || fold("${note.title} ${note.content} ${note.tags}").let { haystack ->
                    words.all { it in haystack }
                })
        }
    }

    /** Cola de repaso: primero lo menos dominado y, a igualdad, lo repasado hace más tiempo. */
    fun reviewQueue(notes: List<Note>, category: String?): List<Note> =
        notes.filter { it.isConcept && (category == null || it.category == category) }
            .sortedWith(compareBy<Note> { it.mastery }.thenBy { it.lastReviewedAt ?: 0L })
}
