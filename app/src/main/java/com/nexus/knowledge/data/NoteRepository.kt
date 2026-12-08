package com.nexus.knowledge.data

import android.content.Context
import kotlinx.coroutines.flow.Flow

class NoteRepository(context: Context) {
    private val dao = NexusDatabase.get(context).noteDao()
    private val prefs = context.applicationContext
        .getSharedPreferences("nexus", Context.MODE_PRIVATE)

    val notes: Flow<List<Note>> = dao.observeAll()

    /** Carga el paquete inicial de logística una sola vez (no se repite si el usuario lo borra). */
    suspend fun seedIfNeeded() {
        if (prefs.getBoolean(KEY_SEEDED, false)) return
        val now = System.currentTimeMillis()
        dao.insertAll(SeedData.notes.map { it.copy(createdAt = now, updatedAt = now) })
        prefs.edit().putBoolean(KEY_SEEDED, true).apply()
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
    }
}
