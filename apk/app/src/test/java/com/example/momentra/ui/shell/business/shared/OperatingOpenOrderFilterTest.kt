package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OperatingOpenOrderFilterTest {
    @Test
    fun openOrdersAndSalesOrderExcludePurchaseSide() {
        assertTrue(openOrderMatchesPicker("SALES", OperatingLovKind.OPEN_ORDERS))
        assertTrue(openOrderMatchesPicker(null, OperatingLovKind.SALES_ORDER))
        assertFalse(openOrderMatchesPicker("PURCHASE", OperatingLovKind.OPEN_ORDERS))
        assertFalse(openOrderMatchesPicker("PURCHASE", OperatingLovKind.SALES_ORDER))
    }

    @Test
    fun purchaseOrderPickerKeepsPurchaseSideOnly() {
        assertTrue(openOrderMatchesPicker("PURCHASE", OperatingLovKind.PURCHASE_ORDER))
        assertFalse(openOrderMatchesPicker("SALES", OperatingLovKind.PURCHASE_ORDER))
        assertFalse(openOrderMatchesPicker(null, OperatingLovKind.PURCHASE_ORDER))
    }
}