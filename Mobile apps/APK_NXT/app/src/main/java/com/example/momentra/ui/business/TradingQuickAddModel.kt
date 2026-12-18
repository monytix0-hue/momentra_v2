package com.example.momentra.ui.business

import com.google.gson.JsonElement
import com.google.gson.JsonObject
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.util.UUID

/**
 * Progressive-disclosure entry mode for Sell something (RecordSale) and Buy something (RecordPurchase).
 * Matches V5 frames 481:1742/1810 and 481:1928/1996.
 */
enum class BizSalePurchaseMode(val label: String, val subtitle: String) {
    ITEMIZED("Add products", "Items & quantities"),
    QUICK_AMOUNT("Quick amount", "Just the value"),
}

/**
 * Operational tax treatment options aligned to backend schemas.ts.
 * Client NEVER invents GST percentage rates.
 */
enum class BizTaxTreatment(val apiCode: String, val label: String) {
    NOT_RECORDED("NOT_RECORDED", "Not recorded"),
    NOT_APPLICABLE("NOT_APPLICABLE", "Not applicable"),
    TAX_INCLUDED("TAX_INCLUDED", "Tax included"),
    TAX_EXTRA("TAX_EXTRA", "Tax extra"),
    ;

    val requiresExplicitTaxAmount: Boolean
        get() = this == TAX_INCLUDED || this == TAX_EXTRA
}

/**
 * Sale immediate receipt mode (RecordSale amountReceivedNow).
 */
enum class BizSaleReceiptMode(val label: String) {
    NOT_YET("Not yet"),
    PARTLY("Partly"),
    ALL("All of it"),
}

/**
 * Backend acquisition modes for RecordPurchase (AMD-INT-001).
 */
enum class BizPurchaseMode(val apiCode: String, val label: String, val subtitle: String) {
    DIRECT_ACQUIRE("DIRECT_ACQUIRE", "Direct acquire", "Goods arrived now — posts inventory + payable"),
    PENDING_RECEIPT("PENDING_RECEIPT", "Pending receipt", "Invoice before goods — posts IBR + payable"),
    MATCH_GRNI("MATCH_GRNI", "Match GRNI", "Link supplier invoice to an existing GRNI receipt"),
}

/**
 * Expense payment path for RecordExpense.
 */
enum class BizExpensePaymentMode(val label: String) {
    PAID_NOW("Paid now (Cash / Bank)"),
    PAYABLE("Unpaid / Payable"),
}

/**
 * Last three Trading hub actions under "Keep business moving" (V5 frame 481:1592).
 * - CHANGE_PLAN and SHARE_UPDATE have NO backend /v1/biz commands → gated chrome only (Save disabled).
 * - REVIEW_REQUESTS deep-links into live GET /v1/biz/companies/:id/approval-queue read UI + ApproveRequest/RejectRequest.
 */
enum class BizTradingHubUtilityAction(
    val title: String,
    val subtitle: String,
    val hasLiveBackend: Boolean,
    val gatedReason: String?,
) {
    CHANGE_PLAN(
        title = "Change a plan",
        subtitle = "Targets and budgets",
        hasLiveBackend = false,
        gatedReason = "No /v1/biz command exists yet for sales targets or spend budgets. Save is disabled until the server planning contract ships.",
    ),
    SHARE_UPDATE(
        title = "Share an update",
        subtitle = "Keep everyone informed",
        hasLiveBackend = false,
        gatedReason = "No /v1/biz command exists yet for posting business updates or team announcements. Save is disabled until the server activity feed contract ships.",
    ),
    REVIEW_REQUESTS(
        title = "Review requests",
        subtitle = "Approvals & reimbursements",
        hasLiveBackend = true,
        gatedReason = null,
    ),
}

/**
 * Single itemized basket line for Sale, Purchase, Customer Order, or Supplier Order.
 */
data class BizQuickAddLineDraft(
    val id: String = UUID.randomUUID().toString(),
    val productId: String = "",
    val productLabel: String = "",
    val skuCode: String = "",
    val uomId: String = "",
    val uomLabel: String = "",
    val quantity: String = "1",
    val unitPrice: String = "",
    val discountAmount: String = "",
)

/**
 * Explicit obligation allocation line for CollectMoney / PaySomeone.
 */
data class BizObligationAllocationDraft(
    val obligationId: String,
    val label: String,
    val outstandingAmount: String,
    val allocatedAmount: String,
)

/**
 * NON-AUTHORITATIVE draft preview displayed in the sticky footer before server save.
 * Must always be clearly labeled non-authoritative until server confirms.
 */
data class BizDraftPreviewSummary(
    val productSubtotal: String?,
    val taxPreview: String?,
    val estimatedTotal: String?,
    val validLineCount: Int,
    val authoritative: Boolean = false,
)

/**
 * Authoritative server-confirmed summary extracted from /v1/biz/commands response.
 */
data class BizServerConfirmedSummary(
    val commandType: String,
    val headlineAmount: String?,
    val currencyCode: String,
    val rows: List<Pair<String, String>>,
    val createdOrderLineIds: List<String> = emptyList(),
    val createdMovementId: String? = null,
)

/**
 * Full mutable draft state preserved across validation/network failures so the user
 * never loses entered lines or idempotency key on retry.
 */
