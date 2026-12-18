package com.example.momentra.ui.theme

import androidx.compose.ui.graphics.Color
import com.example.momentra.ui.shell.AppContext
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class UnifiedObsidianTokensTest {
    @Test
    fun approvedPersonalChromeTokens() {
        assertEquals(Color(0xFF101012), UnifiedObsidian.Canvas)
        assertEquals(Color(0xFF19191C), UnifiedObsidian.TopBar)
        assertEquals(Color(0xFF19191C), UnifiedObsidian.StatusBar)
        assertEquals(Color(0xFF19191C), UnifiedObsidian.BottomNav)
        assertEquals(Color(0xFF25252B), UnifiedObsidian.ContextSwitcher)
        assertEquals(Color(0xFF242428), UnifiedObsidian.Elevated)
        assertEquals(Color(0xFF242428), UnifiedObsidian.Control)
        assertEquals(Color(0xFF2C2C30), UnifiedObsidian.Raised)
        assertEquals(Color.White.copy(alpha = 0.10f), UnifiedObsidian.Border)
        assertEquals(Color(0xFF76D9FA), UnifiedObsidian.accent(AppContext.Personal))
        assertEquals(Color(0xFFBCA8FA), UnifiedObsidian.accent(AppContext.Group))
        assertEquals(Color(0xFF00DCA0), UnifiedObsidian.accent(AppContext.Business))
        assertEquals(Color(0xFFF5F5F7), UnifiedObsidian.TextPrimary)
        assertEquals(Color(0xFFA8ABB3), UnifiedObsidian.TextSecondary)
        assertTrue(UnifiedObsidian.appliesTo(AppContext.Personal))
        assertTrue(UnifiedObsidian.appliesTo(AppContext.Group))
        assertTrue(UnifiedObsidian.appliesTo(AppContext.Business))
    }
}
