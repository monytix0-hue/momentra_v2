package com.example.momentra.ui.global

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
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

internal fun v11IconForTitle(title: String, toggle: Boolean = false): String {
    val t = title.lowercase()
    return when {
        "profile" in t -> "profile"
        "language" in t || "region" in t -> "globe"
        "appearance" in t || "contrast" in t -> "moon"
        "privacy & security" in t || "biometric" in t -> "shield"
        "notification" in t || "reminder" in t || "announcement" in t || "alert" in t -> "bell"
        "connected" in t -> "link"
        "data" in t || "export" in t || "terms" in t || "privacy notice" in t -> "document"
        "context" in t || "workspace" in t -> "settings"
        "help" in t || "support" in t && "contact" !in t -> "help"
        "welcome" in t || "onboarding" in t -> "profile"
        "group empty" in t || "how group" in t || "invite people" in t -> "people"
        "app states" in t -> "bell"
        "sign out" in t -> "logout"
        "discard" in t || "delete" in t -> "trash"
        "undo" in t -> "check"
        "plan" in t -> "plan"
        "budget" in t || "money" in t -> "money"
        "hide balances" in t -> "eye"
        "pin" in t || "password" in t || "locked" in t -> "lock"
        "larger text" in t -> "text"
        "motion" in t || "quiet" in t || "session" in t -> "clock"
        "analytics" in t -> "chart"
        "troubleshooting" in t -> "wifi"
        "contact" in t -> "mail"
        "calendar" in t -> "calendar"
        "gmail" in t || "mail" in t -> "mail"
        "fitness" in t -> "heart"
        "payment" in t -> "money"
        toggle -> "settings"
        else -> "info"
    }
}

@Composable
fun GlobalV11Glyph(
    kind: String,
    color: Color = GlobalV11Tokens.IconShellInk,
    size: Dp = 20.dp,
    modifier: Modifier = Modifier,
) {
    Canvas(modifier.size(size)) { drawV11Glyph(kind, color) }
}