data class BizQuickAddFormDraft(
    val currencyCode: String = "INR",
    val salePurchaseMode: BizSalePurchaseMode = BizSalePurchaseMode.ITEMIZED,
    val purchaseMode: BizPurchaseMode = BizPurchaseMode.DIRECT_ACQUIRE,
    val quickAmount: String = "",
    val partyId: String? = null,
    val partyLabel: String? = null,
    val lines: List<BizQuickAddLineDraft> = emptyList(),
    val taxTreatment: BizTaxTreatment = BizTaxTreatment.NOT_RECORDED,
    val taxAmount: String = "",
    val saleReceiptMode: BizSaleReceiptMode = BizSaleReceiptMode.NOT_YET,
    val amountReceivedNow: String = "",
    val accountId: String? = null,
    val accountLabel: String? = null,
    val accountCode: String = "CASH",
    val locationId: String? = null,
    val locationLabel: String? = null,
    val destinationLocationId: String? = null,
    val destinationLocationLabel: String? = null,
    val destinationMomentId: String? = null,
    val destinationMomentLabel: String? = null,
    val expensePaymentMode: BizExpensePaymentMode = BizExpensePaymentMode.PAID_NOW,
    val expenseCategoryCode: String = "TRANSPORT",
    val expenseSubcategoryCode: String = "",
    val expenseDescription: String = "",
    val obligations: List<BizObligationAllocationDraft> = emptyList(),
    val confirmExcessToAdvance: Boolean = false,
    val paymentMethod: String = "CASH",
    // Physical / fulfilment / return / GRNI reference IDs
    val orderLineId: String = "",
    val sourceMovementId: String = "",
    val recognitionId: String = "",
    val invoiceDocumentId: String = "",
    val invoiceLineId: String = "",
    val pendingRecognitionId: String = "",
    val reservationId: String = "",
    val physicalQuantity: String = "",
    val receiveCostStatus: String = "UNKNOWN",
    val receiveCostAmount: String = "",
    val stockAdjustDirection: String = "ADD", // ADD | REDUCE
    val stockReasonCode: String = "STOCK_COUNT",
    val stockConditionCode: String = "USABLE",
    val unknownCostAcknowledged: Boolean = false,
    /** NXT-B06 custody: COMPANY_TO_PROCESSOR | CUSTOMER_OWNED */
    val custodyOwnershipMode: String = "COMPANY_TO_PROCESSOR",
    /** Optional production batch / source journal UUID for manufacturing commands. */
    val productionBatchId: String = "",
    val postFinancialWriteOff: Boolean = false,
    val postFinancialGain: Boolean = false,
    val gainAmount: String = "",
    val gainEvidence: String = "",
    // Shared product/UOM for single-product physical cmds (AdjustStock / RequestStockTransfer)
    val singleProductId: String? = null,
    val singleProductLabel: String? = null,
    val singleUomId: String? = null,
    val singleUomLabel: String? = null,
    // Date & notes
    val effectiveDateChoice: String = "TODAY", // TODAY | YESTERDAY | CUSTOM
    val customDateIso: String = "",
    val notes: String = "",
)

object TradingQuickAddEngine {
    private val UUID_REGEX =
        Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
    private val ISO_DATE_REGEX = Regex("^\\d{4}-\\d{2}-\\d{2}$")

    fun isUuid(raw: String?): Boolean = !raw.isNullOrBlank() && UUID_REGEX.matches(raw.trim())

    fun parseDecimalOrNull(raw: String?): BigDecimal? {
        val cleaned = raw?.trim().orEmpty()
        if (cleaned.isEmpty()) return null
        return cleaned.toBigDecimalOrNull()
    }

    fun formatMoney(value: BigDecimal): String =
        value.setScale(2, RoundingMode.HALF_UP).toPlainString()

    fun formatQty(value: BigDecimal): String {
        val stripped = value.stripTrailingZeros()
        return if (stripped.scale() < 0) stripped.setScale(0).toPlainString() else stripped.toPlainString()
    }

    fun stepQuantity(current: String, delta: Int): String {
        val cur = parseDecimalOrNull(current) ?: BigDecimal.ZERO
        val next = cur.add(BigDecimal(delta))
        return if (next <= BigDecimal.ZERO) "1" else formatQty(next)
    }

    fun resolveEffectiveDateIso(
        choice: String,
        customDateIso: String,
        today: LocalDate = LocalDate.now(),
    ): String? = when (choice) {
        "TODAY" -> today.toString()
        "YESTERDAY" -> today.minusDays(1).toString()
        "CUSTOM" -> customDateIso.trim().takeIf { ISO_DATE_REGEX.matches(it) }
        else -> today.toString()
    }

    /**
     * NON-AUTHORITATIVE line total preview: max(0, qty * unitPrice - discount).
     */
    fun computeDraftLineTotal(line: BizQuickAddLineDraft): BigDecimal? {
        val qty = parseDecimalOrNull(line.quantity) ?: return null
        val price = parseDecimalOrNull(line.unitPrice) ?: return null
        if (qty <= BigDecimal.ZERO || price < BigDecimal.ZERO) return null
        val discount = parseDecimalOrNull(line.discountAmount) ?: BigDecimal.ZERO
        if (discount < BigDecimal.ZERO) return null
        val gross = qty.multiply(price).subtract(discount)
        return if (gross < BigDecimal.ZERO) BigDecimal.ZERO else gross.setScale(2, RoundingMode.HALF_UP)
    }

    /**
     * NON-AUTHORITATIVE draft summary for the sticky footer.
     * GST is ONLY considered when BusinessCommandEligibility.showGstFields(action) is true.
     */
    fun computeDraftPreview(
        action: BizQuickAddAction,
        draft: BizQuickAddFormDraft,
    ): BizDraftPreviewSummary {
        val allowsGst = BusinessCommandEligibility.showGstFields(action)
        val usesLines = when (action) {
            BizQuickAddAction.CUSTOMER_ORDER,
            BizQuickAddAction.SUPPLIER_ORDER,
            -> true
            BizQuickAddAction.RECORD_SALE,
            BizQuickAddAction.RECORD_PURCHASE,
            -> draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED
            else -> false
        }

        if (usesLines) {
            var subtotal = BigDecimal.ZERO
            var validCount = 0
            draft.lines.forEach { line ->
                val lineTotal = computeDraftLineTotal(line)
                if (line.productId.isNotBlank() && lineTotal != null) {
                    subtotal = subtotal.add(lineTotal)
                    validCount += 1
                }
            }
            val hasLines = validCount > 0
            val tax = if (allowsGst && draft.taxTreatment.requiresExplicitTaxAmount) {
                parseDecimalOrNull(draft.taxAmount) ?: BigDecimal.ZERO
            } else {
                null
            }
            val estimatedTotal = when {
                !hasLines -> null
                allowsGst && draft.taxTreatment == BizTaxTreatment.TAX_EXTRA && tax != null ->
                    subtotal.add(tax)
                else -> subtotal
            }
            return BizDraftPreviewSummary(
                productSubtotal = if (hasLines) formatMoney(subtotal) else null,
                taxPreview = tax?.let(::formatMoney),
                estimatedTotal = estimatedTotal?.let(::formatMoney),
                validLineCount = validCount,
                authoritative = false,
            )
        }

        val entered = when (action) {
            BizQuickAddAction.RECEIVE_GOODS ->
                if (draft.receiveCostStatus == "KNOWN") parseDecimalOrNull(draft.receiveCostAmount) else null
            BizQuickAddAction.ADJUST_STOCK ->
                if (draft.postFinancialGain) parseDecimalOrNull(draft.gainAmount) else null
            BizQuickAddAction.ISSUE_STOCK,
            BizQuickAddAction.TRANSFER_STOCK,
            BizQuickAddAction.RETURN_GOODS,
            -> null
            else -> parseDecimalOrNull(draft.quickAmount)
        }
        val tax = if (allowsGst && draft.taxTreatment.requiresExplicitTaxAmount) {
            parseDecimalOrNull(draft.taxAmount)
        } else {
            null
        }
        val estimatedTotal = when {
            entered == null -> null
            allowsGst && draft.taxTreatment == BizTaxTreatment.TAX_EXTRA && tax != null ->
                entered.add(tax)
            else -> entered
        }
        return BizDraftPreviewSummary(
            productSubtotal = entered?.let(::formatMoney),
            taxPreview = tax?.let(::formatMoney),
            estimatedTotal = estimatedTotal?.let(::formatMoney),
            validLineCount = 0,
            authoritative = false,
        )
    }

