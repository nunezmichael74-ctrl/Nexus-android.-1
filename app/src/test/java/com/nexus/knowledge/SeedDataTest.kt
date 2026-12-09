package com.nexus.knowledge

import com.nexus.knowledge.data.SeedData
import com.nexus.knowledge.data.StudySeedData
import com.nexus.knowledge.util.LinkParser
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SeedDataTest {
    private val allNotes = SeedData.notes + StudySeedData.notes

    @Test
    fun `los titulos son unicos`() {
        val titles = allNotes.map { it.title.lowercase() }
        assertEquals(titles.size, titles.toSet().size)
    }

    @Test
    fun `todos los enlaces apuntan a notas existentes`() {
        val titles = allNotes.map { it.title.lowercase() }.toSet()
        val broken = allNotes.flatMap { note ->
            LinkParser.targets(note.content)
                .filter { it.lowercase() !in titles }
                .map { "${note.title} -> $it" }
        }
        assertTrue("Enlaces rotos: $broken", broken.isEmpty())
    }

    @Test
    fun `ninguna nota esta vacia`() {
        assertTrue(allNotes.all { it.title.isNotBlank() && it.content.isNotBlank() && it.category.isNotBlank() })
    }
}
