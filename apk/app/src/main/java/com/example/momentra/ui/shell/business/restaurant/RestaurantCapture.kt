package com.example.momentra.ui.shell.business.restaurant

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingContractBody
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingKotHeldLineBody
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.trading.TradingEventDraft

/**
 * Spice Route (`RESTAURANT_FOOD`) capture helpers — POS lanes, KOT send/fire/reprint,
 * order-status aliases, and the 18 View-all titles (Figma `5:91345`–`5:93015`).
 *
 * Trading, Distribution, Manufacturing, Marketing, Retail, and Consumer Service
 * capture stacks must not call this object.
 */
object RestaurantCapture {
    const val SUBTYPE = "RESTAURANT_FOOD"
    const val WATERMARK_PREFIX = "rst-v3"
    const val REPRINT_KIND = "KOT"
    const val STORY_MODE = "restaurant"
    const val SHARE_LABEL = "Net sales"

    const val FIELD_SERVICE_CHARGE = "serviceCharge"
    const val FIELD_KOT_ID = "kotId"
    const val FIELD_HELD_LINES = "heldLines"
    const val FIELD_COUNTERPARTY = "counterpartyName"
    const val FIELD_CHANNEL = "channelName"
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
        "M01" to "My Restaurant",
        "M02" to "People",
        "M03" to "Business Network",
        "M04" to "Open Commitments",
        "L01" to "Current Service",
        "L02" to "Sales & Orders",
        "L03" to "Money Moving",
        "L04" to "Operations / Stock",
        "ME01" to "Monthly Memory",
        "ME02" to "Money Memory",
        "ME03" to "People & Activity",
        "ME04" to "Patterns & Decisions",
    )

    val ALL_WIDGET_IDS: List<String> = WIDGET_TITLES.keys.toList()

    fun isRestaurant(subtype: String?): Boolean = subtype.equals(SUBTYPE, ignoreCase = true)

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
            "M03", "M3", "NETWORK" -> "M03"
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

    /** Figma floor labels → canonical Food statuses. */
    fun normalizeOrderStatus(raw: String?): String? {
        val key = raw?.trim()?.uppercase().orEmpty()
        return when (key) {
            "", "NULL" -> null
            "PLACED", "ACCEPTED" -> "PLACED"
            "PREPARING" -> "PREPARING"
            "READY" -> "READY"
            "CONFIRMED" -> "CONFIRMED"
            "COMPLETED", "FULFILLED", "SERVED" -> "COMPLETED"
            "CANCELLED", "CANCELED" -> "CANCELLED"
            else -> null
        }
    }

    fun salesOrderStatuses(): List<String> = listOf("Accepted", "Preparing", "Ready", "Fulfilled", "Cancelled")

    fun purchaseOrderStatuses(): List<String> = listOf("Placed", "Confirmed", "Completed", "Cancelled")

    fun isPurchaseOrder(mode: String?, sideLabel: String?): Boolean {
        if (mode.equals("PURCHASE_ORDER", ignoreCase = true)) return true
        return sideLabel?.startsWith("Purchase", ignoreCase = true) == true
    }

    fun isItemized(entryMode: String?): Boolean =
        entryMode?.contains("Item", ignoreCase = true) == true

    data class PosInput(
        val lane: String,
        val entryMode: String,
        val amount: String?,
        val lines: List<OperatingLineBody>,
        val channelName: String?,
        val paymentState: String?,
        val counterpartyName: String? = null,
        val tableName: String? = null,
        val covers: String? = null,
        val serviceCharge: String? = null,
        val platformOrderId: String? = null,
        val packaging: String? = null,
        val idempotencyKey: String? = null,
    )

    fun validatePos(input: PosInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val itemized = isItemized(input.entryMode)
        if (itemized && input.lines.isEmpty()) {
            errors["lines"] = "Add at least one item, or switch to a quick amount."
        }
        if (!itemized && input.amount.isNullOrBlank()) {
            errors["amount"] = "Enter a quick amount. A quick amount never moves stock."
        }
        val lane = input.lane.trim()
        when {
            lane.equals("In-dining", true) || lane.equals("In dining", true) -> {
                if (input.tableName.isNullOrBlank()) errors["tableName"] = "Add the table name."
            }
            lane.equals("Cloud", true) || lane.equals("Aggregator", true) -> {
                if (input.platformOrderId.isNullOrBlank()) errors["platformOrderId"] = "Add the platform order id."
            }
        }
        val charge = input.serviceCharge?.trim().orEmpty()
        if (charge.isNotEmpty()) {
            val value = charge.toBigDecimalOrNull()
            if (value == null || value.signum() < 0) errors[FIELD_SERVICE_CHARGE] = "Service charge cannot be negative."
        }
        val pay = input.paymentState?.trim().orEmpty()
        if (pay.isBlank()) errors[FIELD_PAYMENT_STATE] = "Choose received, part paid, or pay later."
        if (pay.contains("later", true) || pay.contains("credit", true)) {
            if (input.counterpartyName.isNullOrBlank()) {
                errors[FIELD_COUNTERPARTY] = "A named customer is required when a balance remains."
            }
        }
        return errors
    }

    fun posSaleDraft(input: PosInput): TradingEventDraft {
        val lane = input.lane.trim()
        val inDining = lane.equals("In-dining", true) || lane.equals("In dining", true)
        val cloud = lane.equals("Cloud", true) || lane.equals("Aggregator", true)
        val table = input.tableName?.trim()?.ifBlank { null }
        return TradingEventDraft(
            eventType = "SALE",
            title = when {
                inDining && table != null -> "Table $table"
                cloud -> input.platformOrderId?.let { "Cloud $it" } ?: "Cloud bill"
                else -> "Takeaway"
            },
            amount = if (isItemized(input.entryMode)) null else input.amount,
            note = if (cloud) "Platform settlement is a later Collection. This bill posts revenue now." else null,
            channelName = input.channelName ?: lane.ifBlank { null },
            counterpartyName = input.counterpartyName?.trim()?.ifBlank { null },
            paymentStatus = null,
            lines = input.lines.takeIf { it.isNotEmpty() },
            contract = OperatingContractBody(
                entryMode = if (isItemized(input.entryMode)) "ITEMIZED" else "QUICK",
                paymentState = when {
                    input.paymentState?.contains("part", true) == true -> "PART_PAID"
                    input.paymentState?.contains("later", true) == true ||
                        input.paymentState?.contains("credit", true) == true -> "PAY_LATER"
                    else -> "RECEIVED"
                },
                tableName = table,
                tableNumber = table,
                covers = input.covers?.trim()?.ifBlank { null },
                serviceCharge = input.serviceCharge?.trim()?.ifBlank { null },
                platformOrderId = input.platformOrderId?.trim()?.ifBlank { null },
                packaging = input.packaging?.trim()?.ifBlank { null },
            ),
            idempotencyKey = input.idempotencyKey,
        )
    }

    data class KotSendInput(
        val tableName: String? = null,
        val covers: String? = null,
        val channelName: String?,
        val heldLines: List<OperatingKotHeldLineBody>,
        val kotId: String? = null,
        val idempotencyKey: String? = null,
    )

    fun validateKotSend(input: KotSendInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        if (input.channelName.isNullOrBlank()) errors[FIELD_CHANNEL] = "Order channel is required."
        if (input.heldLines.any { it.itemName.isBlank() }) errors[FIELD_HELD_LINES] = "Each KOT line needs a name."
        return errors
    }

    fun kotSendDraft(input: KotSendInput): TradingEventDraft = TradingEventDraft(
        eventType = "ORDER",
        title = input.tableName?.let { "KOT Table $it" } ?: "KOT Send",
        amount = null,
        note = null,
        channelName = input.channelName,
        counterpartyName = null,
        paymentStatus = "NONE",
        contract = OperatingContractBody(
            kotAction = "SEND",
            kotId = input.kotId?.trim()?.ifBlank { null },
            tableName = input.tableName?.trim()?.ifBlank { null },
            tableNumber = input.tableName?.trim()?.ifBlank { null },
            covers = input.covers?.trim()?.ifBlank { null },
            heldLines = input.heldLines.takeIf { it.isNotEmpty() },
            orderStatus = "PLACED",
        ),
        idempotencyKey = input.idempotencyKey,
    )

    data class KotFireInput(
        val parentEventId: String?,
        val kotId: String?,
        val heldLines: List<OperatingKotHeldLineBody> = emptyList(),
        val channelName: String? = null,
        val idempotencyKey: String? = null,
    )

    fun validateKotFire(input: KotFireInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        if (input.parentEventId.isNullOrBlank() && input.kotId.isNullOrBlank()) {
            errors[FIELD_KOT_ID] = "Choose the kitchen ticket to fire."
        }
        return errors
    }

    fun kotFireDraft(input: KotFireInput): TradingEventDraft = TradingEventDraft(
        eventType = "UPDATE",
        title = "KOT Fire",
        amount = null,
        note = null,
        channelName = input.channelName,
        counterpartyName = null,
        paymentStatus = "NONE",
        parentEventId = input.parentEventId,
        contract = OperatingContractBody(
            kotAction = "FIRE",
            kotId = input.kotId?.trim()?.ifBlank { null },
            heldLines = input.heldLines.takeIf { it.isNotEmpty() },
        ),
        idempotencyKey = input.idempotencyKey,
    )

    fun isKotTicket(row: OperatingActivityDto): Boolean {
        val type = row.eventType.trim().uppercase()
        if (type != "ORDER" && type != "UPDATE" && type != "KOT_SEND" && type != "KOT_FIRE") return false
        return !row.kotId.isNullOrBlank() || !row.clientKey.isNullOrBlank()
    }

    fun kotTicketId(row: OperatingActivityDto): String? =
        row.kotId?.trim()?.ifBlank { null } ?: row.clientKey?.trim()?.ifBlank { null }

    fun reprintKind(): String = REPRINT_KIND

    fun isValidKotReprint(document: OperatingDocumentDto, expectedKotId: String?): Boolean {
        if (!document.kind.equals("KOT", true)) return false
        if (!document.reprint) return false
        val id = document.kot?.kotId ?: document.documentNumber
        if (expectedKotId.isNullOrBlank()) return id.isNotBlank()
        return id.equals(expectedKotId, ignoreCase = true)
    }

    fun fieldForServerMessage(message: String): String? {
        val text = message.lowercase()
        return when {
            text.contains("service charge") -> FIELD_SERVICE_CHARGE
            text.contains("kitchen ticket") || text.contains("kot") && text.contains("choose") -> FIELD_KOT_ID
            text.contains("held line") || text.contains("kot line") -> FIELD_HELD_LINES
            text.contains("named customer") || text.contains("counterparty") || text.contains("customer is required") -> FIELD_COUNTERPARTY
            text.contains("channel") -> FIELD_CHANNEL
            text.contains("received, part paid") || text.contains("pay later") || text.contains("payment") -> FIELD_PAYMENT_STATE
            else -> null
        }
    }
}

/** Keep the draft-scoped idempotency key so a retry cannot double-post. */
fun OperatingCaptureDraft.toRestaurant() = TradingEventDraft(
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
