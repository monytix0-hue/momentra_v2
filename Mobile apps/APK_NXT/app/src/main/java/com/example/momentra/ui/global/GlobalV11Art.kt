package com.example.momentra.ui.global

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

private val Glow = Color(0x2BB99469)
private val Spark = Color(0xFFFFE3AE)
private val MintDot = Color(0xFF8DE6C0)
private val Peach = Color(0xFFF8D3A1)
private val Cream = Color(0xFFFFE3B6)
private val GoldArt = Color(0xFFF5A623)
private val Skin = Color(0xFFFFCC9E)
private val Brown = Color(0xFF65452E)

@Composable
fun GlobalV11Art(
    kind: String,
    modifier: Modifier = Modifier,
    size: Dp = 132.dp,
) {
    Box(modifier = modifier.size(size), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val w = this.size.width
            val h = this.size.height
            drawCircle(Glow, radius = w * 0.36f, center = Offset(w * 0.5f, h * 0.5f))
            drawCircle(Spark, radius = w * 0.02f, center = Offset(w * 0.88f, h * 0.13f))
            drawCircle(MintDot, radius = w * 0.028f, center = Offset(w * 0.11f, h * 0.82f))
            when (kind) {
                "money" -> drawMoney(w, h)
                "plan" -> drawPlan(w, h)
                "people" -> drawPeople(w, h)
                "memory" -> drawMemory(w, h)
                "trip" -> drawTrip(w, h)
                "living" -> drawLiving(w, h)
                "purchase" -> drawPurchase(w, h)
                "party" -> drawParty(w, h)
                "food" -> drawFood(w, h)
                "music" -> drawMusic(w, h)
                "venue" -> drawVenue(w, h)
                "invite" -> drawInvite(w, h)
                "games" -> drawGames(w, h)
                "wedding" -> drawWedding(w, h)
                "goal" -> drawGoal(w, h)
                "secure", "lock" -> drawSecure(w, h)
                "network", "wifi" -> drawNetwork(w, h)
                "search" -> drawSearch(w, h)
                "check" -> drawCheck(w, h)
                "document" -> drawDocument(w, h)
                "clock", "refresh" -> drawClock(w, h)
                "bell" -> drawBell(w, h)
                else -> drawPeople(w, h)
            }
        }
    }
}

private fun DrawScope.drawPeople(w: Float, h: Float) {
    drawCircle(Skin, radius = w * 0.12f, center = Offset(w * 0.35f, h * 0.29f))
    drawCircle(Cream, radius = w * 0.11f, center = Offset(w * 0.66f, h * 0.27f))
    val left = Path().apply {
        moveTo(w * 0.11f, h * 0.83f)
        cubicTo(w * 0.11f, h * 0.52f, w * 0.58f, h * 0.50f, w * 0.58f, h * 0.83f)
        close()
    }
    val right = Path().apply {
        moveTo(w * 0.49f, h * 0.83f)
        cubicTo(w * 0.49f, h * 0.55f, w * 0.91f, h * 0.54f, w * 0.91f, h * 0.83f)
        close()
    }
    drawPath(left, MintDot)
    drawPath(right, GoldArt)
    drawArc(Color(0xFF263C50), 200f, 140f, false, Offset(w * 0.22f, h * 0.10f), Size(w * 0.22f, h * 0.16f), style = Stroke(width = w * 0.045f, cap = StrokeCap.Round))
    drawArc(Color(0xFF263C50), 200f, 140f, false, Offset(w * 0.56f, h * 0.08f), Size(w * 0.18f, h * 0.14f), style = Stroke(width = w * 0.045f, cap = StrokeCap.Round))
}

private fun DrawScope.drawMoney(w: Float, h: Float) {
    drawRoundRect(MintDot, Offset(w * 0.17f, h * 0.24f), Size(w * 0.68f, h * 0.51f), CornerRadius(18f, 18f))
    drawRect(Color(0xFF234D48), Offset(w * 0.18f, h * 0.33f), Size(w * 0.67f, h * 0.08f))
    drawRoundRect(Peach, Offset(w * 0.59f, h * 0.51f), Size(w * 0.29f, h * 0.19f), CornerRadius(10f, 10f))
    drawCircle(Color(0xFF3D5447), radius = w * 0.03f, center = Offset(w * 0.68f, h * 0.60f))
    drawCircle(Peach, radius = w * 0.10f, center = Offset(w * 0.31f, h * 0.15f))
}

