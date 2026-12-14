package com.nexus.knowledge.ui.chat

import android.annotation.SuppressLint
import android.webkit.WebView
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.viewinterop.AndroidView

/** Página del chatbot empaquetada en assets/chatbot/ (la copia la tarea copyChatbotAssets). */
private const val CHATBOT_URL = "file:///android_asset/chatbot/index.html"

/**
 * Pestaña «Asistente»: el chatbot de logística sin conexión (carpeta /chatbot-logistica del
 * repositorio). Es la misma página que se abre en el navegador; aquí se muestra en un WebView
 * con el tema claro u oscuro de la app. El historial del chat queda en el almacenamiento local
 * del WebView.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ChatScreen() {
    val dark = isSystemInDarkTheme()
    // Mismo color que la cabecera de la página, para que la barra de estado no quede en blanco.
    val headerColor = if (dark) Color(0xFF0A3540) else Color(0xFF0F4C5C)

    AndroidView(
        modifier = Modifier
            .fillMaxSize()
            .background(headerColor)
            .statusBarsPadding()
            .imePadding(),
        factory = { context ->
            WebView(context).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true // historial del chat (localStorage)
                settings.allowFileAccess = false // los assets se leen igualmente
                settings.allowContentAccess = false
                loadUrl("$CHATBOT_URL?theme=${if (dark) "dark" else "light"}")
            }
        },
        onRelease = { it.destroy() },
    )
}
