package com.example.momentra.ui.shell.business.shared

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import com.example.momentra.ui.shell.business.shared.OperatingMomentCatalog.UnitMasterEntry
import kotlin.math.pow

/**
 * International-standard Create SKU rules and per-moment palette tokens.
 * Pure logic so unit tests can cover conversion, dimension, and contrast
 * without a running composition.
 */
object CreateSkuRules {

    private val packagingCodes = setOf("PACK", "BOX", "CARTON", "DOZEN")
    private val packagingLabels = setOf("PACK", "BOX", "CARTON", "DOZEN", "DOZEN (12 PC)")

    private val conversionPattern = Regex("""^\d+(\.\d{1,4})?$""")

    fun normalizeUnit(unit: String): String =
        unit.trim().uppercase()
            .removePrefix("PIECE (")
            .removeSuffix(")")
            .replace(" (PC)", "")
            .replace("(PC)", "")
            .replace("(12 PC)", "")
            .replace(" (12 PC)", "")
            .trim()

    fun unitCode(unit: String): String {
        val raw = unit.trim()
        if (raw.isEmpty()) return ""
        OperatingMomentCatalog.unitMaster.firstOrNull {
            it.label.equals(raw, ignoreCase = true) || it.code.equals(raw, ignoreCase = true)
        }?.let { return it.code.uppercase() }
        val n = normalizeUnit(raw)
        return when (n) {
            "PC", "PIECE", "PCS" -> "PC"
            "SQ FT", "SQFT", "SQUARE FOOT (SQ FT)" -> "SQFT"
            "SQ M", "SQM", "SQUARE METRE (SQ M)" -> "SQM"
            "FOOT", "FT" -> "FT"
            "LITRE (L)", "L" -> "L"
            "MILLILITRE (ML)", "ML" -> "ML"
            else -> n
        }
    }

    fun needsPackConversion(unit: String): Boolean {
        val code = unitCode(unit)
        if (code in packagingCodes) return true
        val n = normalizeUnit(unit)
        return n in packagingCodes || n in packagingLabels
    }

    /** Auto-fill for a newly selected packaging unit; Dozen is 12 of the base unit. */
    fun defaultConversion(unit: String): String? =
        if (unitCode(unit) == "DOZEN") "12" else null

    /**
     * When the operator picks a unit, keep a typed conversion, otherwise
     * auto-fill Dozen → 12. Base units leave the stored value untouched
     * (it is not sent).
     */
    fun conversionAfterSelecting(unit: String, current: String): String {
        if (!needsPackConversion(unit)) return current
        val trimmed = current.trim()
        if (trimmed.isNotEmpty()) return current
        return defaultConversion(unit).orEmpty()
    }

    fun conversionIsValid(unit: String, conversion: String): Boolean {
        if (!needsPackConversion(unit)) return true
        val trimmed = conversion.trim()
        if (!conversionPattern.matches(trimmed)) return false
        return trimmed.toDoubleOrNull()?.let { it > 0.0 } == true
    }

    /** Blank on a base unit; otherwise the typed (or auto-filled) factor. */
    fun resolvedConversion(unit: String, conversion: String): String? {
        if (!needsPackConversion(unit)) return null
        val trimmed = conversion.trim()
        return trimmed.ifBlank { null }
    }

    fun canSave(name: String, unit: String, conversion: String): Boolean =
        name.isNotBlank() && conversionIsValid(unit, conversion)

    fun dimensionForCategory(category: String): String =
        when (category.trim().lowercase()) {
            "count" -> "count"
            "mass" -> "mass"
            "volume" -> "volume"
            "length" -> "length"
            "area" -> "area"
            else -> "count"
        }

    fun categoryForUnit(unit: String): String =
        OperatingMomentCatalog.unitMaster.firstOrNull {
            it.label.equals(unit, ignoreCase = true) || it.code.equals(unit, ignoreCase = true)
        }?.category ?: OperatingMomentCatalog.unitCategories.first()

    fun unitsForCategory(category: String): List<UnitMasterEntry> =
        OperatingMomentCatalog.unitsForCategory(category)

    /**
     * Dark ink `#1C1917` on bright amber / lime / gold; white on deep
     * emerald, orange, rose, teal, indigo and magenta.
     */
    fun onAccentArgb(accentArgb: Long): Long {
        val value = accentArgb and 0xFFFFFFFFL
        val r = ((value shr 16) and 0xFF) / 255.0
        val g = ((value shr 8) and 0xFF) / 255.0
        val b = (value and 0xFF) / 255.0
        fun lin(c: Double) = if (c <= 0.04045) c / 12.92 else ((c + 0.055) / 1.055).pow(2.4)
        val luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
        return if (luminance > 0.42) 0xFF1C1917 else 0xFFFFFFFF
    }

    fun onAccent(accent: Color): Color = Color(onAccentArgb(accent.toArgb().toLong() and 0xFFFFFFFFL))
}

/**
 * Canonical Create SKU palette per business-moment subtype.
 * The live form still paints from the sheet [OperatingSheetTheme] so chrome
 * stays in lock-step with the hub; this table is the source of truth for
 * tests and for the moment badge label.
 */
