package com.example.momentra.ui.shell.business.shared

/**
 * TRD-QA purchase matrix: payment × receipt field visibility and submit normalization.
 * Wire codes drive decisions; UI labels are normalized on the way in.
 */
object TradingQuickAddPolicy {

    data class PurchaseFieldFlags(
        val showPaidNow: Boolean,
        val showPaymentDue: Boolean,
        val showReceiptState: Boolean,
        val showReceivedQty: Boolean,
        val showReceiptDue: Boolean,
    )

    data class NormalizedPurchasePayload(
        val paymentState: String,
        val receiptState: String?,
        val receivedAmount: String?,
        val quantityReceived: String?,
        val promisedAt: String?,
    )

    data class NormalizedExpensePayload(
        val paymentState: String,
        val counterpartyName: String?,
        val receivedAmount: String?,
        val dueAt: String?,
    )

    fun normalizePaymentState(labelOrWire: String): String {
        val raw = labelOrWire.trim()
        if (raw.equals("PAID", ignoreCase = true) || raw.equals("Paid", ignoreCase = true)) return "PAID"
        if (raw.equals("PART_PAID", ignoreCase = true) || raw.contains("part", ignoreCase = true)) return "PART_PAID"
        return "PAY_LATER"
    }

    fun normalizeReceiptState(labelOrWire: String?): String? {
        val raw = labelOrWire?.trim().orEmpty()
        if (raw.isEmpty()) return null
        if (raw.equals("RECEIVED", ignoreCase = true)) return "RECEIVED"
        if (raw.equals("PART_RECEIVED", ignoreCase = true)) return "PART_RECEIVED"
        if (raw.equals("AWAITING", ignoreCase = true)) return "AWAITING"
        if (raw.contains("fully", ignoreCase = true) || raw.equals("Received now", ignoreCase = true)) return "RECEIVED"
        if (raw.contains("part", ignoreCase = true) || raw.contains("partial", ignoreCase = true)) return "PART_RECEIVED"
        if (raw.contains("later", ignoreCase = true) || raw.contains("await", ignoreCase = true)) return "AWAITING"
        return null
    }

    fun purchaseFields(itemized: Boolean, paymentState: String, receiptState: String): PurchaseFieldFlags {
        val pay = normalizePaymentState(paymentState)
        val receipt = normalizeReceiptState(receiptState) ?: "AWAITING"
        if (!itemized) {
            return PurchaseFieldFlags(
                showPaidNow = pay == "PART_PAID",
                showPaymentDue = pay != "PAID",
                showReceiptState = false,
                showReceivedQty = false,
                showReceiptDue = false,
            )
        }
        val pendingGoods = receipt == "PART_RECEIVED" || receipt == "AWAITING"
        return PurchaseFieldFlags(
            showPaidNow = pay == "PART_PAID",
            showPaymentDue = pay != "PAID",
            showReceiptState = true,
            showReceivedQty = receipt == "PART_RECEIVED",
            showReceiptDue = pendingGoods,
        )
    }

    /**
     * Settlement amount when the user picks or refreshes an open receivable/payable.
     * Callers clearing the source must also clear [amount] and [party] on the form.
     */
    fun settlementPrefill(
        sourceChanged: Boolean,
        current: String,
        previousSuggestion: String?,
        remaining: String,
    ): String {
        val cur = current.trim()
        val prev = previousSuggestion?.trim().orEmpty()
        return if (sourceChanged || cur.isEmpty() || cur == prev) remaining else current
    }

    fun normalizeExpensePayload(
        paymentLabelOrWire: String,
        counterparty: String?,
        receivedAmount: String?,
        dueAt: String?,
    ): NormalizedExpensePayload {
        val pay = normalizePaymentState(paymentLabelOrWire)
        fun blank(s: String?) = s?.trim()?.ifBlank { null }
        return NormalizedExpensePayload(
            paymentState = pay,
            counterpartyName = if (pay == "PAID") null else blank(counterparty),
            receivedAmount = if (pay == "PART_PAID") blank(receivedAmount) else null,
            dueAt = if (pay == "PAID") null else blank(dueAt),
        )
    }

    fun normalizePurchasePayload(
        itemized: Boolean,
        paymentLabelOrWire: String,
        receiptLabelOrWire: String?,
        receivedAmount: String?,
        quantityReceived: String?,
        promisedAt: String?,
    ): NormalizedPurchasePayload {
        val pay = normalizePaymentState(paymentLabelOrWire)
        val receipt = if (itemized) normalizeReceiptState(receiptLabelOrWire) else "AWAITING"
        val flags = purchaseFields(itemized, pay, receipt ?: "AWAITING")
        return NormalizedPurchasePayload(
            paymentState = pay,
            receiptState = if (itemized) receipt else "AWAITING",
            receivedAmount = if (flags.showPaidNow) receivedAmount?.trim()?.ifBlank { null } else null,
            quantityReceived = if (flags.showReceivedQty) quantityReceived?.trim()?.ifBlank { null } else null,
            promisedAt = if (flags.showReceiptDue) promisedAt?.trim()?.ifBlank { null } else null,
        )
    }
}