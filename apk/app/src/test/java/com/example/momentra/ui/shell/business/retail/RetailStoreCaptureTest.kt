package com.example.momentra.ui.shell.business.retail

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingActivityLineDto
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RetailStoreCaptureTest {

    @Test
    fun toRetailPreservesIdempotencyKey() {
        val key = "draft-key-rtl-001"
        val draft = OperatingCaptureDraft(
            eventType = "SALE",
            title = "Counter sale",
            amount = "250.00",
            note = null,
            channelName = "Counter",
            counterpartyName = null,
            paymentStatus = "PAID",
            occurredAt = null,
            idempotencyKey = key,
        )
        val retail = draft.toRetail()
        assertEquals(key, retail.idempotencyKey)
        assertEquals("SALE", retail.eventType)
        assertEquals("250.00", retail.amount)
    }

    @Test
    fun parkChargeVoidHelpersWriteBackendContract() {
        val park = RetailCapture.parkDraft(
            title = "Held cart",
            amount = "80.00",
            entryMode = "Itemized",
            lines = listOf(OperatingLineBody("Milk", "1", "pc", "80.00", tracked = true)),
            channelName = "Counter",
            idempotencyKey = "park-1",
        )
        assertEquals("HOLD", park.eventType)
        assertEquals("NONE", park.paymentStatus)
        assertEquals("HELD", park.contract?.holdStatus)
        assertEquals("PARKED", park.contract?.parkedBillStatus)
        assertEquals("ITEMIZED", park.contract?.entryMode)
        assertEquals("park-1", park.idempotencyKey)

        val charge = RetailCapture.chargeDraft(
            eventId = "evt-parked",
            paymentState = "PAY_LATER",
            channelName = "Counter",
            counterpartyName = "Asha",
            entryMode = "ITEMIZED",
            idempotencyKey = "charge-1",
        )
        assertEquals("evt-parked", charge.revisesEventId)
        assertEquals("CHARGED", charge.contract?.parkedBillStatus)
        assertEquals("RELEASED", charge.contract?.holdStatus)
        assertEquals("PAY_LATER", charge.contract?.paymentState)
        assertEquals("Asha", charge.counterpartyName)

        val voided = RetailCapture.voidDraft("evt-parked", "void-1")
        assertEquals("evt-parked", voided.revisesEventId)
        assertEquals("VOIDED", voided.contract?.parkedBillStatus)
        assertEquals("NONE", voided.paymentStatus)
    }

    @Test
    fun transferDraftPostsNullAmountAndReprintIsInvoiceOfPostedSale() {
        val transfer = RetailCapture.transferDraft(
            title = "Move rice",
            quantity = "4",
            unit = "kg",
            transferFromName = "Front",
            transferToName = "Back",
            idempotencyKey = "xfer-1",
        )
        assertEquals("TRANSFER", transfer.eventType)
        assertNull(transfer.amount)
        assertEquals("TRANSFER", transfer.contract?.stockAction)
        assertEquals("Front", transfer.contract?.transferFromName)
        assertEquals("Back", transfer.contract?.transferToName)
        assertEquals("INVOICE", RetailCapture.reprintKind())

        val parked = OperatingActivityDto(
            id = "p1",
            title = "Held",
            eventType = "SALE",
            occurredAt = "2026-11-26",
            holdStatus = "HELD",
            parkedBillStatus = "PARKED",
        )
        val voided = OperatingActivityDto(
            id = "v1",
            title = "Voided",
            eventType = "SALE",
            occurredAt = "2026-11-26",
            parkedBillStatus = "VOIDED",
        )
        val posted = OperatingActivityDto(
            id = "s1",
            title = "Posted sale",
            eventType = "SALE",
            occurredAt = "2026-11-26",
            parkedBillStatus = "CHARGED",
        )
        assertTrue(RetailCapture.isParkedActivity(parked))
        assertFalse(RetailCapture.isPostedSaleForReprint(parked))
        assertFalse(RetailCapture.isPostedSaleForReprint(voided))
        assertTrue(RetailCapture.isPostedSaleForReprint(posted))
        assertFalse(RetailCapture.isParkedActivity(posted))
    }

    @Test
    fun posTrackedItemizedVersusQuickAmountAndNamedCredit() {
        val sku = OperatingMasterDto(id = "sku-1", kind = "PRODUCT", name = "Milk", tracked = true)
        val trackedLine = OperatingLineBody("Milk", "1", "pc", "40.00", masterId = "sku-1")
        val itemized = RetailCapture.applyTracked(listOf(trackedLine), listOf(sku), itemized = true)
        assertEquals(true, itemized.single().tracked)

        val quickLines = RetailCapture.applyTracked(listOf(trackedLine.copy(tracked = true)), listOf(sku), itemized = false)
        assertNull(quickLines.single().tracked)

        val quickOk = RetailCapture.validatePos(
            RetailCapture.PosInput(
                entryMode = "Quick amount",
                amount = "150.00",
                paymentState = "RECEIVED",
                channelName = "Counter",
            ),
        )
        assertTrue(quickOk.isEmpty())

        val quickStock = RetailCapture.validatePos(
            RetailCapture.PosInput(
                entryMode = "Quick amount",
                amount = "150.00",
                lines = listOf(OperatingLineBody("Milk", tracked = true)),
                paymentState = "RECEIVED",
                channelName = "Counter",
            ),
        )
        assertTrue(quickStock.containsKey("lines"))

        val creditMissing = RetailCapture.validatePos(
            RetailCapture.PosInput(
                entryMode = "Itemized",
                lines = listOf(trackedLine),
                paymentState = "PAY_LATER",
                channelName = "Counter",
            ),
        )
        assertEquals(
            "Credit and unpaid balances need a named customer.",
            creditMissing[RetailCapture.FIELD_COUNTERPARTY],
        )

        val creditNamed = RetailCapture.validatePos(
            RetailCapture.PosInput(
                entryMode = "Itemized",
                lines = listOf(trackedLine),
                paymentState = "PAY_LATER",
                channelName = "Counter",
                counterpartyName = "Asha",
            ),
        )
        assertFalse(creditNamed.containsKey(RetailCapture.FIELD_COUNTERPARTY))
    }

    @Test
    fun harborMartViewAllTitlesAndP06GstToggle() {
        val expected = mapOf(
            "P01" to "Target & Budget",
            "P02" to "Finance",
            "P03" to "Payment Readiness",
            "P04" to "Needs Attention",
            "P05" to "Activity",
            "P06" to "GST Position",
            "M01" to "My Retail Business",
            "M02" to "People",
            "M03" to "Business Network",
            "M04" to "Open Commitments",
            "L01" to "Current Business",
            "L02" to "Sales & Orders",
            "L03" to "Money Moving",
            "L04" to "Operations / Stock",
            "ME01" to "Monthly Memory",
            "ME02" to "Money Memory",
            "ME03" to "People & Activity",
            "ME04" to "Patterns & Decisions",
        )
        assertEquals(18, expected.size)
        expected.forEach { (id, title) ->
            assertEquals(title, RetailCapture.title(id))
        }
        assertEquals("People", RetailCapture.title("M2"))
        assertEquals("Open Commitments", RetailCapture.title("M4"))
        assertEquals("Sales & Orders", RetailCapture.title("L2"))
        assertEquals("Operations / Stock", RetailCapture.title("stock"))
        assertEquals("People & Activity", RetailCapture.title("fulfilment"))
        assertEquals("People & Activity", RetailCapture.title("ME3"))
        assertFalse(RetailCapture.title("M03").contains("Dealers", ignoreCase = true))
        assertFalse(RetailCapture.title("L02").contains("Fulfilment", ignoreCase = true))
        assertFalse(RetailCapture.title("ME03").contains("Fulfilment", ignoreCase = true))

        assertTrue(RetailCapture.isHiddenGst("P06", "NO"))
        assertTrue(RetailCapture.isHiddenGst("GST", "NOT_SURE"))
        assertFalse(RetailCapture.isHiddenGst("P06", "YES"))
        assertEquals(17, RetailCapture.visibleWidgetIds("NO").size)
        assertEquals(18, RetailCapture.visibleWidgetIds("YES").size)
        assertFalse(RetailCapture.visibleWidgetIds("NO").contains("P06"))

        assertEquals("CONFIRMED", RetailCapture.orderStatusWire("Confirmed"))
        assertTrue(RetailCapture.salesOrderStatuses().contains("Confirmed"))
        assertTrue(RetailCapture.isPurchaseOrder("PURCHASE_ORDER", "Sales order"))
        assertEquals("PURCHASE", RetailCapture.orderSideWire("PURCHASE_ORDER", null))
    }

    @Test
    fun parkedRecallMapsActivityLines() {
        val row = OperatingActivityDto(
            id = "held-9",
            title = "Parked cart",
            eventType = "SALE",
            occurredAt = "2026-11-26T10:00:00Z",
            amount = "40.00",
            channelName = "Counter",
            counterpartyName = "Walk-in",
            holdStatus = "HELD",
            parkedBillStatus = "PARKED",
            entryMode = "ITEMIZED",
            lines = listOf(OperatingActivityLineDto("Milk", "1", "pc", "40.00", "sku-1", tracked = true)),
        )
        val recall = RetailCapture.recall(row)
        assertEquals("held-9", recall.eventId)
        assertEquals("ITEMIZED", recall.entryMode)
        assertEquals("Milk", recall.lines.single().itemName)
        assertEquals(true, recall.lines.single().tracked)
    }
}