private fun DrawScope.drawPlan(w: Float, h: Float) {
    drawRoundRect(Cream, Offset(w * 0.23f, h * 0.13f), Size(w * 0.55f, h * 0.78f), CornerRadius(16f, 16f))
    drawRoundRect(MintDot, Offset(w * 0.34f, h * 0.07f), Size(w * 0.32f, h * 0.16f), CornerRadius(10f, 10f))
}

private fun DrawScope.drawMemory(w: Float, h: Float) {
    drawRoundRect(Peach, Offset(w * 0.17f, h * 0.20f), Size(w * 0.65f, h * 0.66f), CornerRadius(16f, 16f))
    drawRoundRect(Cream, Offset(w * 0.22f, h * 0.26f), Size(w * 0.65f, h * 0.65f), CornerRadius(14f, 14f))
    drawCircle(Peach, radius = w * 0.07f, center = Offset(w * 0.69f, h * 0.41f))
    val hill = Path().apply {
        moveTo(w * 0.26f, h * 0.83f)
        lineTo(w * 0.44f, h * 0.48f)
        lineTo(w * 0.62f, h * 0.72f)
        lineTo(w * 0.71f, h * 0.54f)
        lineTo(w * 0.83f, h * 0.83f)
        close()
    }
    drawPath(hill, Color(0xFF5BA78E))
}

private fun DrawScope.drawTrip(w: Float, h: Float) {
    drawCircle(Skin, radius = w * 0.11f, center = Offset(w * 0.75f, h * 0.22f))
    val m = Path().apply {
        moveTo(w * 0.07f, h * 0.78f)
        lineTo(w * 0.34f, h * 0.26f)
        lineTo(w * 0.56f, h * 0.68f)
        lineTo(w * 0.71f, h * 0.41f)
        lineTo(w * 0.98f, h * 0.78f)
        close()
    }
    drawPath(m, MintDot)
}

private fun DrawScope.drawLiving(w: Float, h: Float) {
    val roof = Path().apply {
        moveTo(w * 0.11f, h * 0.47f)
        lineTo(w * 0.50f, h * 0.08f)
        lineTo(w * 0.89f, h * 0.47f)
    }
    drawPath(roof, Color(0xFFB97447), style = Stroke(width = w * 0.08f, cap = StrokeCap.Round))
    drawRoundRect(Peach, Offset(w * 0.22f, h * 0.41f), Size(w * 0.56f, h * 0.51f), CornerRadius(10f, 10f))
    drawRoundRect(Brown, Offset(w * 0.44f, h * 0.61f), Size(w * 0.17f, h * 0.31f), CornerRadius(6f, 6f))
    drawRoundRect(MintDot, Offset(w * 0.28f, h * 0.52f), Size(w * 0.12f, h * 0.16f), CornerRadius(4f, 4f))
    drawRoundRect(MintDot, Offset(w * 0.62f, h * 0.52f), Size(w * 0.11f, h * 0.16f), CornerRadius(4f, 4f))
}

private fun DrawScope.drawPurchase(w: Float, h: Float) {
    drawRoundRect(MintDot, Offset(w * 0.18f, h * 0.36f), Size(w * 0.67f, h * 0.53f), CornerRadius(12f, 12f))
    drawRoundRect(Peach, Offset(w * 0.14f, h * 0.27f), Size(w * 0.74f, h * 0.19f), CornerRadius(10f, 10f))
    drawRect(Color(0xFFBA7837), Offset(w * 0.47f, h * 0.27f), Size(w * 0.10f, h * 0.62f))
}

private fun DrawScope.drawParty(w: Float, h: Float) {
    drawRoundRect(Color(0xFFC87938), Offset(w * 0.18f, h * 0.66f), Size(w * 0.74f, h * 0.22f), CornerRadius(12f, 12f))
    drawRect(Peach, Offset(w * 0.31f, h * 0.54f), Size(w * 0.41f, h * 0.12f))
    drawRoundRect(Cream, Offset(w * 0.35f, h * 0.41f), Size(w * 0.32f, h * 0.17f), CornerRadius(10f, 10f))
}

