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
        assertTrue(actions.contains(BizQuickAddAction.RECORD_EXPENSE))
    }

    @Test
    fun saleAndExpenseExecutableWithGstRules() {
        assertTrue(BizQuickAddAction.RECORD_SALE.executable)
        assertTrue(BizQuickAddAction.RECORD_EXPENSE.executable)
        assertFalse(BusinessCommandEligibility.showGstFields(BizQuickAddAction.COLLECT_MONEY))
        assertFalse(BusinessCommandEligibility.showGstFields(BizQuickAddAction.RECORD_EXPENSE))
        assertTrue(BusinessCommandEligibility.showGstFields(BizQuickAddAction.RECORD_PURCHASE))
        assertTrue(BusinessCommandEligibility.showGstFields(BizQuickAddAction.RECORD_SALE))
        assertTrue(
            BusinessCommandEligibility.quickAddsFor("TRADING_DISTRIBUTION")
                .containsAll(listOf(BizQuickAddAction.RECORD_SALE, BizQuickAddAction.RECORD_EXPENSE)),
        )
    }

    @Test
    fun issueStockMapsToDispatchGoods() {
        assertTrue(BizQuickAddAction.ISSUE_STOCK.commandType == "DispatchGoods")
        assertTrue(BizQuickAddAction.TRANSFER_STOCK.commandType == "RequestStockTransfer")
    }
}
