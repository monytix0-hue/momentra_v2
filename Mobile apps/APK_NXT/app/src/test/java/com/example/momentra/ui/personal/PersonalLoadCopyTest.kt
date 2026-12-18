package com.example.momentra.ui.personal

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PersonalLoadCopyTest {
    @Test
    fun mapsRawHttpErrorsToFriendlyCopy() {
        assertEquals(
            "Bills could not load.",
            personalUserFacingError("bills HTTP 500"),
        )
        assertEquals(
            "You're offline. Pulse could not load.",
            personalUserFacingError("pulse offline"),
        )
        assertNull(personalUserFacingError(null))
    }

    @Test
    fun writeErrorsKeepBackendMessagesAndHideRawHttp() {
        assertEquals("Enter an account name", personalFriendlyHttpError("Enter an account name"))
        assertEquals(
            "Expense could not load.",
            personalFriendlyHttpError("Expense HTTP 500"),
        )
    }

    @Test
    fun unavailableMoneyUsesEmDash() {
        assertEquals("—", personalUnavailableMoney("Unavailable"))
        assertEquals("—", personalUnavailableMoney(null))
        assertEquals("0", personalUnavailableMoney("0"))
        assertEquals("6,000", personalUnavailableMoney("6,000"))
        assertEquals("0", personalUnavailableMoney("0"))
        assertEquals("—", personalUnavailableMoney("Unavailable"))
    }
}
