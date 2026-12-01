package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TradingQuickAddPolicyTest {

    @Test
    fun paymentMatrixVisibility() {
        fun f(pay: String) = TradingQuickAddPolicy.purchaseFields(false, pay, "AWAITING")
        assertEquals(
            TradingQuickAddPolicy.PurchaseFieldFlags(false, false, false, false, false),
            f("Paid"),
        )
        assertEquals(
            TradingQuickAddPolicy.PurchaseFieldFlags(true, true, false, false, false),
            f("Part paid"),
        )
        assertEquals(
            TradingQuickAddPolicy.PurchaseFieldFlags(false, true, false, false, false),
            f("Pay later"),
        )
    }

    @Test
    fun itemizedReceiptMatrix() {
        val fully = TradingQuickAddPolicy.purchaseFields(true, "Pay later", "Fully received")
        assertEquals(true, fully.showReceiptState)
        assertEquals(false, fully.showReceivedQty)
        assertEquals(false, fully.showReceiptDue)

        val partial = TradingQuickAddPolicy.purchaseFields(true, "Pay later", "Partially received")
        assertEquals(true, partial.showReceivedQty)
        assertEquals(true, partial.showReceiptDue)

        val later = TradingQuickAddPolicy.purchaseFields(true, "Pay later", "Receive later")
        assertEquals(false, later.showReceivedQty)
        assertEquals(true, later.showReceiptDue)
    }

    @Test
    fun normalizesWireAndLabels() {
        assertEquals("PAID", TradingQuickAddPolicy.normalizePaymentState("PAID"))
        assertEquals("PART_PAID", TradingQuickAddPolicy.normalizePaymentState("Part paid"))
        assertEquals("RECEIVED", TradingQuickAddPolicy.normalizeReceiptState("Fully received"))
        assertEquals("PART_RECEIVED", TradingQuickAddPolicy.normalizeReceiptState("Partially received"))
        assertEquals("AWAITING", TradingQuickAddPolicy.normalizeReceiptState("Receive later"))
    }

    @Test
    fun stripsInactivePartialAndGoodsFields() {
        val paid = TradingQuickAddPolicy.normalizePurchasePayload(
            itemized = true,
            paymentLabelOrWire = "Paid",
            receiptLabelOrWire = "Fully received",
            receivedAmount = "300",
            quantityReceived = "4",
            promisedAt = "2026-12-01",
        )
        assertNull(paid.receivedAmount)
        assertNull(paid.quantityReceived)
        assertNull(paid.promisedAt)

        val quick = TradingQuickAddPolicy.normalizePurchasePayload(
            itemized = false,
            paymentLabelOrWire = "Part paid",
            receiptLabelOrWire = "Fully received",
            receivedAmount = "100",
            quantityReceived = "2",
            promisedAt = "2026-12-01",
        )
        assertEquals("AWAITING", quick.receiptState)
        assertEquals("100", quick.receivedAmount)
        assertNull(quick.quantityReceived)
        assertNull(quick.promisedAt)
    }

    @Test
    fun settlementPrefillPrefersRemainingOnSourceChangeOrStaleSuggestion() {
        // Original 1,000 with 300 already settled → 700 open.
        assertEquals(
            "700",
            TradingQuickAddPolicy.settlementPrefill(
                sourceChanged = true,
                current = "",
                previousSuggestion = null,
                remaining = "700",
            ),
        )
        // Same-source refresh while the field still holds the prior suggestion → take new remaining.
        assertEquals(
            "650",
            TradingQuickAddPolicy.settlementPrefill(
                sourceChanged = false,
                current = "700",
                previousSuggestion = "700",
                remaining = "650",
            ),
        )
        assertEquals(
            "200",
            TradingQuickAddPolicy.settlementPrefill(
                sourceChanged = false,
                current = "200",
                previousSuggestion = "700",
                remaining = "650",
            ),
        )
        assertEquals(
            "450",
            TradingQuickAddPolicy.settlementPrefill(
                sourceChanged = true,
                current = "200",
                previousSuggestion = "700",
                remaining = "450",
            ),
        )
    }

    @Test
    fun clearingSettlementSourceClearsAmountAndParty() {
        val form = CaptureForm("", "", "pc", "PRODUCT", "Fully received", "")
        form.parentId = "inv-1"
        form.amount = "700"
        form.party = "Dealer"
        form.settlementAmountSuggestion = "700"
        form.clearTradingSettlementSource()
        assertEquals("", form.parentId)
        assertEquals("", form.amount)
        assertEquals("", form.party)
        assertNull(form.settlementAmountSuggestion)
    }

    @Test
    fun paidExpenseClearsPayeeAndDueFields() {
        val norm = TradingQuickAddPolicy.normalizeExpensePayload(
            paymentLabelOrWire = "Paid",
            counterparty = "Highway Fuels",
            receivedAmount = "500",
            dueAt = "2026-12-01",
        )
        assertEquals("PAID", norm.paymentState)
        assertEquals(null, norm.counterpartyName)
        assertEquals(null, norm.receivedAmount)
        assertEquals(null, norm.dueAt)
    }

    @Test
    fun payableExpenseKeepsPayee() {
        val norm = TradingQuickAddPolicy.normalizeExpensePayload(
            paymentLabelOrWire = "Pay later",
            counterparty = "City Courier",
            receivedAmount = null,
            dueAt = "2026-12-15",
        )
        assertEquals("City Courier", norm.counterpartyName)
        assertEquals("2026-12-15", norm.dueAt)
    }

    @Test
    fun paymentTimesReceiptCombinations() {
        val cases = listOf(
            Triple("Paid", "Fully received", false to false),
            Triple("Part paid", "Partially received", true to true),
            Triple("Pay later", "Receive later", false to true),
        )
        for ((pay, receipt, paidAndDue) in cases) {
            val flags = TradingQuickAddPolicy.purchaseFields(true, pay, receipt)
            assertEquals(paidAndDue.first, flags.showPaidNow)
            assertEquals(paidAndDue.second, flags.showReceiptDue)
        }
    }
}