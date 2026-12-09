package com.nexus.knowledge.data

import android.content.Context
import kotlinx.coroutines.flow.Flow

class NoteRepository(context: Context) {
    private val dao = NexusDatabase.get(context).noteDao()
    private val prefs = context.applicationContext
        .getSharedPreferences("nexus", Context.MODE_PRIVATE)

    val notes: Flow<List<Note>> = dao.observeAll()

    /**
     * Carga cada paquete de notas una sola vez (no se repite si el usuario lo borra). Los paquetes
     * nuevos también llegan a quien ya tenía la app instalada, sin duplicar títulos existentes.
     */
    suspend fun seedIfNeeded() {
        seedPack(KEY_SEEDED, SeedData.notes)
        seedPack(KEY_SEEDED_STUDY, StudySeedData.notes)
    }

    private suspend fun seedPack(key: String, pack: List<Note>) {
        if (prefs.getBoolean(key, false)) return
        val existing = dao.allTitles().map { it.lowercase() }.toSet()
        val now = System.currentTimeMillis()
        dao.insertAll(
            pack.filter { it.title.lowercase() !in existing }
                .map { it.copy(createdAt = now, updatedAt = now) },
        )
        prefs.edit().putBoolean(key, true).apply()
    }

    suspend fun save(note: Note): Long {
        val now = System.currentTimeMillis()
        return if (note.id == 0L) {
            dao.insert(note.copy(createdAt = now, updatedAt = now))
        } else {
            dao.update(note.copy(updatedAt = now))
            note.id
        }
    }

    /** Actualiza campos de estado (favorita, repaso) sin tocar la fecha de edición. */
    suspend fun updateState(note: Note) = dao.update(note)

    suspend fun delete(note: Note) = dao.delete(note)

    private companion object {
        const val KEY_SEEDED = "seeded_v1"
        const val KEY_SEEDED_STUDY = "seeded_study_v1"
    }
}
