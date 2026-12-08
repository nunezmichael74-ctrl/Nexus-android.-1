package com.nexus.knowledge

import com.nexus.knowledge.util.LinkParser
import com.nexus.knowledge.util.LinkParser.Segment
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LinkParserTest {
    @Test
    fun `texto sin enlaces devuelve un unico segmento`() {
        assertEquals(listOf(Segment.Text("sin enlaces")), LinkParser.segments("sin enlaces"))
    }

    @Test
    fun `separa texto y enlaces en orden`() {
        assertEquals(
            listOf(
                Segment.Text("Ver "),
                Segment.Link("OTIF", "OTIF"),
                Segment.Text(" y "),
                Segment.Link("SGA / WMS", "el SGA"),
                Segment.Text("."),
            ),
            LinkParser.segments("Ver [[OTIF]] y [[SGA / WMS|el SGA]]."),
        )
    }

    @Test
    fun `corchetes incompletos se tratan como texto`() {
        assertEquals(listOf(Segment.Text("a [[b] c")), LinkParser.segments("a [[b] c"))
    }

    @Test
    fun `targets elimina duplicados sin distinguir mayusculas`() {
        assertEquals(listOf("OTIF", "CMR"), LinkParser.targets("[[OTIF]] [[otif]] [[ CMR ]]"))
    }

    @Test
    fun `linksTo compara sin distinguir mayusculas`() {
        assertTrue(LinkParser.linksTo("mira [[picking]]", "Picking"))
        assertFalse(LinkParser.linksTo("mira picking", "Picking"))
    }
}
