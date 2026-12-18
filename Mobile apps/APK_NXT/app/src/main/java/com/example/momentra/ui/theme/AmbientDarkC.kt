package com.example.momentra.ui.theme

import android.os.Build
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.BlurredEdgeTreatment
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.shadow
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.momentra.BuildConfig
import com.example.momentra.ui.shell.AppContext

data class AmbientAppearance(
    val accent: Color,
    val headerEnd: Color,
    val cardStart: Color,
    val cardEnd: Color,
    val cardBorder: Color,
)

object AmbientDarkC {
    val Base = Color(0xFF081426)
    val NavFill = Color(0xF010243A)
    val HeaderStart = Color(0xF5081426)
    val Shadow = Color(0x29000000)
    val PulseMoneyStart = Color(0xFF20536B)
    val PulseMoneyEnd = Color(0xFF153348)
    val PulseMovementStart = Color(0xFF205B4C)
    val PulseMovementEnd = Color(0xFF123B36)
    val PulseMovementBorder = Color(0x1FA8E6C7)
    val PulseRecoveryStart = Color(0xFF493660)
    val PulseRecoveryEnd = Color(0xFF29213F)
    val PulseRecoveryBorder = Color(0x1FD5C5F5)
    val PulseComingStart = Color(0xFF5C4529)
    val PulseComingEnd = Color(0xFF382D20)
    val PulseComingBorder = Color(0x1FF4D8AC)

    fun of(context: AppContext): AmbientAppearance = when (context) {
        AppContext.Personal -> AmbientAppearance(
            accent = MomentraTokens.Personal,
            headerEnd = Color(0xEB1E3B50),
            cardStart = Color(0xFF19354B),
            cardEnd = Color(0xFF10243A),
            cardBorder = MomentraTokens.Personal.copy(alpha = 0.12f),
        )
        AppContext.Group -> AmbientAppearance(
            accent = MomentraTokens.Group,
            headerEnd = Color(0xEB2C2850),
            cardStart = Color(0xFF26354E),
            cardEnd = Color(0xFF17283C),
            cardBorder = MomentraTokens.Group.copy(alpha = 0.12f),
        )
        AppContext.Business -> AmbientAppearance(
            accent = MomentraTokens.Business,
            headerEnd = Color(0xEB0C3A36),
            cardStart = Color(0xFF1B3E46),
            cardEnd = Color(0xFF14283A),
            cardBorder = MomentraTokens.Business.copy(alpha = 0.12f),
        )
    }

    fun ofAccent(accent: Color): AmbientAppearance = when (accent) {
        MomentraTokens.Group -> of(AppContext.Group)
        MomentraTokens.Business -> of(AppContext.Business)
        else -> of(AppContext.Personal)
    }
}

enum class PersonalCanvasVariant(val id: String, val fill: Color) {
    Navy("navy", AmbientDarkC.Base),
    PureBlack("pure", Color(0xFF000000)),
    Obsidian("obsidian", Color(0xFF101012)),
    Charcoal("charcoal", Color(0xFF1C1C1E)),
    ;

    companion object {
        val Default = Obsidian
        fun fromId(raw: String?): PersonalCanvasVariant =
            entries.firstOrNull { it.id.equals(raw, ignoreCase = true) } ?: Default
    }
}

/** NXT-DS-02.2 Personal content canvas. Solid neutral fill; default Obsidian Black. */
object PersonalContentCanvasTokens {
    val PureBlack = PersonalCanvasVariant.PureBlack.fill
    val Obsidian = PersonalCanvasVariant.Obsidian.fill
    val Charcoal = PersonalCanvasVariant.Charcoal.fill
    val Default = PersonalCanvasVariant.Default.fill
}

object PersonalCanvasPreview {
    var variant by mutableStateOf(PersonalCanvasVariant.Default)
        private set

    fun applyDebugId(raw: String?) {
        if (!BuildConfig.DEBUG) {
            variant = PersonalCanvasVariant.Default
            return
        }
        if (raw.isNullOrBlank()) return
        variant = PersonalCanvasVariant.fromId(raw)
    }

    fun resolved(): PersonalCanvasVariant =
        if (BuildConfig.DEBUG) variant else PersonalCanvasVariant.Default
}

fun Modifier.personalContentCanvas(
    variant: PersonalCanvasVariant = PersonalCanvasPreview.resolved(),
): Modifier = background(variant.fill)

