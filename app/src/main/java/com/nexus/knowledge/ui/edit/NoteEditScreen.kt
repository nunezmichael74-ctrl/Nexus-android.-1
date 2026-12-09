package com.nexus.knowledge.ui.edit

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.nexus.knowledge.data.Note
import com.nexus.knowledge.ui.NexusViewModel

@Composable
fun NoteEditScreen(
    viewModel: NexusViewModel,
    noteId: Long,
    initialTitle: String,
    onDone: () -> Unit,
) {
    val notes by viewModel.notes.collectAsStateWithLifecycle()
    val categories by viewModel.categories.collectAsStateWithLifecycle()
    val existing = notes.firstOrNull { it.id == noteId }
    val isNew = noteId <= 0L

    var title by rememberSaveable { mutableStateOf(initialTitle) }
    var category by rememberSaveable { mutableStateOf("") }
    var tags by rememberSaveable { mutableStateOf("") }
    var content by rememberSaveable { mutableStateOf("") }
    var isConcept by rememberSaveable { mutableStateOf(false) }
    var loaded by rememberSaveable { mutableStateOf(isNew) }

    // Al editar, rellena el formulario una sola vez cuando la nota llega de la base de datos.
    LaunchedEffect(existing) {
        if (!loaded && existing != null) {
            title = existing.title
            category = existing.category
            tags = existing.tags
            content = existing.content
            isConcept = existing.isConcept
            loaded = true
        }
    }

    val canSave = loaded && title.isNotBlank()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(if (isNew) "Nueva nota" else "Editar nota") },
                navigationIcon = {
                    IconButton(onClick = onDone) {
                        Icon(Icons.Filled.Close, contentDescription = "Cancelar")
                    }
                },
                actions = {
                    TextButton(
                        enabled = canSave,
                        onClick = {
                            val base = existing ?: Note(title = "", content = "", category = "")
                            viewModel.save(
                                base.copy(
                                    title = title.trim(),
                                    category = category.trim(),
                                    tags = tags.split(',').map { it.trim() }
                                        .filter { it.isNotEmpty() }.joinToString(", "),
                                    content = content.trim(),
                                    isConcept = isConcept,
                                ),
                            )
                            onDone()
                        },
                    ) { Text("Guardar") }
                },
            )
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .padding(padding)
                .fillMaxSize()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            val sentences = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences)
            OutlinedTextField(
                value = title,
                onValueChange = { title = it },
                label = { Text("Título") },
                singleLine = true,
                keyboardOptions = sentences,
                modifier = Modifier.fillMaxWidth(),
            )
            OutlinedTextField(
                value = category,
                onValueChange = { category = it },
                label = { Text("Categoría") },
                singleLine = true,
                keyboardOptions = sentences,
                modifier = Modifier.fillMaxWidth(),
            )
            if (categories.isNotEmpty()) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    categories.forEach { name ->
                        SuggestionChip(onClick = { category = name }, label = { Text(name) })
                    }
                }
            }
            OutlinedTextField(
                value = tags,
                onValueChange = { tags = it },
                label = { Text("Etiquetas (separadas por comas)") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text("Incluir en Repaso", style = MaterialTheme.typography.bodyLarge)
                    Text(
                        "El título será la pregunta y el contenido la respuesta.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                Switch(checked = isConcept, onCheckedChange = { isConcept = it })
            }
            OutlinedTextField(
                value = content,
                onValueChange = { content = it },
                label = { Text("Contenido") },
                supportingText = {
                    Text("[[Título]] enlaza otra nota · «## » encabezado · «- » viñeta")
                },
                keyboardOptions = sentences,
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 240.dp),
            )
        }
    }
}
