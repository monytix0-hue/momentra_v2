package com.example.momentra.ui.group

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.momentra.ui.global.GlobalV11Art
import com.example.momentra.ui.theme.MomentraTokens

internal val GroupTone = listOf(
    Color(0xFFC8B5FF),
    Color(0xFF8BD9F2),
    Color(0xFFF7B7D2),
    Color(0xFFFFC488),
    Color(0xFF8DE6C0),
    Color(0xFFF8D3A1),
)

internal fun groupCatalogueId(key: String): String = when (key.lowercase()) {
    "expense", "expenses", "money", "contribute", "contribution" -> "semantic-wallet"
    "settle", "settle up", "settlement", "balances" -> "semantic-exchange"
    "budget" -> "semantic-pie"
    "itinerary", "plan", "activity", "schedule", "tasks", "task" -> "semantic-calendar"
    "booking", "bookings", "document", "tickets", "ticket / document" -> "semantic-report"
    "transport", "car" -> "semantic-car"
    "packing", "brief" -> "semantic-brief"
    "place", "save place", "adventure", "pilgrimage", "mountain" -> "semantic-mountain"
    "people", "traveller", "participant", "family", "solo", "attendance" -> "semantic-people"
    "heart", "friends", "couple", "update", "updates" -> "semantic-heart"
    "memory", "memories", "milestone", "capture" -> "navigation-camera"
    "qr", "invite" -> "navigation-qr"
    "flight", "international", "plane" -> "semantic-plane"
    "hotel", "stay", "bed" -> "semantic-bed"
    "domestic" -> "semantic-mountain"
    "road trip" -> "semantic-car"
    "custom", "spark" -> "semantic-star"
    "lock", "private", "my budget" -> "semantic-key"
    "history", "reminders" -> "semantic-clock"
    "food" -> "semantic-utensils"
    "train" -> "semantic-train"
    "bus" -> "semantic-bus"
    "emergency", "shield" -> "semantic-shield"
    "search", "directory", "trip directory" -> "semantic-target"
    "add" -> "navigation-add"
    "wallet", "travel wallet", "fund", "group fund" -> "semantic-wallet"
    "inbox", "travel inbox" -> "semantic-inbox"
    "polls", "poll" -> "semantic-pie"
    else -> "semantic-tag"
}

internal fun groupFamilyScene(family: String): String = when (family) {
    "Money" -> "money"
    "Plan together" -> "travel"
    "People" -> "heart"
    else -> "book"
}

internal fun groupFamilyTone(index: Int): Color = when (index) {
    0 -> Color(0xFFC8B5FF)
    1 -> Color(0xFF8BD9F2)
    2 -> Color(0xFFF7B7D2)
    else -> Color(0xFFFFC488)
}

internal fun groupCoverArt(cover: String): String = when (cover.lowercase()) {
    "city" -> "living"
    "people", "together" -> "people"
    else -> "trip"
}

@Composable
internal fun GroupQrArt(code: String, modifier: Modifier = Modifier) {
    Canvas(modifier) {
        val n = 21
        val cell = size.minDimension / n
        drawRect(Color.White, size = size)
        fun dark(x: Int, y: Int): Boolean {
            val seed = (code.hashCode() xor (x * 31 + y * 17))
            val finder = (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)
            if (finder) {
                val lx = if (x >= n - 7) x - (n - 7) else x
                val ly = if (y >= n - 7) y - (n - 7) else y
                return lx == 0 || ly == 0 || lx == 6 || ly == 6 || (lx in 2..4 && ly in 2..4)
            }
            return seed and 1 == 0
        }
        for (y in 0 until n) for (x in 0 until n) {
            if (dark(x, y)) {
                drawRect(Color(0xFF111111), topLeft = Offset(x * cell, y * cell), size = Size(cell, cell))
            }
        }
    }
}

@Composable
internal fun GroupHeroArt(kind: String, modifier: Modifier = Modifier, size: Dp = 108.dp) {
    GroupFloatBox(modifier) {
        GlobalV11Art(kind, Modifier, size)
    }
}

