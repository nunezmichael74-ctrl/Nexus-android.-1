package com.nexus.knowledge.ui.review

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.nexus.knowledge.data.Note
import com.nexus.knowledge.data.NoteQueries
import com.nexus.knowledge.ui.NexusViewModel
import com.nexus.knowledge.ui.detail.NoteContent

@Composable
fun ReviewScreen(
    viewModel: NexusViewModel,
    onOpenNote: (Long) -> Unit,
) {
    val notes by viewModel.notes.collectAsStateWithLifecycle()
    var category by rememberSaveable { mutableStateOf<String?>(null) }
    // Cambia en cada respuesta para volver a ocultar la solución aunque repita tarjeta.
    var round by remember { mutableIntStateOf(0) }
    var revealed by remember(round, category) { mutableStateOf(false) }

    val conceptCategories = notes.filter { it.isConcept }.map { it.category }
        .filter { it.isNotBlank() }.distinct().sorted()
    val queue = NoteQueries.reviewQueue(notes, category)
    val mastered = queue.count { it.mastery >= Note.MAX_MASTERY }
    val current = queue.firstOrNull()

    Scaffold(
        topBar = { TopAppBar(title = { Text("Repaso", fontWeight = FontWeight.Bold) }) },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize(),
        ) {
            Row(
                modifier = Modifier
                    .horizontalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                FilterChip(
                    selected = category == null,
                    onClick = { category = null },
                    label = { Text("Todas") },
                )
                conceptCategories.forEach { name ->
                    FilterChip(
                        selected = category == name,
                        onClick = { category = name },
                        label = { Text(name) },
                    )
                }
            }

            if (current == null) {
                Box(Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) {
                    Text(
                        "No hay tarjetas de repaso.\nActiva «Incluir en Repaso» al editar una nota.",
                        textAlign = TextAlign.Center,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            } else {
                Column(Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
                    Text(
                        "Dominadas: $mastered de ${queue.size}",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    LinearProgressIndicator(
                        progress = { mastered.toFloat() / queue.size },
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 6.dp),
                    )
                }

                Card(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(20.dp),
                    ) {
                        Text(
                            "${current.category} · nivel ${current.mastery}/${Note.MAX_MASTERY}",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary,
                        )
                        Text(
                            current.title,
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(top = 4.dp),
                        )
                        if (revealed) {
                            NoteContent(
                                content = current.content,
                                noteExists = { title -> notes.any { it.title.equals(title, ignoreCase = true) } },
                                onLinkClick = { title ->
                                    notes.firstOrNull { it.title.equals(title, ignoreCase = true) }
                                        ?.let { onOpenNote(it.id) }
                                },
                                modifier = Modifier.padding(top = 12.dp),
                            )
                            TextButton(
                                onClick = { onOpenNote(current.id) },
                                modifier = Modifier.padding(top = 8.dp),
                            ) { Text("Abrir nota completa") }
                        } else {
                            Text(
                                "Intenta explicarlo con tus palabras antes de ver la respuesta.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(top = 12.dp),
                            )
                        }
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 16.dp, end = 16.dp, bottom = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    if (revealed) {
                        OutlinedButton(
                            onClick = {
                                viewModel.rate(current, known = false)
                                round++
                            },
                            modifier = Modifier.weight(1f),
                        ) { Text("No la sé") }
                        Button(
                            onClick = {
                                viewModel.rate(current, known = true)
                                round++
                            },
                            modifier = Modifier.weight(1f),
                        ) { Text("La sé") }
                    } else {
                        Button(
                            onClick = { revealed = true },
                            modifier = Modifier.fillMaxWidth(),
                        ) { Text("Mostrar respuesta") }
                    }
                }
            }
        }
    }
}
