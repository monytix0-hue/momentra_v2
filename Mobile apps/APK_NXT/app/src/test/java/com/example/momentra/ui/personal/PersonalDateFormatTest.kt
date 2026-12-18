package com.example.momentra.ui.personal

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PersonalDateFormatTest {
    @Test
    fun backendDatesStayIsoLocalAndOffset() {
        assertEquals("2026-12-17", personalIsoLocalDate("2026-12-17"))
        assertEquals("2026-12-17", personalIsoLocalDate("12/17/2026"))
        assertEquals("2026-12-17T00:00:00.000Z", personalOffsetDateTime("2026-12-17"))
        assertEquals("2026-12-17T00:00:00.000Z", personalOffsetDateTime("12/17/2026"))
        assertEquals("2026-12-17T09:30:00.000Z", personalOffsetDateTime("2026-12-17T09:30:00.000Z"))
        assertNull(personalIsoLocalDate(""))
        assertNull(personalOffsetDateTime("not-a-date"))
        assertEquals("2026-12-17T00:00:00.000Z", isoDate("2026-12-17"))
    }
}
