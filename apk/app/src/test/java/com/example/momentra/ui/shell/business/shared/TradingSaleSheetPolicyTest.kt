package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class TradingSaleSheetPolicyTest {
    @Test
    fun saleLinkRowDropsOpenOrdersAndKeepsSkuAndBatch() {
        assertEquals(
            listOf("SKU browser", "Batch FEFO"),
            TradingSaleSheetPolicy.linksBelowItem(isTradingSale = true),
        )
        assertFalse(TradingSaleSheetPolicy.linksBelowItem(isTradingSale = true).contains("Open orders"))
        assertEquals("Open orders", TradingSaleSheetPolicy.OPEN_ORDERS_LABEL)
    }

    @Test
    fun otherSheetsKeepOpenOrdersInTheSharedLaunchRow() {
        assertEquals(
            listOf("SKU browser", "Batch FEFO", "Open orders"),
            TradingSaleSheetPolicy.linksBelowItem(isTradingSale = false),
        )
    }
}
