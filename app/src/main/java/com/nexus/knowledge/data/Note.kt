package com.nexus.knowledge.data

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * Unidad de conocimiento. Si [isConcept] es true, la nota entra en el modo Repaso
 * (el título actúa como pregunta y el contenido como respuesta).
 */
@Entity(tableName = "notes")
data class Note(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val title: String,
    val content: String,
    val category: String,
    /** Etiquetas separadas por comas. */
    val tags: String = "",
    val isConcept: Boolean = false,
    val isFavorite: Boolean = false,
    /** Nivel de dominio en repaso: 0 (nueva / no la sé) a [MAX_MASTERY] (dominada). */
    val mastery: Int = 0,
    val lastReviewedAt: Long? = null,
    val createdAt: Long = 0,
    val updatedAt: Long = 0,
) {
    val tagList: List<String>
        get() = tags.split(',').map { it.trim() }.filter { it.isNotEmpty() }

    companion object {
        const val MAX_MASTERY = 3
    }
}