@Composable
internal fun GroupDestinationScene(
    variant: Int = 23,
    modifier: Modifier = Modifier,
) {
    Canvas(modifier) {
        val sx = size.width / 380f
        val sy = size.height / 210f
        fun x(v: Float) = v * sx
        fun y(v: Float) = v * sy
        drawRect(
            brush = androidx.compose.ui.graphics.Brush.linearGradient(
                listOf(Color(0xFF1B5870), Color(0xFF5CA6A0)),
            ),
            size = size,
        )
        drawCircle(Color(0xFFF5C78D), radius = 27f * sx, center = Offset(x(299f), y(49f)))
        val hills = Path().apply {
            moveTo(x(112f), y(145f))
            lineTo(x(202f), y(51f))
            lineTo(x(258f), y(131f))
            lineTo(x(295f), y(91f))
            lineTo(x(382f), y(169f))
            lineTo(x(382f), y(207f))
            lineTo(x(112f), y(207f))
            close()
        }
        drawPath(hills, Color(0xFF6AB5A8))
        val peak = Path().apply {
            moveTo(x(175f), y(80f))
            lineTo(x(202f), y(51f))
            lineTo(x(231f), y(93f))
            lineTo(x(205f), y(80f))
            lineTo(x(194f), y(92f))
            close()
        }
        drawPath(peak, Color(0xFFD6EEE5))
        val water = Path().apply {
            moveTo(x(111f), y(179f))
            quadraticTo(x(153f), y(163f), x(199f), y(179f))
            quadraticTo(x(242f), y(195f), x(286f), y(179f))
            quadraticTo(x(332f), y(163f), x(379f), y(175f))
            lineTo(x(379f), y(210f))
            lineTo(x(110f), y(210f))
            close()
        }
        drawPath(water, Color(0xFF257B86))
        val palm = Path().apply {
            moveTo(x(278f), y(165f))
            lineTo(x(278f), y(110f))
        }
        drawPath(palm, Color(0xFF163D46), style = Stroke(width = 5f * sx, cap = StrokeCap.Round))
        drawCircle(Color(0xFF163D46), radius = 16f * sx, center = Offset(x(258f), y(118f)))
        drawCircle(Color(0xFF163D46), radius = 14f * sx, center = Offset(x(296f), y(116f)))
        drawPath(
            Path().apply {
                moveTo(x(134f), y(192f))
                quadraticTo(x(192f), y(179f), x(224f), y(192f))
                quadraticTo(x(267f), y(205f), x(311f), y(192f))
            },
            Color(0xFFABDBCD),
            style = Stroke(width = 4f * sx, cap = StrokeCap.Round),
        )
        if (variant % 2 == 0) {
            drawCircle(Color(0x66FFFFFF), radius = 6f * sx, center = Offset(x(64f + (variant % 40)), y(36f)))
        }
    }
}

@Composable
internal fun GroupSplitArt(kind: String, tint: Color = MomentraTokens.Group, modifier: Modifier = Modifier, size: Dp = 24.dp) {
    Box(modifier, contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val w = this.size.width
            val h = this.size.height
            val stroke = Stroke(width = w * 0.075f, cap = StrokeCap.Round, join = StrokeJoin.Round)
            when (kind) {
                "Exact" -> {
                    drawRoundRect(tint, Offset(w * 0.18f, h * 0.12f), Size(w * 0.64f, h * 0.76f), androidx.compose.ui.geometry.CornerRadius(w * 0.08f), style = stroke)
                    drawLine(tint, Offset(w * 0.32f, h * 0.34f), Offset(w * 0.68f, h * 0.34f), stroke.width, StrokeCap.Round)
                    drawLine(tint, Offset(w * 0.32f, h * 0.50f), Offset(w * 0.52f, h * 0.50f), stroke.width, StrokeCap.Round)
                    drawLine(tint, Offset(w * 0.48f, h * 0.68f), Offset(w * 0.56f, h * 0.76f), stroke.width, StrokeCap.Round)
                    drawLine(tint, Offset(w * 0.56f, h * 0.76f), Offset(w * 0.74f, h * 0.54f), stroke.width, StrokeCap.Round)
                }
                "Percentage" -> {
                    drawCircle(tint, w * 0.12f, Offset(w * 0.30f, h * 0.30f), style = stroke)
                    drawCircle(tint, w * 0.12f, Offset(w * 0.70f, h * 0.70f), style = stroke)
                    drawLine(tint, Offset(w * 0.22f, h * 0.78f), Offset(w * 0.78f, h * 0.22f), stroke.width, StrokeCap.Round)
                }
                "Shares" -> {
                    drawRoundRect(tint, Offset(w * 0.12f, h * 0.62f), Size(w * 0.16f, h * 0.26f), androidx.compose.ui.geometry.CornerRadius(w * 0.04f))
                    drawRoundRect(tint, Offset(w * 0.42f, h * 0.38f), Size(w * 0.16f, h * 0.50f), androidx.compose.ui.geometry.CornerRadius(w * 0.04f))
                    drawRoundRect(tint, Offset(w * 0.72f, h * 0.12f), Size(w * 0.16f, h * 0.76f), androidx.compose.ui.geometry.CornerRadius(w * 0.04f))
                }
                else -> {
                    drawRoundRect(tint, Offset(w * 0.12f, h * 0.22f), Size(w * 0.32f, h * 0.56f), androidx.compose.ui.geometry.CornerRadius(w * 0.08f), style = stroke)
                    drawRoundRect(tint, Offset(w * 0.56f, h * 0.22f), Size(w * 0.32f, h * 0.56f), androidx.compose.ui.geometry.CornerRadius(w * 0.08f), style = stroke)
                }
            }
        }
    }
}
