package com.example.momentra.ui.group

import com.example.momentra.data.repository.GroupMomentCard
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WeddingScreenCatalogTest {
    @Test
    fun catalogCoversWeddingHtmlSurfacesWizardAndQuickAdds() {
        assertEquals(5, WeddingScreenCatalog.surfaces.size)
        assertEquals(listOf("Pulse", "Moments", "Add", "Life", "Memory"), WeddingScreenCatalog.surfaces)
        assertEquals(5, WeddingScreenCatalog.setupSteps.size)
        assertEquals("Your wedding", WeddingScreenCatalog.setupSteps.first())
        assertEquals("Ready to celebrate", WeddingScreenCatalog.setupSteps.last())
        assertEquals(6, WeddingScreenCatalog.momentTiles.size)
        assertEquals(6, WeddingScreenCatalog.qaFamilies.size)
        assertEquals("Your people, your plans", WeddingScreenCatalog.emptyCopy)
        assertEquals("Choose another Group Moment", GroupMasterCatalog.chooseAnother)
        assertEquals("/j/", WeddingScreenCatalog.invitePathPrefix)
        assertFalse(WeddingScreenCatalog.invitePathPrefix.contains("/c/"))
        assertTrue(WeddingScreenCatalog.failClosed.containsKey("Live AI"))
        assertTrue(WeddingScreenCatalog.html.contains("Momentra_Group_Unified_V4_1.html"))
        val wedding = GroupMomentCard("w1", "Live wedding", "ACTIVE", "WEDDING", "SHARED_EXPERIENCE", 1)
        val trip = GroupMomentCard("t1", "Live trip", "ACTIVE", "TRIP", "SHARED_EXPERIENCE", 1)
        assertTrue(wedding.isWedding)
        assertFalse(wedding.isTrip)
        assertTrue(trip.isTrip)
        assertFalse(trip.isWedding)
    }
}
