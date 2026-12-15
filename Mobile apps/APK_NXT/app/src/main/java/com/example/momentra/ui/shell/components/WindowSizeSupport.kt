package com.example.momentra.ui.shell.components

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

@Immutable
data class MomentraWindowSize(
    val widthDp: Int,
    val heightDp: Int,
    val isCompactWidth: Boolean,
    val isMediumWidth: Boolean,
    val isExpandedWidth: Boolean,
    val isNarrowWidth: Boolean,
    val isShortHeight: Boolean,
) {
    val contentMaxWidth: Dp?
        get() = when {
            isExpandedWidth -> 960.dp
            isMediumWidth -> 720.dp
            else -> null
        }
    val contentHorizontalPadding: Dp
        get() = when {
            isExpandedWidth -> 32.dp
            isMediumWidth -> 24.dp
            else -> 16.dp
        }
    val contentVerticalPadding: Dp
        get() = if (isShortHeight) 8.dp else 12.dp
    val sheetMaxFraction: Float
        get() = when {
            isExpandedWidth -> 0.72f
            isShortHeight -> 0.92f
            else -> 0.88f
        }
    val sheetContentMaxWidth: Dp?
        get() = if (isExpandedWidth) 560.dp else null
    val nestedSheetMaxHeightFraction: Float
        get() = if (isShortHeight) 0.45f else 0.55f

    fun contentPadding(): PaddingValues = PaddingValues(
        horizontal = contentHorizontalPadding,
        vertical = contentVerticalPadding,
    )
}

@Composable
fun rememberMomentraWindowSize(): MomentraWindowSize {
    val configuration = LocalConfiguration.current
    val widthDp = configuration.screenWidthDp
    val heightDp = configuration.screenHeightDp
    return remember(widthDp, heightDp) {
        MomentraWindowSize(
            widthDp = widthDp,
            heightDp = heightDp,
            isCompactWidth = widthDp < 600,
            isMediumWidth = widthDp in 600..839,
            isExpandedWidth = widthDp >= 840,
            isNarrowWidth = widthDp < 400,
            isShortHeight = heightDp < 700,
        )
    }
}

@Composable
fun rememberScreenHeightDp(): Dp = LocalConfiguration.current.screenHeightDp.dp

@Composable
fun sheetMaxHeight(window: MomentraWindowSize = rememberMomentraWindowSize()): Dp {
    return rememberScreenHeightDp() * window.sheetMaxFraction
}

@Composable
fun nestedListMaxHeight(window: MomentraWindowSize = rememberMomentraWindowSize()): Dp {
    return rememberScreenHeightDp() * window.nestedSheetMaxHeightFraction
}

fun Modifier.momentraMaxWidth(max: Dp?): Modifier =
    if (max == null) fillMaxWidth() else widthIn(max = max).fillMaxWidth()
