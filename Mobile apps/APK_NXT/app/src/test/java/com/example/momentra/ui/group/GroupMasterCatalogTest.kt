package com.example.momentra.ui.group

import com.example.momentra.data.repository.GroupMomentCard
import com.example.momentra.ui.shell.ShellDestination
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GroupMasterCatalogTest {
    @Test
    fun lastV16EmptySelectorCreateAndTaxonomyStayLive() {
        assertEquals("Better together.", GroupMasterCatalog.emptyCore(ShellDestination.Pulse).heading)
        assertEquals("Make something happen together.", GroupMasterCatalog.emptyCore(ShellDestination.Pulse).title)
        assertEquals("Create a trip, plan an event, live together or pursue a shared goal.", GroupMasterCatalog.emptyCore(ShellDestination.Pulse).copy)
        assertEquals("people", GroupMasterCatalog.emptyCore(ShellDestination.Pulse).art)
        assertEquals("Your Group Moments", GroupMasterCatalog.emptyCore(ShellDestination.Moments).heading)
        assertEquals("Quick Adds", GroupMasterCatalog.emptyCore(ShellDestination.Add).heading)
        assertEquals("Life together.", GroupMasterCatalog.emptyCore(ShellDestination.Life).heading)
        assertEquals("Shared memories", GroupMasterCatalog.emptyCore(ShellDestination.Memory).heading)
        assertEquals("Choose a group moment", GroupMasterCatalog.chooseMoment)
        assertEquals("Your group moments", GroupMasterCatalog.selectorTitle)
        assertEquals("＋ New group moment", GroupMasterCatalog.newMoment)
        assertEquals("＋ Create a Group Moment", GroupMasterCatalog.createMoment)
        assertEquals("Join with invite code / QR", GroupMasterCatalog.joinInvite)
        assertEquals("Open a Group Moment", GroupMasterCatalog.openMoment)
        assertEquals(listOf("Experience", "Living", "Pursuits", "Community"), GroupMasterCatalog.createFamilies.map { it.id })
        assertEquals(listOf("trip", "wedding", "experience", "office"), GroupMasterCatalog.experienceTypes.map { it.id })
        assertEquals("HOUSE_PARTY", GroupMasterCatalog.experienceTypes.first { it.id == "experience" }.typeCode)
        assertEquals("OFFICE_OUTING", GroupMasterCatalog.experienceTypes.first { it.id == "office" }.typeCode)
        assertEquals(listOf("FLATMATES", "FAMILY_HOUSEHOLD", "CO_LIVING", "SHARED_LIVING"), GroupMasterCatalog.livingTypes.map { it.typeCode })
        assertTrue(GroupMasterCatalog.pursuitTypes.any { it.typeCode == "GROUP_PURCHASE" })
        assertEquals(listOf("Shared Purchase", "Shared Goals"), GroupMasterCatalog.pursuitWorkspaces.map { it.title })
        assertEquals("Shared Pursuits", GroupMasterCatalog.typePickerTitle("Pursuits"))
        assertEquals("New community", GroupMasterCatalog.typePickerTitle("Community"))
        assertTrue(GroupMasterCatalog.communityTypes.all { it.typeCode == "COMMUNITY_COORDINATION" })
        assertEquals(listOf("What’s the occasion?", "Your people", "Make it happen"), GroupMasterCatalog.celebrationSteps)
        assertEquals(listOf("Your offsite", "Your people", "Your plan"), GroupMasterCatalog.offsiteSteps)
        assertEquals(listOf("Your home", "Your people", "Your plan"), GroupMasterCatalog.livingSteps)
        assertEquals(listOf("About", "Features", "People", "Review"), GroupMasterCatalog.communitySteps)
        assertEquals("Your people, your plans", GroupScreenCatalog.emptyCopy)
        val trip = GroupMomentCard("t1", "Live trip", "ACTIVE", "TRIP", "SHARED_EXPERIENCE", 1)
        val living = GroupMomentCard("l1", "Live household", "ACTIVE", "FLATMATES", "SHARED_LIVING", 2)
        val purchase = GroupMomentCard("p1", "Live purchase", "ACTIVE", "GROUP_PURCHASE", "SHARED_PURCHASE", 3)
        val community = GroupMomentCard("c1", "Live community", "ACTIVE", "COMMUNITY_COORDINATION", "COMMUNITY_COORDINATION", 4)
        assertEquals("Shared Experience", GroupMasterCatalog.selectorSection(trip))
        assertEquals("Shared Living", GroupMasterCatalog.selectorSection(living))
        assertEquals("Shared Pursuits", GroupMasterCatalog.selectorSection(purchase))
        assertEquals("Community", GroupMasterCatalog.selectorSection(community))
        assertEquals("flatmates", GroupMasterCatalog.familyTemplate(living))
        assertEquals("purchase", GroupMasterCatalog.familyTemplate(purchase))
        assertEquals("community", GroupMasterCatalog.familyTemplate(community))
        assertEquals("trip", GroupMasterCatalog.selectorArt("Shared Experience"))
        assertEquals("living", GroupMasterCatalog.selectorArt("Shared Living"))
        assertEquals("purchase", GroupMasterCatalog.selectorArt("Shared Pursuits"))
        assertEquals("people", GroupMasterCatalog.selectorArt("Community"))
        assertFalse(GroupMasterCatalog.html.contains("sample"))
        assertTrue(GroupMasterCatalog.chooseAnother.contains("Choose another Group Moment"))
    }
}
