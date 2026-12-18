package com.example.momentra.ui.business

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BusinessCommandEligibilityTest {
    @Test
    fun retailExcludesOrders() {
        val actions = BusinessCommandEligibility.quickAddsFor("RETAIL_STORE")
        assertFalse(actions.contains(BizQuickAddAction.CUSTOMER_ORDER))
        assertFalse(actions.contains(BizQuickAddAction.SUPPLIER_ORDER))
        assertTrue(actions.contains(BizQuickAddAction.RECORD_PURCHASE))
    }

    @Test
    fun ownCampaignHidesClientCommercial() {
        val actions = BusinessCommandEligibility.quickAddsFor("OWN_BUSINESS_CAMPAIGN")
        assertFalse(actions.contains(BizQuickAddAction.RECORD_SALE))
        assertFalse(actions.contains(BizQuickAddAction.COLLECT_MONEY))
        assertTrue(actions.contains(BizQuickAddAction.PAY_SOMEONE))
        // Expense architecture-only — not executable Quick Add
        assertFalse(actions.contains(BizQuickAddAction.RECORD_EXPENSE))
    }

    @Test
    fun saleAndExpenseNotExecutable() {
        assertFalse(BizQuickAddAction.RECORD_SALE.executable)
        assertFalse(BizQuickAddAction.RECORD_EXPENSE.executable)
        assertFalse(BusinessCommandEligibility.showGstFields(BizQuickAddAction.COLLECT_MONEY))
        assertTrue(BusinessCommandEligibility.showGstFields(BizQuickAddAction.RECORD_PURCHASE))
    }

    @Test
    fun issueStockMapsToDispatchGoods() {
        assertTrue(BizQuickAddAction.ISSUE_STOCK.commandType == "DispatchGoods")
        assertTrue(BizQuickAddAction.TRANSFER_STOCK.commandType == "RequestStockTransfer")
    }
}
