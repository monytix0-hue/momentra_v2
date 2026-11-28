package com.example.momentra.ui.shell.business.retail

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingContractBody
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.trading.TradingEventDraft
import java.math.BigDecimal

/**
 * Harbor Mart (`RETAIL_STORE`) capture helpers — park / charge / void, transfer,
 * reprint, POS tracked vs quick-amount, and the 18 View-all titles.
 *
 * Trading, Distribution, Manufacturing, Marketing, Restaurant, and Consumer
 * Service capture stacks must not call this object.
 */
object RetailCapture {
    const val SUBTYPE = "RETAIL_STORE"
    const val WATERMARK_PREFIX = "rtl-v3"
    const val REPRINT_KIND = "INVOICE"

    const val FIELD_HOLD_STATUS = "holdStatus"
    const val FIELD_TRANSFER_FROM = "transferFromName"
    const val FIELD_TRANSFER_TO = "transferToName"
    const val FIELD_QUANTITY = "quantity"
    const val FIELD_CHANNEL = "channelName"
    const val FIELD_COUNTERPARTY = "counterpartyName"
    const val FIELD_ENTRY_MODE = "entryMode"
    const val FIELD_PAYMENT_STATE = "paymentState"

    val STORY_PAGES: List<String> = listOf(
        "The Business Moment",
        "A Business in Motion",
        "What the Business Earned",
        "Money Moving",
        "The Work Behind It",
        "The People Behind It",
        "What Carries Forward",
        "The Story So Far",
    )

    val WIDGET_TITLES: Map<String, String> = linkedMapOf(
        "P01" to "Target & Budget",
        "P02" to "Finance",
        "P03" to "Payment Readiness",
        "P04" to "Needs Attention",
        "P05" to "Activity",
        "P06" to "GST Position",
        "M01" to "My Retail Business",
        "M02" to "People",
        "M03" to "Business Network",
        "M04" to "Open Commitments",
        "L01" to "Current Business",
        "L02" to "Sales & Orders",
        "L03" to "Money Moving",
        "L04" to "Operations / Stock",
        "ME01" to "Monthly Memory",
        "ME02" to "Money Memory",
        "ME03" to "People & Activity",
        "ME04" to "Patterns & Decisions",
    )

    val ALL_WIDGET_IDS: List<String> = WIDGET_TITLES.keys.toList()

    fun isRetail(subtype: String?): Boolean = subtype.equals(SUBTYPE, ignoreCase = true)

    fun gstEnabled(gstTracking: String?): Boolean = gstTracking.equals("YES", ignoreCase = true)

    fun canonicalId(code: String): String {
        val upper = code.trim().uppercase().replace(' ', '_')
        return when (upper) {
            "P01", "TARGET_BUDGET", "TARGETBUDGET", "TARGET" -> "P01"
            "P02", "FINANCE" -> "P02"
            "P03", "PAYMENT_READINESS", "PAYMENTREADINESS" -> "P03"
            "P04", "ATTENTION", "NEEDS_ATTENTION", "NEEDSATTENTION" -> "P04"
            "P05", "ACTIVITY" -> "P05"
            "P06", "GST", "GST_POSITION", "GSTPOSITION" -> "P06"
            "M01", "M1" -> "M01"
            "M02", "M2" -> "M02"
            "M03", "M3", "NETWORK", "CUSTOMERS" -> "M03"
            "M04", "M4" -> "M04"
            "L01", "L1" -> "L01"
            "L02", "L2", "SALES" -> "L02"
            "L03", "L3" -> "L03"
            "L04", "L4", "STOCK" -> "L04"
            "ME01", "ME1" -> "ME01"
            "ME02", "ME2" -> "ME02"
            "ME03", "ME3", "FULFILMENT", "FULFILLMENT" -> "ME03"
            "ME04", "ME4" -> "ME04"
            else -> upper
        }
    }

    fun title(code: String): String {
        val id = canonicalId(code)
        return WIDGET_TITLES[id] ?: id
    }

    fun isHiddenGst(code: String, gstTracking: String?): Boolean =
        canonicalId(code) == "P06" && !gstEnabled(gstTracking)