private fun DrawScope.drawV11Glyph(kind: String, color: Color) {
    val w = size.width
    val h = size.height
    val stroke = Stroke(width = w * 0.09f, cap = StrokeCap.Round)
    fun line(x1: Float, y1: Float, x2: Float, y2: Float) =
        drawLine(color, Offset(w * x1, h * y1), Offset(w * x2, h * y2), strokeWidth = w * 0.09f, cap = StrokeCap.Round)
    when (kind) {
        "profile" -> {
            drawCircle(color, radius = w * 0.16f, center = Offset(w * 0.50f, h * 0.34f), style = stroke)
            drawArc(color, 200f, 140f, false, Offset(w * 0.18f, h * 0.52f), Size(w * 0.64f, h * 0.42f), style = stroke)
        }
        "globe" -> {
            drawCircle(color, radius = w * 0.36f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
            drawLine(color, Offset(w * 0.14f, h * 0.50f), Offset(w * 0.86f, h * 0.50f), strokeWidth = w * 0.09f)
            drawOval(color, Offset(w * 0.32f, h * 0.14f), Size(w * 0.36f, h * 0.72f), style = stroke)
        }
        "moon" -> {
            val moon = Path().apply {
                addArc(androidx.compose.ui.geometry.Rect(w * 0.18f, h * 0.14f, w * 0.86f, h * 0.86f), 40f, 250f)
                addArc(androidx.compose.ui.geometry.Rect(w * 0.34f, h * 0.10f, w * 0.90f, h * 0.70f), 70f, -220f)
            }
            drawPath(moon, color, style = stroke)
        }
        "shield", "secure" -> {
            val p = Path().apply {
                moveTo(w * 0.50f, h * 0.10f)
                lineTo(w * 0.82f, h * 0.24f)
                lineTo(w * 0.82f, h * 0.52f)
                quadraticTo(w * 0.74f, h * 0.78f, w * 0.50f, h * 0.90f)
                quadraticTo(w * 0.26f, h * 0.78f, w * 0.18f, h * 0.52f)
                lineTo(w * 0.18f, h * 0.24f)
                close()
            }
            drawPath(p, color, style = stroke)
            line(0.38f, 0.50f, 0.48f, 0.62f)
            line(0.48f, 0.62f, 0.66f, 0.38f)
        }
        "bell" -> {
            val bell = Path().apply {
                moveTo(w * 0.22f, h * 0.64f)
                lineTo(w * 0.30f, h * 0.50f)
                lineTo(w * 0.30f, h * 0.38f)
                quadraticTo(w * 0.30f, h * 0.16f, w * 0.50f, h * 0.16f)
                quadraticTo(w * 0.70f, h * 0.16f, w * 0.70f, h * 0.38f)
                lineTo(w * 0.70f, h * 0.50f)
                lineTo(w * 0.78f, h * 0.64f)
                close()
            }
            drawPath(bell, color, style = stroke)
            line(0.42f, 0.76f, 0.58f, 0.76f)
        }
        "link" -> {
            drawArc(color, 40f, 220f, false, Offset(w * 0.12f, h * 0.28f), Size(w * 0.42f, h * 0.42f), style = stroke)
            drawArc(color, 220f, 220f, false, Offset(w * 0.46f, h * 0.28f), Size(w * 0.42f, h * 0.42f), style = stroke)
            line(0.38f, 0.62f, 0.62f, 0.38f)
        }
        "document" -> {
            drawRoundRect(color, Offset(w * 0.24f, h * 0.12f), Size(w * 0.52f, h * 0.76f), CornerRadius(4f, 4f), style = stroke)
            line(0.36f, 0.42f, 0.64f, 0.42f)
            line(0.36f, 0.56f, 0.64f, 0.56f)
        }
        "settings" -> {
            drawCircle(color, radius = w * 0.12f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
            drawCircle(color, radius = w * 0.30f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
        }
        "help", "info" -> {
            drawCircle(color, radius = w * 0.36f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
            drawCircle(color, radius = w * 0.04f, center = Offset(w * 0.50f, h * 0.70f))
            drawArc(color, 200f, 200f, false, Offset(w * 0.36f, h * 0.26f), Size(w * 0.28f, h * 0.28f), style = stroke)
        }
        "people" -> {
            drawCircle(color, radius = w * 0.12f, center = Offset(w * 0.38f, h * 0.34f), style = stroke)
            drawCircle(color, radius = w * 0.10f, center = Offset(w * 0.64f, h * 0.36f), style = stroke)
            drawArc(color, 200f, 140f, false, Offset(w * 0.16f, h * 0.52f), Size(w * 0.44f, h * 0.36f), style = stroke)
            drawArc(color, 200f, 140f, false, Offset(w * 0.46f, h * 0.54f), Size(w * 0.38f, h * 0.32f), style = stroke)
        }
        "logout" -> {
            drawRoundRect(color, Offset(w * 0.16f, h * 0.18f), Size(w * 0.40f, h * 0.64f), CornerRadius(4f, 4f), style = stroke)
            line(0.42f, 0.50f, 0.84f, 0.50f)
            line(0.70f, 0.36f, 0.84f, 0.50f)
            line(0.70f, 0.64f, 0.84f, 0.50f)
        }
        "trash" -> {
            line(0.22f, 0.30f, 0.78f, 0.30f)
            line(0.38f, 0.30f, 0.38f, 0.20f)
            line(0.38f, 0.20f, 0.62f, 0.20f)
            line(0.62f, 0.20f, 0.62f, 0.30f)
            drawRoundRect(color, Offset(w * 0.28f, h * 0.30f), Size(w * 0.44f, h * 0.52f), CornerRadius(3f, 3f), style = stroke)
        }
        "check" -> {
            line(0.22f, 0.52f, 0.42f, 0.72f)
            line(0.42f, 0.72f, 0.80f, 0.28f)
        }
        "plan" -> {
            drawRoundRect(color, Offset(w * 0.26f, h * 0.18f), Size(w * 0.48f, h * 0.66f), CornerRadius(4f, 4f), style = stroke)
            drawRoundRect(color, Offset(w * 0.36f, h * 0.10f), Size(w * 0.28f, h * 0.16f), CornerRadius(4f, 4f), style = stroke)
        }
        "money" -> {
            drawRoundRect(color, Offset(w * 0.16f, h * 0.28f), Size(w * 0.68f, h * 0.46f), CornerRadius(6f, 6f), style = stroke)
            drawCircle(color, radius = w * 0.08f, center = Offset(w * 0.50f, h * 0.51f), style = stroke)
        }
        "eye" -> {
            drawOval(color, Offset(w * 0.12f, h * 0.32f), Size(w * 0.76f, h * 0.36f), style = stroke)
            drawCircle(color, radius = w * 0.10f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
        }
        "lock" -> {
            drawRoundRect(color, Offset(w * 0.24f, h * 0.46f), Size(w * 0.52f, h * 0.38f), CornerRadius(6f, 6f), style = stroke)
            drawArc(color, 180f, 180f, false, Offset(w * 0.32f, h * 0.16f), Size(w * 0.36f, h * 0.36f), style = stroke)
        }
        "text" -> {
            line(0.22f, 0.28f, 0.78f, 0.28f)
            line(0.50f, 0.28f, 0.50f, 0.76f)
        }
        "clock" -> {
            drawCircle(color, radius = w * 0.34f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
            line(0.50f, 0.50f, 0.50f, 0.30f)
            line(0.50f, 0.50f, 0.66f, 0.58f)
        }
        "chart" -> {
            line(0.22f, 0.74f, 0.22f, 0.48f)
            line(0.42f, 0.74f, 0.42f, 0.32f)
            line(0.62f, 0.74f, 0.62f, 0.40f)
            line(0.82f, 0.74f, 0.82f, 0.22f)
        }
        "wifi" -> {
            drawArc(color, 200f, 140f, false, Offset(w * 0.12f, h * 0.18f), Size(w * 0.76f, h * 0.60f), style = stroke)
            drawArc(color, 210f, 120f, false, Offset(w * 0.26f, h * 0.34f), Size(w * 0.48f, h * 0.40f), style = stroke)
            drawCircle(color, radius = w * 0.05f, center = Offset(w * 0.50f, h * 0.76f))
        }
        "mail" -> {
            drawRoundRect(color, Offset(w * 0.14f, h * 0.26f), Size(w * 0.72f, h * 0.50f), CornerRadius(4f, 4f), style = stroke)
            line(0.14f, 0.30f, 0.50f, 0.54f)
            line(0.86f, 0.30f, 0.50f, 0.54f)
        }
        "calendar" -> {
            drawRoundRect(color, Offset(w * 0.18f, h * 0.22f), Size(w * 0.64f, h * 0.60f), CornerRadius(4f, 4f), style = stroke)
            line(0.18f, 0.38f, 0.82f, 0.38f)
            line(0.34f, 0.14f, 0.34f, 0.28f)
            line(0.66f, 0.14f, 0.66f, 0.28f)
        }
        "heart" -> {
            val p = Path().apply {
                moveTo(w * 0.50f, h * 0.78f)
                cubicTo(w * 0.18f, h * 0.56f, w * 0.18f, h * 0.28f, w * 0.38f, h * 0.28f)
                cubicTo(w * 0.46f, h * 0.28f, w * 0.50f, h * 0.36f, w * 0.50f, h * 0.36f)
                cubicTo(w * 0.50f, h * 0.36f, w * 0.54f, h * 0.28f, w * 0.62f, h * 0.28f)
                cubicTo(w * 0.82f, h * 0.28f, w * 0.82f, h * 0.56f, w * 0.50f, h * 0.78f)
            }
            drawPath(p, color, style = stroke)
        }
        "add" -> {
            line(0.50f, 0.18f, 0.50f, 0.82f)
            line(0.18f, 0.50f, 0.82f, 0.50f)
        }
        "qr" -> {
            drawRect(color, Offset(w * 0.14f, h * 0.14f), Size(w * 0.28f, h * 0.28f), style = stroke)
            drawRect(color, Offset(w * 0.58f, h * 0.14f), Size(w * 0.28f, h * 0.28f), style = stroke)
            drawRect(color, Offset(w * 0.14f, h * 0.58f), Size(w * 0.28f, h * 0.28f), style = stroke)
            drawRect(color, Offset(w * 0.58f, h * 0.58f), Size(w * 0.14f, h * 0.14f), style = stroke)
        }
        "moments" -> {
            line(0.18f, 0.30f, 0.82f, 0.30f)
            line(0.18f, 0.50f, 0.82f, 0.50f)
            line(0.18f, 0.70f, 0.82f, 0.70f)
        }
        else -> drawCircle(color, radius = w * 0.28f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
    }
}

internal fun v11ButtonIcon(label: String): String? = when {
    label.startsWith("Create a Group") || label.startsWith("Add ") -> "add"
    label.contains("QR") || label == "Preview invitation" -> "qr"
    else -> null
}
