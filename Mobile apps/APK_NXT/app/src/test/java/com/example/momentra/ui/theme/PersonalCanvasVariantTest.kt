package com.example.momentra.ui.theme

import androidx.compose.ui.graphics.Color
import org.junit.Assert.assertEquals
import org.junit.Test

class PersonalCanvasVariantTest {
    @Test
    fun tokensMatchApprovedSolidsAndDefaultObsidian() {
        assertEquals(Color(0xFF000000), PersonalContentCanvasTokens.PureBlack)
        assertEquals(Color(0xFF101012), PersonalContentCanvasTokens.Obsidian)
        assertEquals(Color(0xFF1C1C1E), PersonalContentCanvasTokens.Charcoal)
        assertEquals(PersonalCanvasVariant.Obsidian, PersonalCanvasVariant.Default)
        assertEquals(PersonalCanvasVariant.PureBlack, PersonalCanvasVariant.fromId("pure"))
        assertEquals(PersonalCanvasVariant.Charcoal, PersonalCanvasVariant.fromId("charcoal"))
        assertEquals(PersonalCanvasVariant.Obsidian, PersonalCanvasVariant.fromId(null))
    }
}
