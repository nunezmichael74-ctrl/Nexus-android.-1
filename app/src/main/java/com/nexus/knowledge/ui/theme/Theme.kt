package com.nexus.knowledge.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LightColors = lightColorScheme(
    primary = Color(0xFF0F4C5C),
    onPrimary = Color.White,
    primaryContainer = Color(0xFFCDE8EF),
    onPrimaryContainer = Color(0xFF06262E),
    secondary = Color(0xFF8A5A00),
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFFFE2B0),
    onSecondaryContainer = Color(0xFF2C1B00),
    tertiary = Color(0xFF4C5B8A),
    background = Color(0xFFF7FAFB),
    surface = Color(0xFFF7FAFB),
)

private val DarkColors = darkColorScheme(
    primary = Color(0xFF8FD0DF),
    onPrimary = Color(0xFF00363F),
    primaryContainer = Color(0xFF0F4C5C),
    onPrimaryContainer = Color(0xFFCDE8EF),
    secondary = Color(0xFFFFB703),
    onSecondary = Color(0xFF3F2E00),
    secondaryContainer = Color(0xFF5C4300),
    onSecondaryContainer = Color(0xFFFFE2B0),
    tertiary = Color(0xFFB5C4FF),
)

@Composable
fun NexusTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (isSystemInDarkTheme()) DarkColors else LightColors,
        content = content,
    )
}
