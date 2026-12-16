package com.example.momentra.ui.global

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GlobalScreenCatalogTest {
    @Test
    fun catalogMatchesV11Count() {
        assertEquals(152, GlobalScreenCatalog.screens.size)
        assertEquals(32, GlobalScreenCatalog.appStates.size)
        assertEquals(9, GlobalScreenCatalog.settingIds.size)
        assertEquals(11, GlobalScreenCatalog.templates.size)
        assertTrue(GlobalScreenCatalog.byId("signin") != null)
        assertTrue(GlobalScreenCatalog.byId("state-deviceLock") != null)
        assertTrue(GlobalScreenCatalog.byId("settings-security") != null)
        assertTrue(GlobalScreenCatalog.byId("noGroups") != null)
        assertTrue(GlobalScreenCatalog.byId("trip-Pulse") != null)
        assertTrue(GlobalScreenCatalog.byId("empty-expenses") != null)
        assertTrue(GlobalScreenCatalog.byId("master-index") == null)
    }

    @Test
    fun categoriesCoverRequiredWorkstreams() {
        val cats = GlobalScreenCatalog.screens.map { it.category }.toSet()
        assertTrue(cats.contains("Authentication"))
        assertTrue(cats.contains("Onboarding"))
        assertTrue(cats.contains("App states"))
        assertTrue(cats.contains("Settings"))
        assertTrue(cats.contains("Feedback"))
        assertTrue(cats.contains("Group · Empty"))
        assertTrue(cats.contains("Group · Invitations"))
        assertTrue(cats.contains("Group · Record states"))
        assertEquals(55, GlobalScreenCatalog.screens.count { it.view == "groupEmpty" })
        assertEquals(18, GlobalScreenCatalog.screens.count { it.view == "recordEmpty" })
    }

    @Test
    fun groupNavOnlyOnWorkspaceSurfaces() {
        GlobalScreenCatalog.screens.forEach { entry ->
            val show = GlobalScreenCatalog.showsGroupNav(entry)
            val expected = entry.view == "noGroups" || entry.view == "groupEmpty" || entry.view == "recordEmpty"
            assertEquals(entry.screenId, expected, show)
            if (entry.category == "Authentication" || entry.category == "Onboarding" || entry.view == "settings") {
                assertFalse(show)
            }
        }
    }
}