    fun visibleWidgetIds(gstTracking: String?): List<String> =
        if (gstEnabled(gstTracking)) ALL_WIDGET_IDS else ALL_WIDGET_IDS.filterNot { it == "P06" }

    fun isParkedActivity(row: OperatingActivityDto): Boolean {
        val parked = row.parkedBillStatus?.trim()?.uppercase()
        if (parked == "CHARGED" || parked == "VOIDED") return false
        val type = row.eventType.trim().uppercase()
        if (type !in setOf("SALE", "HOLD", "SERVICE")) return false
        return parked == "PARKED" || row.holdStatus.equals("HELD", ignoreCase = true)
    }

    fun isPostedSaleForReprint(row: OperatingActivityDto): Boolean {
        if (!row.eventType.equals("SALE", ignoreCase = true)) return false
        val parked = row.parkedBillStatus?.trim()?.uppercase()
        if (parked == "PARKED" || parked == "VOIDED") return false
        if (row.holdStatus.equals("HELD", ignoreCase = true)) return false
        return true
    }

    fun reprintKind(): String = REPRINT_KIND

    fun parkContract(entryMode: String?): OperatingContractBody = OperatingContractBody(
        holdStatus = "HELD",
        parkedBillStatus = "PARKED",
        entryMode = normalizeEntryMode(entryMode),
        paymentState = "NONE",
    )

    fun chargeContract(
        entryMode: String?,
        paymentState: String?,
        channelName: String? = null,
    ): OperatingContractBody = OperatingContractBody(
        parkedBillStatus = "CHARGED",
        holdStatus = "RELEASED",
        entryMode = normalizeEntryMode(entryMode),
        paymentState = paymentState?.trim()?.uppercase()?.takeIf { it.isNotBlank() },
    )

    fun voidContract(): OperatingContractBody = OperatingContractBody(
        parkedBillStatus = "VOIDED",
    )

    fun transferContract(
        transferFromName: String,
        transferToName: String,
        transferFromMasterId: String? = null,
        transferToMasterId: String? = null,
    ): OperatingContractBody = OperatingContractBody(
        stockAction = "TRANSFER",
        stockReason = "TRANSFER",
        transferFromName = transferFromName.trim().takeIf { it.isNotBlank() },
        transferToName = transferToName.trim().takeIf { it.isNotBlank() },
        transferFromMasterId = transferFromMasterId?.takeIf { it.isNotBlank() },
        transferToMasterId = transferToMasterId?.takeIf { it.isNotBlank() },
    )

    fun parkDraft(
        title: String,
        amount: String?,
        entryMode: String?,
        lines: List<OperatingLineBody>?,
        channelName: String? = null,
        counterpartyName: String? = null,
        occurredAt: String? = null,
        idempotencyKey: String? = null,
    ): TradingEventDraft = TradingEventDraft(
        eventType = "HOLD",
        title = title.ifBlank { "Parked bill" },
        amount = amount,
        note = null,
        channelName = channelName?.takeIf { it.isNotBlank() },
        counterpartyName = counterpartyName?.takeIf { it.isNotBlank() },
        paymentStatus = "NONE",
        occurredAt = occurredAt,
        contract = parkContract(entryMode),
        lines = lines?.takeIf { it.isNotEmpty() },
        idempotencyKey = idempotencyKey,
    )

    fun chargeDraft(
        eventId: String,
        paymentState: String?,
        channelName: String?,
        counterpartyName: String?,
        entryMode: String?,
        idempotencyKey: String? = null,
    ): TradingEventDraft = TradingEventDraft(
        eventType = "SALE",
        title = "Charge parked bill",
        amount = null,
        note = null,
        channelName = channelName?.takeIf { it.isNotBlank() },
        counterpartyName = counterpartyName?.takeIf { it.isNotBlank() },
        paymentStatus = null,
        revisesEventId = eventId,
        contract = chargeContract(entryMode, paymentState, channelName),
        idempotencyKey = idempotencyKey,
    )

    fun voidDraft(
        eventId: String,
        idempotencyKey: String? = null,
    ): TradingEventDraft = TradingEventDraft(
        eventType = "SALE",
        title = "Void parked bill",
        amount = null,
        note = null,
        channelName = null,
        counterpartyName = null,
        paymentStatus = "NONE",
        revisesEventId = eventId,
        contract = voidContract(),
        idempotencyKey = idempotencyKey,
    )

