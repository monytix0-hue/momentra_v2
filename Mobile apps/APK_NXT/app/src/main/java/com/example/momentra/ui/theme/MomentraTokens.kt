package com.example.momentra.ui.theme

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * NR02 native token wrappers.
 * Source: `design/tokens/momentra.nr02.tokens.json` (inherits Master V1.7).
 * Baseline canvas/sheet/card: #081426 / #10243A / #19354B.
 */
object MomentraTokens {
    object Context {
        val Personal = Color(0xFF76D9FA)
        val PersonalSoft = Color(0xFFA3E8FA)
        val Group = Color(0xFFBCA8FA)
        val GroupSoft = Color(0xFFD4C5FF)
        val Business = Color(0xFF00DCA0)
        val BusinessSoft = Color(0xFF8DE6C0)
        val BusinessMint = Color(0xFF79E9BC)
        val Global = Color(0xFFFF9B32)
        val GlobalOrange = Color(0xFFFF9B32)
        val GlobalSoft = Color(0xFFFFC488)
        val GlobalOrangeSoft = Color(0xFFFFC488)
        val BrandGold = Color(0xFFFFCF71)
    }

    object Surfaces {
        val Bg = Color(0xFF081426)
        val BgDeep = Color(0xFF070E19)
        val BusinessCanvas = Color(0xFF081426)
        val Surface = Color(0xFF19354B)
        val Panel = Color(0xFF10243A)
        val Card = Color(0xFF19354B)
        val Sheet = Color(0xFF10243A)
        val QaChoice = Color(0xFF223346)
        val Overlay = Color(0xB8070E19)
        val TopBar = Color(0xFF0C0F15)
    }

    object Border {
        val Default = Color(0xFF304D64)
        val Strong = Color(0xFF385167)
    }

    object Ink {
        val Primary = Color(0xFFF4F7FC)
        val Secondary = Color(0xFFC1D0DF)
        val Muted = Color(0xFF94A3B8)
        val Unselected = Color(0xFFC9C4D9)
        val OnAccent = Color(0xFF152034)
        val OnOrange = Color(0xFF291B0D)
        val OnMintSelected = Color(0xFF122C26)
        val OnLavenderSelected = Color(0xFF251C3D)
        val OnWhite = Color(0xFFFFFFFF)
        val InkOnAccent = Color(0xFF081426)
    }

    object TextTokens {
        val Primary = Ink.Primary
        val Secondary = Ink.Secondary
        val Unselected = Ink.Unselected
        val OnAccent = Ink.OnAccent
        val OnOrange = Ink.OnOrange
        val OnMintSelected = Ink.OnMintSelected
        val OnLavenderSelected = Ink.OnLavenderSelected
        val OnWhite = Ink.OnWhite
    }

    object Signal {
        val Success = Color(0xFF79E9BC)
        val Warning = Color(0xFFFFCF71)
        val WarnSoft = Color(0xFFFFCA59)
        val Error = Color(0xFFFF9CAE)
        val Info = Color(0xFF76D9FA)
        val Pending = Color(0xFFFFC488)
    }

    object QuickAdd {
        val Personal = Context.Personal
        val Group = Context.Group
        val Business = Context.Business
        val Global = Context.Global
    }

    object Radius {
        val Chip = 12.dp
        val Control = 14.dp
        val Card = 16.dp
        val Panel = 20.dp
        val Pill = 999.dp
    }

    object Space {
        val S1 = 4.dp
        val S2 = 8.dp
        val S3 = 12.dp
        val S4 = 16.dp
        val S5 = 20.dp
        val S6 = 24.dp
    }

    object Type {
        val Label = 12.sp
        val Body = 14.sp
        val BodyLarge = 16.sp
        val Title = 20.sp
        val Display = 24.sp
    }

    object Chrome {
        val TopBarMinHeight = 56.dp
        val WordmarkTitleSp = 16.sp
        val WordmarkTaglineSp = 5.5.sp
        val TopActionIcon = 12.dp
        val TopActionCircle = 28.dp
        val ProfileAvatar = 36.dp
        val ContextSwitcherMinHeight = 36.dp
        val TouchMin = 48.dp
    }

    val ElevationCard: Dp = 8.dp
    val ElevationSheet: Dp = 16.dp

    // Flat Color aliases for shell / auth (NR01 RootShell uses these names).
    val Canvas: Color = Surfaces.Bg
    val CanvasColor: Color = Surfaces.Bg
    val Sheet = Surfaces.Sheet
    val Card = Surfaces.Card
    val Text = Ink.Primary
    val Muted = Ink.Muted
    val InkOnAccent = Ink.InkOnAccent
    val Personal = Context.Personal
    val Group = Context.Group
    val Business = Context.Business
    val GlobalPrimary = Context.Global
}

/** Master V1.7-shaped facade for shared design-system components. */
object MasterTokens {
    val Context = MomentraTokens.Context
    /** Surfaces facade: `.Bg` / `.Surface` / `.Panel` (DesignSystemTheme). */
    val Canvas = MomentraTokens.Surfaces
    val Border = MomentraTokens.Border
    val Text = MomentraTokens.TextTokens
    val Signal = MomentraTokens.Signal
    val QuickAdd = MomentraTokens.QuickAdd
    val Radius = MomentraTokens.Radius
    val Space = MomentraTokens.Space
    val Type = MomentraTokens.Type
    val Chrome = MomentraTokens.Chrome
    val ElevationCard = MomentraTokens.ElevationCard
    val ElevationSheet = MomentraTokens.ElevationSheet

    fun accent(theme: DesignContext): Color = when (theme) {
        DesignContext.PERSONAL -> Context.Personal
        DesignContext.GROUP -> Context.Group
        DesignContext.BUSINESS -> Context.Business
        DesignContext.GLOBAL -> Context.Global
    }

    fun accentSoft(theme: DesignContext): Color = when (theme) {
        DesignContext.PERSONAL -> Context.PersonalSoft
        DesignContext.GROUP -> Context.GroupSoft
        DesignContext.BUSINESS -> Context.BusinessSoft
        DesignContext.GLOBAL -> Context.GlobalSoft
    }

    fun onAccent(theme: DesignContext): Color = when (theme) {
        DesignContext.PERSONAL -> Text.OnAccent
        DesignContext.GROUP -> Text.OnLavenderSelected
        DesignContext.BUSINESS -> Text.OnMintSelected
        DesignContext.GLOBAL -> Text.OnOrange
    }
}

enum class DesignContext {
    PERSONAL,
    GROUP,
    BUSINESS,
    GLOBAL,
}
