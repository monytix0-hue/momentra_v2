package com.example.momentra.ui.designsystem

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import com.example.momentra.ui.theme.DesignContext
import com.example.momentra.ui.theme.MasterTokens

enum class DesignSystemThemeId {
    GLOBAL,
    PERSONAL,
    GROUP,
    BUSINESS,
}

@Immutable
data class DesignSystemColors(
    val themeId: DesignSystemThemeId,
    val accent: Color,
    val accentSoft: Color,
    val onAccent: Color,
    val canvas: Color,
    val surface: Color,
    val panel: Color,
    val border: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val success: Color,
    val warning: Color,
    val error: Color,
    val info: Color,
) {
    companion object {
        fun of(id: DesignSystemThemeId): DesignSystemColors {
            val ctx = when (id) {
                DesignSystemThemeId.GLOBAL -> DesignContext.GLOBAL
                DesignSystemThemeId.PERSONAL -> DesignContext.PERSONAL
                DesignSystemThemeId.GROUP -> DesignContext.GROUP
                DesignSystemThemeId.BUSINESS -> DesignContext.BUSINESS
            }
            return DesignSystemColors(
                themeId = id,
                accent = MasterTokens.accent(ctx),
                accentSoft = MasterTokens.accentSoft(ctx),
                onAccent = MasterTokens.onAccent(ctx),
                canvas = MasterTokens.Canvas.Bg,
                surface = MasterTokens.Canvas.Surface,
                panel = MasterTokens.Canvas.Panel,
                border = MasterTokens.Border.Default,
                textPrimary = MasterTokens.Text.Primary,
                textSecondary = MasterTokens.Text.Secondary,
                success = MasterTokens.Signal.Success,
                warning = MasterTokens.Signal.Warning,
                error = MasterTokens.Signal.Error,
                info = MasterTokens.Signal.Info,
            )
        }
    }
}

val LocalDesignSystemColors = staticCompositionLocalOf { DesignSystemColors.of(DesignSystemThemeId.PERSONAL) }

@Composable
fun DesignSystemTheme(
    themeId: DesignSystemThemeId,
    content: @Composable () -> Unit,
) {
    androidx.compose.runtime.CompositionLocalProvider(
        LocalDesignSystemColors provides DesignSystemColors.of(themeId),
        content = content,
    )
}