private fun DrawScope.drawFood(w: Float, h: Float) {
    drawOval(Color(0x667D6BB4), Offset(w * 0.11f, h * 0.73f), Size(w * 0.81f, h * 0.17f))
    val lid = Path().apply {
        moveTo(w * 0.16f, h * 0.67f)
        quadraticTo(w * 0.51f, h * 0.12f, w * 0.86f, h * 0.67f)
        close()
    }
    drawPath(lid, Peach)
    drawRoundRect(MintDot, Offset(w * 0.09f, h * 0.67f), Size(w * 0.86f, h * 0.09f), CornerRadius(8f, 8f))
}

private fun DrawScope.drawMusic(w: Float, h: Float) {
    drawRoundRect(Color(0xFFE89B59), Offset(w * 0.14f, h * 0.28f), Size(w * 0.41f, h * 0.64f), CornerRadius(14f, 14f))
    drawCircle(Color(0xFF473B75), radius = w * 0.14f, center = Offset(w * 0.34f, h * 0.67f))
    drawCircle(Cream, radius = w * 0.06f, center = Offset(w * 0.34f, h * 0.67f))
}

private fun DrawScope.drawVenue(w: Float, h: Float) {
    val roof = Path().apply {
        moveTo(w * 0.09f, h * 0.40f)
        lineTo(w * 0.50f, h * 0.07f)
        lineTo(w * 0.91f, h * 0.40f)
        close()
    }
    drawPath(roof, Color(0xFFE89B59))
    drawRoundRect(Cream, Offset(w * 0.16f, h * 0.47f), Size(w * 0.67f, h * 0.42f), CornerRadius(8f, 8f))
}

private fun DrawScope.drawInvite(w: Float, h: Float) {
    drawRoundRect(Color(0xFFE8903A), Offset(w * 0.16f, h * 0.28f), Size(w * 0.71f, h * 0.60f), CornerRadius(16f, 16f))
    drawRoundRect(Peach, Offset(w * 0.29f, h * 0.10f), Size(w * 0.49f, h * 0.59f), CornerRadius(10f, 10f))
    drawCircle(MintDot, radius = w * 0.07f, center = Offset(w * 0.52f, h * 0.67f))
}

private fun DrawScope.drawGames(w: Float, h: Float) {
    drawRoundRect(Color(0xFFF5AE49), Offset(w * 0.13f, h * 0.34f), Size(w * 0.75f, h * 0.46f), CornerRadius(28f, 28f))
    drawCircle(Cream, radius = w * 0.11f, center = Offset(w * 0.34f, h * 0.56f))
}

private fun DrawScope.drawWedding(w: Float, h: Float) {
    drawCircle(Peach, radius = w * 0.18f, center = Offset(w * 0.38f, h * 0.52f), style = Stroke(width = w * 0.08f))
    drawCircle(GoldArt, radius = w * 0.18f, center = Offset(w * 0.65f, h * 0.60f), style = Stroke(width = w * 0.08f))
}

private fun DrawScope.drawGoal(w: Float, h: Float) {
    drawCircle(Color(0xFFF5AE49), radius = w * 0.31f, center = Offset(w * 0.49f, h * 0.54f))
    drawCircle(Cream, radius = w * 0.22f, center = Offset(w * 0.49f, h * 0.54f))
    drawCircle(MintDot, radius = w * 0.14f, center = Offset(w * 0.49f, h * 0.54f))
    drawCircle(Peach, radius = w * 0.06f, center = Offset(w * 0.49f, h * 0.54f))
}

private fun DrawScope.drawSecure(w: Float, h: Float) {
    val shield = Path().apply {
        moveTo(w * 0.50f, h * 0.12f)
        lineTo(w * 0.80f, h * 0.27f)
        lineTo(w * 0.80f, h * 0.58f)
        quadraticTo(w * 0.73f, h * 0.81f, w * 0.50f, h * 0.93f)
        quadraticTo(w * 0.27f, h * 0.81f, w * 0.20f, h * 0.58f)
        lineTo(w * 0.20f, h * 0.27f)
        close()
    }
    drawPath(shield, GoldArt)
    drawRoundRect(MintDot, Offset(w * 0.34f, h * 0.44f), Size(w * 0.31f, h * 0.31f), CornerRadius(10f, 10f))
    drawArc(Peach, 180f, 180f, false, Offset(w * 0.41f, h * 0.28f), Size(w * 0.18f, h * 0.22f), style = Stroke(width = w * 0.05f, cap = StrokeCap.Round))
    drawCircle(Color(0xFF263C50), radius = w * 0.028f, center = Offset(w * 0.50f, h * 0.56f))
    drawLine(Color(0xFF263C50), Offset(w * 0.50f, h * 0.58f), Offset(w * 0.50f, h * 0.66f), strokeWidth = w * 0.025f, cap = StrokeCap.Round)
}