    fun transferDraft(
        title: String,
        quantity: String,
        unit: String?,
        transferFromName: String,
        transferToName: String,
        transferFromMasterId: String? = null,
        transferToMasterId: String? = null,
        itemName: String? = null,
        occurredAt: String? = null,
        idempotencyKey: String? = null,
    ): TradingEventDraft = TradingEventDraft(
        eventType = "TRANSFER",
        title = title.ifBlank { "Stock transfer" },
        amount = null,
        note = null,
        channelName = null,
        counterpartyName = null,
        paymentStatus = "NONE",
        occurredAt = occurredAt,
        quantity = quantity,
        unit = unit,
        itemName = itemName,
        contract = transferContract(
            transferFromName,
            transferToName,
            transferFromMasterId,
            transferToMasterId,
        ),
        idempotencyKey = idempotencyKey,
    )

    fun normalizeEntryMode(raw: String?): String? {
        val token = raw?.trim().orEmpty()
        if (token.isEmpty()) return null
        return when {
            token.contains("item", ignoreCase = true) -> "ITEMIZED"
            token.contains("quick", ignoreCase = true) -> "QUICK"
            token.equals("ITEMIZED", true) || token.equals("QUICK", true) -> token.uppercase()
            else -> token.uppercase()
        }
    }

    fun isItemized(entryMode: String?): Boolean =
        normalizeEntryMode(entryMode) == "ITEMIZED"

    fun isQuickAmount(entryMode: String?): Boolean =
        normalizeEntryMode(entryMode) == "QUICK"

    fun isHoldRecall(entryMode: String?): Boolean {
        val token = entryMode?.trim().orEmpty()
        return token.contains("hold", ignoreCase = true) || token.contains("recall", ignoreCase = true) ||
            token.contains("park", ignoreCase = true)
    }

    fun creditRequiresCustomer(paymentState: String?): Boolean {
        val token = paymentState?.trim()?.uppercase().orEmpty()
        return token in setOf("PAY_LATER", "CREDIT", "PART_PAID", "PARTIAL", "UNPAID", "PENDING") ||
            token.contains("LATER") || token.contains("CREDIT") || token.contains("PART")
    }

    fun shouldTrackLine(
        line: OperatingLineBody,
        masters: List<OperatingMasterDto>,
        itemized: Boolean,
    ): Boolean {
        if (!itemized) return false
        if (line.tracked == true) return true
        val id = line.masterId?.takeIf { it.isNotBlank() } ?: return false
        return masters.any { it.id == id && it.tracked == true }
    }

    fun applyTracked(
        lines: List<OperatingLineBody>,
        masters: List<OperatingMasterDto>,
        itemized: Boolean,
    ): List<OperatingLineBody> = lines.map { line ->
        line.copy(tracked = if (shouldTrackLine(line, masters, itemized)) true else null)
    }

    data class PosInput(
        val entryMode: String,
        val amount: String? = null,
        val lines: List<OperatingLineBody> = emptyList(),
        val paymentState: String? = null,
        val counterpartyName: String? = null,
        val channelName: String? = null,
        val masters: List<OperatingMasterDto> = emptyList(),
    )

    fun validatePos(input: PosInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val itemized = isItemized(input.entryMode)
        val quick = isQuickAmount(input.entryMode)
        if (!itemized && !quick && !isHoldRecall(input.entryMode)) {
            errors[FIELD_ENTRY_MODE] = "Choose Itemized or Quick amount."
        }
        if (itemized) {
            if (input.lines.isEmpty()) {
                errors["lines"] = "Add at least one line to the cart."
            }
        }
        if (quick) {
            val amount = input.amount?.toBigDecimalOrNull()
            if (amount == null || amount <= BigDecimal.ZERO) {
                errors["amount"] = "Enter a quick amount greater than zero."
            }
            if (input.lines.any { it.tracked == true }) {
                errors["lines"] = "A quick amount never moves stock."
            }
        }
        if (input.channelName.isNullOrBlank()) {
            errors[FIELD_CHANNEL] = "Choose a channel or counter."
        }
        if (creditRequiresCustomer(input.paymentState) && input.counterpartyName.isNullOrBlank()) {
            errors[FIELD_COUNTERPARTY] = "Credit and unpaid balances need a named customer."
        }
        if (input.paymentState.isNullOrBlank() && !quick && !itemized) {
            errors[FIELD_PAYMENT_STATE] = "Choose how this bill is paid."
        }
        return errors
    }

