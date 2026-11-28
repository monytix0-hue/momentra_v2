package com.example.momentra.ui.shell.business.shared

import androidx.compose.ui.graphics.Color
import com.example.momentra.ui.shell.business.appstate.BusinessAppStateAccent
import com.example.momentra.ui.theme.MadeToOrderAmber
import com.example.momentra.ui.theme.RestaurantEmber
import com.example.momentra.ui.theme.RetailRose
import com.example.momentra.ui.theme.ServicesTeal
import com.example.momentra.ui.theme.generated.BusinessTokens

data class HubPalette(
    val bg: Color,
    val card: Color,
    val border: Color,
    val muted: Color,
    val text: Color,
    val accent: Color,
    val onAccent: Color,
)

fun pulseGroupTitle(code: String): String = when (code.uppercase()) {
    "TARGET_BUDGET" -> "Target & budget"
    "FINANCE" -> "Finance"
    "PAYMENT_READINESS" -> "Payment readiness"
    "ATTENTION" -> "Needs Attention"
    "ACTIVITY" -> "Activity"
    "GST" -> "GST"
    else -> code.replace('_', ' ')
}

fun hubPaletteFor(typeCode: String?, familyCode: String?): HubPalette {
    val code = typeCode?.trim()?.uppercase()
    if (code == DistributionDealershipHub.TYPE_CODE) {
        return HubPalette(
            bg = BusinessTokens.Colors.DISTRIBUTIONCanvas,
            card = BusinessTokens.Colors.DISTRIBUTIONSurface,
            border = BusinessTokens.Colors.DISTRIBUTIONAccent.copy(alpha = 0.28f),
            muted = BusinessTokens.Colors.DISTRIBUTIONHint,
            text = BusinessTokens.Colors.DISTRIBUTIONLabel,
            accent = BusinessTokens.Colors.DISTRIBUTIONAccent,
            onAccent = BusinessTokens.Colors.DISTRIBUTIONOnAccent,
        )
    }
    if (OwnMarketingHub.isOwn(code)) {
        return HubPalette(
            bg = BusinessTokens.Colors.MARKETING_OWNCanvas,
            card = BusinessTokens.Colors.MARKETING_OWNSurface,
            border = BusinessTokens.Colors.MARKETING_OWNAccent.copy(alpha = 0.28f),
            muted = BusinessTokens.Colors.MARKETING_OWNHint,
            text = BusinessTokens.Colors.MARKETING_OWNLabel,
            accent = BusinessTokens.Colors.MARKETING_OWNAccent,
            onAccent = BusinessTokens.Colors.MARKETING_OWNOnAccent,
        )
    }
    if (ClientMarketingHub.isClient(code)) {
        return HubPalette(
            bg = BusinessTokens.Colors.MARKETINGCanvas,
            card = BusinessTokens.Colors.MARKETINGSurface,
            border = BusinessTokens.Colors.MARKETINGAccent.copy(alpha = 0.28f),
            muted = BusinessTokens.Colors.MARKETINGHint,
            text = BusinessTokens.Colors.MARKETINGLabel,
            accent = BusinessTokens.Colors.MARKETINGAccent,
            onAccent = BusinessTokens.Colors.MARKETINGOnAccent,
        )
    }
    if (code == "STANDARD_PRODUCTION") {
        return HubPalette(
            bg = BusinessTokens.Colors.MANUFACTURINGCanvas,
            card = BusinessTokens.Colors.MANUFACTURINGSurface,
            border = BusinessTokens.Colors.MANUFACTURINGAccent.copy(alpha = 0.28f),
            muted = BusinessTokens.Colors.MANUFACTURINGHint,
            text = BusinessTokens.Colors.MANUFACTURINGLabel,
            accent = BusinessTokens.Colors.MANUFACTURINGAccent,
            onAccent = BusinessTokens.Colors.MANUFACTURINGOnAccent,
        )
    }
    if (code == "MADE_TO_ORDER") {
        // Soft-amber / zinc kit (MTO-HUB), not flame BusinessTokens.MADE_TO_ORDER*.
        return HubPalette(
            bg = MadeToOrderAmber.canvas,
            card = MadeToOrderAmber.surface,
            border = MadeToOrderAmber.accent.copy(alpha = 0.28f),
            muted = MadeToOrderAmber.textMuted,
            text = MadeToOrderAmber.textPrimary,
            accent = MadeToOrderAmber.accent,
            onAccent = MadeToOrderAmber.onAccent,
        )
    }
    if (code == "CONSUMER_SERVICE") {
        return HubPalette(
            bg = ServicesTeal.screenMid,
            card = ServicesTeal.card,
            border = ServicesTeal.teal.copy(alpha = 0.28f),
            muted = ServicesTeal.textMuted,
            text = ServicesTeal.textPrimary,
            accent = ServicesTeal.teal,
            onAccent = ServicesTeal.inkOnTeal,
        )
    }
    if (code == "RETAIL_STORE") {
        return HubPalette(
            bg = RetailRose.screenMid,
            card = RetailRose.card,
            border = RetailRose.rose.copy(alpha = 0.28f),
            muted = RetailRose.textMuted,
            text = RetailRose.textPrimary,
            accent = RetailRose.rose,
            onAccent = RetailRose.inkOnRose,
        )
    }
    if (code == "RESTAURANT_FOOD") {
        return HubPalette(
            bg = RestaurantEmber.screenMid,
            card = RestaurantEmber.card,
            border = RestaurantEmber.ember.copy(alpha = 0.28f),
            muted = RestaurantEmber.textMuted,
            text = RestaurantEmber.textPrimary,
            accent = RestaurantEmber.ember,
            onAccent = RestaurantEmber.inkOnEmber,
        )
    }
    val tradingWholesale = code == "TRADING_WHOLESALE" ||
        (familyCode == "TRADING_DISTRIBUTION" && code != DistributionDealershipHub.TYPE_CODE)
    return if (tradingWholesale) {
        HubPalette(
            bg = BusinessTokens.Colors.TRADINGCanvas,
            card = Color(0xFF111827),
            border = BusinessTokens.Colors.TRADINGAccent.copy(alpha = 0.28f),
            muted = Color(0xFF94A3B8),
            text = Color(0xFFF1F5F9),
            accent = BusinessTokens.Colors.TRADINGAccent,
            onAccent = BusinessTokens.Colors.TRADINGOnAccent,
        )
    } else {
        val accent = BusinessAppStateAccent.forTypeCode(typeCode).color
        HubPalette(
            bg = Color(0xFF0C0F15),
            card = Color(0xFF161B26),
            border = Color(0xFF1E293B),
            muted = Color(0xFF94A3B8),
            text = Color(0xFFE5E0EE),
            accent = accent,
            onAccent = Color(0xFF0C0F15),
        )
    }
}