package com.example.momentra.ui.shell.business.shared

import com.example.momentra.ui.shell.business.setup.BusinessSetupAmountFormatting
import java.math.BigDecimal
import java.math.RoundingMode

/**
 * Trading Order / plan sheet (TRD-QA-11): Customer and Supplier order only.
 * Delivery is a separate Quick Add (SHIPMENT); leftover Delivery state falls back to Customer order.
 */
object TradingOrderSheetPolicy {
    val modeChips: List<String> = listOf("Customer order", "Supplier order")

    /** Chip shown for a stored side label. Delivery and unknown values become Customer order. */
    fun resolvedChip(label: String): String =
        if (label.startsWith("Purchase", ignoreCase = true) ||
            label.startsWith("Supplier", ignoreCase = true)
        ) {
            "Supplier order"
        } else {
            "Customer order"
        }

    /**
     * Wire / form label. Only remaps leftover "Delivery" to the Customer-order default
     * ("Sales order"). Quotation and Purchase labels are left alone.
     */
    fun resolvedOrderSideLabel(label: String): String =
        if (label.equals("Delivery", ignoreCase = true)) "Sales order" else label

    /** Sales-side party on itemized order capture; Distribution uses dealer / principal terminology. */
    fun partyLabel(purchaseSide: Boolean, distribution: Boolean): String = when {
        purchaseSide && distribution -> "Principal (M · purchase order)"
        purchaseSide -> "Supplier (M · purchase order)"
        distribution -> "Dealer (M · sales order)"
        else -> "Customer (M · sales order)"
    }

    /**
     * Qty × unit price, plus optional saved line totals, rounded to 4 fraction digits.
     * A blank qty with a unit price is treated as 1. Does not call money().
     */
    fun commitmentPrefill(
        quantity: String,
        unitPrice: String,
        extraLineTotals: List<String> = emptyList(),
    ): String? {
        var sum = BigDecimal.ZERO
        var any = false
        for (raw in extraLineTotals) {
            val v = BusinessSetupAmountFormatting.plainAmount(raw).toBigDecimalOrNull() ?: continue
            sum = sum.add(v)
            any = true
        }
        lineProduct(quantity, unitPrice)?.let {
            sum = sum.add(it)
            any = true
        }
        if (!any) return null
        return sum.setScale(4, RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()
    }

    fun lineProduct(quantity: String, unitPrice: String): BigDecimal? {
        val price = BusinessSetupAmountFormatting.plainAmount(unitPrice)
        if (price.isEmpty()) return null
        val qty = BusinessSetupAmountFormatting.plainAmount(quantity).ifEmpty { "1" }
        val q = qty.toBigDecimalOrNull() ?: return null
        val p = price.toBigDecimalOrNull() ?: return null
        if (q <= BigDecimal.ZERO) return null
        return q.multiply(p)
    }

    fun isBlankAmount(raw: String): Boolean {
        val p = BusinessSetupAmountFormatting.plainAmount(raw)
        if (p.isEmpty()) return true
        val d = p.toBigDecimalOrNull() ?: return false
        return d.compareTo(BigDecimal.ZERO) == 0
    }

    /** Prefill when the field is empty or still equal to the last computed value. A typed amount is kept. */
    fun nextAmount(
        current: String,
        previousPrefill: String?,
        newPrefill: String?,
        touched: Boolean,
    ): String? {
        if (newPrefill == null) return null
        if (!touched || isBlankAmount(current)) return newPrefill
        val cur = BusinessSetupAmountFormatting.plainAmount(current)
        val prev = BusinessSetupAmountFormatting.plainAmount(previousPrefill.orEmpty())
        return if (cur == prev) newPrefill else null
    }

    fun extraLineTotals(lines: List<com.example.momentra.data.api.OperatingLineBody>): List<String> =
        lines.mapNotNull { line ->
            lineProduct(line.quantity.orEmpty(), line.unitPrice.orEmpty())?.toPlainString()
        }
}