private fun DrawScope.drawNetwork(w: Float, h: Float) {
    drawArc(Color(0xFFF5AE49), 200f, 140f, false, Offset(w * 0.14f, h * 0.18f), Size(w * 0.72f, h * 0.55f), style = Stroke(width = w * 0.07f, cap = StrokeCap.Round))
    drawArc(Color(0xFFF5AE49), 210f, 120f, false, Offset(w * 0.24f, h * 0.32f), Size(w * 0.51f, h * 0.40f), style = Stroke(width = w * 0.07f, cap = StrokeCap.Round))
    drawCircle(MintDot, radius = w * 0.05f, center = Offset(w * 0.50f, h * 0.79f))
}

private fun DrawScope.drawSearch(w: Float, h: Float) {
    drawCircle(Cream, radius = w * 0.21f, center = Offset(w * 0.41f, h * 0.42f))
    drawCircle(GoldArt, radius = w * 0.21f, center = Offset(w * 0.41f, h * 0.42f), style = Stroke(width = w * 0.06f))
    drawLine(MintDot, Offset(w * 0.57f, h * 0.63f), Offset(w * 0.78f, h * 0.88f), strokeWidth = w * 0.10f, cap = StrokeCap.Round)
}

private fun DrawScope.drawCheck(w: Float, h: Float) {
    drawCircle(MintDot, radius = w * 0.29f, center = Offset(w * 0.50f, h * 0.50f))
    val tick = Path().apply {
        moveTo(w * 0.34f, h * 0.50f)
        lineTo(w * 0.45f, h * 0.64f)
        lineTo(w * 0.66f, h * 0.34f)
    }
    drawPath(tick, Color(0xFF27594F), style = Stroke(width = w * 0.07f, cap = StrokeCap.Round))
}

private fun DrawScope.drawDocument(w: Float, h: Float) {
    val page = Path().apply {
        moveTo(w * 0.27f, h * 0.10f)
        lineTo(w * 0.60f, h * 0.10f)
        lineTo(w * 0.76f, h * 0.29f)
        lineTo(w * 0.76f, h * 0.90f)
        lineTo(w * 0.27f, h * 0.90f)
        close()
    }
    drawPath(page, Cream)
    drawCircle(MintDot, radius = w * 0.11f, center = Offset(w * 0.76f, h * 0.78f))
}

private fun DrawScope.drawClock(w: Float, h: Float) {
    drawCircle(GoldArt, radius = w * 0.31f, center = Offset(w * 0.50f, h * 0.50f))
    drawCircle(Cream, radius = w * 0.24f, center = Offset(w * 0.50f, h * 0.50f))
    drawLine(Brown, Offset(w * 0.50f, h * 0.30f), Offset(w * 0.50f, h * 0.52f), strokeWidth = w * 0.04f, cap = StrokeCap.Round)
    drawLine(Brown, Offset(w * 0.50f, h * 0.50f), Offset(w * 0.62f, h * 0.59f), strokeWidth = w * 0.04f, cap = StrokeCap.Round)
}

private fun DrawScope.drawBell(w: Float, h: Float) {
    val bell = Path().apply {
        moveTo(w * 0.31f, h * 0.32f)
        quadraticTo(w * 0.31f, h * 0.12f, w * 0.50f, h * 0.12f)
        quadraticTo(w * 0.69f, h * 0.12f, w * 0.69f, h * 0.32f)
        lineTo(w * 0.69f, h * 0.57f)
        lineTo(w * 0.79f, h * 0.71f)
        lineTo(w * 0.21f, h * 0.71f)
        lineTo(w * 0.31f, h * 0.57f)
        close()
    }
    drawPath(bell, Peach)
    drawArc(GoldArt, 0f, 180f, true, Offset(w * 0.41f, h * 0.75f), Size(w * 0.19f, h * 0.16f))
}