    data class TransferInput(
        val transferFromName: String = "",
        val transferToName: String = "",
        val quantity: String = "",
    )

    fun validateTransfer(input: TransferInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        if (input.transferFromName.isBlank()) {
            errors[FIELD_TRANSFER_FROM] = "Choose the source location."
        }
        if (input.transferToName.isBlank()) {
            errors[FIELD_TRANSFER_TO] = "Choose the destination location."
        }
        if (input.transferFromName.isNotBlank() && input.transferFromName == input.transferToName) {
            errors[FIELD_TRANSFER_TO] = "From and To must be different locations."
        }
        val qty = input.quantity.toBigDecimalOrNull()
        if (qty == null || qty <= BigDecimal.ZERO) {
            errors[FIELD_QUANTITY] = "Enter a quantity greater than zero."
        }
        return errors
    }

    data class ParkInput(
        val entryMode: String? = null,
        val amount: String? = null,
        val lines: List<OperatingLineBody> = emptyList(),
        val parentId: String = "",
        val action: String = "PARK",
        val paymentState: String? = null,
        val channelName: String? = null,
        val counterpartyName: String? = null,
        val balanceRemains: Boolean = false,
    )

    fun validatePark(input: ParkInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val action = input.action.trim().uppercase()
        if (action == "VOID") {
            if (input.parentId.isBlank()) errors[FIELD_HOLD_STATUS] = "Pick a parked bill to void."
            return errors
        }
        if (action == "CHARGE") {
            if (input.parentId.isBlank()) errors[FIELD_HOLD_STATUS] = "Pick a parked bill to charge."
            if (input.paymentState.isNullOrBlank()) {
                errors[FIELD_PAYMENT_STATE] = "Choose how this bill is paid."
            }
            if (input.channelName.isNullOrBlank()) {
                errors[FIELD_CHANNEL] = "Choose a channel or counter."
            }
            if (input.balanceRemains && input.counterpartyName.isNullOrBlank()) {
                errors[FIELD_COUNTERPARTY] = "A named customer is required when a balance remains."
            }
            return errors
        }
        if (normalizeEntryMode(input.entryMode) == null) {
            errors[FIELD_ENTRY_MODE] = "Choose Itemized or Quick amount."
        }
        val amountOk = input.amount?.toBigDecimalOrNull()?.let { it > BigDecimal.ZERO } == true
        val linesOk = input.lines.isNotEmpty()
        if (!amountOk && !linesOk) {
            errors["amount"] = "Park a cart or a quick amount."
        }
        return errors
    }

    fun validate(
        mode: String,
        entryMode: String = "",
        amount: String? = null,
        lines: List<OperatingLineBody> = emptyList(),
        paymentState: String? = null,
        counterpartyName: String? = null,
        channelName: String? = null,
        transferFromName: String = "",
        transferToName: String = "",
        quantity: String = "",
        parentId: String = "",
        holdAction: String = "PARK",
        balanceRemains: Boolean = false,
        reprintSourceId: String = "",
        masters: List<OperatingMasterDto> = emptyList(),
    ): Map<String, String> = when (mode.uppercase()) {
        "SALE" -> validatePos(
            PosInput(entryMode, amount, lines, paymentState, counterpartyName, channelName, masters),
        )
        "HOLD" -> validatePark(
            ParkInput(entryMode, amount, lines, parentId, holdAction, paymentState, channelName, counterpartyName, balanceRemains),
        )
        "TRANSFER" -> validateTransfer(TransferInput(transferFromName, transferToName, quantity))
        "REPRINT" -> if (reprintSourceId.isBlank()) {
            mapOf("reprintSourceId" to "Pick a posted sale to reprint.")
        } else {
            emptyMap()
        }
        else -> emptyMap()
    }

