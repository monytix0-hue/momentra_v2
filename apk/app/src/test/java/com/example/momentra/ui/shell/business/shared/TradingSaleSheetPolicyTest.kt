package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class TradingSaleSheetPolicyTest {
    @Test
    fun saleLinkRowDropsOpenOrdersAndKeepsSkuAndBatch() {
        val saleLinks = TradingSaleSheetPolicy.linksBelowItem(isTradingSale = true)
        assertEquals(listOf("SKU browser", "Batch FEFO"), saleLinks)
        assertFalse(saleLinks.contains(TradingSaleSheetPolicy.OPEN_ORDERS_LABEL))
        assertEquals("Open orders", TradingSaleSheetPolicy.OPEN_ORDERS_LABEL)
    }

    @Test
    fun otherSheetsKeepOpenOrdersInTheSharedLaunchRow() {
        val otherLinks = TradingSaleSheetPolicy.linksBelowItem(isTradingSale = false)
        assertEquals(
            listOf("SKU browser", "Batch FEFO", "Open orders"),
            otherLinks,
        )
        assertEquals(
            TradingSaleSheetPolicy.linksBelowItemDefault,
            otherLinks,
        )
    }
}
