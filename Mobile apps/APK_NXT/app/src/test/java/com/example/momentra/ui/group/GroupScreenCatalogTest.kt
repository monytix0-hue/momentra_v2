package com.example.momentra.ui.group

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GroupScreenCatalogTest {
    @Test
    fun catalogCoversTripHtmlSurfacesWizardAndQuickAdds() {
        assertEquals(5, GroupScreenCatalog.surfaces.size)
        assertEquals(listOf("Pulse", "Moments", "Add", "Life", "Memory"), GroupScreenCatalog.surfaces)
        assertEquals(5, GroupScreenCatalog.setupSteps.size)
        assertEquals("Your trip", GroupScreenCatalog.setupSteps.first())
        assertEquals("Ready to go!", GroupScreenCatalog.setupSteps.last())
        assertEquals(4, GroupScreenCatalog.qaFamilies.size)
        assertEquals(18, GroupScreenCatalog.qaActions.size)
        assertEquals("Your people, your plans", GroupScreenCatalog.emptyCopy)
        assertEquals("Better together.", GroupMasterCatalog.emptyCore(com.example.momentra.ui.shell.ShellDestination.Pulse).heading)
        assertEquals("Your group moments", GroupMasterCatalog.selectorTitle)
        assertEquals("/j/", GroupScreenCatalog.invitePathPrefix)
        assertTrue(GroupScreenCatalog.byId("PG-01") != null)
        assertTrue(GroupScreenCatalog.byId("QA-Expense") != null)
        assertTrue(GroupScreenCatalog.byId("WZ-setup") != null)
        assertFalse(GroupScreenCatalog.invitePathPrefix.contains("/c/"))
        assertTrue(GroupScreenCatalog.failClosed.containsKey("Live AI"))
        assertTrue(GroupScreenCatalog.entries.all { it.prototypeSource.contains("Momentra_Group_Unified_V3_9.html") })
        assertEquals(listOf("All", "Money", "Trip plans", "People & documents", "Updates & memories"), GroupScreenCatalog.momentsChips)
        assertEquals(listOf("Overview", "Money", "People", "Journey"), GroupScreenCatalog.lifeChips)
        assertTrue(GroupScreenCatalog.setupStyles.any { it.first == "Pilgrimage" })
        assertEquals(8, GroupScreenCatalog.pulseStrip.size)
        assertEquals(listOf("Food", "Travel", "Stay", "Shopping", "Events", "Home", "Other"), GroupScreenCatalog.categoryLabels)
        assertEquals("Breakfast", GroupScreenCatalog.defaultSubcategory("Food"))
        assertEquals("Lunch", GroupQaDraft("Expense").subcategory)
        assertEquals("FOOD", GroupScreenCatalog.categoryCode("Food"))
        assertEquals("TRIP_LUNCH", GroupScreenCatalog.subcategoryCode("Lunch"))
        assertEquals("STAY", GroupScreenCatalog.categoryCode("Stay"))
        assertEquals("EVENTS", GroupScreenCatalog.categoryCode("Events"))
        assertEquals("HOME", GroupScreenCatalog.categoryCode("Home"))
        assertEquals("Hotels", GroupScreenCatalog.defaultSubcategory("Stay"))
        assertEquals("ATTENDED", GroupScreenCatalog.attendanceCode("Present"))
        assertEquals("ABSENT", GroupScreenCatalog.attendanceCode("Absent"))
        assertEquals("EXPECTED", GroupScreenCatalog.attendanceCode("Maybe"))
        GroupScreenCatalog.qaActions.forEach { action ->
            assertTrue(GroupScreenCatalog.actionDescriptions.containsKey(action))
        }
    }
}
