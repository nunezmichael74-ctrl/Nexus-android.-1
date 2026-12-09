package com.nexus.knowledge.ui.detail

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.nexus.knowledge.data.Note
import com.nexus.knowledge.ui.NexusViewModel
import com.nexus.knowledge.util.LinkParser

@Composable
fun NoteDetailScreen(
    viewModel: NexusViewModel,
    noteId: Long,
    onBack: () -> Unit,
    onEdit: (Long) -> Unit,
    onOpenNote: (Long) -> Unit,
    onCreateNote: (String) -> Unit,
) {
    val notes by viewModel.notes.collectAsStateWithLifecycle()
    val note = notes.firstOrNull { it.id == noteId }
    var confirmDelete by remember { mutableStateOf(false) }

    fun findByTitle(title: String): Note? =
        notes.firstOrNull { it.title.equals(title.trim(), ignoreCase = true) }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {},
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Volver")
                    }
                },
                actions = {
                    if (note != null) {
                        IconButton(onClick = { viewModel.toggleFavorite(note) }) {
                            Icon(
                                if (note.isFavorite) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder,
                                contentDescription = if (note.isFavorite) "Quitar de favoritas" else "Marcar favorita",
                            )
                        }
                        IconButton(onClick = { onEdit(note.id) }) {
                            Icon(Icons.Filled.Edit, contentDescription = "Editar")
                        }
                        IconButton(onClick = { confirmDelete = true }) {
                            Icon(Icons.Filled.Delete, contentDescription = "Eliminar")
                        }
                    }
                },
            )
        },
    ) { padding ->
        if (note == null) {
            Box(Modifier.padding(padding).fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("Nota no encontrada", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            return@Scaffold
        }

        val backlinks = notes.filter { it.id != note.id && LinkParser.linksTo(it.content, note.title) }

        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 8.dp),
        ) {
            Text(
                text = note.title,
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.padding(top = 4.dp),
            ) {
                if (note.category.isNotBlank()) {
                    SuggestionChip(onClick = {}, label = { Text(note.category) })
                }
                if (note.isConcept) {
                    SuggestionChip(
                        onClick = {},
                        label = { Text("Repaso ${note.mastery}/${Note.MAX_MASTERY}") },
                    )
                }
                note.tagList.forEach { tag ->
                    SuggestionChip(onClick = {}, label = { Text("#$tag") })
                }
            }

            NoteContent(
                content = note.content,
                noteExists = { findByTitle(it) != null },
                onLinkClick = { title ->
                    val target = findByTitle(title)
                    if (target != null) onOpenNote(target.id) else onCreateNote(title)
                },
                modifier = Modifier.padding(top = 12.dp),
            )

            if (backlinks.isNotEmpty()) {
                HorizontalDivider(Modifier.padding(top = 24.dp, bottom = 12.dp))
                Text(
                    text = "Mencionada en",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    backlinks.forEach { other ->
                        AssistChip(onClick = { onOpenNote(other.id) }, label = { Text(other.title) })
                    }
                }
            }
        }
    }

    if (confirmDelete && note != null) {
        AlertDialog(
            onDismissRequest = { confirmDelete = false },
            title = { Text("Eliminar nota") },
            text = { Text("Se eliminará «${note.title}». Esta acción no se puede deshacer.") },
            confirmButton = {
                TextButton(onClick = {
                    confirmDelete = false
                    viewModel.delete(note)
                    onBack()
                }) { Text("Eliminar") }
            },
            dismissButton = {
                TextButton(onClick = { confirmDelete = false }) { Text("Cancelar") }
            },
        )
    }
}
