package com.example.momentra.ui.group

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp

internal val WeddingAccent = Color(0xFFE8A0C8)
internal val WeddingTileTone = Color(0xFFEAC3E6)

@Composable
internal fun WeddingRings(modifier: Modifier = Modifier) {
    Box(modifier.size(72.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val stroke = Stroke(width = 5.dp.toPx(), cap = StrokeCap.Round)
            drawCircle(WeddingAccent.copy(alpha = 0.9f), radius = size.minDimension * 0.28f, center = Offset(size.width * 0.38f, size.height * 0.52f), style = stroke)
            drawCircle(Color(0xFFF8D3A1), radius = size.minDimension * 0.28f, center = Offset(size.width * 0.62f, size.height * 0.52f), style = stroke)
        }
    }
}