    /**
     * Pre-submission validation aligned with backend .strict() Zod schemas.
     * Returns null when valid, or an actionable human error message while preserving draft.
     */
    fun validateDraft(
        momentType: String?,
        action: BizQuickAddAction,
        draft: BizQuickAddFormDraft,
    ): String? {
        if (!BusinessCommandEligibility.isEligible(momentType, action)) {
            return "Action ${action.title} is not eligible for this Moment type."
        }
        if (draft.effectiveDateChoice == "CUSTOM" &&
            !ISO_DATE_REGEX.matches(draft.customDateIso.trim())
        ) {
            return "Enter a valid date in YYYY-MM-DD format."
        }

        return when (action) {
            BizQuickAddAction.RECORD_SALE -> validateSale(draft)
            BizQuickAddAction.RECORD_PURCHASE -> validatePurchase(draft)
            BizQuickAddAction.COLLECT_MONEY,
            BizQuickAddAction.PAY_SOMEONE,
            -> validateSettlement(action, draft)
            BizQuickAddAction.RECORD_EXPENSE -> validateExpense(draft)
            BizQuickAddAction.CUSTOMER_ORDER,
            BizQuickAddAction.SUPPLIER_ORDER,
            -> validateOrder(action, draft)
            BizQuickAddAction.RECEIVE_GOODS -> validateReceiveGoods(draft)
            BizQuickAddAction.ISSUE_STOCK -> validateDispatchGoods(draft)
            BizQuickAddAction.ADJUST_STOCK -> validateAdjustStock(draft)
            BizQuickAddAction.TRANSFER_STOCK -> validateTransferStock(draft)
            BizQuickAddAction.RETURN_GOODS -> validateReturnGoods(draft)
            BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION,
            BizQuickAddAction.RECORD_PRODUCTION_OUTPUT,
            -> validateProductionLines(draft)
            BizQuickAddAction.DISPATCH_CUSTODY,
            BizQuickAddAction.RECEIVE_CUSTODY,
            -> validateCustody(draft)
            BizQuickAddAction.ALLOCATE_PRODUCTION_COST -> validateAllocateProductionCost(draft)
        }
    }

    private fun validateProductionLines(draft: BizQuickAddFormDraft): String? {
        if (draft.locationId.isNullOrBlank()) return "Select a manufacturing location."
        val lines = draft.lines.ifEmpty {
            listOf(
                BizQuickAddLineDraft(
                    productId = draft.singleProductId.orEmpty(),
                    productLabel = draft.singleProductLabel.orEmpty(),
                    quantity = draft.physicalQuantity.ifBlank { "1" },
                    uomId = draft.singleUomId.orEmpty(),
                    uomLabel = draft.singleUomLabel.orEmpty(),
                ),
            )
        }
        if (lines.none { it.productId.isNotBlank() }) return "Select at least one material or product."
        lines.forEachIndexed { i, line ->
            if (line.productId.isBlank()) return "Select a product on line ${i + 1}."
            if (line.uomId.isBlank()) return "Select a unit on line ${i + 1}."
            val qty = parseDecimalOrNull(line.quantity)
            if (qty == null || qty <= BigDecimal.ZERO) return "Enter a quantity > 0 on line ${i + 1}."
        }
        return null
    }

    private fun validateCustody(draft: BizQuickAddFormDraft): String? {
        if (draft.locationId.isNullOrBlank()) return "Select a location."
        if (draft.partyId.isNullOrBlank()) return "Select a processor or customer."
        if (draft.singleProductId.isNullOrBlank()) return "Select a product or material."
        if (draft.singleUomId.isNullOrBlank()) return "Select a unit."
        val qty = parseDecimalOrNull(draft.physicalQuantity)
        if (qty == null || qty <= BigDecimal.ZERO) return "Enter a custody quantity greater than zero."
        if (draft.custodyOwnershipMode !in setOf("COMPANY_TO_PROCESSOR", "CUSTOMER_OWNED")) {
            return "Choose ownership mode: company→processor or customer-owned."
        }
        return null
    }

    private fun validateAllocateProductionCost(draft: BizQuickAddFormDraft): String? {
        if (!isUuid(draft.productionBatchId.ifBlank { draft.recognitionId })) {
            return "Enter the source expense journal entry UUID."
        }
        val amount = parseDecimalOrNull(draft.quickAmount)
        if (amount == null || amount <= BigDecimal.ZERO) return "Enter an allocation amount greater than zero."
        return null
    }

