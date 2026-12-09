package com.nexus.knowledge

import com.nexus.knowledge.data.SeedData
import com.nexus.knowledge.util.LinkParser
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SeedDataTest {
    @Test
    fun `los titulos son unicos`() {
        val titles = SeedData.notes.map { it.title.lowercase() }
        assertEquals(titles.size, titles.toSet().size)
    }

    @Test
    fun `todos los enlaces apuntan a notas existentes`() {
        val titles = SeedData.notes.map { it.title.lowercase() }.toSet()
        val broken = SeedData.notes.flatMap { note ->
            LinkParser.targets(note.content)
                .filter { it.lowercase() !in titles }
                .map { "${note.title} -> $it" }
        }
        assertTrue("Enlaces rotos: $broken", broken.isEmpty())
    }

    @Test
    fun `ninguna nota esta vacia`() {
        assertTrue(SeedData.notes.all { it.title.isNotBlank() && it.content.isNotBlank() && it.category.isNotBlank() })
    }
}
