package com.nexus.knowledge.ui.detail

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.dp
import com.nexus.knowledge.util.LinkParser

/**
 * Pinta el contenido de una nota: líneas `## ` como encabezado, `- ` como viñeta y
 * `[[Título]]` como enlace pulsable (subrayado discontinuo de color si la nota aún no existe).
 */
@Composable
fun NoteContent(
    content: String,
    noteExists: (String) -> Boolean,
    onLinkClick: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val linkColor = MaterialTheme.colorScheme.primary
    val missingColor = MaterialTheme.colorScheme.error

    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        content.lines().forEach { rawLine ->
            val line = rawLine.trim()
            when {
                line.isEmpty() -> Unit
                line.startsWith("## ") -> Text(
                    text = annotate(line.removePrefix("## "), noteExists, onLinkClick, linkColor, missingColor),
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.padding(top = 10.dp),
                )
                line.startsWith("- ") -> Row {
                    Text("•  ", style = MaterialTheme.typography.bodyLarge)
                    Text(
                        text = annotate(line.removePrefix("- "), noteExists, onLinkClick, linkColor, missingColor),
                        style = MaterialTheme.typography.bodyLarge,
                    )
                }
                else -> Text(
                    text = annotate(line, noteExists, onLinkClick, linkColor, missingColor),
                    style = MaterialTheme.typography.bodyLarge,
                )
            }
        }
    }
}

private fun annotate(
    text: String,
    noteExists: (String) -> Boolean,
    onLinkClick: (String) -> Unit,
    linkColor: Color,
    missingColor: Color,
): AnnotatedString = buildAnnotatedString {
    LinkParser.segments(text).forEach { segment ->
        when (segment) {
            is LinkParser.Segment.Text -> append(segment.value)
            is LinkParser.Segment.Link -> {
                val exists = noteExists(segment.target)
                val style = SpanStyle(
                    color = if (exists) linkColor else missingColor,
                    fontWeight = FontWeight.Medium,
                    textDecoration = TextDecoration.Underline,
                )
                withLink(
                    LinkAnnotation.Clickable(
                        tag = segment.target,
                        styles = TextLinkStyles(style = style),
                        linkInteractionListener = { onLinkClick(segment.target) },
                    ),
                ) {
                    append(segment.label)
                }
            }
        }
    }
}