    fun fieldForServerMessage(message: String?): String? {
        val m = message?.lowercase().orEmpty()
        if (m.isBlank()) return null
        return when {
            "holdstatus" in m || "hold status" in m || "parked" in m && "status" in m -> FIELD_HOLD_STATUS
            "transferfrom" in m || "from location" in m || "source location" in m -> FIELD_TRANSFER_FROM
            "transferto" in m || "to location" in m || "destination" in m -> FIELD_TRANSFER_TO
            "quantity" in m -> FIELD_QUANTITY
            "channel" in m || "counter" in m -> FIELD_CHANNEL
            "counterparty" in m || "customer" in m || "named" in m -> FIELD_COUNTERPARTY
            "entrymode" in m || "entry mode" in m || "itemized" in m || "quick amount" in m -> FIELD_ENTRY_MODE
            "paymentstate" in m || "payment state" in m || "payment" in m -> FIELD_PAYMENT_STATE
            else -> null
        }
    }

    fun salesOrderStatuses(): List<String> = listOf("Placed", "Confirmed", "Completed", "Cancelled")

    fun purchaseOrderStatuses(): List<String> = listOf("Placed", "Confirmed", "Completed", "Cancelled")

    fun orderStatusWire(label: String?): String? = when (label?.trim()?.lowercase().orEmpty()) {
        "confirmed" -> "CONFIRMED"
        "placed", "open", "draft" -> "PLACED"
        "completed", "fulfilled", "done" -> "COMPLETED"
        "cancelled", "canceled" -> "CANCELLED"
        else -> label?.trim()?.uppercase()
    }

    fun isPurchaseOrder(mode: String?, orderSideLabel: String?): Boolean {
        if (mode.equals("PURCHASE_ORDER", true)) return true
        val label = orderSideLabel?.trim().orEmpty()
        return label.startsWith("Purchase", ignoreCase = true) || label.equals("PURCHASE", true)
    }

    fun orderSideWire(mode: String?, orderSideLabel: String?): String =
        if (isPurchaseOrder(mode, orderSideLabel)) "PURCHASE" else "SALE"

    data class ParkedRecall(
        val eventId: String,
        val amount: String?,
        val channelName: String?,
        val counterpartyName: String?,
        val entryMode: String?,
        val lines: List<OperatingLineBody>,
    )

    fun recall(row: OperatingActivityDto): ParkedRecall = ParkedRecall(
        eventId = row.id,
        amount = row.amount,
        channelName = row.channelName,
        counterpartyName = row.counterpartyName,
        entryMode = row.entryMode,
        lines = row.lines.orEmpty().map { line ->
            OperatingLineBody(
                itemName = line.itemName,
                quantity = line.quantity,
                unit = line.unit,
                unitPrice = line.unitPrice,
                masterId = line.masterId,
                tracked = line.tracked,
            )
        },
    )
}

/** Keep the draft-scoped idempotency key so a retry cannot double-post. */
fun OperatingCaptureDraft.toRetail() = TradingEventDraft(
    eventType = eventType,
    title = title,
    amount = amount,
    note = note,
    channelName = channelName,
    counterpartyName = counterpartyName,
    paymentStatus = paymentStatus,
    occurredAt = occurredAt,
    quantity = quantity,
    unit = unit,
    unitPrice = unitPrice,
    itemName = itemName,
    parentEventId = parentEventId,
    revisesEventId = revisesEventId,
    masterKind = masterKind,
    conversionToBase = conversionToBase,
    dueAt = dueAt,
    contract = contract,
    masterId = masterId,
    masterGstApplicable = masterGstApplicable,
    masterGstClassification = masterGstClassification,
    masterGstRate = masterGstRate,
    masterPriceIncludesGst = masterPriceIncludesGst,
    masterSalePriceIncludesGst = masterSalePriceIncludesGst,
    masterPurchasePriceIncludesGst = masterPurchasePriceIncludesGst,
    masterPurchasePrice = masterPurchasePrice,
    masterGstEffectiveFrom = masterGstEffectiveFrom,
    masterHsn = masterHsn,
    masterGstRegistration = masterGstRegistration,
    masterBusinessState = masterBusinessState,
    masterBillingState = masterBillingState,
    masterDeliveryState = masterDeliveryState,
    masterGstin = masterGstin,
    lines = lines,
    idempotencyKey = idempotencyKey,
)
