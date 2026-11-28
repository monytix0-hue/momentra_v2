package com.example.momentra.ui.shell.business.shared

import com.example.momentra.ui.shell.business.mto.MtoToastAction
import com.example.momentra.ui.shell.business.mto.OperatingToastStyle
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** DST-QA-STATE — `34:16855` toast + `81:16461` / `71:17930` / `71:17922` / `71:17913` cards. */
class OperatingQaStatesTest {

    @Test
    fun overlayCopyMatchesFigma() {
        val validation = OperatingQaStates.copy(OperatingQaState.Validation)
        assertEquals("Can't save yet", validation.title)
        assertEquals("Add the required fields, then try again.", validation.body)
        assertEquals("Close", validation.secondary)
        assertEquals("Back to hub", validation.primary)

        val saving = OperatingQaStates.copy(OperatingQaState.Saving)
        assertEquals("Saving…", saving.title)
        assertTrue(saving.body.contains("idempotency key"))
        assertTrue(saving.body.contains("retry will not duplicate the fact"))
        assertEquals("Wait", saving.secondary)

        val permission = OperatingQaStates.copy(OperatingQaState.Permission)
        assertEquals("Permission denied", permission.title)
        assertTrue(permission.body.contains("on this Moment"))
        assertFalse(permission.body.contains("campaign"))
        assertTrue(permission.body.endsWith("Nothing was saved."))

        val discard = OperatingQaStates.copy(OperatingQaState.Discard)
        assertEquals("Discard this entry?", discard.title)
        assertEquals("Keep editing", discard.secondary)
        assertEquals("Discard", discard.primary)
    }

    @Test
    fun savedToastOpensPulse() {
        val toast = OperatingQaStates.savedToast()
        assertEquals("Saved · posted once", toast.title)
        assertEquals("Pulse · Moments · Life · Memory updated", toast.body)
        assertEquals("View", toast.actionLabel)
        assertEquals(MtoToastAction.OpenPulse, toast.action)
        assertEquals(OperatingToastStyle.HubSaved, toast.style)
    }

    @Test
    fun failuresRouteToPermissionOrValidation() {
        assertEquals(OperatingQaState.Permission, OperatingQaStates.stateForFailure("HTTP 403 Forbidden"))
        assertEquals(OperatingQaState.Permission, OperatingQaStates.stateForFailure("Your role cannot record SALE"))
        assertEquals(OperatingQaState.Validation, OperatingQaStates.stateForFailure("UPI reference is required."))
        assertEquals(OperatingQaState.Validation, OperatingQaStates.stateForFailure(null))
    }

    @Test
    fun dirtyDismissAsksBeforeDiscarding() {
        val qa = OperatingQaController()
        var closed = 0
        qa.requestDismiss { closed++ }
        assertEquals(1, closed)

        qa.dirty = true
        qa.requestDismiss { closed++ }
        assertEquals(OperatingQaState.Discard, qa.overlay)
        assertEquals(1, closed)
        qa.onSecondary() // Keep editing
        assertNull(qa.overlay)
        assertEquals(1, closed)

        qa.requestDismiss { closed++ }
        qa.onPrimary { error("pending discard should run instead") }
        assertEquals(2, closed)
        assertFalse(qa.dirty)
        assertNull(qa.overlay)
    }

    @Test
    fun backToHubWhileSavingBackgroundsTheSave() {
        val qa = OperatingQaController()
        qa.dirty = true
        qa.overlay = OperatingQaState.Saving
        var closed = false
        qa.requestDismiss { closed = true } // swallowed while saving
        assertFalse(closed)
        qa.onSecondary() // Wait keeps the card up
        assertEquals(OperatingQaState.Saving, qa.overlay)
        qa.onPrimary { closed = true }
        assertTrue(closed)
        assertTrue(qa.backgrounded)
        assertNull(qa.overlay)
    }
}
