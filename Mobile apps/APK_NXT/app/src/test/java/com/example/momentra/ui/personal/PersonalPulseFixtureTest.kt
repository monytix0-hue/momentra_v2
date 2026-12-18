package com.example.momentra.ui.personal

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PersonalPulseFixtureTest {
    @Test
    fun emptyPopulatedAndPartialStayDeterministic() {
        val empty = personalPulseFixtureSnapshot(PersonalPulseFixture.Empty)!!
        assertEquals("—", empty.spendLabel)
        assertEquals("—", empty.remainingLabel)
        assertEquals(0, empty.workoutMinutes)
        assertNull(empty.sleepMinutes)
        assertEquals("Nothing scheduled", empty.comingUpDate)
        assertTrue(empty.journeys.isEmpty())
        assertTrue(empty.cold)
        assertNull(empty.loadError)

        val populated = personalPulseFixtureSnapshot(PersonalPulseFixture.Populated)!!
        assertEquals("₹8,450", populated.remainingLabel)
        assertEquals(42, populated.workoutMinutes)
        assertEquals(440, populated.sleepMinutes)
        assertEquals("Dinner with friends", populated.comingUpTitle)
        assertEquals(1, populated.journeys.size)
        assertTrue(populated.todayActivity.isNotEmpty())
        assertNull(populated.loadError)

        val partial = personalPulseFixtureSnapshot(PersonalPulseFixture.Partial)!!
        assertEquals("0", partial.spendLabel)
        assertEquals("—", partial.remainingLabel)
        assertEquals("Bills could not load.", partial.loadError)
        assertEquals("0", personalUnavailableMoney(partial.spendLabel))
        assertEquals("—", personalUnavailableMoney(partial.remainingLabel))
    }

    @Test
    fun liveModeHasNoFixtureSnapshot() {
        assertNull(personalPulseFixtureSnapshot(PersonalPulseFixture.Live))
        assertEquals(PersonalPulseFixture.Populated, PersonalPulseFixture.fromId("populated"))
        assertEquals(PersonalPulseFixture.Live, PersonalPulseFixture.fromId(null))
    }
}
