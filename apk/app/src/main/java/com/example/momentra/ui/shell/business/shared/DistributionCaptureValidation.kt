package com.example.momentra.ui.shell.business.shared

import java.math.BigDecimal

/**
 * DST-QA inline validation (`34:16767`, `81:16461`). Mirrors the backend trading contract so the
 * sheet blocks a doomed POST, paints the field red, and the sticky reads
 * "N fields need attention · draft kept". iOS twin: `DistributionCaptureValidation.swift`.
 */
object DistributionCaptureValidation {

    data class Input(
        val mode: String,
        val amount: String = "",
        val party: String = "",
        val paymentChoice: String = "",
        val receivedAmount: String = "",
        val parentId: String = "",
        val hasOpenSource: Boolean = true,
        val method: String = "",
        val reference: String = "",
        val item: String = "",
        val quantity: String = "",
        val stockAction: String = "",
        val stockReason: String = "",
        val expenseCategory: String = "",
        val returnReason: String = "",
        /** ORDER: buyer/channel, party for PURCHASE orders. */
        val channel: String = "",
        val orderStatus: String = "",
    )

    /** field key → message. Keys: amount, party, received, source, reference, item, quantity, reason, category. */
    fun validate(input: Input): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val amount = DistributionQuickAddCopy.parse(input.amount)
        fun needAmount(label: String = "Amount must be positive.") {
            if (amount == null || amount <= BigDecimal.ZERO) errors["amount"] = label
        }
        fun parseQuantity(qty: String): BigDecimal? = DistributionQuickAddCopy.parse(qty)
        when (input.mode.uppercase()) {
            "SALE" -> {
                needAmount()
                val choice = input.paymentChoice.ifBlank { "Received" }
                if (!choice.equals("Received", true) && input.party.isBlank()) {
                    errors["party"] = DistributionQuickAddCopy.SALE_CUSTOMER_REQUIRED
                }
                if (choice.equals("Part paid", true)) {
                    val received = DistributionQuickAddCopy.parse(input.receivedAmount)
                    if (received == null || received <= BigDecimal.ZERO) {
                        errors["received"] = "Enter the amount received now."
                    } else if (amount != null && received >= amount) {
                        errors["received"] = "Received must be less than the total."
                    }
                }
            }
            "PURCHASE" -> {
                needAmount()
                if (input.party.isBlank()) errors["party"] = "Supplier is required."
            }
            "COLLECTION", "PAYMENT" -> {
                needAmount()
                if (!input.hasOpenSource || input.parentId.isBlank()) {
                    errors["source"] = "Choose the open record this settles."
                }
                if (DistributionQuickAddCopy.referenceRequired(input.method) && input.reference.isBlank()) {
                    errors["reference"] = DistributionQuickAddCopy.referenceMissing(input.method)
                }
            }
            "SPEND" -> {
                needAmount()
                if (input.expenseCategory.isBlank()) errors["category"] = "Expense type is required."
                if (!input.paymentChoice.ifBlank { "Paid" }.equals("Paid", true) && input.party.isBlank()) {
                    errors["party"] = "Payee is required when a balance remains."
                }
                if (DistributionQuickAddCopy.referenceRequired(input.method) && input.reference.isBlank()) {
                    errors["reference"] = DistributionQuickAddCopy.referenceMissing(input.method)
                }
            }
            "STOCK" -> {
                if (input.item.isBlank()) errors["item"] = "Item / SKU is required."
                val qty = DistributionQuickAddCopy.parse(input.quantity)
                val set = input.stockAction.startsWith("Set", true)
                if (qty == null || qty < BigDecimal.ZERO || (!set && qty.signum() == 0)) {
                    errors["quantity"] = "Quantity is required."
                }
                if (input.stockReason.isBlank()) errors["reason"] = "Stock reason is required."
            }
            "RETURN" -> {
                if (!input.hasOpenSource || input.parentId.isBlank()) errors["source"] = "Choose the source sale or purchase."
                needAmount("Credit amount is required.")
                if (input.returnReason.isBlank()) errors["reason"] = "Return reason is required."
            }
            "BUDGET", "TARGET" -> needAmount()
            "ORDER" -> {
                if (input.channel.isBlank() && input.party.isBlank()) {
                    errors["channel"] = "Buyer / channel is required."
                }
                if (input.orderStatus.isNotBlank() && !listOf("PLACED", "PREPARING", "READY", "COMPLETED", "CANCELLED", "ACCEPTED", "FULFILLED", "SERVED", "DELIVERED", "CANCELED").contains(input.orderStatus.uppercase())) {
                    errors["orderStatus"] = "Choose an order status."
                }
            }
            "SHIPMENT", "DELIVERY" -> {
                val qty = parseQuantity(input.quantity)
                if (qty == null || qty <= BigDecimal.ZERO) {
                    errors["quantity"] = "Quantity is required."
                }
                if (input.orderStatus.isNotBlank() && !listOf("PLACED", "IN_TRANSIT", "DELIVERED", "CANCELLED", "DISPATCHED", "FULFILLED", "RETURNED").contains(input.orderStatus.uppercase())) {
                    errors["shipmentStatus"] = "Choose a shipment status."
                }
            }
        }
        return errors
    }
}
