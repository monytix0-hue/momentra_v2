package com.example.momentra.ui.global

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GlobalScreenCatalogTest {
    @Test
    fun catalogMatchesMasterGlobalCount() {
        assertEquals(68, GlobalScreenCatalog.screens.size)
        assertEquals(32, GlobalScreenCatalog.appStates.size)
        assertEquals(9, GlobalScreenCatalog.settingIds.size)
        assertTrue(GlobalScreenCatalog.byId("signin") != null)
        assertTrue(GlobalScreenCatalog.byId("state-deviceLock") != null)
        assertTrue(GlobalScreenCatalog.byId("settings-security") != null)
    }

    @Test
    fun categoriesCoverRequiredWorkstreams() {
        val cats = GlobalScreenCatalog.screens.map { it.category }.toSet()
        assertTrue(cats.contains("Authentication"))
        assertTrue(cats.contains("Onboarding"))
        assertTrue(cats.contains("App states"))
        assertTrue(cats.contains("Settings"))
        assertTrue(cats.contains("Feedback"))
    }
}