    private fun validateSale(draft: BizQuickAddFormDraft): String? {
        if (draft.partyId.isNullOrBlank()) return "Select a customer or buyer."
        val preview = computeDraftPreview(BizQuickAddAction.RECORD_SALE, draft)
        val gross = parseDecimalOrNull(preview.estimatedTotal)
        if (draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED) {
            if (draft.lines.isEmpty()) return "Add at least one product line, or switch to Quick amount."
            val badLine = draft.lines.indexOfFirst {
                it.productId.isBlank() || computeDraftLineTotal(it) == null
            }
            if (badLine >= 0) return "Complete product, quantity (> 0), and unit price on line ${badLine + 1}."
        }
        if (gross == null || gross <= BigDecimal.ZERO) return "Sale total must be greater than zero."
        if (draft.taxTreatment.requiresExplicitTaxAmount) {
            val tax = parseDecimalOrNull(draft.taxAmount)
                ?: return "Enter an explicit tax amount when tax treatment is ${draft.taxTreatment.label}."
            if (tax < BigDecimal.ZERO || tax > gross) {
                return "Tax amount must be between 0 and the gross sale amount."
            }
        }
        if (draft.saleReceiptMode != BizSaleReceiptMode.NOT_YET) {
            val received = if (draft.saleReceiptMode == BizSaleReceiptMode.ALL) {
                gross
            } else {
                parseDecimalOrNull(draft.amountReceivedNow)
            }
            if (received == null || received <= BigDecimal.ZERO) {
                return "Enter the amount received now."
            }
            if (received > gross) {
                return "Amount received now cannot exceed the sale total."
            }
            if (draft.accountId.isNullOrBlank()) {
                return "Select a Cash or Bank settlement account for the amount received now."
            }
        }
        return null
    }

    private fun validatePurchase(draft: BizQuickAddFormDraft): String? {
        if (draft.partyId.isNullOrBlank()) return "Select a supplier."
        if (draft.taxTreatment.requiresExplicitTaxAmount) {
            return "Purchase TAX_INCLUDED / TAX_EXTRA paths stay fail-closed on the server while REL-STAT-01 is open. Choose Not recorded or Not applicable."
        }
        val preview = computeDraftPreview(BizQuickAddAction.RECORD_PURCHASE, draft)
        val gross = parseDecimalOrNull(preview.estimatedTotal)
        if (gross == null || gross <= BigDecimal.ZERO) return "Purchase amount must be greater than zero."

        when (draft.purchaseMode) {
            BizPurchaseMode.MATCH_GRNI -> {
                if (!isUuid(draft.recognitionId)) return "Enter a valid GRNI recognition UUID."
                if (!isUuid(draft.invoiceDocumentId)) return "Enter a valid invoice document UUID."
                if (!isUuid(draft.invoiceLineId)) return "Enter a valid invoice line UUID."
                val qty = firstLineOrPhysicalQty(draft)
                if (qty == null || qty <= BigDecimal.ZERO) return "Enter a matched quantity greater than zero."
            }
            BizPurchaseMode.PENDING_RECEIPT -> {
                val (prodId, uomId, qty) = resolvePrimaryPurchaseItem(draft)
                if (prodId.isNullOrBlank()) return "Select a product (add a line or pick a product)."
                if (uomId.isNullOrBlank()) return "Select a unit of measure (UOM)."
                if (qty == null || qty <= BigDecimal.ZERO) return "Quantity must be greater than zero."
            }
            BizPurchaseMode.DIRECT_ACQUIRE -> {
                val (prodId, uomId, qty) = resolvePrimaryPurchaseItem(draft)
                if (prodId.isNullOrBlank()) return "Select a product (add a line or pick a product)."
                if (uomId.isNullOrBlank()) return "Select a unit of measure (UOM)."
                if (qty == null || qty <= BigDecimal.ZERO) return "Quantity must be greater than zero."
                if (draft.locationId.isNullOrBlank()) return "Select a receiving warehouse or location."
            }
        }
        if (draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED && draft.lines.isNotEmpty()) {
            val badLine = draft.lines.indexOfFirst {
                it.productId.isBlank() || computeDraftLineTotal(it) == null
            }
            if (badLine >= 0) return "Complete product, quantity (> 0), and unit price on line ${badLine + 1}."
        }
        return null
    }

    private fun validateSettlement(action: BizQuickAddAction, draft: BizQuickAddFormDraft): String? {
        if (draft.obligations.isEmpty()) {
            val kind = if (action == BizQuickAddAction.COLLECT_MONEY) "receivable" else "payable"
            return "Select an open $kind obligation to settle (explicit allocation required)."
        }
        val total = parseDecimalOrNull(draft.quickAmount)
        if (total == null || total <= BigDecimal.ZERO) return "Enter a settlement amount greater than zero."
        if (draft.paymentMethod == "BANK" && draft.accountId.isNullOrBlank()) {
            return "Select a specific Bank account for BANK settlement."
        }
        if (draft.obligations.size > 1) {
            var sum = BigDecimal.ZERO
            for (alloc in draft.obligations) {
                val amt = parseDecimalOrNull(alloc.allocatedAmount)
                    ?: return "Enter an allocation amount for each selected obligation."
                if (amt <= BigDecimal.ZERO) return "Each obligation allocation must be greater than zero."
                sum = sum.add(amt)
            }
            if (sum > total) return "Sum of obligation allocations exceeds the total settlement amount."
            if (total > sum && !draft.confirmExcessToAdvance) {
                return "Total exceeds allocated obligations — enable 'Record excess as advance' to confirm."
            }
        } else {
            val out = parseDecimalOrNull(draft.obligations.first().outstandingAmount)
            if (out != null && total > out && !draft.confirmExcessToAdvance) {
                return "Amount exceeds outstanding balance ($out) — enable 'Record excess as advance' to confirm."
            }
        }
        return null
    }

    private fun validateExpense(draft: BizQuickAddFormDraft): String? {
        val amount = parseDecimalOrNull(draft.quickAmount)
        if (amount == null || amount <= BigDecimal.ZERO) return "Enter an expense amount greater than zero."
        return when (draft.expensePaymentMode) {
            BizExpensePaymentMode.PAID_NOW ->
                if (draft.accountId.isNullOrBlank()) "Select a Cash or Bank account." else null
            BizExpensePaymentMode.PAYABLE ->
                if (draft.partyId.isNullOrBlank()) "Select a supplier or payee for a payable expense." else null
        }
    }

