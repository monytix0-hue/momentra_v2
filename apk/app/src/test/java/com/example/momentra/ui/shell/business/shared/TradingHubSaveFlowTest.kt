package com.example.momentra.ui.shell.business.shared

import com.example.momentra.ui.shell.business.distribution.toDistribution
import com.example.momentra.ui.shell.business.mto.OperatingToastStyle
import com.example.momentra.ui.shell.business.trading.toTrading
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Trading hub save flow: QA overlays (`81:16461`, `71:17930`, `71:17922`, `71:17913`) + draft-scoped idempotency. */
class TradingHubSaveFlowTest {

    private fun draft(key: String?) = OperatingCaptureDraft(
        eventType = "SALE",
        title = "Sale",
        amount = "1200",
        note = null,
        channelName = null,
        counterpartyName = null,
        paymentStatus = "PAID",
        occurredAt = null,
        idempotencyKey = key,
    )

    @Test
    fun idempotencyKeyTravelsToTradingAndDistributionDrafts() {
        assertEquals("draft-key-1", draft("draft-key-1").toTrading().idempotencyKey)
        assertEquals("draft-key-1", draft("draft-key-1").toDistribution().idempotencyKey)
        assertNull(draft(null).toTrading().idempotencyKey)
    }

    @Test
    fun retriedSaveReusesTheSameKey() {
        val first = draft("k-42").toTrading()
        val retry = draft("k-42").toTrading()
        assertEquals(first.idempotencyKey, retry.idempotencyKey)
    }

    @Test
    fun validationFailureKeepsDraftAndBackToHubCloses() {
        val qa = OperatingQaController()
        qa.dirty = true
        qa.overlay = OperatingQaStates.stateForFailure("Supplier is required.")
        assertEquals(OperatingQaState.Validation, qa.overlay)
        qa.onSecondary() // Close → back to the draft
        assertNull(qa.overlay)
        assertTrue(qa.dirty)
        var closed = false
        qa.overlay = OperatingQaState.Validation
        qa.onPrimary { closed = true }
        assertTrue(closed)
        assertFalse(qa.dirty)
    }

    @Test
    fun forbiddenSaveShowsPermissionCard() {
        assertEquals(OperatingQaState.Permission, OperatingQaStates.stateForFailure("HTTP 403 Forbidden"))
    }

    @Test
    fun savingCannotBeDismissedButCanBackground() {
        val qa = OperatingQaController()
        qa.dirty = true
        qa.overlay = OperatingQaState.Saving
        var dismissed = false
        qa.requestDismiss { dismissed = true }
        assertFalse(dismissed)
        qa.onSecondary() // Wait
        assertEquals(OperatingQaState.Saving, qa.overlay)
        var closed = false
        qa.onPrimary { closed = true }
        assertTrue(closed)
        assertTrue(qa.backgrounded)
        assertNull(qa.overlay)
    }

    @Test
    fun dirtyDismissAsksThenDiscards() {
        val qa = OperatingQaController()
        qa.dirty = true
        var dismissed = false
        qa.requestDismiss { dismissed = true }
        assertEquals(OperatingQaState.Discard, qa.overlay)
        qa.onSecondary() // Keep editing
        assertFalse(dismissed)
        qa.requestDismiss { dismissed = true }
        qa.onPrimary { }
        assertTrue(dismissed)
    }

    @Test
    fun savedToastIsHubSavedStyle() {
        val toast = OperatingQaStates.savedToast()
        assertEquals("Saved · posted once", toast.title)
        assertEquals(OperatingToastStyle.HubSaved, toast.style)
    }
}
