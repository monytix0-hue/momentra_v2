package com.example.momentra.ui.shell.business.marketing

import androidx.compose.ui.graphics.Color
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.theme.generated.BusinessTokens

/**
 * Which Marketing Business Moment a shared Quick Add / utility / masters / view-all sheet serves.
 *
 * - [CLIENT] — `CLIENT_CAMPAIGN` (Figma `rknfN9EikSCdqmqXogR29o`, indigo sheets). Unchanged.
 * - [OWN] — `OWN_BUSINESS_CAMPAIGN` (Figma section `5:36565`, magenta sheets). No Invoice,
 *   Collection, Sale or Reprint (v5.1 AT-11 → backend 403 `CLIENT_ONLY`); Hold / Transfer are
 *   real writes; masters are vendors & creators only.
 *
 * Keep in lockstep with iOS `MarketingVariant.swift`.
 */
enum class MarketingVariant {
    CLIENT,
    OWN,
    ;

    val isOwn: Boolean get() = this == OWN

    companion object {
        const val CLIENT_SUBTYPE = "CLIENT_CAMPAIGN"
        const val OWN_SUBTYPE = "OWN_BUSINESS_CAMPAIGN"

        /** Null for every non-marketing subtype (Trading / Distribution / … never get a variant). */
        fun forSubtype(subtype: String?): MarketingVariant? = when (subtype?.trim()?.uppercase()) {
            CLIENT_SUBTYPE -> CLIENT
            OWN_SUBTYPE -> OWN
            else -> null
        }
    }
}

/** Pure per-variant rules shared by the host, sheets and tests (no Compose state). */
object MarketingVariantRules {
    /** v5.1 AT-11 — Client-only actions; the backend answers 403 `CLIENT_ONLY` on Own. */
    val CLIENT_ONLY_ACTIONS: Set<String> = setOf("INVOICE", "COLLECTION", "SALE", "REPRINT")

    /** Backend `details.reason` for AT-11 rejections. */
    const val CLIENT_ONLY_REASON = "CLIENT_ONLY"

    /** Own copy shown when the server rejects a client-only action. */
    const val OWN_CLIENT_ONLY_MESSAGE = "Own-business campaigns do not book invoices or collections."

    /** Spend categories that are billed by a vendor / creator (Own QA-03 "C · vendor expense"). */
    val OWN_VENDOR_EXPENSE_CATEGORIES: Set<String> = setOf("Paid advertising", "Production", "Influencer", "Print", "Events")

    /** Capture modes a variant may open. Own never gets INVOICE / COLLECTION. */
    fun modes(variant: MarketingVariant): List<String> = when (variant) {
        MarketingVariant.CLIENT -> MarketingClientModes.ALL
        MarketingVariant.OWN -> MarketingClientModes.ALL.filterNot {
            it == MarketingClientModes.INVOICE || it == MarketingClientModes.COLLECTION
        }
    }

    /** Hub tile / pending code → capture mode for this variant (null = not a capture here). */
    fun captureMode(variant: MarketingVariant, code: String?): String? {
        val c = code?.trim()?.uppercase().orEmpty()
        if (variant.isOwn && isClientOnly(c)) return null
        return MarketingClientModes.forCode(c)?.takeIf { it in modes(variant) }
    }

    /** True for INVOICE / COLLECTION / SALE / REPRINT and their aliases. */
    fun isClientOnly(code: String?): Boolean {
        val c = code?.trim()?.uppercase().orEmpty()
        if (c in CLIENT_ONLY_ACTIONS) return true
        return MarketingClientModes.forCode(c) in setOf(MarketingClientModes.INVOICE, MarketingClientModes.COLLECTION)
    }

    /** Utility sheets per variant — Own has Hold + Transfer only (no Reprint). */
    fun utilities(variant: MarketingVariant): Set<String> = when (variant) {
        MarketingVariant.CLIENT -> setOf(MarketingClientUtilities.HOLD, MarketingClientUtilities.TRANSFER, MarketingClientUtilities.REPRINT)
        MarketingVariant.OWN -> setOf(MarketingClientUtilities.HOLD, MarketingClientUtilities.TRANSFER)
    }

    fun isUtility(variant: MarketingVariant, code: String?): Boolean =
        code?.trim()?.uppercase() in utilities(variant)