    private fun validateOrder(action: BizQuickAddAction, draft: BizQuickAddFormDraft): String? {
        val role = if (action == BizQuickAddAction.CUSTOMER_ORDER) "customer" else "supplier"
        if (draft.partyId.isNullOrBlank()) return "Select a $role."
        if (draft.lines.isEmpty()) return "Add at least one product line to the order."
        draft.lines.forEachIndexed { i, line ->
            if (line.productId.isBlank()) return "Select a product on line ${i + 1}."
            if (line.uomId.isBlank()) return "Select the product's base unit on line ${i + 1}."
            val qty = parseDecimalOrNull(line.quantity)
            if (qty == null || qty <= BigDecimal.ZERO) return "Enter a quantity > 0 on line ${i + 1}."
        }
        if (draft.taxTreatment.requiresExplicitTaxAmount && draft.taxAmount.isNotBlank()) {
            val tax = parseDecimalOrNull(draft.taxAmount)
            if (tax == null || tax < BigDecimal.ZERO) return "Tax amount must be a valid non-negative number."
        }
        return null
    }

    private fun validateReceiveGoods(draft: BizQuickAddFormDraft): String? {
        if (!isUuid(draft.orderLineId)) return "Enter a valid supplier order line UUID."
        if (draft.locationId.isNullOrBlank()) return "Select a receiving location."
        val qty = parseDecimalOrNull(draft.physicalQuantity)
        if (qty == null || qty <= BigDecimal.ZERO) return "Enter a received quantity greater than zero."
        if (draft.receiveCostStatus == "KNOWN") {
            val amt = parseDecimalOrNull(draft.receiveCostAmount)
            if (amt == null || amt <= BigDecimal.ZERO) return "Enter a known-cost amount greater than zero."
        }
        if (draft.pendingRecognitionId.isNotBlank() && !isUuid(draft.pendingRecognitionId)) {
            return "Pending recognition ID must be a valid UUID."
        }
        return null
    }

    private fun validateDispatchGoods(draft: BizQuickAddFormDraft): String? {
        if (!isUuid(draft.orderLineId)) return "Enter a valid customer order line UUID."
        if (draft.locationId.isNullOrBlank()) return "Select a dispatch location."
        val qty = parseDecimalOrNull(draft.physicalQuantity)
        if (qty == null || qty <= BigDecimal.ZERO) return "Enter a dispatch quantity greater than zero."
        if (draft.reservationId.isNotBlank() && !isUuid(draft.reservationId)) {
            return "Reservation ID must be a valid UUID."
        }
        return null
    }

    private fun validateAdjustStock(draft: BizQuickAddFormDraft): String? {
        if (draft.singleProductId.isNullOrBlank()) return "Select a product."
        if (draft.singleUomId.isNullOrBlank()) return "Select a unit of measure."
        if (draft.locationId.isNullOrBlank()) return "Select a location."
        val qty = parseDecimalOrNull(draft.physicalQuantity)
        if (qty == null || qty <= BigDecimal.ZERO) return "Enter an adjustment quantity greater than zero."
        if (draft.stockReasonCode.isBlank()) return "Select or enter an adjustment reason."
        if (draft.postFinancialGain) {
            val gAmt = parseDecimalOrNull(draft.gainAmount)
            if (gAmt == null || gAmt <= BigDecimal.ZERO) return "Enter a positive gain amount."
            if (draft.gainEvidence.trim().length < 3) return "Provide gain evidence (at least 3 characters)."
        }
        return null
    }

    private fun validateTransferStock(draft: BizQuickAddFormDraft): String? {
        if (draft.singleProductId.isNullOrBlank()) return "Select a product to move."
        if (draft.singleUomId.isNullOrBlank()) return "Select a unit of measure."
        if (draft.locationId.isNullOrBlank()) return "Select a source location."
        if (draft.destinationLocationId.isNullOrBlank()) return "Select a destination location."
        if (draft.locationId == draft.destinationLocationId &&
            draft.destinationMomentId.isNullOrBlank()
        ) {
            return "Choose a different destination location (or destination moment)."
        }
        val qty = parseDecimalOrNull(draft.physicalQuantity)
        if (qty == null || qty <= BigDecimal.ZERO) return "Enter a transfer quantity greater than zero."
        return null
    }

    private fun validateReturnGoods(draft: BizQuickAddFormDraft): String? {
        if (!isUuid(draft.sourceMovementId)) return "Enter a valid source movement UUID."
        val qty = parseDecimalOrNull(draft.physicalQuantity)
        if (qty == null || qty <= BigDecimal.ZERO) return "Enter a return quantity greater than zero."
        return null
    }

    private fun firstLineOrPhysicalQty(draft: BizQuickAddFormDraft): BigDecimal? =
        if (draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED && draft.lines.isNotEmpty()) {
            parseDecimalOrNull(draft.lines.first().quantity)
        } else {
            parseDecimalOrNull(draft.physicalQuantity)
        }

    private fun resolvePrimaryPurchaseItem(draft: BizQuickAddFormDraft): Triple<String?, String?, BigDecimal?> {
        if (draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED && draft.lines.isNotEmpty()) {
            val first = draft.lines.first()
            return Triple(
                first.productId.takeIf { it.isNotBlank() },
                first.uomId.takeIf { it.isNotBlank() },
                parseDecimalOrNull(first.quantity),
            )
        }
        return Triple(
            draft.singleProductId,
            draft.singleUomId,
            parseDecimalOrNull(draft.physicalQuantity),
        )
    }

    /**
     * Builds the strict /v1/biz/commands payload for every executable Trading Quick Add.
     * Enforces GST boundary: taxTreatment/taxAmount are NEVER emitted for non-GST actions.
     */
    fun buildCommandPayload(
        action: BizQuickAddAction,
        momentId: String,
        draft: BizQuickAddFormDraft,
        today: LocalDate = LocalDate.now(),
    ): Map<String, Any?> {
        val currency = draft.currencyCode.ifBlank { "INR" }.uppercase()
        val effectiveOn = resolveEffectiveDateIso(draft.effectiveDateChoice, draft.customDateIso, today)

        return when (action) {
            BizQuickAddAction.RECORD_SALE -> buildSalePayload(draft, currency, effectiveOn)
            BizQuickAddAction.RECORD_PURCHASE -> buildPurchasePayload(draft, currency, effectiveOn)
            BizQuickAddAction.COLLECT_MONEY,
            BizQuickAddAction.PAY_SOMEONE,
            -> buildSettlementPayload(draft, currency, effectiveOn)
            BizQuickAddAction.RECORD_EXPENSE -> buildExpensePayload(draft, currency, effectiveOn)
            BizQuickAddAction.CUSTOMER_ORDER,
            BizQuickAddAction.SUPPLIER_ORDER,
            -> buildOrderPayload(draft, currency, effectiveOn)
            BizQuickAddAction.RECEIVE_GOODS -> buildReceiveGoodsPayload(draft, currency, effectiveOn)
            BizQuickAddAction.ISSUE_STOCK -> buildDispatchGoodsPayload(draft, effectiveOn)
            BizQuickAddAction.ADJUST_STOCK -> buildAdjustStockPayload(draft, currency)
            BizQuickAddAction.TRANSFER_STOCK -> buildTransferPayload(momentId, draft)
            BizQuickAddAction.RETURN_GOODS -> buildReturnPayload(draft)
            BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION ->
                buildProductionLinesPayload(draft, effectiveOn, consume = true)
            BizQuickAddAction.RECORD_PRODUCTION_OUTPUT ->
                buildProductionLinesPayload(draft, effectiveOn, consume = false)
            BizQuickAddAction.DISPATCH_CUSTODY,
            BizQuickAddAction.RECEIVE_CUSTODY,
            -> buildCustodyPayload(draft, effectiveOn)
            BizQuickAddAction.ALLOCATE_PRODUCTION_COST ->
                buildAllocateProductionCostPayload(draft, currency, effectiveOn)
        }
    }

