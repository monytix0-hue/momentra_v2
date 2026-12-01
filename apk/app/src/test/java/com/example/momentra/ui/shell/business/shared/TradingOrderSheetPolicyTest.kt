package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

class TradingOrderSheetPolicyTest {
    @Test
    fun modeChipsDropDeliveryAndKeepBothOrderSides() {
        assertEquals(listOf("Customer order", "Supplier order"), TradingOrderSheetPolicy.modeChips)
        assertFalse(TradingOrderSheetPolicy.modeChips.contains("Delivery"))
    }

    @Test
    fun orderPartyLabelsUseDealerAndPrincipalOnDistribution() {
        assertEquals("Dealer (M · sales order)", TradingOrderSheetPolicy.partyLabel(purchaseSide = false, distribution = true))
        assertEquals("Principal (M · purchase order)", TradingOrderSheetPolicy.partyLabel(purchaseSide = true, distribution = true))
        assertEquals("Customer (M · sales order)", TradingOrderSheetPolicy.partyLabel(purchaseSide = false, distribution = false))
        assertEquals("Supplier (M · purchase order)", TradingOrderSheetPolicy.partyLabel(purchaseSide = true, distribution = false))
    }

    @Test
    fun resolvedChipAndLabelFallBackFromDelivery() {
        assertEquals("Customer order", TradingOrderSheetPolicy.resolvedChip("Delivery"))
        assertEquals("Customer order", TradingOrderSheetPolicy.resolvedChip("delivery"))
        assertEquals("Customer order", TradingOrderSheetPolicy.resolvedChip(""))
        assertEquals("Customer order", TradingOrderSheetPolicy.resolvedChip("Sales order"))
        assertEquals("Supplier order", TradingOrderSheetPolicy.resolvedChip("Purchase order"))
        assertEquals("Supplier order", TradingOrderSheetPolicy.resolvedChip("Supplier order"))
        assertEquals("Sales order", TradingOrderSheetPolicy.resolvedOrderSideLabel("Delivery"))
        assertEquals("Sales order", TradingOrderSheetPolicy.resolvedOrderSideLabel("delivery"))
        assertEquals("Purchase order", TradingOrderSheetPolicy.resolvedOrderSideLabel("Purchase order"))
        assertEquals("Quotation", TradingOrderSheetPolicy.resolvedOrderSideLabel("Quotation"))
        assertEquals("Sales order", TradingOrderSheetPolicy.resolvedOrderSideLabel("Sales order"))
    }

    @Test
    fun commitmentPrefillIsQtyTimesUnitPrice() {
        assertEquals("21", TradingOrderSheetPolicy.commitmentPrefill("2", "10.50"))
        assertEquals("100", TradingOrderSheetPolicy.commitmentPrefill("", "100"))
        assertNull(TradingOrderSheetPolicy.commitmentPrefill("5", ""))
        assertNull(TradingOrderSheetPolicy.commitmentPrefill("", ""))
        assertEquals("35", TradingOrderSheetPolicy.commitmentPrefill("1", "10", listOf("25")))
        assertEquals("3000", TradingOrderSheetPolicy.commitmentPrefill("2,000", "1.5"))
        assertEquals("250", TradingOrderSheetPolicy.commitmentPrefill("2", "125"))
        assertEquals("300", TradingOrderSheetPolicy.commitmentPrefill("2", "125", listOf("50")))
    }

    @Test
    fun nextAmountKeepsATypedValueAndReplacesAnUntouchedPrefill() {
        assertEquals("21", TradingOrderSheetPolicy.nextAmount("", null, "21", touched = false))
        assertEquals("21", TradingOrderSheetPolicy.nextAmount("0.00", null, "21", touched = false))
        assertEquals("42", TradingOrderSheetPolicy.nextAmount("21", "21", "42", touched = false))
        assertNull(TradingOrderSheetPolicy.nextAmount("99", "21", "42", touched = true))
        assertEquals("42", TradingOrderSheetPolicy.nextAmount("21", "21", "42", touched = true))
        assertNull(
            TradingOrderSheetPolicy.nextAmount("275", "250", "300", touched = true),
        )
    }
}
