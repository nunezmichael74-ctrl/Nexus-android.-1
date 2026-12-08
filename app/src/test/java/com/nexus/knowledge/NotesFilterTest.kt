package com.nexus.knowledge

import com.nexus.knowledge.data.Note
import com.nexus.knowledge.data.NoteQueries
import com.nexus.knowledge.data.NotesFilter
import org.junit.Assert.assertEquals
import org.junit.Test

class NotesFilterTest {
    private val notes = listOf(
        Note(id = 1, title = "OTIF", content = "nivel de servicio", category = "KPIs", isConcept = true, mastery = 2),
        Note(id = 2, title = "Picking", content = "preparación", category = "Almacén", tags = "pedidos", isConcept = true, isFavorite = true),
        Note(id = 3, title = "Apuntes", content = "varios", category = "Almacén"),
        Note(id = 4, title = "CMR", content = "convenio", category = "Transporte", isConcept = true, lastReviewedAt = 50),
    )

    private fun ids(filter: NotesFilter) = NoteQueries.filter(notes, filter).map { it.id }

    @Test
    fun `busca en titulo contenido y etiquetas`() {
        assertEquals(listOf(1L), ids(NotesFilter(query = "otif")))
        assertEquals(listOf(1L), ids(NotesFilter(query = "SERVICIO")))
        assertEquals(listOf(2L), ids(NotesFilter(query = "pedidos")))
    }

    @Test
    fun `ignora tildes y exige todas las palabras`() {
        assertEquals(listOf(2L), ids(NotesFilter(query = "preparacion")))
        assertEquals(listOf(1L), ids(NotesFilter(query = "servicio nivel")))
        assertEquals(emptyList<Long>(), ids(NotesFilter(query = "servicio convenio")))
    }

    @Test
    fun `combina categoria y favoritas`() {
        assertEquals(listOf(2L, 3L), ids(NotesFilter(category = "Almacén")))
        assertEquals(listOf(2L), ids(NotesFilter(category = "Almacén", onlyFavorites = true)))
    }

    @Test
    fun `la cola de repaso prioriza menor dominio y repaso mas antiguo`() {
        assertEquals(listOf(2L, 4L, 1L), NoteQueries.reviewQueue(notes, null).map { it.id })
        assertEquals(listOf(2L), NoteQueries.reviewQueue(notes, "Almacén").map { it.id })
    }
}