@Composable
fun PersonalContentCanvas(modifier: Modifier = Modifier) {
    Box(
        modifier
            .fillMaxSize()
            .personalContentCanvas(),
    )
}

/** NXT-DS-02.5 shared Obsidian shell and neutral utility surfaces. Cards keep existing palettes. */
object UnifiedObsidian {
    val Canvas = Color(0xFF101012)
    val TopBar = Color(0xFF19191C)
    val StatusBar = Color(0xFF19191C)
    val BottomNav = Color(0xFF19191C)
    val ContextSwitcher = Color(0xFF25252B)
    val Control = Color(0xFF242428)
    val Elevated = Color(0xFF242428)
    val Raised = Color(0xFF2C2C30)
    val Border = Color.White.copy(alpha = 0.10f)
    val TextPrimary = Color(0xFFF5F5F7)
    val TextSecondary = Color(0xFFA8ABB3)

    fun appliesTo(context: AppContext): Boolean = true

    fun accent(context: AppContext): Color = when (context) {
        AppContext.Personal -> MomentraTokens.Personal
        AppContext.Group -> MomentraTokens.Group
        AppContext.Business -> MomentraTokens.Business
    }
}

fun Modifier.shellCanvas(context: AppContext, appearance: AmbientAppearance): Modifier =
    background(UnifiedObsidian.Canvas)

fun Modifier.shellHeader(context: AppContext, appearance: AmbientAppearance): Modifier =
    background(UnifiedObsidian.TopBar)

@Composable
fun UnifiedContentCanvas(modifier: Modifier = Modifier) {
    Box(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas),
    )
}

fun Modifier.ambientCanvas(appearance: AmbientAppearance): Modifier = drawBehind {
    drawRect(AmbientDarkC.Base)
    val glowCenter = Offset(size.width * 0.88f, 0f)
    val radiusX = size.width
    val radiusY = 460.dp.toPx()
    drawOval(
        brush = Brush.radialGradient(
            colorStops = arrayOf(
                0f to appearance.accent.copy(alpha = 0.20f),
                0.43f to appearance.accent.copy(alpha = 0.07f),
                1f to Color.Transparent,
            ),
            center = glowCenter,
            radius = maxOf(radiusX, radiusY),
        ),
        topLeft = Offset(glowCenter.x - radiusX, glowCenter.y - radiusY),
        size = androidx.compose.ui.geometry.Size(radiusX * 2f, radiusY * 2f),
    )
}

fun Modifier.ambientHeader(appearance: AmbientAppearance): Modifier = background(
    Brush.linearGradient(listOf(AmbientDarkC.HeaderStart, appearance.headerEnd)),
)

fun Modifier.ambientCard(
    appearance: AmbientAppearance,
    radius: Dp = 16.dp,
): Modifier {
    val shape = RoundedCornerShape(radius)
    return this
        .shadow(8.dp, shape, ambientColor = AmbientDarkC.Shadow, spotColor = AmbientDarkC.Shadow)
        .clip(shape)
        .background(Brush.linearGradient(listOf(appearance.cardStart, appearance.cardEnd)))
        .border(1.dp, appearance.cardBorder, shape)
}

fun Modifier.ambientPulsePanel(
    start: Color,
    end: Color,
    border: Color,
    radius: Dp = 16.dp,
): Modifier {
    val shape = RoundedCornerShape(radius)
    return this
        .shadow(8.dp, shape, ambientColor = AmbientDarkC.Shadow, spotColor = AmbientDarkC.Shadow)
        .clip(shape)
        .background(Brush.linearGradient(listOf(start, end)))
        .border(1.dp, border, shape)
}

@Composable
fun AmbientNavPlate(
    appearance: AmbientAppearance,
    modifier: Modifier = Modifier,
    unified: Boolean = false,
) {
    val blur = if (!unified && Build.VERSION.SDK_INT >= 31) {
        Modifier.blur(16.dp, edgeTreatment = BlurredEdgeTreatment.Rectangle)
    } else {
        Modifier
    }
    Box(
        modifier
            .fillMaxSize()
            .then(blur)
            .background(if (unified) UnifiedObsidian.BottomNav else AmbientDarkC.NavFill)
            .drawBehind {
                drawLine(
                    color = if (unified) UnifiedObsidian.Border else appearance.cardBorder,
                    start = Offset.Zero,
                    end = Offset(size.width, 0f),
                    strokeWidth = 1.dp.toPx(),
                )
            },
    )
}
