package com.example.momentra.ui.business

import com.example.momentra.data.api.BizProductDto
import java.math.BigDecimal
import java.math.RoundingMode

/**
 * Counter-first Fast Sell basket (Retail V2.3 / V6.0).
 * Posts through RecordSale with itemized lines — does not invent SKUs or barcode scanners.
 */
data class RetailBasketLine(
    val productId: String,
    val productLabel: String,
    val skuCode: String,
    val uomId: String,
    val uomLabel: String,
    val unitPrice: BigDecimal,
    val quantity: BigDecimal,
) {
    val lineTotal: BigDecimal
        get() = unitPrice.multiply(quantity).setScale(2, RoundingMode.HALF_UP)
}

enum class RetailTenderMode(val label: String) {
    FULL("Paid now"),
    PARTIAL("Part paid"),
    LATER("Pay later"),
}

object RetailFastSellEngine {
    fun productUnitPrice(product: BizProductDto): BigDecimal? {
        val attrs = product.attributes ?: return null
        val raw = attrs["listPrice"] ?: attrs["unitPrice"] ?: attrs["price"] ?: return null
        return when (raw) {
            is Number -> BigDecimal.valueOf(raw.toDouble()).setScale(2, RoundingMode.HALF_UP)
            is String -> raw.toBigDecimalOrNull()?.setScale(2, RoundingMode.HALF_UP)
            else -> null
        }
    }

    fun upsertLine(
        basket: Map<String, RetailBasketLine>,
        product: BizProductDto,
        unitPrice: BigDecimal,
        deltaQty: BigDecimal = BigDecimal.ONE,
        uomLabel: String = "pcs",
    ): Map<String, RetailBasketLine> {
        if (product.productId.isBlank()) return basket
        val existing = basket[product.productId]
        val nextQty = (existing?.quantity ?: BigDecimal.ZERO).add(deltaQty)
        if (nextQty <= BigDecimal.ZERO) {
            return basket - product.productId
        }
        val line = RetailBasketLine(
            productId = product.productId,
            productLabel = product.displayName?.ifBlank { product.skuCode }.orEmpty().ifBlank { "Product" },
            skuCode = product.skuCode.orEmpty(),
            uomId = product.baseUomId.orEmpty(),
            uomLabel = uomLabel,
            unitPrice = unitPrice.setScale(2, RoundingMode.HALF_UP),
            quantity = nextQty.setScale(3, RoundingMode.HALF_UP).stripTrailingZeros(),
        )
        return basket + (product.productId to line)
    }

    fun setQuantity(
        basket: Map<String, RetailBasketLine>,
        productId: String,
        quantity: BigDecimal,
    ): Map<String, RetailBasketLine> {
        val existing = basket[productId] ?: return basket
        if (quantity <= BigDecimal.ZERO) return basket - productId
        return basket + (productId to existing.copy(quantity = quantity.setScale(3, RoundingMode.HALF_UP).stripTrailingZeros()))
    }

    fun basketTotal(basket: Map<String, RetailBasketLine>): BigDecimal =
        basket.values.fold(BigDecimal.ZERO) { acc, line -> acc.add(line.lineTotal) }
            .setScale(2, RoundingMode.HALF_UP)

    fun validateCheckout(
        basket: Map<String, RetailBasketLine>,
        partyId: String?,
        tender: RetailTenderMode,
        amountReceived: BigDecimal?,
        accountId: String?,
        walkInAllowed: Boolean,
    ): String? {
        if (basket.isEmpty()) return "Add at least one product."
        if (basket.values.any { it.unitPrice < BigDecimal.ZERO }) return "Unit price cannot be negative."
        val total = basketTotal(basket)
        if (total <= BigDecimal.ZERO) return "Sale total must be greater than zero."
        val needsParty = tender != RetailTenderMode.FULL || !walkInAllowed
        if (needsParty && partyId.isNullOrBlank()) return "Select a customer for credit or unpaid sales."
        if (partyId.isNullOrBlank() && !walkInAllowed) return "Select a customer."
        when (tender) {
            RetailTenderMode.FULL -> {
                if (accountId.isNullOrBlank()) return "Select the till or bank account receiving payment."
            }
            RetailTenderMode.PARTIAL -> {
                if (accountId.isNullOrBlank()) return "Select the account for the amount received."
                if (amountReceived == null || amountReceived <= BigDecimal.ZERO) {
                    return "Enter a positive amount received."
                }
                if (amountReceived >= total) return "Part paid must be less than the sale total."
            }
            RetailTenderMode.LATER -> Unit
        }
        return null
    }