    private fun buildProductionLinesPayload(
        draft: BizQuickAddFormDraft,
        effectiveOn: String?,
        consume: Boolean,
    ): Map<String, Any?> = buildMap {
        draft.locationId?.let { put("locationId", it) }
        val lines = draft.lines.filter { it.productId.isNotBlank() }.ifEmpty {
            listOf(
                BizQuickAddLineDraft(
                    productId = draft.singleProductId.orEmpty(),
                    quantity = draft.physicalQuantity.ifBlank { "1" },
                    uomId = draft.singleUomId.orEmpty(),
                ),
            )
        }
        put(
            "lines",
            lines.map { line ->
                mapOf(
                    "productId" to line.productId,
                    "quantity" to formatQty(parseDecimalOrNull(line.quantity) ?: BigDecimal.ONE),
                    "uomId" to line.uomId,
                )
            },
        )
        draft.productionBatchId.trim().takeIf { isUuid(it) }?.let { put("productionBatchId", it) }
        if (consume) put("unknownCostAcknowledged", draft.unknownCostAcknowledged)
        effectiveOn?.let { put("businessEffectiveOn", it) }
        draft.notes.trim().takeIf { it.isNotEmpty() }?.let { put("notes", it) }
    }

    private fun buildCustodyPayload(
        draft: BizQuickAddFormDraft,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        draft.locationId?.let { put("locationId", it) }
        draft.singleProductId?.let { put("productId", it) }
        put("quantity", formatQty(parseDecimalOrNull(draft.physicalQuantity) ?: BigDecimal.ONE))
        draft.singleUomId?.let { put("uomId", it) }
        draft.partyId?.let { put("partyId", it) }
        put("ownershipMode", draft.custodyOwnershipMode)
        draft.productionBatchId.trim().takeIf { isUuid(it) }?.let { put("productionBatchId", it) }
        put("unknownCostAcknowledged", draft.unknownCostAcknowledged)
        effectiveOn?.let { put("businessEffectiveOn", it) }
        draft.notes.trim().takeIf { it.isNotEmpty() }?.let { put("notes", it) }
    }

    private fun buildAllocateProductionCostPayload(
        draft: BizQuickAddFormDraft,
        currency: String,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        put(
            "sourceJournalEntryId",
            draft.productionBatchId.trim().ifBlank { draft.recognitionId.trim() },
        )
        put("amount", formatMoney(parseDecimalOrNull(draft.quickAmount) ?: BigDecimal.ZERO))
        put("currencyCode", currency)
        effectiveOn?.let { put("businessEffectiveOn", it) }
    }

    private fun serializeCommercialLines(lines: List<BizQuickAddLineDraft>): List<Map<String, Any?>> =
        lines.filter { it.productId.isNotBlank() }.map { line ->
            buildMap {
                put("productId", line.productId)
                if (line.productLabel.isNotBlank()) put("productLabel", line.productLabel)
                put("quantity", formatQty(parseDecimalOrNull(line.quantity) ?: BigDecimal.ONE))
                if (line.uomId.isNotBlank()) put("uomId", line.uomId)
                if (line.uomLabel.isNotBlank()) put("uomLabel", line.uomLabel)
                put("unitPrice", formatMoney(parseDecimalOrNull(line.unitPrice) ?: BigDecimal.ZERO))
                parseDecimalOrNull(line.discountAmount)?.takeIf { it > BigDecimal.ZERO }?.let {
                    put("discountAmount", formatMoney(it))
                }
                computeDraftLineTotal(line)?.let { put("lineTotal", formatMoney(it)) }
            }
        }

    private fun buildSalePayload(
        draft: BizQuickAddFormDraft,
        currency: String,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        val preview = computeDraftPreview(BizQuickAddAction.RECORD_SALE, draft)
        val gross = preview.estimatedTotal ?: formatMoney(parseDecimalOrNull(draft.quickAmount) ?: BigDecimal.ZERO)
        put("partyId", draft.partyId!!)
        put("amount", gross)
        put("currencyCode", currency)
        put("taxTreatment", draft.taxTreatment.apiCode)
        if (draft.taxTreatment.requiresExplicitTaxAmount) {
            put("taxAmount", formatMoney(parseDecimalOrNull(draft.taxAmount) ?: BigDecimal.ZERO))
        }
        if (draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED && draft.lines.isNotEmpty()) {
            val serialized = serializeCommercialLines(draft.lines)
            put("lines", serialized)
            val first = draft.lines.first()
            put("productId", first.productId)
            put("quantity", formatQty(parseDecimalOrNull(first.quantity) ?: BigDecimal.ONE))
            if (first.uomId.isNotBlank()) put("uomId", first.uomId)
        }
        when (draft.saleReceiptMode) {
            BizSaleReceiptMode.ALL -> {
                put("amountReceivedNow", gross)
                draft.accountId?.let { put("settlementCompanyAccountId", it) }
            }
            BizSaleReceiptMode.PARTLY -> {
                parseDecimalOrNull(draft.amountReceivedNow)?.takeIf { it > BigDecimal.ZERO }?.let {
                    put("amountReceivedNow", formatMoney(it))
                    draft.accountId?.let { acct -> put("settlementCompanyAccountId", acct) }
                }
            }
            BizSaleReceiptMode.NOT_YET -> Unit
        }
        if (draft.notes.isNotBlank()) put("notes", draft.notes.trim())
        if (!effectiveOn.isNullOrBlank()) put("businessEffectiveOn", effectiveOn)
    }

