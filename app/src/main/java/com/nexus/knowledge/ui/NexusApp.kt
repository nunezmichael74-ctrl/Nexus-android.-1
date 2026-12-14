package com.nexus.knowledge.ui

import android.net.Uri
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.List
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Face
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.nexus.knowledge.ui.chat.ChatScreen
import com.nexus.knowledge.ui.detail.NoteDetailScreen
import com.nexus.knowledge.ui.edit.NoteEditScreen
import com.nexus.knowledge.ui.notes.NotesScreen
import com.nexus.knowledge.ui.review.ReviewScreen

private const val ROUTE_NOTES = "notes"
private const val ROUTE_REVIEW = "review"
private const val ROUTE_CHAT = "chat"

private fun NavHostController.openNote(id: Long) = navigate("note/$id")

private fun NavHostController.openEditor(id: Long = -1L, title: String = "") =
    navigate("edit?id=$id&title=${Uri.encode(title)}")

private fun NavHostController.switchTab(route: String) = navigate(route) {
    popUpTo(ROUTE_NOTES) { saveState = true }
    launchSingleTop = true
    restoreState = true
}

@Composable
fun NexusApp(viewModel: NexusViewModel = viewModel()) {
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val route = backStackEntry?.destination?.route
    val showBottomBar = route == ROUTE_NOTES || route == ROUTE_REVIEW || route == ROUTE_CHAT

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = {
            if (showBottomBar) {
                NavigationBar {
                    NavigationBarItem(
                        selected = route == ROUTE_NOTES,
                        onClick = { navController.switchTab(ROUTE_NOTES) },
                        icon = { Icon(Icons.AutoMirrored.Filled.List, contentDescription = null) },
                        label = { Text("Notas") },
                    )
                    NavigationBarItem(
                        selected = route == ROUTE_REVIEW,
                        onClick = { navController.switchTab(ROUTE_REVIEW) },
                        icon = { Icon(Icons.Filled.CheckCircle, contentDescription = null) },
                        label = { Text("Repaso") },
                    )
                    NavigationBarItem(
                        selected = route == ROUTE_CHAT,
                        onClick = { navController.switchTab(ROUTE_CHAT) },
                        icon = { Icon(Icons.Filled.Face, contentDescription = null) },
                        label = { Text("Asistente") },
                    )
                }
            }
        },
    ) { padding ->
        NavHost(
            navController = navController,
            startDestination = ROUTE_NOTES,
            modifier = Modifier
                .padding(padding)
                .consumeWindowInsets(padding),
        ) {
            composable(ROUTE_NOTES) {
                NotesScreen(
                    viewModel = viewModel,
                    onOpenNote = { navController.openNote(it) },
                    onNewNote = { navController.openEditor() },
                )
            }
            composable(ROUTE_REVIEW) {
                ReviewScreen(
                    viewModel = viewModel,
                    onOpenNote = { navController.openNote(it) },
                )
            }
            composable(ROUTE_CHAT) {
                ChatScreen()
            }
            composable(
                route = "note/{id}",
                arguments = listOf(navArgument("id") { type = NavType.LongType }),
            ) { entry ->
                NoteDetailScreen(
                    viewModel = viewModel,
                    noteId = entry.arguments?.getLong("id") ?: -1L,
                    onBack = { navController.popBackStack() },
                    onEdit = { navController.openEditor(id = it) },
                    onOpenNote = { navController.openNote(it) },
                    onCreateNote = { navController.openEditor(title = it) },
                )
            }
            composable(
                route = "edit?id={id}&title={title}",
                arguments = listOf(
                    navArgument("id") { type = NavType.LongType; defaultValue = -1L },
                    navArgument("title") { type = NavType.StringType; defaultValue = "" },
                ),
            ) { entry ->
                NoteEditScreen(
                    viewModel = viewModel,
                    noteId = entry.arguments?.getLong("id") ?: -1L,
                    initialTitle = entry.arguments?.getString("title").orEmpty(),
                    onDone = { navController.popBackStack() },
                )
            }
        }
    }
}
