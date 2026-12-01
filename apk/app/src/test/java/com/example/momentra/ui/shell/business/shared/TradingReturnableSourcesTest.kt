package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TradingReturnableSourcesTest {
    @Test
    fun customerReturnAllowsPostedSalesOnly() {
        assertTrue(TradingReturnableSources.isCustomerReturn("Customer return"))
        assertFalse(TradingReturnableSources.isCustomerReturn("Supplier return"))

        assertTrue(eligible(eventType = "SALE", customerReturn = true))
        assertFalse(eligible(eventType = "PURCHASE", customerReturn = true))
        assertFalse(eligible(eventType = "ORDER", orderSide = "SALES", customerReturn = true))
        assertFalse(eligible(eventType = "CUSTOMER_ORDER", orderSide = "SALES", customerReturn = true))
        assertFalse(eligible(eventType = "ORDER", orderSide = "PURCHASE", customerReturn = true))
    }

    @Test
    fun supplierReturnAllowsPostedPurchasesOnly() {
        assertTrue(eligible(eventType = "PURCHASE", customerReturn = false))
        assertFalse(eligible(eventType = "SALE", customerReturn = false))
        assertFalse(eligible(eventType = "ORDER", orderSide = "PURCHASE", customerReturn = false))
        assertFalse(eligible(eventType = "ORDER", orderSide = "SALES", customerReturn = false))
    }

    @Test
    fun cancelledRejectedAndZeroValueAreExcluded() {
        assertFalse(eligible(eventType = "SALE", status = "CANCELLED", customerReturn = true))
        assertFalse(eligible(eventType = "SALE", approvalStatus = "REJECTED", customerReturn = true))
        assertFalse(eligible(eventType = "SALE", quantity = "0", amount = "0", customerReturn = true))
        assertFalse(
            eligible(
                eventType = "SALE",
                quantity = null,
                amount = null,
                estimatedAmount = null,
                customerReturn = true,
            ),
        )
        assertTrue(eligible(eventType = "SALE", estimatedAmount = "1,200", customerReturn = true))
    }

    private fun eligible(
        eventType: String,
        orderSide: String? = null,
        status: String? = null,
        orderStatus: String? = null,
        approvalStatus: String? = null,
        quantity: String? = "1",
        amount: String? = "100",
        estimatedAmount: String? = null,
        customerReturn: Boolean,
    ): Boolean = TradingReturnableSources.isEligible(
        eventType = eventType,
        orderSide = orderSide,
        status = status,
        orderStatus = orderStatus,
        approvalStatus = approvalStatus,
        quantity = quantity,
        amount = amount,
        estimatedAmount = estimatedAmount,
        customerReturn = customerReturn,
    )
}