    private fun buildPurchasePayload(
        draft: BizQuickAddFormDraft,
        currency: String,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        val preview = computeDraftPreview(BizQuickAddAction.RECORD_PURCHASE, draft)
        val gross = preview.estimatedTotal ?: formatMoney(parseDecimalOrNull(draft.quickAmount) ?: BigDecimal.ZERO)
        put("mode", draft.purchaseMode.apiCode)
        put("partyId", draft.partyId!!)
        put("amount", gross)
        put("currencyCode", currency)
        put("taxTreatment", draft.taxTreatment.apiCode)

        val (prodId, uomId, qty) = resolvePrimaryPurchaseItem(draft)
        if (draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED && draft.lines.isNotEmpty()) {
            put("lines", serializeCommercialLines(draft.lines))
        }
        if (draft.purchaseMode == BizPurchaseMode.MATCH_GRNI) {
            put("recognitionId", draft.recognitionId.trim())
            put("invoiceDocumentId", draft.invoiceDocumentId.trim())
            put("invoiceLineId", draft.invoiceLineId.trim())
            firstLineOrPhysicalQty(draft)?.let { put("quantity", formatQty(it)) }
        } else {
            prodId?.let { put("productId", it) }
            uomId?.let { put("uomId", it) }
            qty?.let { put("quantity", formatQty(it)) }
            if (draft.purchaseMode == BizPurchaseMode.DIRECT_ACQUIRE) {
                draft.locationId?.let { put("locationId", it) }
            }
        }
        if (draft.notes.isNotBlank()) put("notes", draft.notes.trim())
        if (!effectiveOn.isNullOrBlank()) put("businessEffectiveOn", effectiveOn)
    }

    private fun buildSettlementPayload(
        draft: BizQuickAddFormDraft,
        currency: String,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        val total = formatMoney(parseDecimalOrNull(draft.quickAmount) ?: BigDecimal.ZERO)
        put("amount", total)
        put("currencyCode", currency)
        put("paymentAccountCode", draft.paymentMethod)
        if (draft.paymentMethod == "BANK") {
            draft.accountId?.let { put("companyAccountId", it) }
        }
        if (draft.obligations.size == 1) {
            put("obligationId", draft.obligations.first().obligationId)
        } else {
            put(
                "allocations",
                draft.obligations.map {
                    mapOf(
                        "obligationId" to it.obligationId,
                        "amount" to formatMoney(parseDecimalOrNull(it.allocatedAmount) ?: BigDecimal.ZERO),
                    )
                },
            )
        }
        if (draft.confirmExcessToAdvance) {
            put("confirmExcessToAdvance", true)
        }
        if (draft.notes.isNotBlank()) put("memo", draft.notes.trim())
        if (!effectiveOn.isNullOrBlank()) put("businessEffectiveOn", effectiveOn)
    }

    private fun buildExpensePayload(
        draft: BizQuickAddFormDraft,
        currency: String,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        put("amount", formatMoney(parseDecimalOrNull(draft.quickAmount) ?: BigDecimal.ZERO))
        put("currencyCode", currency)
        when (draft.expensePaymentMode) {
            BizExpensePaymentMode.PAID_NOW -> draft.accountId?.let { put("companyAccountId", it) }
            BizExpensePaymentMode.PAYABLE -> draft.partyId?.let { put("partyId", it) }
        }
        if (draft.expensePaymentMode == BizExpensePaymentMode.PAID_NOW && !draft.partyId.isNullOrBlank()) {
            put("partyId", draft.partyId)
        }
        if (draft.expenseCategoryCode.isNotBlank()) put("categoryCode", draft.expenseCategoryCode.trim())
        if (draft.expenseSubcategoryCode.isNotBlank()) put("subcategoryCode", draft.expenseSubcategoryCode.trim())
        if (draft.expenseDescription.isNotBlank()) put("description", draft.expenseDescription.trim())
        if (draft.notes.isNotBlank()) put("notes", draft.notes.trim())
        if (!effectiveOn.isNullOrBlank()) put("businessEffectiveOn", effectiveOn)
    }

    private fun buildOrderPayload(
        draft: BizQuickAddFormDraft,
        currency: String,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        put("partyId", draft.partyId!!)
        put("currencyCode", currency)
        put(
            "lines",
            draft.lines.map { line ->
                buildMap<String, Any?> {
                    put("productId", line.productId)
                    put("quantity", formatQty(parseDecimalOrNull(line.quantity) ?: BigDecimal.ONE))
                    put("uomId", line.uomId)
                    parseDecimalOrNull(line.unitPrice)?.let { put("unitPriceTxn", formatMoney(it)) }
                }
            },
        )
        put("taxTreatment", draft.taxTreatment.apiCode)
        if (draft.taxTreatment.requiresExplicitTaxAmount && draft.taxAmount.isNotBlank()) {
            parseDecimalOrNull(draft.taxAmount)?.let { put("taxAmount", formatMoney(it)) }
        }
        if (draft.notes.isNotBlank()) put("notes", draft.notes.trim())
        if (!effectiveOn.isNullOrBlank()) put("businessEffectiveOn", effectiveOn)
    }

    private fun buildReceiveGoodsPayload(
        draft: BizQuickAddFormDraft,
        currency: String,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        put("orderLineId", draft.orderLineId.trim())
        put("locationId", draft.locationId!!)
        put("quantity", formatQty(parseDecimalOrNull(draft.physicalQuantity) ?: BigDecimal.ZERO))
        put("costStatus", draft.receiveCostStatus)
        if (draft.receiveCostStatus == "KNOWN") {
            parseDecimalOrNull(draft.receiveCostAmount)?.let { put("amount", formatMoney(it)) }
            put("currencyCode", currency)
        }
        if (draft.pendingRecognitionId.isNotBlank()) {
            put("pendingRecognitionId", draft.pendingRecognitionId.trim())
        }
        if (!effectiveOn.isNullOrBlank()) put("businessEffectiveOn", effectiveOn)
    }

