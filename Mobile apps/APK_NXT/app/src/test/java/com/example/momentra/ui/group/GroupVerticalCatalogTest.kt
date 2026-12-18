package com.example.momentra.ui.group

import com.example.momentra.data.repository.GroupMomentCard
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GroupVerticalCatalogTest {
    @Test
    fun sharedKitCopyRolesAndFailClosedStayLive() {
        assertEquals("Pulse · Moments · Add · Life · Memory", GroupVerticalCatalog.surfaces)
        assertEquals("Life", GroupVerticalCatalog.lifeTab)
        assertEquals(listOf("Owner", "Moderator", "Member", "Viewer", "Guest"), GroupRoles.labels)
        assertEquals(listOf("People", "Guests", "Privileges", "Member details"), GroupRoles.peopleSteps)
        assertEquals("People & permissions", GroupRoles.peopleTitle)
        assertEquals("Owner", GroupRoles.displayLabel("ORGANIZER"))
        assertEquals("Owner", GroupRoles.displayLabel("Organizer"))
        assertEquals("Moderator", GroupRoles.displayLabel("CO_ORGANIZER"))
        assertEquals("Moderator", GroupRoles.displayLabel("Co-organizer"))
        assertEquals("Member", GroupRoles.displayLabel("RESIDENT"))
        assertEquals("Viewer", GroupRoles.displayLabel("OBSERVER"))
        assertEquals("Guest", GroupRoles.displayLabel("PARTICIPANT", isGuest = true))
        assertEquals("Guest", GroupRoles.displayLabel("Guest"))
        assertEquals("ORGANIZER", GroupRoles.storedCode("Owner"))
        assertEquals("OBSERVER", GroupRoles.storedCode("Viewer"))
        assertEquals("Treasurer", GroupRoles.dutyLabel("TREASURER"))
        assertTrue(GroupVerticalCatalog.liveMaps.contains("Saved venues stay on this moment."))
        assertTrue(GroupVerticalCatalog.guestPortal.contains("/j/{code}"))
        assertEquals("Money is recorded, never transferred.", GroupVerticalCatalog.payments)
        assertEquals(listOf("Breakdown", "Balances", "Members"), GroupVerticalCatalog.moneyCircle)
        assertEquals(listOf("Money", "Plan together", "People", "Shared memories"), GroupVerticalCatalog.sharedQa)

        val community = GroupVerticalCatalog.adapter(card("COMMUNITY_COORDINATION"))
        assertEquals("community", community.family)
        assertEquals("My communities", community.collectionTitle)
        assertEquals(listOf("Current", "Upcoming", "Attendance", "Overview"), community.lifeChips)
        assertTrue(community.recordKinds.contains("activities"))
        assertTrue(community.failClosed.containsKey("Pending money"))

        val living = GroupVerticalCatalog.adapter(card("FLATMATES"))
        assertEquals("living", living.family)
        assertEquals("Flatmates", living.heading)
        assertTrue(living.recordKinds.contains("chores"))
        assertEquals("living", GroupVerticalCatalog.adapter(card("FAMILY_HOUSEHOLD")).family)
        assertEquals("living", GroupVerticalCatalog.adapter(card("CO_LIVING")).family)
        assertEquals("living", GroupVerticalCatalog.adapter(card("SHARED_LIVING")).family)

        val purchase = GroupVerticalCatalog.adapter(card("GROUP_PURCHASE"))
        assertEquals("purchase", purchase.family)
        assertTrue(purchase.agreementOwnerOnly)
        val goals = GroupVerticalCatalog.adapter(card("SHARED_GOAL"))
        assertEquals("goals", goals.family)
        assertTrue(goals.recordKinds.contains("milestones"))

        val celebration = GroupVerticalCatalog.adapter(card("HOUSE_PARTY"))
        assertEquals("celebration", celebration.family)
        assertTrue(celebration.recordKinds.contains("guests"))
        val offsite = GroupVerticalCatalog.adapter(card("OFFICE_OUTING"))
        assertEquals("offsite", offsite.family)
        assertTrue(offsite.recordKinds.contains("sessions"))
        assertEquals("activities", GroupVerticalCatalog.recordKind("Activity"))
        assertFalse(GroupVerticalCatalog.usesGroupRecord("Expense"))
    }

    private fun card(type: String) = GroupMomentCard("id", "Moment", "ACTIVE", type, "", 1)
}
