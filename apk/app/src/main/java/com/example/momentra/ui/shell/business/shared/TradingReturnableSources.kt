package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.ui.shell.business.setup.BusinessSetupAmountFormatting
import java.math.BigDecimal

/**
 * Trading returnable-source filter (Customer return vs Supplier return).
 * Uses projection activity fields that already exist: eventType, orderSide,
 * status / orderStatus / approvalStatus, and quantity / amount / estimatedAmount.
 * When the API sends no remaining-return figure, a positive quantity or amount on a posted
 * SALE/PURCHASE is enough for the picker; the server enforces the return credit ceiling.
 */
object TradingReturnableSources {
    fun isCustomerReturn(direction: String): Boolean =
        !direction.trim().contains("Supplier", ignoreCase = true)

    fun isEligible(
        eventType: String,
        orderSide: String? = null,
        status: String? = null,
        orderStatus: String? = null,
        approvalStatus: String? = null,
        quantity: String? = null,
        amount: String? = null,
        estimatedAmount: String? = null,
        customerReturn: Boolean,
    ): Boolean {
        if (!isOpenDocument(status, orderStatus, approvalStatus)) return false
        if (!matchesDirection(eventType, orderSide, customerReturn)) return false
        return hasReturnableValue(quantity, amount, estimatedAmount)
    }

    fun isEligible(row: OperatingActivityDto, customerReturn: Boolean): Boolean =
        isEligible(
            eventType = row.eventType,
            orderSide = row.orderSide,
            status = row.status,
            orderStatus = row.orderStatus,
            approvalStatus = row.approvalStatus,
            quantity = row.quantity,
            amount = row.amount,
            estimatedAmount = row.estimatedAmount,
            customerReturn = customerReturn,
        )

    fun matchesDirection(eventType: String, orderSide: String?, customerReturn: Boolean): Boolean {
        val type = eventType.trim().uppercase()
        return if (customerReturn) type == "SALE" else type == "PURCHASE"
    }

    fun isOpenDocument(status: String?, orderStatus: String?, approvalStatus: String?): Boolean {
        if (status.equals("CANCELLED", true)) return false
        if (orderStatus.equals("CANCELLED", true)) return false
        if (approvalStatus.equals("REJECTED", true)) return false
        return true
    }

    fun hasReturnableValue(quantity: String?, amount: String?, estimatedAmount: String?): Boolean =
        listOf(quantity, amount, estimatedAmount).any { isPositiveAmount(it) }

    fun isPositiveAmount(raw: String?): Boolean {
        val plain = BusinessSetupAmountFormatting.plainAmount(raw?.trim().orEmpty())
        if (plain.isEmpty()) return false
        val value = plain.toBigDecimalOrNull() ?: return false
        return value > BigDecimal.ZERO
    }
}
