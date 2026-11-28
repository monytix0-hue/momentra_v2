package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CreateSkuDesignTest {

    @Test
    fun dozenAutoFillsTwelveAndRequiresPositiveConversion() {
        assertTrue(CreateSkuRules.needsPackConversion("Dozen (12 pc)"))
        assertTrue(CreateSkuRules.needsPackConversion("DOZEN"))
        assertTrue(CreateSkuRules.needsPackConversion("carton"))
        assertTrue(CreateSkuRules.needsPackConversion("Pack"))
        assertFalse(CreateSkuRules.needsPackConversion("Piece (pc)"))
        assertFalse(CreateSkuRules.needsPackConversion("KG"))
        assertFalse(CreateSkuRules.needsPackConversion("Litre (L)"))

        assertEquals("12", CreateSkuRules.defaultConversion("DOZEN"))
        assertEquals("12", CreateSkuRules.defaultConversion("Dozen (12 pc)"))
        assertNull(CreateSkuRules.defaultConversion("Piece (pc)"))
        assertEquals("12", CreateSkuRules.conversionAfterSelecting("Dozen (12 pc)", ""))
        assertEquals("24", CreateSkuRules.conversionAfterSelecting("DOZEN", "24"))
        assertEquals("", CreateSkuRules.conversionAfterSelecting("Piece (pc)", ""))

        assertTrue(CreateSkuRules.conversionIsValid("Piece (pc)", ""))
        assertFalse(CreateSkuRules.conversionIsValid("Box", ""))
        assertFalse(CreateSkuRules.conversionIsValid("Box", "0"))
        assertFalse(CreateSkuRules.conversionIsValid("Box", "-2"))
        assertTrue(CreateSkuRules.conversionIsValid("Box", "12"))
        assertTrue(CreateSkuRules.conversionIsValid("Box", "1.5"))

        assertTrue(CreateSkuRules.canSave("Atta", "Piece (pc)", ""))
        assertFalse(CreateSkuRules.canSave("", "Piece (pc)", ""))
        assertFalse(CreateSkuRules.canSave("Atta", "Dozen (12 pc)", ""))
        assertTrue(CreateSkuRules.canSave("Atta", "Dozen (12 pc)", "12"))

        assertNull(CreateSkuRules.resolvedConversion("Piece (pc)", "12"))
        assertEquals("12", CreateSkuRules.resolvedConversion("DOZEN", "12"))
    }

    @Test
    fun dimensionFollowsUnitCategory() {
        assertEquals("count", CreateSkuRules.dimensionForCategory("Count"))
        assertEquals("mass", CreateSkuRules.dimensionForCategory("Mass"))
        assertEquals("volume", CreateSkuRules.dimensionForCategory("Volume"))
        assertEquals("length", CreateSkuRules.dimensionForCategory("Length"))
        assertEquals("area", CreateSkuRules.dimensionForCategory("Area"))
        assertEquals("Count", CreateSkuRules.categoryForUnit("Piece (pc)"))
        assertEquals("Mass", CreateSkuRules.categoryForUnit("KG"))
    }

    @Test
    fun draftMapsDimensionBarcodeAndTracked() {
        val body = OperatingMasterDraft(
            kind = "SKU",
            name = "Atta 10 kg",
            code = "ATT-10",
            unit = "Dozen (12 pc)",
            conversionToBase = "12",
            dimension = "count",
            barcode = "8901234567890",
            tracked = true,
            sellPrice = "240",
            mrp = "250",
        ).toCreateBody()
        assertEquals("SKU", body.kind)
        assertEquals("Atta 10 kg", body.name)
        assertEquals("ATT-10", body.code)
        assertEquals("Dozen (12 pc)", body.unit)
        assertEquals("12", body.conversionToBase)
        assertEquals("count", body.dimension)
        assertEquals("8901234567890", body.barcode)
        assertEquals(true, body.tracked)
        assertEquals("240", body.sellPrice)
        assertEquals("250", body.mrp)

        val update = OperatingMasterDraft(
            kind = "SKU",
            name = "Atta 10 kg",
            unit = "Kilogram (kg)",
            conversionToBase = "",
            dimension = "mass",
            barcode = "8901234567890",
            tracked = false,
        ).toUpdateBody(3)
        assertEquals("mass", update.dimension)
        assertEquals("8901234567890", update.barcode)
        assertEquals(false, update.tracked)
        assertEquals(3, update.expectedVersion)
        assertNull(update.conversionToBase)
    }

    @Test
    fun perMomentPaletteUsesCanonicalAccents() {
        assertEquals(0xFF10B981, CreateSkuPalette.forSubtype("TRADING_WHOLESALE").accent)
        assertEquals(0xFFEA580C, CreateSkuPalette.forSubtype("DISTRIBUTION_DEALERSHIP").accent)
        assertEquals(0xFFF43F5E, CreateSkuPalette.forSubtype("RETAIL_STORE").accent)
        assertEquals(0xFFEA580C, CreateSkuPalette.forSubtype("RESTAURANT_FOOD").accent)
        assertEquals(0xFF0D9488, CreateSkuPalette.forSubtype("CONSUMER_SERVICE").accent)
        assertEquals(0xFFF59E0B, CreateSkuPalette.forSubtype("STANDARD_PRODUCTION").accent)
        assertEquals(0xFFFBBF24, CreateSkuPalette.forSubtype("MADE_TO_ORDER").accent)
        assertEquals(0xFF6366F1, CreateSkuPalette.forSubtype("CLIENT_CAMPAIGN").accent)
        assertEquals(0xFFD946EF, CreateSkuPalette.forSubtype("OWN_BUSINESS_CAMPAIGN").accent)
        assertEquals("Trading", CreateSkuPalette.badgeLabel("TRADING_WHOLESALE"))
        assertEquals("Harbor Mart", CreateSkuPalette.badgeLabel("RETAIL_STORE", "Harbor Mart"))
        assertEquals(CreateSkuPalette.Trading.accent, CreateSkuPalette.forSubtype(null).accent)
    }

    @Test
    fun onAccentIsDarkOnBrightAmberAndLimeElseWhite() {
        assertEquals(0xFFFFFFFF, CreateSkuRules.onAccentArgb(0xFF10B981)) // emerald
        assertEquals(0xFFFFFFFF, CreateSkuRules.onAccentArgb(0xFFEA580C)) // orange
        assertEquals(0xFFFFFFFF, CreateSkuRules.onAccentArgb(0xFFF43F5E)) // rose
        assertEquals(0xFFFFFFFF, CreateSkuRules.onAccentArgb(0xFF0D9488)) // teal
        assertEquals(0xFFFFFFFF, CreateSkuRules.onAccentArgb(0xFF6366F1)) // indigo
        assertEquals(0xFFFFFFFF, CreateSkuRules.onAccentArgb(0xFFD946EF)) // magenta
        assertEquals(0xFF1C1917, CreateSkuRules.onAccentArgb(0xFFF59E0B)) // amber
        assertEquals(0xFF1C1917, CreateSkuRules.onAccentArgb(0xFFFBBF24)) // soft amber
        assertEquals(0xFF1C1917, CreateSkuRules.onAccentArgb(0xFF84CC16)) // lime
        assertEquals(0xFF1C1917, CreateSkuRules.onAccentArgb(0xFFFCD34D)) // gold
    }
}
