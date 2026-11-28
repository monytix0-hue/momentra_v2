package com.example.momentra.ui.shell.business.service

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ConsumerServiceCaptureTest {

    @Test
    fun toServicePropagatesDraftScopedIdempotencyKey() {
        val key = "svc-draft-key-1"
        val draft = OperatingCaptureDraft(
            eventType = "SERVICE",
            title = "Finalize Charge",
            amount = "1500",
            note = null,
            channelName = null,
            counterpartyName = "Maya",
            paymentStatus = "RECEIVED",
            occurredAt = null,
            idempotencyKey = key,
        )
        val posted = draft.toService()
        assertEquals(key, posted.idempotencyKey)
        assertEquals("SERVICE", posted.eventType)
        assertEquals("Maya", posted.counterpartyName)
    }

    @Test
    fun bookingRequiresNamedClientAndIsEstimateOnly() {
        val missing = ConsumerCapture.validateBooking(ConsumerCapture.BookingInput(counterpartyName = null))
        assertEquals(ConsumerCapture.NAMED_CLIENT_REQUIRED, missing[ConsumerCapture.FIELD_COUNTERPARTY])
        assertNull(ConsumerCapture.bookingDraft(ConsumerCapture.BookingInput(counterpartyName = "  ")))

        val ok = ConsumerCapture.bookingDraft(
            ConsumerCapture.BookingInput(
                counterpartyName = "Maya",
                staffName = "Priya",
                staffMasterId = "staff-1",
                roomName = "Room 2",
                roomMasterId = "room-2",
                locationName = "Studio A",
                estimatedAmount = "2000",
                idempotencyKey = "book-1",
                occurredAt = "2026-11-28T10:00:00+05:30",
            ),
        )
        assertNotNull(ok)
        assertEquals("APPOINTMENT", ok!!.eventType)
        assertEquals("Maya", ok.counterpartyName)
        assertEquals("NONE", ok.paymentStatus)
        assertNull(ok.amount)
        assertEquals(ConsumerCapture.BOOKING_ESTIMATE_LABEL, ok.note)
        assertEquals("Priya", ok.contract?.staffName)
        assertEquals("staff-1", ok.contract?.staffMasterId)
        assertEquals("Room 2", ok.contract?.roomName)
        assertEquals("room-2", ok.contract?.roomMasterId)
        assertEquals("Studio A", ok.contract?.locationName)
        assertEquals("2000", ok.contract?.estimatedAmount)
        assertEquals("book-1", ok.idempotencyKey)
        assertNull(ok.contract?.stockAction)
    }

    @Test
    fun finalizeChargeWalkInAnonymousOnlyWhenReceived() {
        val walkInUnpaid = ConsumerCapture.validateCharge(
            ConsumerCapture.ChargeInput(
                entryMode = "Walk-in charge",
                amount = "800",
                paymentState = "PAY_LATER",
                counterpartyName = null,
            ),
        )
        assertTrue(walkInUnpaid.containsKey(ConsumerCapture.FIELD_COUNTERPARTY))
        assertEquals(ConsumerCapture.CREDIT_NEEDS_CLIENT, walkInUnpaid[ConsumerCapture.FIELD_COUNTERPARTY])

        val walkInPart = ConsumerCapture.validateCharge(
            ConsumerCapture.ChargeInput(
                entryMode = "Walk-in charge",
                amount = "800",
                paymentState = "Part collect",
                counterpartyName = null,
            ),
        )
        assertTrue(walkInPart.containsKey(ConsumerCapture.FIELD_COUNTERPARTY))

        val walkInCash = ConsumerCapture.chargeDraft(
            ConsumerCapture.ChargeInput(
                entryMode = "Walk-in charge",
                amount = "800",
                paymentState = "Collect now",
                counterpartyName = null,
                idempotencyKey = "chg-1",
            ),
        )
        assertNotNull(walkInCash)
        assertEquals("SERVICE", walkInCash!!.eventType)
        assertNull(walkInCash.counterpartyName)
        assertEquals("COLLECTED", walkInCash.paymentStatus)
        assertEquals("RECEIVED", walkInCash.contract?.paymentState)
        assertEquals("800", walkInCash.contract?.receivedAmount)
        assertEquals(ConsumerCapture.DEFAULT_CHANNEL, walkInCash.channelName)
        assertEquals("chg-1", walkInCash.idempotencyKey)
        assertNull(walkInCash.contract?.stockAction)

        val creditOk = ConsumerCapture.chargeDraft(
            ConsumerCapture.ChargeInput(
                entryMode = "From booking",
                amount = "1500",
                paymentState = "Pay later",
                counterpartyName = "Maya",
                parentEventId = "appt-1",
                advanceApplied = true,
            ),
        )
        assertNotNull(creditOk)
        assertEquals("Maya", creditOk!!.counterpartyName)
        assertEquals("PENDING", creditOk.paymentStatus)
        assertEquals("PAY_LATER", creditOk.contract?.paymentState)
        assertNull(creditOk.contract?.receivedAmount)
        assertEquals(true, creditOk.contract?.advanceApplied)
        assertEquals("appt-1", creditOk.parentEventId)

        val itemizedEmpty = ConsumerCapture.validateCharge(
            ConsumerCapture.ChargeInput(
                entryMode = "Itemized",
                amount = null,
                lines = emptyList(),
                paymentState = "RECEIVED",
                counterpartyName = "Maya",
            ),
        )
        assertTrue(itemizedEmpty.containsKey(ConsumerCapture.FIELD_LINES))

        val itemized = ConsumerCapture.chargeDraft(
            ConsumerCapture.ChargeInput(
                entryMode = "Itemized",
                amount = null,
                lines = listOf(OperatingLineBody(itemName = "Cut", quantity = "1", unitPrice = "800")),
                paymentState = "RECEIVED",
                counterpartyName = "Maya",
            ),
        )
        assertNotNull(itemized)
        assertEquals(1, itemized!!.lines?.size)
        assertNull(itemized.contract?.stockAction)
    }

    @Test
    fun holdConfirmReleaseAndStaffRoomTransferAndReprint() {
        assertNull(ConsumerCapture.holdDraft(ConsumerCapture.HoldInput(action = "HOLD", idempotencyKey = "h1")))
        val hold = ConsumerCapture.holdDraft(
            ConsumerCapture.HoldInput(action = "HOLD", idempotencyKey = "h1", occurredAt = "2026-11-28T10:00:00+05:30"),
        )
        assertNotNull(hold)
        assertEquals("HOLD", hold!!.eventType)
        assertEquals("HELD", hold.contract?.holdStatus)
        assertEquals("NONE", hold.paymentStatus)
        assertNull(hold.amount)
        assertEquals("h1", hold.idempotencyKey)

        val confirmMissingClient = ConsumerCapture.validateHold(
            ConsumerCapture.HoldInput(action = "CONFIRM", revisesEventId = "hold-1"),
        )
        assertEquals(ConsumerCapture.NAMED_CLIENT_REQUIRED, confirmMissingClient[ConsumerCapture.FIELD_COUNTERPARTY])

        val confirm = ConsumerCapture.holdDraft(
            ConsumerCapture.HoldInput(
                action = "CONFIRM",
                counterpartyName = "Maya",
                revisesEventId = "hold-1",
                idempotencyKey = "h2",
                parent = OperatingActivityDto(
                    id = "hold-1",
                    eventType = "APPOINTMENT",
                    holdStatus = "HELD",
                    occurredAt = "2026-11-28T04:30:00.000Z",
                    version = 2,
                ),
            ),
        )
        assertNotNull(confirm)
        assertEquals("APPOINTMENT", confirm!!.eventType)
        assertEquals("CONFIRM", confirm.contract?.appointmentAction)
        assertEquals("RELEASED", confirm.contract?.holdStatus)
        assertEquals("Maya", confirm.counterpartyName)
        assertEquals("hold-1", confirm.revisesEventId)

        val release = ConsumerCapture.holdDraft(
            ConsumerCapture.HoldInput(action = "RELEASE", revisesEventId = "hold-1"),
        )
        assertNotNull(release)
        assertEquals("RELEASE", release!!.contract?.appointmentAction)
        assertEquals("RELEASED", release.contract?.holdStatus)

        val open = OperatingActivityDto(id = "appt-9", eventType = "APPOINTMENT", status = "BOOKED")
        val held = OperatingActivityDto(id = "hold-9", eventType = "APPOINTMENT", holdStatus = "HELD")
        val noTarget = ConsumerCapture.validateTransfer(ConsumerCapture.TransferInput(parentEventId = null, staffName = "Priya"))
        assertTrue(noTarget.containsKey(ConsumerCapture.FIELD_PARENT))
        val heldTransfer = ConsumerCapture.validateTransfer(
            ConsumerCapture.TransferInput(parentEventId = held.id, parent = held, staffName = "Priya"),
        )
        assertTrue(heldTransfer[ConsumerCapture.FIELD_HOLD_STATUS].orEmpty().contains("Confirm this held slot"))
        val noStaffRoom = ConsumerCapture.validateTransfer(
            ConsumerCapture.TransferInput(parentEventId = open.id, parent = open),
        )
        assertTrue(noStaffRoom.containsKey(ConsumerCapture.FIELD_STAFF_NAME))

        val transfer = ConsumerCapture.transferDraft(
            ConsumerCapture.TransferInput(
                parentEventId = open.id,
                parent = open,
                staffName = "Priya",
                staffMasterId = "staff-1",
                roomName = "Room 2",
                roomMasterId = "room-2",
                idempotencyKey = "t1",
            ),
        )
        assertNotNull(transfer)
        assertEquals("TRANSFER", transfer!!.eventType)
        assertEquals("STAFF_ROOM", transfer.contract?.updateType)
        assertEquals("appt-9", transfer.parentEventId)
        assertEquals("Priya", transfer.contract?.staffName)
        assertEquals("staff-1", transfer.contract?.staffMasterId)
        assertEquals("Room 2", transfer.contract?.roomName)
        assertNull(transfer.contract?.stockAction)
        assertNull(transfer.amount)
        assertEquals("NONE", transfer.paymentStatus)
        assertEquals("t1", transfer.idempotencyKey)

        val overlap = ConsumerCapture.overlapFieldErrors()
        assertEquals(ConsumerCapture.STAFF_OVERLAP, overlap[ConsumerCapture.FIELD_STAFF_NAME])
        assertEquals(ConsumerCapture.STAFF_OVERLAP, overlap[ConsumerCapture.FIELD_STAFF_MASTER])
        assertEquals(ConsumerCapture.FIELD_STAFF_NAME, ConsumerCapture.fieldForServerMessage(ConsumerCapture.STAFF_OVERLAP))
        assertEquals(ConsumerCapture.FIELD_COUNTERPARTY, ConsumerCapture.fieldForServerMessage(ConsumerCapture.NAMED_CLIENT_REQUIRED))
        assertEquals(ConsumerCapture.FIELD_HOLD_STATUS, ConsumerCapture.fieldForServerMessage(ConsumerCapture.HELD_NO_DEPOSIT))
        assertEquals(ConsumerCapture.FIELD_PAYMENT_STATE, ConsumerCapture.fieldForServerMessage(ConsumerCapture.WALK_IN_RECEIVED_ONLY))

        assertEquals("INVOICE", ConsumerCapture.reprintKind())
        val reprint = OperatingDocumentDto(documentNumber = "INV-104", reprint = true)
        assertTrue(ConsumerCapture.isValidInvoiceReprint(reprint))
        assertFalse(ConsumerCapture.isValidInvoiceReprint(OperatingDocumentDto(documentNumber = "INV-104", reprint = false)))
        assertFalse(ConsumerCapture.isValidInvoiceReprint(OperatingDocumentDto(documentNumber = "", reprint = true)))

        val depositAppt = OperatingActivityDto(id = "appt-1", eventType = "APPOINTMENT", status = "BOOKED")
        assertTrue(ConsumerCapture.canTakeDeposit(depositAppt))
        assertFalse(ConsumerCapture.canTakeDeposit(held))
        assertTrue(ConsumerCapture.canTakeDeposit(OperatingActivityDto(id = "svc-1", eventType = "SERVICE")))
    }

    @Test
    fun brightCareTitlesAndP06GstToggle() {
        val expected = mapOf(
            "P01" to "Target & Budget",
            "P02" to "Finance",
            "P03" to "Payment Readiness",
            "P04" to "Needs Attention",
            "P05" to "Activity",
            "P06" to "GST Position",
            "M01" to "My Services Business",
            "M02" to "People",
            "M03" to "Business Network",
            "M04" to "Open Commitments",
            "L01" to "Current Studio",
            "L02" to "Bookings & Charges",
            "L03" to "Money Moving",
            "L04" to "Operations",
            "ME01" to "Monthly Memory",
            "ME02" to "Money Memory",
            "ME03" to "People & Activity",
            "ME04" to "Patterns & Decisions",
        )
        assertEquals(18, ConsumerCapture.ALL_WIDGET_IDS.size)
        expected.forEach { (id, title) ->
            assertEquals(title, ConsumerCapture.title(id))
        }
        assertEquals("My Services Business", ConsumerCapture.title("M1"))
        assertEquals("People", ConsumerCapture.title("M2"))
        assertEquals("Business Network", ConsumerCapture.title("network"))
        assertEquals("Current Studio", ConsumerCapture.title("L1"))
        assertEquals("Bookings & Charges", ConsumerCapture.title("L2"))
        assertEquals("Operations", ConsumerCapture.title("L4"))
        assertEquals("People & Activity", ConsumerCapture.title("fulfilment"))
        assertEquals("Patterns & Decisions", ConsumerCapture.title("ME4"))
        assertFalse(ConsumerCapture.title("M01") == "People & Network")
        assertFalse(ConsumerCapture.title("L01") == "Current Business")
        assertFalse(ConsumerCapture.title("L02") == "Clients & Channels")

        assertTrue(ConsumerCapture.isHiddenGst("P06", "NO"))
        assertTrue(ConsumerCapture.isHiddenGst("GST", "OFF"))
        assertFalse(ConsumerCapture.isHiddenGst("P06", "YES"))
        assertEquals(17, ConsumerCapture.visibleWidgetIds("NO").size)
        assertFalse(ConsumerCapture.visibleWidgetIds("NO").contains("P06"))
        assertEquals(18, ConsumerCapture.visibleWidgetIds("YES").size)
        assertEquals("svc-v3", ConsumerCapture.WATERMARK_PREFIX)
        assertEquals("consumer", ConsumerCapture.STORY_MODE)
        assertEquals("Net sales", ConsumerCapture.SHARE_LABEL)
    }
}
