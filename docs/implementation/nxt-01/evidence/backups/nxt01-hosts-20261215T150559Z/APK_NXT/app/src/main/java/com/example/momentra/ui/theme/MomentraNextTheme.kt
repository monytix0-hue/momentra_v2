package com.example.momentra.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val Scheme = darkColorScheme(
    primary = MomentraTokens.GlobalPrimary,
    onPrimary = MomentraTokens.InkOnAccent,
    background = MomentraTokens.Canvas,
    onBackground = MomentraTokens.Text,
    surface = MomentraTokens.Sheet,
    onSurface = MomentraTokens.Text,
    surfaceVariant = MomentraTokens.Card,
    onSurfaceVariant = MomentraTokens.Muted,
    secondary = MomentraTokens.Personal,
    onSecondary = MomentraTokens.InkOnAccent,
)

@Composable
fun MomentraNextTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = Scheme.copy(scrim = Color.Black.copy(alpha = 0.5f)),
        content = content,
    )
}