    private fun buildDispatchGoodsPayload(
        draft: BizQuickAddFormDraft,
        effectiveOn: String?,
    ): Map<String, Any?> = buildMap {
        put("orderLineId", draft.orderLineId.trim())
        put("locationId", draft.locationId!!)
        put("quantity", formatQty(parseDecimalOrNull(draft.physicalQuantity) ?: BigDecimal.ZERO))
        if (draft.reservationId.isNotBlank()) put("reservationId", draft.reservationId.trim())
        if (draft.unknownCostAcknowledged) put("unknownCostAcknowledged", true)
        if (!effectiveOn.isNullOrBlank()) put("businessEffectiveOn", effectiveOn)
    }

    private fun buildAdjustStockPayload(
        draft: BizQuickAddFormDraft,
        currency: String,
    ): Map<String, Any?> = buildMap {
        val rawQty = parseDecimalOrNull(draft.physicalQuantity) ?: BigDecimal.ZERO
        val signed = if (draft.stockAdjustDirection == "REDUCE") rawQty.negate() else rawQty
        put("productId", draft.singleProductId!!)
        put("locationId", draft.locationId!!)
        put("quantityDelta", formatQty(signed))
        put("uomId", draft.singleUomId!!)
        put("reasonCode", draft.stockReasonCode.trim())
        put("conditionCode", draft.stockConditionCode)
        if (draft.unknownCostAcknowledged) put("unknownCostAcknowledged", true)
        if (draft.postFinancialWriteOff) put("postFinancialWriteOff", true)
        if (draft.postFinancialGain) {
            put("postFinancialGain", true)
            parseDecimalOrNull(draft.gainAmount)?.let { put("gainAmount", formatMoney(it)) }
            put("gainCurrencyCode", currency)
            if (draft.gainEvidence.isNotBlank()) put("gainEvidence", draft.gainEvidence.trim())
        }
    }

    private fun buildTransferPayload(
        momentId: String,
        draft: BizQuickAddFormDraft,
    ): Map<String, Any?> = mapOf(
        "sourceMomentId" to momentId,
        "destinationMomentId" to (draft.destinationMomentId ?: momentId),
        "productId" to draft.singleProductId!!,
        "sourceLocationId" to draft.locationId!!,
        "destinationLocationId" to draft.destinationLocationId!!,
        "quantity" to formatQty(parseDecimalOrNull(draft.physicalQuantity) ?: BigDecimal.ZERO),
        "uomId" to draft.singleUomId!!,
    )

    private fun buildReturnPayload(draft: BizQuickAddFormDraft): Map<String, Any?> = buildMap {
        put("sourceMovementId", draft.sourceMovementId.trim())
        put("quantity", formatQty(parseDecimalOrNull(draft.physicalQuantity) ?: BigDecimal.ZERO))
        put("conditionCode", draft.stockConditionCode)
        if (!draft.locationId.isNullOrBlank()) put("locationId", draft.locationId)
        if (draft.unknownCostAcknowledged) put("unknownCostAcknowledged", true)
    }

    /**
     * Parses authoritative server-confirmed fields from POST /v1/biz/commands response.
     */
    fun parseServerConfirmed(
        commandType: String,
        response: JsonObject,
        fallbackCurrency: String = "INR",
    ): BizServerConfirmedSummary {
        val body: JsonObject = response.get("result")
            ?.takeIf { it.isJsonObject }
            ?.asJsonObject
            ?: response

        fun str(key: String): String? {
            val el: JsonElement? = body.get(key) ?: response.get(key)
            if (el == null || el.isJsonNull) return null
            return if (el.isJsonPrimitive) el.asString else null
        }

        val currency = str("currencyCode") ?: fallbackCurrency
        val rows = mutableListOf<Pair<String, String>>()
        fun addIfPresent(label: String, key: String, money: Boolean = false) {
            val v = str(key) ?: return
            rows.add(label to if (money) "$currency $v" else v)
        }

        addIfPresent("Gross amount", "grossAmount", money = true)
        addIfPresent("Amount", "amount", money = true)
        addIfPresent("Net amount", "netAmount", money = true)
        addIfPresent("Tax amount", "taxAmount", money = true)
        addIfPresent("Tax treatment", "taxTreatment")
        addIfPresent("Received now", "amountReceivedNow", money = true)
        addIfPresent("Allocated", "allocatedAmount", money = true)
        addIfPresent("Excess to advance", "excessAmount", money = true)
        addIfPresent("Outstanding", "outstandingAmount", money = true)
        addIfPresent("Remaining balance", "obligationOutstandingAmount", money = true)
        addIfPresent("Lines confirmed", "lineCount")
        addIfPresent("Status", "status")
        addIfPresent("Posting template", "postingTemplateId")
        if (str("postingTemplateId") == null) {
            addIfPresent("Posting template", "postingTemplateCode")
        }
        addIfPresent("Document ID", "saleDocumentId")
        addIfPresent("Expense ID", "expenseDocumentId")
        addIfPresent("Order ID", "orderId")
        addIfPresent("Obligation ID", "obligationId")
        addIfPresent("Settlement ID", "settlementId")
        addIfPresent("Movement ID", "movementId")
        addIfPresent("Transfer ID", "transferId")
        addIfPresent("Journal entry", "journalEntryId")

        val lineIds = buildList {
            val arr = body.get("lineIds")
            if (arr != null && arr.isJsonArray) {
                arr.asJsonArray.forEach { el ->
                    if (el.isJsonPrimitive) add(el.asString)
                }
            }
            val linesArr = body.get("lines")
            if (linesArr != null && linesArr.isJsonArray) {
                linesArr.asJsonArray.forEach { el ->
                    if (el.isJsonObject) {
                        val olId = el.asJsonObject.get("orderLineId")
                        if (olId != null && olId.isJsonPrimitive) add(olId.asString)
                    }
                }
            }
        }.distinct()
        val headline = str("grossAmount")
            ?: str("amount")
            ?: str("allocatedAmount")

        return BizServerConfirmedSummary(
            commandType = commandType,
            headlineAmount = headline?.let { "$currency $it" },
            currencyCode = currency,
            rows = rows,
            createdOrderLineIds = lineIds,
            createdMovementId = str("movementId"),
        )
    }
}