    /** Hub support tile / masters deep-link label → masters tab label (null = not a masters tile). */
    fun masterTabForTile(variant: MarketingVariant, code: String?): String? = when (variant) {
        MarketingVariant.CLIENT -> MarketingMasterCopy.tabForTile(code)
        MarketingVariant.OWN -> when (code?.trim()?.uppercase()) {
            "VENDORS_CREATORS", "PRINCIPALS", "CLIENTS_VENDORS" -> MarketingMasterCopy.OWN_TAB_VENDORS
            "VENDOR_RATES", "CATALOGUE", "SERVICES_RATE_CARD" -> MarketingMasterCopy.OWN_TAB_RATES
            "CHANNELS_TEAMS", "CHANNELS" -> MarketingMasterCopy.TAB_CHANNELS_TEAMS
            "INVITE_QR", "PEOPLE" -> MarketingMasterCopy.TAB_INVITE
            else -> null
        }
    }

    /**
     * Own QA-03: Activity is optional; Vendor is required only for a vendor-billed category
     * (Paid advertising, Production, Influencer, Print, Events). Client keeps both mandatory.
     */
    fun spendNeedsActivity(variant: MarketingVariant): Boolean = !variant.isOwn

    fun spendNeedsVendor(variant: MarketingVariant, category: String?): Boolean = when (variant) {
        MarketingVariant.CLIENT -> true
        MarketingVariant.OWN -> category?.trim() in OWN_VENDOR_EXPENSE_CATEGORIES
    }

    fun title(variant: MarketingVariant, catalogKey: String): String =
        if (variant.isOwn) MarketingOwnQuickAddCopy.title(catalogKey) else MarketingClientQuickAddCopy.title(catalogKey)

    fun why(variant: MarketingVariant, catalogKey: String): String =
        if (variant.isOwn) MarketingOwnQuickAddCopy.why(catalogKey) else MarketingClientQuickAddCopy.why(catalogKey)

    fun cta(variant: MarketingVariant, catalogKey: String, budgetVersion: Int? = null): String =
        if (variant.isOwn) MarketingOwnQuickAddCopy.cta(catalogKey, budgetVersion) else MarketingClientQuickAddCopy.cta(catalogKey, budgetVersion)

    fun moreDetails(variant: MarketingVariant): String =
        if (variant.isOwn) {
            "${MarketingOwnQuickAddCopy.MORE_DETAILS_LABEL} · ${MarketingOwnQuickAddCopy.MORE_DETAILS_HINT}"
        } else {
            "${MarketingClientQuickAddCopy.MORE_DETAILS_LABEL} · ${MarketingClientQuickAddCopy.MORE_DETAILS_HINT}"
        }

    fun stickyMeta(variant: MarketingVariant): String =
        if (variant.isOwn) MarketingOwnQuickAddCopy.STICKY_META else MarketingClientQuickAddCopy.STICKY_META

    fun accent(variant: MarketingVariant): Color =
        if (variant.isOwn) BusinessTokens.Colors.MARKETING_OWNAccent else BusinessTokens.Colors.MARKETINGAccent

    fun sheetTheme(variant: MarketingVariant): OperatingSheetTheme =
        if (variant.isOwn) OwnMarketingSheetTheme.sheet() else ClientMarketingSheetTheme.sheet()
}

/** Own Business magenta sheet chrome (Figma MKT-OWN-QA / MASTER / SHEET). */
object OwnMarketingSheetTheme {
    fun sheet(): OperatingSheetTheme = OperatingSheetTheme(
        accent = BusinessTokens.Colors.MARKETING_OWNAccent,
        accentSoft = BusinessTokens.Colors.MARKETING_OWNAccentSoftLink,
        canvas = BusinessTokens.Colors.MARKETING_OWNCanvas,
        surface = BusinessTokens.Colors.MARKETING_OWNSurface,
        inset = BusinessTokens.Colors.MARKETING_OWNInset,
        border = BusinessTokens.Colors.MARKETING_OWNAccent.copy(alpha = 0.28f),
        ink = Color.White,
        body = BusinessTokens.Colors.MARKETING_OWNHint,
        warning = Color(0xFFF59E0B),
        negative = Color(0xFFF87171),
        ownStickyChrome = true,
    )
}

/** Own Business Story chrome — indigo `#6366F1` (Figma MKTO-STORY `5:42383`–`5:43161`). */
object OwnMarketingStoryTheme {
    val Accent: Color = Color(0xFF6366F1)

    fun sheet(): OperatingSheetTheme = OperatingSheetTheme(
        accent = Accent,
        accentSoft = Color(0xFFA5B4FC),
        canvas = Color(0xFF0B0B1E),
        surface = Color(0xFF0B0B1E),
        inset = Color(0xFF1E1B4B),
        border = Accent.copy(alpha = 0.35f),
        ink = Color.White,
        body = Color(0xFFC7D2FE),
        warning = Color(0xFFF59E0B),
        negative = Color(0xFFF87171),
    )
}