    /**
     * V6: itemized/Fast Sell with handover should issue stock once.
     * Canonical SALE_ISSUE today requires order-linked DispatchGoods; Retail forbids new orders.
     * Until an approved sale-linked issue command ships, handover is recorded as intent only —
     * never invent AdjustStock/DispatchGoods side effects.
     */
    fun handoverNote(handedOver: Boolean, locationId: String?): String? {
        if (!handedOver) return "Handover deferred — stock unchanged until approved issue path."
        val loc = locationId?.takeIf { it.isNotBlank() }
        return if (loc != null) {
            "Handed over now · locationId=$loc · physical issue GATED (sale-linked SALE_ISSUE pending approval)."
        } else {
            "Handed over now · physical issue GATED (sale-linked SALE_ISSUE pending approval)."
        }
    }

    fun buildRecordSalePayload(
        basket: Map<String, RetailBasketLine>,
        partyId: String,
        currencyCode: String,
        tender: RetailTenderMode,
        amountReceived: BigDecimal?,
        accountId: String?,
        taxTreatment: BizTaxTreatment = BizTaxTreatment.NOT_RECORDED,
        taxAmount: BigDecimal? = null,
        notes: String? = null,
        handedOver: Boolean = true,
        locationId: String? = null,
    ): Map<String, Any?> {
        val lines = basket.values.sortedBy { it.productLabel.lowercase() }
        val total = basketTotal(basket)
        val first = lines.first()
        val handover = handoverNote(handedOver, locationId)
        val mergedNotes = listOfNotNull(notes?.trim()?.takeIf { it.isNotEmpty() }, handover)
            .joinToString(" · ")
            .ifBlank { null }
        return buildMap {
            put("partyId", partyId)
            put("amount", TradingQuickAddEngine.formatMoney(total))
            put("currencyCode", currencyCode.ifBlank { "INR" }.uppercase())
            put("taxTreatment", taxTreatment.apiCode)
            if (taxTreatment.requiresExplicitTaxAmount) {
                put("taxAmount", TradingQuickAddEngine.formatMoney(taxAmount ?: BigDecimal.ZERO))
            }
            put(
                "lines",
                lines.map { line ->
                    buildMap {
                        put("productId", line.productId)
                        put("productLabel", line.productLabel)
                        put("quantity", TradingQuickAddEngine.formatQty(line.quantity))
                        if (line.uomId.isNotBlank()) put("uomId", line.uomId)
                        if (line.uomLabel.isNotBlank()) put("uomLabel", line.uomLabel)
                        put("unitPrice", TradingQuickAddEngine.formatMoney(line.unitPrice))
                        put("lineTotal", TradingQuickAddEngine.formatMoney(line.lineTotal))
                    }
                },
            )
            put("productId", first.productId)
            put("quantity", TradingQuickAddEngine.formatQty(first.quantity))
            if (first.uomId.isNotBlank()) put("uomId", first.uomId)
            when (tender) {
                RetailTenderMode.FULL -> {
                    put("amountReceivedNow", TradingQuickAddEngine.formatMoney(total))
                    accountId?.let { put("settlementCompanyAccountId", it) }
                }
                RetailTenderMode.PARTIAL -> {
                    put("amountReceivedNow", TradingQuickAddEngine.formatMoney(amountReceived ?: BigDecimal.ZERO))
                    accountId?.let { put("settlementCompanyAccountId", it) }
                }
                RetailTenderMode.LATER -> Unit
            }
            if (!mergedNotes.isNullOrBlank()) put("notes", mergedNotes)
        }
    }
}
