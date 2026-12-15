package com.example.momentra.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import com.example.momentra.ui.designsystem.DesignSystemTheme
import com.example.momentra.ui.designsystem.DesignSystemThemeId

private fun schemeFor(accent: Color) = darkColorScheme(
    primary = accent,
    onPrimary = MomentraTokens.Ink.OnAccent,
    background = MomentraTokens.Surfaces.Bg,
    onBackground = MomentraTokens.Ink.Primary,
    surface = MomentraTokens.Surfaces.Sheet,
    onSurface = MomentraTokens.Ink.Primary,
    surfaceVariant = MomentraTokens.Surfaces.Card,
    onSurfaceVariant = MomentraTokens.Ink.Secondary,
    secondary = accent,
    onSecondary = MomentraTokens.Ink.OnAccent,
    error = MomentraTokens.Signal.Error,
    onError = MomentraTokens.Ink.InkOnAccent,
)

@Composable
fun MomentraNextTheme(
    themeId: DesignSystemThemeId = DesignSystemThemeId.PERSONAL,
    content: @Composable () -> Unit,
) {
    val accent = when (themeId) {
        DesignSystemThemeId.PERSONAL -> MomentraTokens.Context.Personal
        DesignSystemThemeId.GROUP -> MomentraTokens.Context.Group
        DesignSystemThemeId.BUSINESS -> MomentraTokens.Context.Business
        DesignSystemThemeId.GLOBAL -> MomentraTokens.Context.Global
    }
    DesignSystemTheme(themeId) {
        MaterialTheme(
            colorScheme = schemeFor(accent).copy(scrim = Color.Black.copy(alpha = 0.5f)),
            typography = MomentraTypography,
            content = content,
        )
    }
}