data class CreateSkuPaletteTokens(
    val subtype: String,
    val badge: String,
    val accent: Long,
    val accentSoft: Long,
    val canvas: Long,
    val surface: Long,
    val inset: Long,
    val border: Long,
    val ink: Long,
    val body: Long,
) {
    val accentColor: Color get() = Color(accent)
    val onAccent: Color get() = CreateSkuRules.onAccent(accentColor)
}

object CreateSkuPalette {

    val Trading = CreateSkuPaletteTokens(
        subtype = "TRADING_WHOLESALE",
        badge = "Trading",
        accent = 0xFF10B981,
        accentSoft = 0xFF34D399,
        canvas = 0xFF090D16,
        surface = 0xFF0F1623,
        inset = 0xFF05070B,
        border = 0xFF1E293B,
        ink = 0xFFFFFFFF,
        body = 0xFF94A3B8,
    )
    val Distribution = CreateSkuPaletteTokens(
        subtype = "DISTRIBUTION_DEALERSHIP",
        badge = "Distribution",
        accent = 0xFFEA580C,
        accentSoft = 0xFFFFB598,
        canvas = 0xFF13203A,
        surface = 0xFF13203A,
        inset = 0xFF24365A,
        border = 0xFF2A3D63,
        ink = 0xFFFFFFFF,
        body = 0xFF94A4B8,
    )
    val Retail = CreateSkuPaletteTokens(
        subtype = "RETAIL_STORE",
        badge = "Retail",
        accent = 0xFFF43F5E,
        accentSoft = 0xFFFB7185,
        canvas = 0xFF0B0A1F,
        surface = 0xFF1E293B,
        inset = 0xFF170D11,
        border = 0x66F43F5E,
        ink = 0xFFF8FAFC,
        body = 0xFF94A3B8,
    )
    val Restaurant = CreateSkuPaletteTokens(
        subtype = "RESTAURANT_FOOD",
        badge = "Restaurant",
        accent = 0xFFEA580C,
        accentSoft = 0xFFFCD34D,
        canvas = 0xFF1C1917,
        surface = 0xFF1C1917,
        inset = 0xFF44403C,
        border = 0x14FFFFFF,
        ink = 0xFFFAFAF9,
        body = 0xFFA8A29E,
    )
    val ConsumerService = CreateSkuPaletteTokens(
        subtype = "CONSUMER_SERVICE",
        badge = "Services",
        accent = 0xFF0D9488,
        accentSoft = 0xFF84CC16,
        canvas = 0xFF042F2E,
        surface = 0xFF134E4A,
        inset = 0xFF042F2E,
        border = 0xFF1E293B,
        ink = 0xFFF1F5F9,
        body = 0xFF94A3B8,
    )
    val Manufacturing = CreateSkuPaletteTokens(
        subtype = "STANDARD_PRODUCTION",
        badge = "Production",
        accent = 0xFFF59E0B,
        accentSoft = 0xFFFBBF24,
        canvas = 0xFF090D16,
        surface = 0xFF18181B,
        inset = 0xFF18181B,
        border = 0xFF3F3F46,
        ink = 0xFFFFFFFF,
        body = 0xFFA1A1AA,
    )
    val MadeToOrder = CreateSkuPaletteTokens(
        subtype = "MADE_TO_ORDER",
        badge = "Made-to-Order",
        accent = 0xFFFBBF24,
        accentSoft = 0xFFF59E0B,
        canvas = 0xFF090D16,
        surface = 0xFF18181B,
        inset = 0xFF18181B,
        border = 0xFF3F3F46,
        ink = 0xFFFFFFFF,
        body = 0xFFA1A1AA,
    )
    val ClientCampaign = CreateSkuPaletteTokens(
        subtype = "CLIENT_CAMPAIGN",
        badge = "Campaign",
        accent = 0xFF6366F1,
        accentSoft = 0xFF8B5CF6,
        canvas = 0xFF0F172A,
        surface = 0xFF1E1B4B,
        inset = 0xFF120F30,
        border = 0x476366F1,
        ink = 0xFFE0E7FF,
        body = 0xFFA5B4FC,
    )
    val OwnCampaign = CreateSkuPaletteTokens(
        subtype = "OWN_BUSINESS_CAMPAIGN",
        badge = "Own campaign",
        accent = 0xFFD946EF,
        accentSoft = 0xFFF59E0B,
        canvas = 0xFF0F172A,
        surface = 0xFF2A1030,
        inset = 0xFF18081C,
        border = 0x47D946EF,
        ink = 0xFFFAE8FF,
        body = 0xFFF0ABFC,
    )

    fun forSubtype(subtype: String?): CreateSkuPaletteTokens {
        return when (subtype?.trim()?.uppercase()) {
            "TRADING_WHOLESALE" -> Trading
            "DISTRIBUTION_DEALERSHIP" -> Distribution
            "RETAIL_STORE" -> Retail
            "RESTAURANT_FOOD" -> Restaurant
            "CONSUMER_SERVICE" -> ConsumerService
            "STANDARD_PRODUCTION" -> Manufacturing
            "MADE_TO_ORDER" -> MadeToOrder
            "CLIENT_CAMPAIGN" -> ClientCampaign
            "OWN_BUSINESS_CAMPAIGN" -> OwnCampaign
            else -> Trading
        }
    }

    fun badgeLabel(subtype: String?, subtypeLabel: String? = null): String {
        val labeled = subtypeLabel?.trim().orEmpty()
        if (labeled.isNotEmpty()) return labeled
        return forSubtype(subtype).badge
    }
}
