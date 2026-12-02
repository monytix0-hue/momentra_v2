package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.foundation.layout.navigationBarsPadding
import com.example.momentra.data.api.HsnLookupResultDto
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingPaymentDto
import com.example.momentra.data.api.ApiResultException
import com.example.momentra.data.api.OperatingConsumptionLineBody
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingKotHeldLineBody
import com.example.momentra.ui.shell.business.restaurant.RestaurantCapture
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture
import com.example.momentra.ui.shell.business.retail.RetailCapture
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.marketing.MarketingClientQuickAddCopy
import com.example.momentra.ui.shell.business.marketing.MarketingOwnQuickAddCopy
import com.example.momentra.ui.shell.business.setup.BusinessSetupAmountFormatting
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.RestaurantEmber
import com.example.momentra.ui.theme.RetailRose
import com.example.momentra.ui.theme.ServicesTeal
import kotlinx.coroutines.launch
import java.math.BigDecimal
import java.math.RoundingMode
import java.text.NumberFormat
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale

internal val SheetElevated = BusinessSheetTokens.border
internal val SheetFieldBg = BusinessSheetTokens.field
internal val SheetHigh = BusinessSheetTokens.border
internal val SheetInk = BusinessSheetTokens.text
internal val SheetMuted = BusinessSheetTokens.muted
internal val SheetBrand = Color(0xFFC9BFFF)
internal val SheetOnBrand = Color(0xFF2F009C)
internal val SheetAccent = Color(0xFFB7B8FF)
internal val SheetBorder = BusinessSheetTokens.border
internal val SheetIdentity = Color(0xFF6C4EF2)

data class OperatingCaptureDraft(
    val eventType: String,
    val title: String,
    val amount: String?,
    val note: String?,
    val channelName: String?,
    val counterpartyName: String?,
    val paymentStatus: String?,
    val occurredAt: String?,
    val quantity: String? = null,
    val unit: String? = null,
    val unitPrice: String? = null,
    val itemName: String? = null,
    val parentEventId: String? = null,
    val revisesEventId: String? = null,
    val masterKind: String? = null,
    val conversionToBase: String? = null,
    val dueAt: String? = null,
    val contract: com.example.momentra.data.api.OperatingContractBody? = null,
    val masterId: String? = null,
    val rejectedQuantity: String? = null,
    val masterGstApplicable: String? = null,
    val masterGstClassification: String? = null,
    val masterGstRate: String? = null,
    val masterPriceIncludesGst: String? = null,
    val masterSalePriceIncludesGst: String? = null,
    val masterPurchasePriceIncludesGst: String? = null,
    val masterPurchasePrice: String? = null,
    val masterGstEffectiveFrom: String? = null,
    val masterHsn: String? = null,
    val masterGstRegistration: String? = null,
    val masterBusinessState: String? = null,
    val masterBillingState: String? = null,
    val masterDeliveryState: String? = null,
    val masterGstin: String? = null,
    val reportingMode: String? = null,
    val metricCode: String? = null,
    val budgetCategory: String? = null,
    val activityStatus: String? = null,
    val attributedSales: String? = null,
    val revisionKind: String? = null,
    val costBasis: String? = null,
    val overlapDeduped: Boolean? = null,
    val creativeVersion: String? = null,
    val resultSource: String? = null,
    val idempotencyKey: String? = null,
    val effectiveFrom: String? = null,
    val periodStart: String? = null,
    val periodEnd: String? = null,
    val supersedesEventId: String? = null,
    /** Itemized draft lines. When present these are sent instead of the single item/quantity pair. */
    val lines: List<com.example.momentra.data.api.OperatingLineBody>? = null,
    /** Row version a PATCH must still match (409 on a stale edit / void / status change). */
    val expectedVersion: Int? = null,
)

private val dayFormat = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH)
private val moneyFormat = NumberFormat.getNumberInstance(Locale.ENGLISH).apply {
    minimumFractionDigits = 2
    maximumFractionDigits = 2
}

private fun money(raw: String?): BigDecimal =
    amountBd(raw)?.setScale(2, RoundingMode.HALF_UP) ?: BigDecimal.ZERO.setScale(2)

/** Strip Indian commas / ₹ before BigDecimal parse so formatted AmountBlock values still save. */
private fun amountPlain(raw: String?): String =
    BusinessSetupAmountFormatting.plainAmount(raw.orEmpty())

private fun amountBd(raw: String?): BigDecimal? =
    amountPlain(raw).toBigDecimalOrNull()

private fun formatMoney(value: BigDecimal, currency: String): String {
    val text = moneyFormat.format(value)
    return if (currency.equals("INR", ignoreCase = true)) "₹$text" else "$text $currency"
}

private fun contextLine(model: OperatingProjectionDto): String {
    val role = OperatingMomentCatalog.roles.firstOrNull { it.first == model.role }?.second ?: "Member"
    val title = model.title.orEmpty().trim()
    return if (title.isEmpty()) role else "$role · $title"
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OperatingSheetScrim(
    onDismiss: () -> Unit,
    accent: Color = Color(0xFF10B981),
    surface: Color = Color(0xFF1C1926),
    border: Color = Color(0xFF2A2538),
    /** Top corner radius — Retail Figma sheets use 28. */
    topCorner: androidx.compose.ui.unit.Dp = 24.dp,
    /** Trading / Dist capture needs the full sheet so payment + channel aren't clipped. */
    expandFully: Boolean = false,
    content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = expandFully)
    val shape = androidx.compose.foundation.shape.RoundedCornerShape(topStart = topCorner, topEnd = topCorner)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = surface,
        shape = shape,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .then(if (expandFully) Modifier.fillMaxHeight(0.94f) else Modifier)
                .navigationBarsPadding()
        ) {
            content()
        }
    }
}

/** Which state field a capture sheet's picker is editing. */
internal enum class StatePickerField { BUSINESS, BILLING }

internal class CaptureForm(
    channel: String,
    choice: String,
    unit: String,
    masterKind: String,
    receiptState: String,
    detail: String,
) {    var eventDate by mutableStateOf(LocalDate.now())
    var dateOpen by mutableStateOf(false)
    var dueDate by mutableStateOf(LocalDate.now())
    var dueDateOpen by mutableStateOf(false)
    var goodsDueDate by mutableStateOf(LocalDate.now())
    var goodsDueOpen by mutableStateOf(false)
    var monthOpen by mutableStateOf(false)
    var amount by mutableStateOf("")
    var channel by mutableStateOf(channel)
    var party by mutableStateOf("")
    var purpose by mutableStateOf("")
    var note by mutableStateOf("")
    var choice by mutableStateOf(choice)
    var moreOpen by mutableStateOf(false)
    var error by mutableStateOf<String?>(null)
    var link by mutableStateOf("")
    var itemName by mutableStateOf("")
    var quantity by mutableStateOf("")
    var quantityReceived by mutableStateOf("")
    var unit by mutableStateOf(unit)
    var unitPrice by mutableStateOf("")
    var parentId by mutableStateOf("")
    /** Latest remaining amount suggested for TRD settlement prefill (`settlementPrefill`). */
    var settlementAmountSuggestion by mutableStateOf<String?>(null)
    var masterKind by mutableStateOf(masterKind)
    var entryMode by mutableStateOf("Quick amount")
    /** Itemized cart for POS-style capture; mirrors iOS `savedLines`. */
    var savedLines by mutableStateOf<List<com.example.momentra.data.api.OperatingLineBody>>(emptyList())
    var consumptionItem by mutableStateOf("")
    var consumptionQty by mutableStateOf("")
    var consumptionUnit by mutableStateOf("")
    var consumptionLines by mutableStateOf<List<OperatingConsumptionLineBody>>(emptyList())
    /** Manufacturing P1 typed fields (replaces the borrowed note / receivedAmount / detail slots). */
    val mfg = com.example.momentra.ui.shell.business.manufacturing.ManufacturingFormState()
    /** Consumer Services P1 capture extras (tip / discount / split / package / cancel fee / refund). */
    val svc = com.example.momentra.ui.shell.business.service.ConsumerP1FormState()
    var receiptState by mutableStateOf(receiptState)
    /** DST-QA-03/04 — UTR / cheque number; required for UPI and Cheque. */
    var paymentReference by mutableStateOf("")
    /** DST/TRD inline validation: field key → red message (`34:16767`, `33:16306`). */
    var fieldErrors by mutableStateOf<Map<String, String>>(emptyMap())
    /** On-hand qty of the picked SKU, for the Stock prior → delta → result footer. */
    var priorOnHand by mutableStateOf<String?>(null)
    /** Hub hook: client-side validation failed (shows the `81:16461` card). */
    var onValidationFailed: (() -> Unit)? = null
    var ownership by mutableStateOf("Owned")
    var stockAction by mutableStateOf("Set current stock")
    var stockReason by mutableStateOf("Stocktake")
    var receivedAmount by mutableStateOf("")
    var productMasterId by mutableStateOf<String?>(null)
    /** Linked master for a `MASTERS` capture; linking by id keeps identity stable. */
    var masterId by mutableStateOf<String?>(null)
    var lovKind by mutableStateOf<String?>(null)
    var typeInKind by mutableStateOf<String?>(null)
    var localMasters by mutableStateOf<List<OperatingLovOption>>(emptyList())
    /** Live `listMasters` for product HSN/GST prefill (merged with projection at apply time). */
    var catalogueMasters by mutableStateOf<List<OperatingMasterDto>>(emptyList())
    var taxMode by mutableStateOf("Not configured")
    var taxAmount by mutableStateOf("")
    var gstRate by mutableStateOf("")
    var supplyChoice by mutableStateOf("")
    /** Highlight Supply / GST rate when Save is blocked for missing Inclusive/Exclusive tax fields. */
    var highlightSupply by mutableStateOf(false)
    var highlightGstRate by mutableStateOf(false)
    var gstDetailsOpen by mutableStateOf(false)
    var gstApplicable by mutableStateOf("Not sure")
    var gstClassification by mutableStateOf("Taxable")
    var hsn by mutableStateOf("")
    /** Optional purchase price on product master create (sell uses [unitPrice]). */
    var purchasePrice by mutableStateOf("")
    var masterPriceIncludes by mutableStateOf("Use business default")
    var masterSaleIncludes by mutableStateOf("Use business default")
    var masterPurchaseIncludes by mutableStateOf("Use business default")
    var gstEffectiveFrom by mutableStateOf("")
    var partyGstRegistration by mutableStateOf("Not sure")
    var businessState by mutableStateOf("")
    var billingState by mutableStateOf("")
    var deliveryState by mutableStateOf("")
    /** Which state picker the capture sheet has open, or `null` when none is. */
    var statePicker by mutableStateOf<StatePickerField?>(null)
    var partyGstin by mutableStateOf("")
    var supplierPhone by mutableStateOf("")
    var supplierAddress by mutableStateOf("")
    var expenseGroup by mutableStateOf("Premises")
    var reportingMode by mutableStateOf("Incremental")
    var metricCode by mutableStateOf("LEADS")
    var activityStatus by mutableStateOf("IN_PROGRESS")
    var costBasis by mutableStateOf("Agency borne")
    var overlapDeduped by mutableStateOf(false)
    var creativeVersion by mutableStateOf("1")
    var resultSource by mutableStateOf("")
    var periodStart by mutableStateOf("")
    var periodEnd by mutableStateOf("")
    var supersedesId by mutableStateOf("")
    var idempotencyKey by mutableStateOf(java.util.UUID.randomUUID().toString())
    var originalCurrency by mutableStateOf("")
    var fxRate by mutableStateOf("")
    var returnDirection by mutableStateOf("Customer return")
    var goodsOutcome by mutableStateOf("To stock")
    var goodsStatusLabel by mutableStateOf("Deliver later")
    var orderSideLabel by mutableStateOf("Sales order")
    var movementLabel by mutableStateOf("Outgoing sale")
    var returnReason by mutableStateOf("")
    var expenseCategory by mutableStateOf("")
    var detail by mutableStateOf(detail)
    /** `HOLD` capture (`TRD-QA-HOLD`): freeze an order or a dispatch without moving it. */
    var holdTarget by mutableStateOf("Order")
    var holdReason by mutableStateOf("")
    /** `TRANSFER` capture (`TRD-QA-TRANSFER`): move the same quantity between two locations. */
    var transferFromName by mutableStateOf("")
    var transferToName by mutableStateOf("")
    var transferFromId by mutableStateOf<String?>(null)
    var transferToId by mutableStateOf<String?>(null)
    /** `REPRINT` capture (`TRD-QA-REPRINT`): a read, never a new document. */
    var reprintKind by mutableStateOf("INVOICE")
    var reprintSourceId by mutableStateOf("")
    /** Spice Route POS / KOT fields — unused on other families. */
    var posLane by mutableStateOf("In-dining")
    var tableName by mutableStateOf("")
    var covers by mutableStateOf("")
    var serviceCharge by mutableStateOf("")
    var platformOrderId by mutableStateOf("")
    var packaging by mutableStateOf("")
    var kotId by mutableStateOf("")
    var heldLines by mutableStateOf<List<OperatingKotHeldLineBody>>(emptyList())
    /** BrightCare staff / room / location on Booking, Hold, and Transfer. */
    var staffMasterId by mutableStateOf<String?>(null)
    var roomName by mutableStateOf("")
    var roomMasterId by mutableStateOf<String?>(null)
    var locationName by mutableStateOf("")
    var advanceApplied by mutableStateOf(false)
    /** Consumer Services booking / hold / reschedule start time (date = [eventDate]) and length. */
    var slotTime by mutableStateOf(com.example.momentra.ui.shell.business.service.ConsumerCapture.defaultSlotTime())
    var slotMinutes by mutableStateOf(com.example.momentra.ui.shell.business.service.ConsumerCapture.DEFAULT_DURATION_MINUTES)
    /** Full ISO start (never null, never date-only) for Consumer appointment writes. */
    val slotStartIso: String
        get() = com.example.momentra.ui.shell.business.service.ConsumerCapture.slotStart(eventDate, slotTime)
    val slotEndIso: String?
        get() = com.example.momentra.ui.shell.business.service.ConsumerCapture.slotEnd(slotStartIso, slotMinutes)

    val dateText: String get() = eventDate.format(dayFormat)
    val dueDateText: String get() = dueDate.format(dayFormat)
    val goodsDueText: String get() = goodsDueDate.format(dayFormat)

    fun applySeed(row: OperatingActivityDto) {
        amount = row.amount.orEmpty()
        party = row.counterpartyName.orEmpty()
        channel = row.channelName ?: channel
        note = row.note.orEmpty()
        purpose = row.title
        itemName = row.title
        quantity = row.quantity.orEmpty()
        unit = row.unit ?: unit
        parentId = row.parentEventId.orEmpty()
        val type = row.eventType.uppercase()
        val side = row.orderSide?.trim()?.uppercase().orEmpty()
        orderSideLabel = when {
            type == "PURCHASE_ORDER" || side == "PURCHASE" -> "Purchase order"
            side == "SALES" || side == "SALE" -> "Sales order"
            else -> orderSideLabel
        }
        when (row.entryMode?.trim()?.uppercase()) {
            "ITEMIZED", "ITEMISED" -> entryMode = "Itemized"
            "QUICK" -> entryMode =
                if (type == "PURCHASE" || type == "VENDOR") "Quick cost" else "Quick amount"
            else -> Unit
        }
        row.lines?.takeIf { it.isNotEmpty() }?.let { activityLines ->
            savedLines = activityLines.map { line ->
                com.example.momentra.data.api.OperatingLineBody(
                    itemName = line.itemName,
                    quantity = line.quantity,
                    unit = line.unit,
                    unitPrice = line.unitPrice,
                    masterId = line.masterId,
                )
            }
            if (!entryMode.contains("Item", ignoreCase = true)) {
                entryMode = "Itemized"
            }
        }
    }

    fun applyBrowserSelection(selection: OperatingBrowserSelection, mode: String, model: OperatingProjectionDto) {
        when (selection.browserKind) {
            OperatingBrowserKind.OpenOrders -> {
                parentId = selection.id
                if (itemName.isBlank()) itemName = selection.name
                selection.party?.takeIf { it.isNotBlank() }?.let { party = it }
                selection.unitPrice?.takeIf { it.isNotBlank() }?.let { amount = it.removePrefix("₹").trim() }
                selection.unit?.takeIf { it.isNotBlank() }?.let { unit = OperatingSeedUoms.canonical(it) }
                selection.onHand?.takeIf { it.isNotBlank() && quantity.isBlank() }?.let { quantity = it }
                model.activity.firstOrNull { it.id == selection.id }?.let { row ->
                    applyOpenOrderLinePrefill(row, mode, model)
                }
                return
            }
            OperatingBrowserKind.Batch -> {
                commitPendingLineIfDifferentProduct(selection.name, selection.id)
                itemName = selection.name
                purpose = selection.name
                productMasterId = selection.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
                masterId = productMasterId
                selection.unit?.takeIf { it.isNotBlank() }?.let { unit = OperatingSeedUoms.canonical(it) }
                selection.onHand?.takeIf { it.isNotBlank() }?.let { quantity = it }
                    ?: run { if (quantity.isBlank()) quantity = "1" }
                selection.code?.takeIf { it.isNotBlank() && note.isBlank() }?.let { note = "Batch $it" }
                return
            }
            else -> Unit
        }
        commitPendingLineIfDifferentProduct(selection.name, selection.id)
        itemName = selection.name
        purpose = selection.name
        priorOnHand = selection.onHand?.takeIf { it.isNotBlank() }
        productMasterId = selection.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
        masterId = productMasterId
        if (quantity.isBlank()) quantity = "1"
        selection.unit?.takeIf { it.isNotBlank() }?.let {
            // Service durations ("45 min") stay as display units; SKU UOMs still canonicalize.
            unit = if (selection.browserKind == OperatingBrowserKind.Services) it
            else OperatingSeedUoms.canonical(it)
        }
        // Finalize Charge / Booking: amount-first sheets prefill from the catalogue price.
        if (mode in setOf("SERVICE", "APPOINTMENT") && amount.isBlank()) {
            selection.unitPrice?.takeIf { it.isNotBlank() }?.let { amount = it }
        }
        val masters = mergeOperatingMasters(catalogueMasters, model.masters.orEmpty())
        val master = resolveProductMasterForPrefill(
            OperatingLovOption(
                id = selection.id,
                name = selection.name,
                kind = "PRODUCT",
                unit = selection.unit,
                sellPrice = selection.unitPrice,
                purchasePrice = selection.unitPrice,
                hsn = null,
                gstRate = null,
            ),
            masters,
        )
        if (master != null) {
            applyProductMasterPrefill(
                master = master,
                mode = mode,
                option = OperatingLovOption(
                    id = master.id.ifBlank { selection.id },
                    name = selection.name,
                    kind = "PRODUCT",
                    unit = selection.unit ?: master.unit,
                    sellPrice = selection.unitPrice ?: master.sellPrice,
                    purchasePrice = selection.unitPrice ?: master.purchasePrice,
                    hsn = master.hsn,
                    gstRate = master.gstRate,
                    salePriceIncludesGst = master.salePriceIncludesGst,
                    purchasePriceIncludesGst = master.purchasePriceIncludesGst,
                ),
                optionUnitPrice = selection.unitPrice,
            )
        } else if (priceFieldEmpty(unitPrice)) {
            selection.unitPrice?.takeIf { it.isNotBlank() && !isZeroPrice(it) }?.let {
                unitPrice = BusinessSetupAmountFormatting.formatIndianAmount(amountPlain(it.removePrefix("₹").trim()))
            }
        }
    }

    private fun tradingSettlementMode(mode: String, model: OperatingProjectionDto): Boolean =
        model.subtype in setOf("TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP") &&
            mode in setOf("COLLECTION", "PAYMENT")

    fun applyTradingSettlementObligation(option: OperatingLovOption, model: OperatingProjectionDto) {
        val priorParent = parentId
        val row = model.paymentReadiness.firstOrNull { it.id == option.id }
        parentId = option.id
        val remaining = row?.amount?.takeIf { it.isNotBlank() } ?: option.detailAmount.orEmpty()
        if (remaining.isNotBlank()) {
            amount = TradingQuickAddPolicy.settlementPrefill(
                sourceChanged = priorParent != option.id,
                current = amount,
                previousSuggestion = settlementAmountSuggestion,
                remaining = remaining,
            )
            settlementAmountSuggestion = remaining
        }
        row?.counterpartyName?.takeIf { it.isNotBlank() }?.let { party = it }
    }

    fun clearTradingSettlementSource() {
        parentId = ""
        amount = ""
        party = ""
        settlementAmountSuggestion = null
    }

    /**
     * Append the pending editor row to [savedLines] and clear the editor for the next SKU.
     * Returns false when there is nothing to commit.
     */
    fun commitPendingLine(): Boolean {
        val name = itemName.trim()
        if (name.isBlank()) return false
        val lineTax = when (taxMode) {
            "Inclusive" -> "INCLUSIVE"
            "Exclusive" -> "EXCLUSIVE"
            else -> null
        }
        savedLines = savedLines + com.example.momentra.data.api.OperatingLineBody(
            itemName = name,
            quantity = amountPlain(quantity).ifBlank { null },
            unit = unit.ifBlank { null },
            unitPrice = amountPlain(unitPrice).ifBlank { null },
            masterId = productMasterId,
            taxMode = lineTax,
            gstRate = if (lineTax == null) null
            else gstRate.filter { it.isDigit() || it == '.' }.ifBlank { null },
        )
        itemName = ""
        quantity = ""
        unitPrice = ""
        productMasterId = null
        // Keep HSN / GST on the document for the next line unless the next SKU overwrites.
        return true
    }

    /** True when [incomingName]/[incomingId] is the same product still in the pending editor. */
    fun isSamePendingProduct(incomingName: String, incomingId: String?): Boolean {
        if (itemName.isBlank()) return false
        val cleanIncoming = incomingId?.takeUnless {
            it.startsWith("local-") || it.startsWith("seed-") || it.startsWith("channel-")
        }
        val pendingId = productMasterId
        if (pendingId != null && cleanIncoming != null) return pendingId == cleanIncoming
        return itemName.equals(incomingName, ignoreCase = true)
    }

    /** Commit the pending row when picking a different product so multi-line carts keep prior SKUs. */
    fun commitPendingLineIfDifferentProduct(incomingName: String, incomingId: String?): Boolean {
        if (itemName.isBlank()) return false
        if (isSamePendingProduct(incomingName, incomingId)) return false
        return commitPendingLine()
    }

    fun applyLov(kind: String, option: OperatingLovOption, mode: String, model: OperatingProjectionDto) {
        if (isCustomLovSentinel(option)) {
            typeInKind = kind
            return
        }
        when (kind.uppercase()) {
            "PRODUCT" -> {
                commitPendingLineIfDifferentProduct(option.name, option.id)
                itemName = option.name
                if (mode == "STOCK") purpose = option.name
                productMasterId = option.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
                OperatingSeedUoms.canonical(option.unit).takeIf { it.isNotBlank() }?.let { unit = it }
                if (quantity.isBlank()) quantity = "1"
                // Catalogue table + projection — HSN/GST live on MASTER even when EVENT duplicate lacks them.
                val master = resolveProductMasterForPrefill(
                    option,
                    mergeOperatingMasters(catalogueMasters, model.masters.orEmpty()),
                )
                if (master != null && master.id.isNotBlank() &&
                    !master.id.startsWith("local-") && !master.id.startsWith("seed-")
                ) {
                    productMasterId = master.id
                }
                applyProductMasterPrefill(
                    master = master,
                    mode = mode,
                    option = option,
                )
            }
            OperatingLovKind.EXPENSE_PAYEE -> party = option.name
            "BUYER", "CUSTOMER", "SUPPLIER", "PAYEE", "STAFF" -> {
                party = option.name
                applyPartySupply(option.name, model)
            }
            "CHANNEL" -> channel = option.name
            "LOCATION" -> {
                if (mode == "TRANSFER") {
                    if (transferFromName.isBlank()) transferFromName = option.name
                    else transferToName = option.name
                }
                channel = option.name
            }
            "EXPENSE_CATEGORY", "EXPENSE_TYPE" -> {
                expenseCategory = option.name
                expenseGroup = option.name.substringBefore(" ·").ifBlank { option.name }
            }
            "UOM" -> unit = option.name
            "PAYMENT_METHOD" -> detail = option.name
            "PAYMENT_TERMS" -> link = option.name
            "CARRIER" -> purpose = option.name
            "STOCK_REASON" -> stockReason = option.name
            "RETURN_REASON" -> returnReason = option.name
            "REASON" -> {
                if (mode == "HOLD") holdReason = option.name else purpose = option.name
            }
            "NOTE" -> note = option.name
            "AMOUNT_NOW", "DOCUMENT_AMOUNT" -> {
                option.detailAmount?.takeIf { it.isNotBlank() }?.let { amount = it }
            }
            "LINE_QTY", "STOCK_QTY" -> {
                option.detailAmount?.takeIf { it.isNotBlank() }?.let { quantity = it }
                    ?: run {
                        if (option.name.any { it.isDigit() }) {
                            quantity = option.name.filter { it.isDigit() || it == '.' }
                        }
                    }
            }
            "PRICE" -> option.detailAmount?.takeIf { it.isNotBlank() }?.let { unitPrice = it }
            "SALES_ORDER", "PURCHASE_ORDER", "OPEN_ORDERS",
            "PENDING_DELIVERIES", "RETURNABLE", "PENDING_REQUESTS",
            "OPEN_INVOICES", "OPEN_PAYABLES",
            -> {
                if (
                    tradingSettlementMode(mode, model) &&
                    kind.uppercase() in setOf("OPEN_INVOICES", "OPEN_PAYABLES", "OBLIGATION")
                ) {
                    applyTradingSettlementObligation(option, model)
                } else {
                    parentId = option.id
                    option.detailAmount?.takeIf {
                        it.isNotBlank() && kind.uppercase() in setOf("OPEN_INVOICES", "OPEN_PAYABLES", "OBLIGATION")
                    }?.let { amount = it }
                    model.activity.firstOrNull { it.id == option.id }?.let { row ->
                        row.counterpartyName?.takeIf { it.isNotBlank() }?.let { party = it }
                        row.channelName?.takeIf { it.isNotBlank() }?.let { channel = it }
                        row.quantity?.takeIf { it.isNotBlank() }?.let { quantity = it }
                        row.unit?.takeIf { it.isNotBlank() }?.let { unit = it }
                        if (itemName.isBlank()) itemName = row.title
                        val kindUpper = kind.uppercase()
                        val modeUpper = mode.uppercase()
                        if (
                            kindUpper == "PENDING_DELIVERIES" &&
                            modeUpper == "SHIPMENT" &&
                            model.subtype in setOf("TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP")
                        ) {
                            val remaining = TradingDeliveryPrefillPolicy.remainingLines(
                                row,
                                model.activity,
                                TradingDeliveryPrefillPolicy.shipmentConsumingTypes,
                            )
                            if (remaining.isNotEmpty()) {
                                savedLines = remaining
                                TradingDeliveryPrefillPolicy.sumLineQty(remaining).takeIf { it.isNotBlank() }?.let { quantity = it }
                            } else {
                                savedLines = emptyList()
                            }
                        } else if (
                            kindUpper in setOf("OPEN_ORDERS", "SALES_ORDER", "PURCHASE_ORDER") &&
                            modeUpper in setOf("SALE", "PURCHASE")
                        ) {
                            applyOpenOrderLinePrefill(row, mode, model)
                        }
                    }
                    model.paymentReadiness.firstOrNull { it.id == option.id }?.let { row ->
                        row.counterpartyName?.takeIf { it.isNotBlank() }?.let { party = it }
                        row.amount.takeIf { it.isNotBlank() }?.let { amount = it }
                    }
                }
            }
            "OBLIGATION" -> {
                if (tradingSettlementMode(mode, model)) {
                    applyTradingSettlementObligation(option, model)
                } else {
                    parentId = option.id
                    option.detailAmount?.takeIf { it.isNotBlank() }?.let { amount = it }
                    model.paymentReadiness.firstOrNull { it.id == option.id }?.counterpartyName
                        ?.takeIf { it.isNotBlank() }
                        ?.let { party = it }
                }
            }
            "LINKED_SOURCE" -> {
                itemName = option.name
                parentId = option.id
            }
        }
    }

    /**
     * Prefill itemized cart from an open ORDER (sale / purchase) — iOS `applyOpenOrderLinePrefill` parity.
     */
    fun applyOpenOrderLinePrefill(row: OperatingActivityDto, mode: String, model: OperatingProjectionDto) {
        if (party.isBlank()) row.counterpartyName?.takeIf { it.isNotBlank() }?.let { party = it }
        if (channel.isBlank()) row.channelName?.takeIf { it.isNotBlank() }?.let { channel = it }
        val consuming = TradingDeliveryPrefillPolicy.consumingTypes(mode)
        val remaining = TradingDeliveryPrefillPolicy.remainingLines(
            row,
            model.activity,
            consuming.ifEmpty { TradingDeliveryPrefillPolicy.saleConsumingTypes },
        )
        if (remaining.isNotEmpty()) {
            applyOpenOrderLines(remaining, row.title, mode, model)
        } else if (!row.lines.isNullOrEmpty()) {
            // Fully consumed — keep amount from browser but leave cart empty.
            savedLines = emptyList()
        } else if (amount.isBlank()) {
            (row.estimatedAmount ?: row.amount)?.takeIf { it.isNotBlank() }?.let { amount = it }
        }
    }

    fun applyOpenOrderLines(
        remaining: List<OperatingLineBody>,
        parentTitle: String,
        mode: String,
        model: OperatingProjectionDto,
    ) {
        val masters = mergeOperatingMasters(catalogueMasters, model.masters.orEmpty())
        val enriched = remaining.map { line -> enrichOpenOrderLineFromMaster(line, mode, masters) }
        savedLines = enriched
        if (mode.uppercase() in setOf("SALE", "PURCHASE")) {
            entryMode = "Itemized"
        }
        TradingDeliveryPrefillPolicy.sumLineQty(enriched).takeIf { it.isNotBlank() }?.let { quantity = it }
        enriched.firstOrNull()?.unit?.takeIf { it.isNotBlank() }?.let { unit = OperatingSeedUoms.canonical(it) }
        // Clear the pending editor so the cart list is the source of truth.
        itemName = ""
        unitPrice = ""
        productMasterId = null
        masterId = null
        // Document HSN + GST chips from the first enriched line (same as product LOV pick).
        enriched.firstOrNull()?.let { first ->
            val probe = OperatingLovOption(
                id = first.masterId.orEmpty(),
                name = first.itemName,
                kind = "PRODUCT",
                unit = first.unit,
                sellPrice = first.unitPrice,
                purchasePrice = first.unitPrice,
                hsn = null,
                gstRate = first.gstRate,
            )
            val master = resolveProductMasterForPrefill(probe, masters)
            applyProductMasterPrefill(
                master = master,
                mode = mode,
                option = OperatingLovOption(
                    id = master?.id?.takeIf { it.isNotBlank() } ?: first.masterId.orEmpty(),
                    name = first.itemName,
                    kind = "PRODUCT",
                    unit = first.unit ?: master?.unit,
                    sellPrice = first.unitPrice ?: master?.sellPrice,
                    purchasePrice = first.unitPrice ?: master?.purchasePrice,
                    hsn = master?.hsn,
                    gstRate = first.gstRate ?: master?.gstRate,
                    salePriceIncludesGst = master?.salePriceIncludesGst,
                    purchasePriceIncludesGst = master?.purchasePriceIncludesGst,
                ),
                optionUnitPrice = first.unitPrice,
            )
        }
    }

    /**
     * Prefill Sale/Purchase from product master / LOV option on every product pick.
     * Purchase → purchasePrice + purchasePriceIncludesGst; Sale → sellPrice/MRP + salePriceIncludesGst.
     * Always applies unit price / HSN / GST rate when the SKU has them (overwrite on pick).
     */
    fun applyProductMasterPrefill(
        master: OperatingMasterDto?,
        mode: String,
        option: OperatingLovOption? = null,
        optionUnitPrice: String? = null,
    ) {
        val rate = option?.gstRate ?: master?.gstRate
        displayGstRate(rate)?.let { gstRate = it }
        (option?.hsn ?: master?.hsn)?.takeIf { it.isNotBlank() }?.let { hsn = it }
        val includes = if (mode == "PURCHASE") {
            (option?.purchasePriceIncludesGst ?: master?.purchasePriceIncludesGst)?.takeIf { it.isNotBlank() }
        } else {
            (option?.salePriceIncludesGst ?: master?.salePriceIncludesGst)?.takeIf { it.isNotBlank() }
        }
        when (includes) {
            "YES" -> taxMode = "Inclusive"
            "NO" -> taxMode = "Exclusive"
            else -> {
                // Keep business default already seeded on the form; do not clear Inclusive/Exclusive.
            }
        }
        val candidates = if (mode == "PURCHASE") {
            listOfNotNull(option?.purchasePrice, master?.purchasePrice, optionUnitPrice)
        } else {
            listOfNotNull(option?.sellPrice, master?.sellPrice, option?.mrp, master?.mrp, optionUnitPrice)
        }
        candidates
            .mapNotNull { raw ->
                amountPlain(raw.removePrefix("₹").trim()).takeIf { p -> p.isNotBlank() && !isZeroPrice(p) }
            }
            .firstOrNull()
            ?.let { unitPrice = BusinessSetupAmountFormatting.formatIndianAmount(it) }
        highlightSupply = false
        highlightGstRate = false
    }

    private fun priceFieldEmpty(raw: String): Boolean =
        raw.isBlank() || isZeroPrice(raw)

    private fun isZeroPrice(raw: String): Boolean {
        val plain = amountPlain(raw.removePrefix("₹").trim())
        if (plain.isBlank()) return true
        return plain.toBigDecimalOrNull()?.signum() == 0
    }

    private fun applyPartySupply(name: String, model: OperatingProjectionDto) {
        val party = model.masters.orEmpty().firstOrNull {
            it.name.equals(name, ignoreCase = true) && it.kind.uppercase() in setOf("CUSTOMER", "BUYER", "SUPPLIER")
        } ?: return
        val business = model.gstState.orEmpty().trim()
        val supply = listOf(party.deliveryState, party.billingState, party.businessState)
            .firstOrNull { !it.isNullOrBlank() }
            .orEmpty()
            .trim()
        // Compare GST state codes: a master saved as "MH" and a business saved as "Maharashtra"
        // are the same state, and an exact-string compare used to charge IGST on that sale.
        val jurisdiction = IndiaStateCatalog.jurisdiction(business, supply) ?: return
        supplyChoice = jurisdiction
    }
}

private fun displayGstRate(raw: String?): String? {
    val value = raw?.trim().orEmpty()
    if (value.isEmpty()) return null
    return value.toBigDecimalOrNull()?.stripTrailingZeros()?.toPlainString() ?: value
}

private fun initialCaptureChoice(mode: String, variant: String): String = when {
    variant == "service" && mode == "SERVICE" -> "Collect now"
    variant == "service" && mode == "SPEND" -> "Paid now"
    variant == "service" && mode == "APPOINTMENT" -> "Booked"
    variant == "service" && mode == "STATUS" -> "Start"
    variant == "service" && mode == "ISSUE" -> "Issue"
    variant == "service" && mode == "BUDGET" -> "Charges"
    (variant == "trading" || variant == "distribution" || variant == "restaurant" || variant == "service") &&
        mode in setOf("PURCHASE", "SPEND") -> "Pay later"
    (variant == "trading" || variant == "distribution" || variant == "restaurant") &&
        mode in setOf("SALE", "SERVICE") -> "Received"
    (variant == "trading" || variant == "distribution" || variant == "restaurant" || variant == "service") &&
        mode == "SALE" -> "Received"
    variant == "restaurant" && mode == "ORDER" -> "Accepted"
    variant == "trading" && mode == "ORDER" -> "Placed"
    variant == "trading" && mode == "SHIPMENT" -> "In transit"
    variant == "distribution" && mode == "ORDER" -> "Placed"
    variant == "distribution" && mode == "SHIPMENT" -> "In transit"
    (variant == "client" || variant == "own") && mode == "RESULT" -> "Accepted"
    (variant == "client" || variant == "own") && mode == "SPEND" -> "Pending / unpaid"
    variant == "client" && mode == "COLLECTION" -> "Mark Received / Collect"
    variant == "own" && mode == "COLLECTION" -> "Linked campaign receipt"
    variant == "client" && mode == "TARGET" -> "Extend launch outcome"
    variant == "own" && mode == "TARGET" -> "Leads"
    (variant == "client" || variant == "own") && mode == "DELIVERABLE" -> "Deliverable"
    (variant == "client" || variant == "own") && mode == "COMPLETE" -> "Complete"
    (variant == "client" || variant == "own") && mode == "PARTNER" -> "Partner"
    (variant == "standard" || variant == "job") && mode == "SALE" -> "Received"
    (variant == "standard" || variant == "job") && mode == "ORDER" -> "Open"
    (variant == "standard" || variant == "job") && mode == "DELIVERY" -> "Delivered"
    (variant == "standard" || variant == "job") && mode == "STOCK" -> "Add"
    (variant == "standard" || variant == "job") && mode == "PURCHASE" -> "Pay later"
    (variant == "standard" || variant == "job") && mode == "SPEND" -> "Paid"
    (variant == "standard" || variant == "job") && mode == "UPDATE" -> "Update"
    (variant == "standard" || variant == "job") && mode == "PRODUCTION" -> "Completed"
    else -> defaultChoice(mode)
}

private fun counterSale(subtype: String?) = subtype == "RETAIL_STORE" || subtype == "RESTAURANT_FOOD"

private fun openingChoice(mode: String, variant: String, subtype: String?): String {
    val base = initialCaptureChoice(mode, variant)
    return if (counterSale(subtype) && mode == "SALE" && base == "Received") "Walk-in" else base
}

private fun openingChannel(mode: String, model: OperatingProjectionDto): String {
    val listed = model.life?.channels?.firstOrNull { it.isNotBlank() }
    if (!listed.isNullOrBlank()) return listed
    if (mode !in setOf("SALE", "SERVICE", "ORDER")) return ""
    return model.masters.orEmpty().firstOrNull { it.kind.equals("CHANNEL", true) && it.name.isNotBlank() }?.name.orEmpty()
}

private fun saleSettled(choice: String) =
    choice.equals("Received", true) ||
        choice.equals("Walk-in", true) ||
        choice.equals("Paid", true) ||
        choice.equals("Fully Paid", true)

private fun initialCaptureDetail(mode: String, variant: String): String =
    if ((variant == "client" || variant == "own") && mode == "DELIVERABLE") "Due" else ""

private fun initialServiceEntryMode(mode: String): String = when (mode) {
    "SERVICE" -> "From booking"
    "PURCHASE", "VENDOR" -> "Consumables"
    "APPOINTMENT" -> "Appointment"
    "STOCK" -> "Set current stock"
    else -> "Quick amount"
}

@Composable
fun OperatingCaptureSheet(
    title: String,
    icon: Int,
    eventType: String,
    mode: String,
    model: OperatingProjectionDto,
    channelLabel: String = "Channel",
    variant: String = "",
    onDismiss: () -> Unit,
    onSubmit: suspend (OperatingCaptureDraft) -> Unit,
    onDecide: (suspend (String, String) -> Unit)? = null,
    seed: OperatingActivityDto? = null,
    /** kind, name, unit, optional conversionToBase */
    onCreateMaster: (suspend (String, String, String?, String?) -> Unit)? = null,
    /** DST/TRD QA: reports whether the draft has user input (drives the Discard card). */
    onDirtyChange: ((Boolean) -> Unit)? = null,
    /** DST/TRD QA: client-side validation blocked the save (drives the Validation card). */
    onValidationFailed: (() -> Unit)? = null,
    /**
     * MKT Client (CLIENT_CAMPAIGN) QA-01…QA-10: when set with `variant = "client"`, the
     * dedicated `MarketingClientCaptureSheet` renders instead of the shared layout. Own
     * Business and every other vertical never pass this, so their sheets are unchanged.
     */
    onSubmitMarketingClient: ((com.example.momentra.ui.shell.business.marketing.MarketingClientFormValues) -> Unit)? = null,
    marketingClientServerErrors: Map<String, String> = emptyMap(),
) {
    val marketingClientMode = com.example.momentra.ui.shell.business.marketing.MarketingClientModes.forCode(mode)
        ?: com.example.momentra.ui.shell.business.marketing.MarketingClientModes.forCode(eventType)
    if (variant == "client" && onSubmitMarketingClient != null && marketingClientMode != null &&
        ClientMarketingHub.isClient(model.subtype)
    ) {
        com.example.momentra.ui.shell.business.marketing.MarketingClientCaptureSheet(
            mode = marketingClientMode,
            model = model,
            theme = com.example.momentra.ui.shell.business.marketing.ClientMarketingSheetTheme.sheet(),
            serverErrors = marketingClientServerErrors,
            onDirtyChange = { onDirtyChange?.invoke(it) },
            onValidationFailed = { onValidationFailed?.invoke() },
            onSave = onSubmitMarketingClient,
            onClose = onDismiss,
            onOpenMasters = { tab -> OperatingChromeState.mastersOpen = tab },
            onBrowseServices = { OperatingChromeState.servicesBrowserOpen = "INVOICE" },
        )
        return
    }
    val currency = model.currency?.ifBlank { null } ?: "INR"
    // The retail section runs the Figma rose sheet (`2399:30253`); every other family keeps
    // the group sheet chrome so its existing screens are untouched.
    val roseSheet = model.subtype == "RETAIL_STORE"
    val emberSheet = variant == "restaurant"
    val actor = contextLine(model)
    val channels = model.life?.channels.orEmpty()
    val restaurant = variant == "restaurant"
    val service = variant == "service"
    val tradingOnly = variant == "trading"
    val distribution = variant == "distribution"
    // DST-QA shares TRD-QA capture layout/chrome; Dist uses orange palette + Dist copy.
    val trading = tradingOnly || distribution
    val client = variant == "client"
    val own = variant == "own"
    val marketing = client || own
    val marketingOps = marketing
    val standard = variant == "standard"
    val job = variant == "job"
    val production = standard || job
    val contractFamily = restaurant || service || trading || distribution || model.subtype in setOf(
        "RETAIL_STORE", "RESTAURANT_FOOD", "CONSUMER_SERVICE", "TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP",
    )
    val lovTrade = trading || distribution || roseSheet ||
        model.subtype in setOf("TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP", "RETAIL_STORE")
    // Key on mode so Sale → Return/Reprint hub handoff gets a fresh form (stale
    // entryMode=Return would immediately re-dismiss the new sheet).
    val form = remember(mode, eventType, variant) {
        CaptureForm(
            channel = openingChannel(mode, model),
            choice = openingChoice(mode, variant, model.subtype),
            unit = if (variant == "trading" || variant == "distribution" || model.subtype in setOf("TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP")) "pc" else "piece",
            masterKind = masterKinds(model.subtype).first(),
            receiptState = if (variant == "trading" || variant == "distribution") "Fully received" else "Received",
            detail = initialCaptureDetail(mode, variant),
        )
    }
    form.onValidationFailed = onValidationFailed
    // Catalogue masters for itemized HSN/GST prefill (do not wait on projection refresh).
    LaunchedEffect(model.companyId, OperatingChromeState.momentId, form) {
        val companyId = model.companyId?.takeIf { it.isNotBlank() } ?: return@LaunchedEffect
        BusinessSliceRepository().listMasters(companyId, momentId = OperatingChromeState.momentId).fold(
            onSuccess = { form.catalogueMasters = it },
            onFailure = { },
        )
    }
    if (onDirtyChange != null) {
        LaunchedEffect(form) {
            androidx.compose.runtime.snapshotFlow { opsQaHasInput(form) }.collect { onDirtyChange(it) }
        }
    }
    if (trading) {
        // `33:16306`: a flagged field clears as soon as the operator fixes it, which re-enables
        // the dimmed Save. Server-only keys (due date, lines, channel) clear on the next edit.
        LaunchedEffect(form, mode) {
            androidx.compose.runtime.snapshotFlow {
                listOf(
                    opsQaValidationInput(mode, form, model),
                    form.dueDateText,
                    form.savedLines.size,
                    form.channel,
                    form.itemName,
                )
            }.collect {
                if (form.fieldErrors.isNotEmpty()) {
                    val live = DistributionCaptureValidation.validate(opsQaValidationInput(mode, form, model))
                    val kept = form.fieldErrors.keys.filter { it in live }.associateWith { live.getValue(it) }
                    if (kept != form.fieldErrors) form.fieldErrors = kept
                }
            }
        }
    }
    if (production) {
        LaunchedEffect(form, mode, model.subtype) {
            androidx.compose.runtime.snapshotFlow {
                listOf(
                    form.parentId,
                    form.choice,
                    form.transferFromName,
                    form.transferToName,
                    form.consumptionLines.size,
                    form.purpose,
                )
            }.collect {
                if (form.fieldErrors.isNotEmpty()) {
                    val parent = model.activity.firstOrNull { it.id == form.parentId }
                    val live = ManufacturingCapture.validate(
                        mode = mode,
                        subtype = model.subtype,
                        parentId = form.parentId,
                        parent = parent,
                        transferFromName = form.transferFromName,
                        transferToName = form.transferToName,
                        dispositionChoice = form.choice,
                        quotationAttempt = standard && (mode == "ORDER" && form.goodsStatusLabel.startsWith("Quotation", true)),
                        consumptionLines = form.consumptionLines,
                    )
                    val next = form.fieldErrors.filterKeys { it in live }.mapValues { live.getValue(it.key) }
                    if (next != form.fieldErrors) form.fieldErrors = next
                }
            }
        }
        if (mode == "ISSUE" && form.choice.isBlank()) form.choice = "Issue"
    }
    if (roseSheet) {
        LaunchedEffect(form, mode) {
            androidx.compose.runtime.snapshotFlow {
                listOf(
                    form.entryMode,
                    form.amount,
                    form.savedLines.size,
                    form.party,
                    form.channel,
                    form.choice,
                    form.transferFromName,
                    form.transferToName,
                    form.quantity,
                    form.parentId,
                    form.activityStatus,
                    form.reprintSourceId,
                )
            }.collect {
                if (form.fieldErrors.isNotEmpty()) {
                    val live = RetailCapture.validate(
                        mode = mode,
                        entryMode = form.entryMode,
                        amount = form.amount,
                        lines = form.savedLines,
                        paymentState = form.choice,
                        counterpartyName = form.party,
                        channelName = form.channel,
                        transferFromName = form.transferFromName,
                        transferToName = form.transferToName,
                        quantity = form.quantity,
                        parentId = form.parentId,
                        holdAction = form.choice,
                        balanceRemains = RetailCapture.creditRequiresCustomer(form.activityStatus.ifBlank { form.choice }),
                        reprintSourceId = form.reprintSourceId,
                        masters = model.masters.orEmpty(),
                    )
                    val kept = form.fieldErrors.filterKeys { it in live }.mapValues { live.getValue(it.key) }
                    if (kept != form.fieldErrors) form.fieldErrors = kept
                }
            }
        }
    }
    LaunchedEffect(mode, variant) {
        form.choice = openingChoice(mode, variant, model.subtype)
        form.detail = initialCaptureDetail(mode, variant)
        if (service) form.entryMode = initialServiceEntryMode(mode)
        if (lovTrade && model.gstTracking == "YES") {
            val includes = if (mode == "PURCHASE") model.purchasePriceIncludesGst else model.salePriceIncludesGst
            if (includes == "YES") form.taxMode = "Inclusive"
            if (includes == "NO") form.taxMode = "Exclusive"
        }
    }
    LaunchedEffect(mode, model.life?.channels, model.masters) {
        if (form.channel.isBlank()) form.channel = openingChannel(mode, model)
    }
    LaunchedEffect(seed?.id, seed?.parentEventId) {
        val row = seed ?: return@LaunchedEffect
        form.applySeed(row)
        // Consumer edit / status from a row: start the slot pickers at the booked time, not "now".
        if (service && row.eventType.equals("APPOINTMENT", true)) prefillSlot(form, row)
    }
    androidx.compose.runtime.DisposableEffect(Unit) {
        OperatingChromeState.captureOpen = true
        onDispose { OperatingChromeState.captureOpen = false }
    }
    LaunchedEffect(OperatingChromeState.browserSelection?.id, mode) {
        val selection = OperatingChromeState.browserSelection ?: return@LaunchedEffect
        // Only absorb when this capture matches the browser's intended Quick Add
        // (avoids a stale Parts pick prefilling an unrelated Payment sheet).
        // Open-orders / batch browsers may land on the already-open capture regardless of hint.
        val flexible = selection.browserKind == OperatingBrowserKind.OpenOrders ||
            selection.browserKind == OperatingBrowserKind.Batch
        if (!flexible && !mode.equals(selection.captureHint, ignoreCase = true)) return@LaunchedEffect
        form.applyBrowserSelection(selection, mode, model)
        OperatingChromeState.browserSelection = null
    }
    // TRD-QA / SVC-QA / MKT-QA mode chips that leave the current sheet and reopen another hub target.
    // Do not dismiss when already on the target mode — that races the hub reopen and leaves a blank.
    LaunchedEffect(form.entryMode, form.choice, form.orderSideLabel, form.stockAction, form.movementLabel, mode) {
        if (!trading && !service && !marketingOps) return@LaunchedEffect
        when {
            trading && form.entryMode.equals("Return", true) && !mode.equals("RETURN", true) -> {
                OperatingChromeState.quickAddHint = "RETURN"
            }
            trading && form.entryMode.equals("Reprint", true) && !mode.equals("REPRINT", true) -> {
                OperatingChromeState.quickAddHint = "REPRINT"
            }
            trading && mode == "UPDATE" && form.choice.equals("Approval", true) -> {
                OperatingChromeState.quickAddHint = "approval"
                onDismiss()
            }
            marketingOps && (mode == "UPDATE" || eventType.equals("ACTIVITY", true) || eventType.equals("UPDATE", true)) &&
                form.choice.equals("Approval", true) -> {
                OperatingChromeState.quickAddHint = "approval"
                onDismiss()
            }
            // Marketing Client/Own: chip → chrome-only HOLD/TRANSFER (+ Client REPRINT).
            // Never reopen Trading stock Hold/Transfer/Reprint layouts.
            marketingOps && eventType.equals("ACTIVITY", true) && form.choice.equals("Hold", true) -> {
                OperatingChromeState.quickAddHint = "hold"
                onDismiss()
            }
            marketingOps && mode == "SPEND" && form.choice.equals("Payment", true) -> {
                OperatingChromeState.quickAddHint = "payment"
                onDismiss()
            }
            marketingOps && mode == "BUDGET" && form.choice.equals("Transfer", true) -> {
                OperatingChromeState.quickAddHint = "transfer"
                onDismiss()
            }
            client && mode == "SALE" && eventType.equals("INVOICE", true) &&
                (form.choice.equals("Reprint", true) || form.entryMode.equals("Reprint", true)) -> {
                OperatingChromeState.quickAddHint = "reprint"
                onDismiss()
            }
            trading && mode == "SHIPMENT" && form.movementLabel.equals("Hold DO", true) -> {
                OperatingChromeState.quickAddHint = "hold"
                onDismiss()
            }
            // Delivery was removed from the Trading Order / plan chips; leftover state stays on this sheet as a customer order.
            trading && mode == "ORDER" && form.orderSideLabel.equals("Delivery", true) -> {
                form.orderSideLabel = TradingOrderSheetPolicy.resolvedOrderSideLabel(form.orderSideLabel)
            }
            trading && mode == "STOCK" && form.stockAction.equals("Transfer", true) -> {
                OperatingChromeState.quickAddHint = "transfer"
                onDismiss()
            }
            trading && mode == "APPROVAL" && form.choice.equals("Reimburse", true) -> {
                OperatingChromeState.quickAddHint = "payment"
                onDismiss()
            }
            service && mode == "ISSUE" && form.choice.equals("Approval", true) -> {
                // Stay on Issue sheet — Approval is a mode chip, not a separate hub tile.
            }
        }
    }
    val scope = rememberCoroutineScope()
    val captureChrome = when {
        tradingOnly -> OperatingCaptureChromeTokens.Trading
        distribution -> OperatingCaptureChromeTokens.Distribution
        client -> OperatingCaptureChromeTokens.MarketingClient
        own -> OperatingCaptureChromeTokens.MarketingOwn
        else -> OperatingCaptureChromeTokens.Group
    }

    CompositionLocalProvider(LocalOperatingCaptureChrome provides captureChrome) {
    Box(Modifier.fillMaxWidth().then(if (trading) Modifier.fillMaxHeight() else Modifier)) {
    // Trading sheets get a bounded height from OperatingSheetScrim so weight+scroll works;
    // other families keep wrap-content (fill=false) for short forms.
    Column(Modifier.fillMaxWidth().then(if (trading) Modifier.fillMaxHeight() else Modifier)) {
        Column(
            Modifier
                .weight(1f, fill = trading)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 17.dp)
                .padding(bottom = 8.dp),
            verticalArrangement = Arrangement.spacedBy(if (trading) 10.dp else 6.dp),
        ) {
            Row(Modifier.fillMaxWidth().height(22.dp), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
                Row(
                    Modifier
                        .size(width = 40.dp, height = if (roseSheet || trading || service || marketingOps) 4.dp else 5.dp)
                        .clip(RoundedCornerShape(if (service) 2.dp else 100.dp))
                        .background(
                            when {
                                roseSheet -> RetailRose.roseMuted
                                emberSheet -> RestaurantEmber.ember.copy(alpha = 0.55f)
                                service -> ServicesTeal.tealMuted
                                trading || marketingOps -> Color.White.copy(alpha = 0.2f)
                                else -> Color.White.copy(alpha = 0.2f)
                            },
                        ),
                ) {}
            }
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                if (!trading && !service && !marketingOps) {
                    Icon(
                        painterResource(icon),
                        contentDescription = null,
                        tint = when {
                            roseSheet -> RetailRose.rose
                            emberSheet -> RestaurantEmber.ember
                            else -> SheetInk
                        },
                        modifier = Modifier
                            .size(34.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(
                                when {
                                    roseSheet -> RetailRose.rose.copy(alpha = 0.16f)
                                    emberSheet -> RestaurantEmber.ember.copy(alpha = 0.16f)
                                    else -> SheetIdentity
                                },
                            )
                            .padding(7.dp),
                    )
                }
                Text(
                    if (service) ServiceCaptureCopy.sheetTitle(mode) else title,
                    color = when {
                        roseSheet -> RetailRose.textPrimary
                        emberSheet -> RestaurantEmber.textPrimary
                        service -> ServicesTeal.textPrimary
                        trading || marketingOps -> captureChrome.ink
                        else -> SheetInk
                    },
                    fontFamily = PlusJakartaSans,
                    fontWeight = if (roseSheet || emberSheet || trading || service || marketingOps) FontWeight.Bold else FontWeight.SemiBold,
                    fontSize = if (trading || service || marketingOps) 22.sp else 20.sp,
                    modifier = Modifier.weight(1f),
                )
                Text(
                    if (trading || service || marketingOps) "✕" else "Close  ×",
                    color = when {
                        emberSheet -> RestaurantEmber.textBody
                        service -> ServicesTeal.textBody
                        trading || marketingOps -> captureChrome.chipIdleText
                        else -> SheetMuted
                    },
                    fontFamily = PlusJakartaSans,
                    fontWeight = if (trading || service || marketingOps) FontWeight.Bold else FontWeight.Normal,
                    fontSize = if (trading || service || marketingOps) 13.sp else 12.sp,
                    modifier = Modifier
                        .clip(RoundedCornerShape(if (trading || service || marketingOps) 16.dp else 10.dp))
                        .background(
                            when {
                                roseSheet -> RetailRose.chip
                                emberSheet -> RestaurantEmber.chip
                                service -> ServicesTeal.chip
                                trading || marketingOps -> captureChrome.field
                                else -> SheetHigh
                            },
                        )
                        .then(if (trading || service || marketingOps) Modifier.size(32.dp) else Modifier)
                        .clickable(onClick = onDismiss)
                        .padding(horizontal = if (trading || service || marketingOps) 0.dp else 8.dp, vertical = if (trading || service || marketingOps) 0.dp else 8.dp),
                    textAlign = TextAlign.Center,
                )
            }
            if (!service) {
                Text(
                    when {
                        trading -> opsQaContextLine(mode, model, distribution)
                        client -> marketingClientContextLine(eventType, mode, model)
                        own -> marketingOwnContextLine(eventType, mode, model)
                        else -> actor
                    },
                    color = when {
                        roseSheet -> RetailRose.textBody
                        emberSheet -> RestaurantEmber.gold
                        client -> captureChrome.cyan
                        own -> captureChrome.label
                        trading -> captureChrome.cyan
                        else -> SheetAccent
                    },
                    fontFamily = PlusJakartaSans,
                    fontWeight = if (trading || marketingOps) FontWeight.Medium else FontWeight.Normal,
                    fontSize = if (trading || marketingOps) 13.sp else 12.sp,
                )
            }
            if (!trading && !service && !marketingOps) {
                Text(
                    statusLine(mode),
                    color = when {
                        roseSheet -> RetailRose.textMuted
                        emberSheet -> RestaurantEmber.textFaint
                        else -> SheetMuted
                    },
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                )
            }
            when (mode) {
                "SALE", "SERVICE" -> {
                    if (service && mode == "SERVICE") {
                        ServiceFinalizeChargeCapture(form, model, currency, onDismiss)
                    } else {
                        SaleServiceCapture(form, mode, model, currency, channels, channelLabel, actor, production, contractFamily, lovTrade, trading, distribution, marketing, service)
                    }
                }
                "PURCHASE", "VENDOR" -> {
                    if (service) ServicePurchaseCapture(form, model, currency)
                    else PurchaseVendorCapture(form, mode, model, currency, production, contractFamily, lovTrade, trading, distribution, marketing)
                }
                "SPEND" -> {
                    if (service) ServiceExpenseCapture(form, currency)
                    else SpendCapture(form, model, currency, channels, channelLabel, actor, production, lovTrade, trading, distribution, marketing, restaurant, service)
                }
                "PAYMENT", "REIMBURSE" -> {
                    if (service && mode == "PAYMENT") ServicePaymentCapture(form, model, currency)
                    else PaymentReimburseCapture(form, mode, model, currency, lovTrade, trading, distribution, marketing, restaurant, service)
                }
                "COLLECTION" -> {
                    if (service) ServiceCollectionCapture(form, model, currency)
                    else CollectionCapture(form, mode, model, currency, channels, actor, production, lovTrade, trading, distribution, client, own)
                }
                "BUDGET", "TARGET" -> {
                    if (service) ServiceBudgetCapture(form, currency)
                    else BudgetTargetCapture(form, mode, model, currency, production, lovTrade, trading, distribution, marketing, client, own)
                }
                "ORDER", "PURCHASE_ORDER" -> OrderCapture(form, model, currency, channels, actor, production, lovTrade, trading, distribution, restaurant, purchaseOrder = mode == "PURCHASE_ORDER")
                "SHIPMENT" -> ShipmentCapture(form, model, currency, actor, lovTrade, trading, distribution)
                "APPOINTMENT" -> {
                    if (service) ServiceBookingCapture(form, model, currency)
                    else AppointmentCapture(form, model, actor, service, seed)
                }
                "STATUS" -> if (restaurant) {
                    ActivityCapture(form, mode, model, currency, channels, channelLabel, actor, production, lovTrade, trading, distribution, marketing, restaurant, service, eventType)
                } else {
                    ServiceStatusCapture(form, model, seed)
                }
                "KOT_SEND" -> RestaurantKotSendCapture(form, model, channels)
                "KOT_FIRE" -> RestaurantKotFireCapture(form, model)
                "KOT_REPRINT" -> RestaurantKotReprintCapture(form, model, OperatingChromeState.momentId)
                "UPDATE", "DELIVERY", "DELIVERABLE", "COMPLETE", "RESULT", "PRODUCTION" -> ActivityCapture(form, mode, model, currency, channels, channelLabel, actor, production, lovTrade, trading, distribution, marketing, restaurant, service, eventType)
                "ISSUE" -> {
                    if (service) ServiceIssueCapture(form, actor)
                    else IssueCapture(form, actor, production, trading, distribution, marketing, restaurant, service)
                }
                "STOCK" -> {
                    if (service) ServiceStockCapture(form)
                    else StockCapture(form, model, actor, production, contractFamily, lovTrade, trading, distribution, restaurant, service)
                }
                "RETURN" -> if (service) ServiceRefundCapture(form, model, currency) else ReturnCapture(form, model, currency, trading, distribution, lovTrade)
                "PERSON", "ROLE", "INVITE" -> PersonCapture(form, production, trading, distribution, marketing, restaurant, service)
                "SUPPLIER", "PARTNER" -> SupplierPartnerCapture(form, mode, currency, channels, production, trading, distribution, marketing, restaurant, service, client, own)
                "MASTERS" -> MastersCapture(form, model, title, marketing, client)
                "APPROVAL" -> ApprovalCapture(form, model, currency, marketing, trading, distribution, actor, onDecide)
                // Marketing Client never reaches Trading stock layouts for these modes —
                // hub opens chrome-only sheets. Guard anyway if mode is mis-routed.
                "HOLD" -> if (client || own) {
                    Text(
                        "Campaign hold preview opens from the hub chip route — no write API.",
                        color = SheetMuted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                    )
                } else if (service) {
                    ServiceHoldCapture(form, model)
                } else if (roseSheet) {
                    RetailParkBillLayout(form, model, currency)
                } else {
                    HoldCaptureLayout(form, model)
                }
                "TRANSFER" -> if (client || own) {
                    Text(
                        "Budget transfer preview opens from the hub chip route — no write API.",
                        color = SheetMuted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                    )
                } else if (service) {
                    ServiceTransferCapture(form, model)
                } else if (roseSheet) {
                    RetailTransferLayout(form, model)
                } else {
                    TransferCaptureLayout(form, model, actor)
                }
                "REPRINT" -> if (client) {
                    Text(
                        "Reprint preview opens from the hub chip route — no write API.",
                        color = SheetMuted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                    )
                } else if (service) {
                    ServiceReprintCapture(form, model, currency)
                } else if (roseSheet) {
                    RetailReprintLayout(form, model, currency)
                } else {
                    ReprintCaptureLayout(form, model, currency)
                }
                "CONFIRM", "QUOTE_REVISE" -> MtoQuoteLifecycleCapture(form, mode, model, currency)
                "OPEN_JOB", "JOB_STATUS" -> MtoJobLifecycleCapture(form, mode, model)
                "REWORK" -> ReworkScrapCapture(form, model, actor)
                else -> FallbackNoteCapture(form)
            }
            if (form.error != null) Text(form.error ?: "", color = Color(0xFFF87171), fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        CaptureSheetFooter(form, mode, eventType, title, model, restaurant, service, trading, distribution, marketing, client, own, production, job, standard, lovTrade, seed, onDecide, onDismiss, onSubmit, scope)
    }
    CaptureDateDialogs(form)
    CaptureLovHost(form, model, mode, channels, distribution, onCreateMaster, scope)
    }
    }
    }

@Composable
private fun SaleServiceCapture(
    form: CaptureForm,
    mode: String,
    model: OperatingProjectionDto,
    currency: String,
    channels: List<String>,
    channelLabel: String,
    actor: String,
    production: Boolean,
    contractFamily: Boolean,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean = false,
    service: Boolean = false,
) {
    val typed = amountBd(form.amount)
    val clientCampaign = marketing && model.subtype.equals("CLIENT_CAMPAIGN", ignoreCase = true)
    if (clientCampaign && mode == "SALE") {
        androidx.compose.runtime.LaunchedEffect(model.partyName) {
            form.party = model.partyName.orEmpty()
        }
        // MKT-QA-05 — Client-only gate · Retainer · Deliverable · Pass-through · Reprint.
        MarketingClientOnlyGate()
        ChoiceBlock(
            "",
            listOf("Retainer", "Deliverable", "Pass-through", "Reprint"),
            form.choice.ifBlank { "Deliverable" },
        ) {
            form.choice = it
            // Reprint has no write API — chip reset handled in LaunchedEffect; do not
            // set entryMode (that would open Trading reprint layouts).
        }
        AmountBlock("Invoice amount (M)", currency, form.amount, ">0") { form.amount = it }
        ReadField("Client (M)", model.partyName.orEmpty().ifBlank { "Set the client in setup" })
        EditField("Deliverable (M)", form.purpose, "What this invoices") { form.purpose = it }
        EditField("Invoice no. (M)", form.detail, "Required") { form.detail = it }
        ReadField("Due (M)", form.dueDateText, dangerLabel = true) { form.dueDateOpen = true }
        EditField("Tax (C)", form.taxAmount, "Optional") { form.taxAmount = it }
        MoreDetails(form.moreOpen, MarketingClientQuickAddCopy.MORE_DETAILS_LABEL) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(MarketingClientQuickAddCopy.why("INVOICE"))
    } else if (production && mode == "SALE") {
        AmountBlock("Amount", currency, form.amount, "Quick amount posts revenue and no SKU quantity") { form.amount = it }
        if (channels.isNotEmpty()) ChoiceBlock("Buyer / channel", channels, form.channel) { form.channel = it }
        else EditField("Buyer", form.party, "Required when a balance remains") { form.party = it }
        ReadField("Sale date", form.dateText) { form.dateOpen = true }
        ChoiceBlock("Payment state", listOf("Received", "Part paid", "Pay later"), form.choice) { form.choice = it }
        if (form.choice == "Part paid") EditField("Received now", form.receivedAmount, "Required") { form.receivedAmount = it }
        GstPriceFields(form, model, purchase = false)
        MfgParentPicker(
            form,
            "Customer order (optional)",
            com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1.openOrders(model.activity),
            "No open customer order — the invoice stands alone.",
        )
        MfgBatchLocationFields(form, model)
        Text("A sale is not a delivery.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if ((model.subtype == "RESTAURANT_FOOD") && mode == "SALE") {
        RestaurantPosCapture(form, model, currency, channels)
    } else if (model.subtype == "RETAIL_STORE" && mode == "SALE") {
        val parked = model.activity.filter { RetailCapture.isParkedActivity(it) }
        ChoiceBlock(
            "Entry",
            listOf("Itemized", "Quick amount", "Hold recall"),
            when {
                RetailCapture.isHoldRecall(form.entryMode) -> "Hold recall"
                RetailCapture.isItemized(form.entryMode) -> "Itemized"
                else -> "Quick amount"
            },
        ) { form.entryMode = it }
        if (RetailCapture.isHoldRecall(form.entryMode)) {
            Text(
                if (parked.isEmpty()) "No parked bills in activity yet." else "Recall a parked bill, then Charge or Void.",
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
            parked.take(12).forEach { row ->
                val on = form.parentId == row.id
                Text(
                    listOfNotNull(row.title.ifBlank { "Parked bill" }, row.amount, row.channelName).joinToString(" · "),
                    color = if (on) SheetInk else SheetMuted,
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (on) SheetHigh else Color.Transparent)
                        .clickable {
                            val recall = RetailCapture.recall(row)
                            form.parentId = recall.eventId
                            form.amount = recall.amount.orEmpty()
                            form.channel = recall.channelName.orEmpty()
                            form.party = recall.counterpartyName.orEmpty()
                            form.savedLines = recall.lines
                            form.purpose = row.title
                            form.choice = "Charge"
                        }
                        .padding(8.dp),
                )
            }
            if (form.parentId.isNotBlank()) {
                ChoiceBlock("Parked bill", listOf("Charge", "Void"), if (form.choice.equals("Void", true)) "Void" else "Charge") {
                    form.choice = it
                }
                if (!form.choice.equals("Void", true)) {
                    ChoiceBlock("Payment state", listOf("Received", "Part paid", "Pay later"), form.activityStatus.let {
                        when (it) {
                            "PART_PAID" -> "Part paid"
                            "PAY_LATER" -> "Pay later"
                            else -> "Received"
                        }
                    }) { picked ->
                        form.activityStatus = when (picked) {
                            "Part paid" -> "PART_PAID"
                            "Pay later" -> "PAY_LATER"
                            else -> "RECEIVED"
                        }
                    }
                    if (channels.isNotEmpty()) ChoiceBlock("Channel / counter", channels, form.channel) { form.channel = it }
                    else EditField("Channel / counter", form.channel, "Required") { form.channel = it }
                    EditField("Customer", form.party, "Required when a balance remains") { form.party = it }
                }
            }
        } else if (RetailCapture.isItemized(form.entryMode)) {
            LovItemLine(form.itemName, form.quantity, form.unit, form.unitPrice, { form.lovKind = "PRODUCT" }, { form.lovKind = "UOM" }, { form.quantity = it }, { form.unitPrice = it }, form = form)
            BrowserLaunchRow()
            BusinessAddLineButton(form, label = "+ Add line")
            BusinessPosLineCart(form, currency, title = "Cart")
            if (channels.isNotEmpty()) ChoiceBlock("Channel / counter", channels, form.channel) { form.channel = it }
            else EditField("Channel / counter", form.channel, "Required") { form.channel = it }
            EditField("Customer", form.party, "Required for credit") { form.party = it }
            ChoiceBlock("Payment state", listOf("Received", "Part paid", "Pay later"), form.choice.ifBlank { "Received" }) { form.choice = it }
            if (form.choice == "Part paid") EditField("Received now", form.receivedAmount, "Required") { form.receivedAmount = it }
            GstPriceFields(form, model, purchase = false)
            Text("Tracked SKU lines fulfil immediately and post one linked stock reduction. Untracked lines do not move stock.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        } else {
            AmountBlock("Quick amount", currency, form.amount, "Never moves stock") { form.amount = it }
            if (channels.isNotEmpty()) ChoiceBlock("Channel / counter", channels, form.channel) { form.channel = it }
            else EditField("Channel / counter", form.channel, "Required") { form.channel = it }
            EditField("Customer", form.party, "Required for credit") { form.party = it }
            ChoiceBlock("Payment state", listOf("Received", "Part paid", "Pay later"), form.choice.ifBlank { "Received" }) { form.choice = it }
            if (form.choice == "Part paid") EditField("Received now", form.receivedAmount, "Required") { form.receivedAmount = it }
            GstPriceFields(form, model, purchase = false)
            Text("A quick amount posts the tender only. It never moves stock.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    } else if (contractFamily) {
        if (service && mode == "SERVICE") {
            LovField(
                "Service / package",
                form.itemName.ifBlank { form.purpose },
                "Pick from Services",
            ) { OperatingChromeState.servicesBrowserOpen = "SERVICE" }
        }
        if (lovTrade && !trading) {
            val linked = model.activity.firstOrNull { it.id == form.parentId }?.title.orEmpty()
            LovField("Sales order", linked, "None · optional") { form.lovKind = "SALES_ORDER" }
        }
        // TRD-QA-01: Quick amount · Itemized (+ Return / Reprint navigate away). Other families keep Quick Sale.
        if (trading) {
            ChoiceBlock(
                "",
                listOf("Quick amount", "Itemized", "Return", "Reprint"),
                when {
                    form.entryMode.equals("Return", true) -> "Return"
                    form.entryMode.equals("Reprint", true) -> "Reprint"
                    form.entryMode.contains("Item", ignoreCase = true) -> "Itemized"
                    else -> "Quick amount"
                },
            ) { picked ->
                when (picked) {
                    // Hint only — hub replaces this sheet with RETURN/REPRINT.
                    // Do not set entryMode or dismiss here; that raced the reopen and closed both.
                    "Return" -> OperatingChromeState.quickAddHint = "RETURN"
                    "Reprint" -> OperatingChromeState.quickAddHint = "REPRINT"
                    else -> form.entryMode = picked
                }
            }
        } else {
            ChoiceBlock("Entry", listOf("Quick Sale", "Itemised Sale"), form.entryMode.ifBlank { "Quick Sale" }) { form.entryMode = it }
        }
        val itemizedSale = form.entryMode.contains("Itemis", ignoreCase = true) || form.entryMode.equals("Itemized", ignoreCase = true)
        val saleHandoff = form.entryMode.equals("Return", true) || form.entryMode.equals("Reprint", true)
        if (trading && !saleHandoff) {
            OpenOrdersLaunchLink()
        }
        if (saleHandoff) {
            Text(
                "Opens the ${form.entryMode.lowercase()} sheet from the hub — this sale draft is not posted.",
                color = LocalOperatingCaptureChrome.current.hint,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        } else if (itemizedSale) {
            if (lovTrade) {
                LovItemLine(form.itemName, form.quantity, form.unit, form.unitPrice, { form.lovKind = "PRODUCT" }, { form.lovKind = "UOM" }, { form.quantity = it }, { form.unitPrice = it }, form = form)
                BrowserLaunchRow(isTradingSale = true)
            } else {
                ItemLine(
                    form.itemName, form.quantity, form.unit, form.unitPrice,
                    { form.itemName = it }, { form.quantity = it }, { form.unit = it }, { form.unitPrice = it },
                    model.masters.orEmpty(),
                    onMasterPick = { master ->
                        form.itemName = master.name
                        form.productMasterId = master.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
                        OperatingSeedUoms.canonical(master.unit).takeIf { it.isNotBlank() }?.let { form.unit = it }
                        if (form.quantity.isBlank()) form.quantity = "1"
                        val resolved = resolveProductMasterForPrefill(
                            OperatingLovOption(id = master.id, name = master.name, kind = "PRODUCT", unit = master.unit, hsn = master.hsn, gstRate = master.gstRate),
                            mergeOperatingMasters(form.catalogueMasters, model.masters.orEmpty()),
                        ) ?: master
                        form.applyProductMasterPrefill(resolved, "SALE")
                    },
                )
            }
            BusinessAddLineButton(form, label = "+ Add item to sale")
            BusinessPosLineCart(form, currency, title = "Sale items")
            if (trading) {
                val linesTotal = captureLinesTotalRaw(form)
                LaunchedEffect(linesTotal) {
                    if (!linesTotal.isNullOrBlank()) form.amount = linesTotal
                }
                AmountBlock(
                    "Sale total",
                    currency,
                    form.amount.ifBlank { linesTotal.orEmpty() },
                    "Sum of lines · read-only",
                    readOnly = true,
                ) {}
            }
        } else {
            AmountBlock(if (trading) "Sale amount (M)" else "Sale amount", currency, form.amount, if (trading) ">0" else "Positive amount · 2 decimal places") { form.amount = it }
        }
        // Trading needs the same GST rate + Supply chips as retail — Save requires them when
        // gstTracking is on and taxMode is Inclusive/Exclusive (auto-set from business prefs).
        GstPriceFields(form, model, purchase = false)
        // Channel sits above date/payment so it stays on the first scroll page (iOS parity).
        if (trading) {
            val setupChannels = channels.filter { it.isNotBlank() }
            val hasChannelMasters = model.masters.orEmpty().any {
                it.kind.equals("CHANNEL", true) && it.name.isNotBlank()
            }
            when {
                setupChannels.isNotEmpty() -> {
                    ChoiceBlock(
                        "Channel (C · if enabled)",
                        setupChannels,
                        form.channel.ifBlank { setupChannels.first() },
                    ) { form.channel = it }
                }
                hasChannelMasters -> {
                    LovField("Channel (C · if enabled)", form.channel, "channel") {
                        form.lovKind = "CHANNEL"
                    }
                }
            }
        } else {
            if (lovTrade) LovField(channelLabel, form.channel, "channel") { form.lovKind = "CHANNEL" }
            else if (channels.isNotEmpty()) ChoiceBlock(channelLabel, channels, form.channel) { form.channel = it }
            else EditField(channelLabel, form.channel, "Required when channel tracking is on") { form.channel = it }
        }
        if (trading) {
            ReadField("Sale date (M)", form.dateText, trailing = "Today") { form.dateOpen = true }
        } else {
            FieldRow {
                ReadField("Sale date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
                ReadField("Receipt actor", actor.substringBefore(" ·"), Modifier.weight(1f))
            }
        }
        val counter = counterSale(model.subtype)
        val paymentOptions = when {
            trading -> listOf("Received", "Part paid", "Pay later")
            counter -> listOf("Fully Paid", "Partially Paid", "Named credit")
            else -> listOf("Fully Paid", "Partially Paid", "Pay Later")
        }
        ChoiceBlock(
            if (trading) "Payment state (M)" else "Payment status",
            paymentOptions,
            form.choice.ifBlank { paymentOptions.first() },
        ) { form.choice = it }
        if (form.choice.contains("Partial", ignoreCase = true) || form.choice.equals("Part paid", ignoreCase = true)) {
            if (trading) {
                LovField("Customer (C · part paid)", form.party, "customer") { form.lovKind = "BUYER" }
                OpsQaFieldError(form, "party")
                EditField("Received now (C)", form.receivedAmount, "< total") { form.receivedAmount = it }
                OpsQaFieldError(form, "received")
                ReadField("Due date (C)", form.dueDateText, trailing = "Credit policy", dangerLabel = true) { form.dueDateOpen = true }
                OpsQaFieldError(form, "dueDate")
            } else {
                EditField("Amount paid now", form.receivedAmount, "Greater than 0 and less than total") { form.receivedAmount = it }
            }
        }
        if (!saleSettled(form.choice) && !trading) {
            if (lovTrade) LovField("Customer", form.party, "customer") { form.lovKind = "BUYER" }
            else EditField("Customer", form.party, if (counter) "Required for named credit" else "Required when a balance remains") { form.party = it }
            ReadField(if (lovTrade) "Payment due date" else "Due date", form.dueDateText) { form.dueDateOpen = true }
        }
        if (trading && form.choice.equals("Pay later", true)) {
            LovField("Customer (C · pay later)", form.party, "customer") { form.lovKind = "BUYER" }
            OpsQaFieldError(form, "party")
            ReadField("Due date (C)", form.dueDateText, trailing = "Credit policy", dangerLabel = true) { form.dueDateOpen = true }
            OpsQaFieldError(form, "dueDate")
        }
        if (lovTrade && itemizedSale) {
            // QA-04 — delivery status on itemised sale only (Trading + Distribution + wholesale).
            ChoiceBlock(
                "Delivery status",
                listOf("Fully Delivered", "Partially Delivered", "Deliver Later"),
                form.goodsStatusLabel.ifBlank { "Deliver Later" },
            ) { form.goodsStatusLabel = it }
            if (form.goodsStatusLabel.contains("Partial", ignoreCase = true)) {
                EditField("Quantity delivered now", form.quantityReceived, "Less than ordered") { form.quantityReceived = it }
            }
            if (!form.goodsStatusLabel.contains("Fully", ignoreCase = true)) {
                ReadField("Remaining delivery date", form.goodsDueText) { form.goodsDueOpen = true }
            }
            Text("Delivery status does not post stock. Inventory follows fulfilment / Delivery Quick Add.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        if (!trading) {
            Text(
                if (distribution) {
                    "A quick amount does not change stock. Itemized sales do not deduct stock until dispatch."
                } else {
                    "One sale and its linked receipt. This is not a separate collection."
                },
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
        MoreDetails(form.moreOpen, if (lovTrade) "Tax, FX, note, and reference. Optional." else "Note and reference. Optional.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) {
            if (lovTrade) {
                TaxFxFields(currency, form.taxMode, form.taxAmount, form.originalCurrency, form.fxRate, { form.taxMode = it }, { form.taxAmount = it }, { form.originalCurrency = it }, { form.fxRate = it }, hideTax = model.gstTracking == "YES")
            }
            NoteField("Note", form.note, "Optional") { form.note = it }
        }
        if (trading) {
            TradingWhyPanel(opsQaWhy("SALE", distribution))
        } else {
            SummaryCard("After save", saleSummary(model, currency, typed, saleSettled(form.choice)))
        }
    } else {
        ItemLine(
            form.itemName, form.quantity, form.unit, form.unitPrice,
            { form.itemName = it }, { form.quantity = it }, { form.unit = it }, { form.unitPrice = it },
            model.masters.orEmpty(),
            onMasterPick = { master ->
                form.itemName = master.name
                form.productMasterId = master.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
                OperatingSeedUoms.canonical(master.unit).takeIf { it.isNotBlank() }?.let { form.unit = it }
                if (form.quantity.isBlank()) form.quantity = "1"
                form.applyProductMasterPrefill(master, "SALE")
            },
        )
        AmountBlock("Amount", currency, form.amount, "Positive amount · 2 decimal places") { form.amount = it }
        if (channels.isNotEmpty()) ChoiceBlock(channelLabel, channels, form.channel) { form.channel = it }
        FieldRow {
            ReadField("Date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
            ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
        }
        ChoiceBlock("Money received", listOf("Received", "Pending"), form.choice) { form.choice = it }
        Text("One sale and its receipt. A collection is a separate event.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        MoreDetails(form.moreOpen, "Note, reference and evidence. Optional.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        SummaryCard("After save", saleSummary(model, currency, typed, form.choice == "Received"))
    }
}

@Composable
private fun PurchaseVendorCapture(
    form: CaptureForm,
    mode: String,
    model: OperatingProjectionDto,
    currency: String,
    production: Boolean,
    contractFamily: Boolean,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
) {
    val typed = amountBd(form.amount)
    if (production && mode == "PURCHASE") {
        AmountBlock("Amount", currency, form.amount, "Counted once toward budget and payables") { form.amount = it }
        GstPriceFields(form, model, purchase = true)
        FieldRow {
            EditField("Supplier", form.party, "Required", Modifier.weight(1f)) { form.party = it }
            ReadField("Purchase date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        EditField("Material", form.itemName, "Optional item") { form.itemName = it }
        FieldRow {
            EditField("Qty", form.quantity, "Qty", Modifier.weight(1f)) { form.quantity = it }
            EditField("Unit", form.unit, "kg", Modifier.weight(1f)) { form.unit = it }
        }
        ChoiceBlock("Materials received", listOf("Received", "Part received", "Awaiting"), form.receiptState) { form.receiptState = it }
        if (form.receiptState == "Part received") EditField("Quantity received", form.quantityReceived, "Required") { form.quantityReceived = it }
        ChoiceBlock("Payment state", listOf("Paid", "Part paid", "Pay later"), form.choice) { form.choice = it }
        Text("Stock increases only for the quantity you mark as received.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (marketing && mode == "VENDOR") {
        ItemLine(
            form.itemName, form.quantity, form.unit, form.unitPrice,
            { form.itemName = it }, { form.quantity = it }, { form.unit = it }, { form.unitPrice = it },
            model.masters.orEmpty(),
            purchase = true,
            onMasterPick = { master ->
                form.itemName = master.name
                form.productMasterId = master.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
                OperatingSeedUoms.canonical(master.unit).takeIf { it.isNotBlank() }?.let { form.unit = it }
                if (form.quantity.isBlank()) form.quantity = "1"
                form.applyProductMasterPrefill(master, "PURCHASE")
            },
        )
        AmountBlock("Amount", currency, form.amount, "Positive amount · 2 decimal places") { form.amount = it }
        EditField("Counterparty", form.party, "Required") { form.party = it }
        EditField("Purpose", form.purpose, "What this covers") { form.purpose = it }
        ChoiceBlock("Paid / pending", listOf("Pending / unpaid", "Paid"), form.choice) { form.choice = it }
        Text("Pending approval. Submission is not payment.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        SummaryCard("After approval", purchaseSummary(model, currency, typed, form.choice.startsWith("Pending")))
    } else if (trading) {
        // TRD-QA-02 — Quick cost · Itemized; payment × receipt matrix via TradingQuickAddPolicy.
        ChoiceBlock(
            "",
            listOf("Quick cost", "Itemized"),
            if (form.entryMode.contains("Item", ignoreCase = true)) "Itemized" else "Quick cost",
        ) { form.entryMode = it }
        val itemized = form.entryMode.contains("Item", ignoreCase = true)
        val purchasePay = TradingQuickAddPolicy.normalizePaymentState(form.choice.ifBlank { "Pay later" })
        val purchaseReceipt = if (itemized) {
            TradingQuickAddPolicy.normalizeReceiptState(form.receiptState) ?: "AWAITING"
        } else {
            "AWAITING"
        }
        val purchaseFlags = TradingQuickAddPolicy.purchaseFields(itemized, purchasePay, purchaseReceipt)
        if (itemized) {
            val linked = model.activity.firstOrNull { it.id == form.parentId }?.title.orEmpty()
            LovField("Open purchase orders", linked, "None · optional") { form.lovKind = "PURCHASE_ORDER" }
            LovItemLine(form.itemName, form.quantity, form.unit, form.unitPrice, { form.lovKind = "PRODUCT" }, { form.lovKind = "UOM" }, { form.quantity = it }, { form.unitPrice = it }, form = form)
            BusinessAddLineButton(form, label = "+ Add item to purchase")
            BusinessPosLineCart(form, currency, title = "Purchase items")
            val linesTotal = captureLinesTotalRaw(form)
            LaunchedEffect(linesTotal) {
                if (!linesTotal.isNullOrBlank()) form.amount = linesTotal
            }
            AmountBlock(
                "Purchase total",
                currency,
                form.amount.ifBlank { linesTotal.orEmpty() },
                "Sum of lines · read-only",
                readOnly = true,
            ) {}
        } else {
            AmountBlock("Purchase amount (M)", currency, form.amount, ">0") { form.amount = it }
        }
        GstPriceFields(form, model, purchase = true)
        LovField("Supplier (C/M)", form.party, "Required") { form.lovKind = "SUPPLIER" }
        OpsQaFieldError(form, "party")
        ReadField("Purchase date (M)", form.dateText) { form.dateOpen = true }
        ChoiceBlock("Payment state (M)", listOf("Paid", "Part paid", "Pay later"), form.choice.ifBlank { "Pay later" }) { form.choice = it }
        if (purchaseFlags.showPaidNow) {
            EditField("Paid now (C)", form.receivedAmount, "< total") { form.receivedAmount = it }
            OpsQaFieldError(form, "received")
        }
        if (purchaseFlags.showPaymentDue) {
            ReadField("Payment due date (C)", form.dueDateText, dangerLabel = true) { form.dueDateOpen = true }
            OpsQaFieldError(form, "dueDate")
        }
        if (purchaseFlags.showReceiptState) {
            ChoiceBlock(
                "Goods receipt (M)",
                listOf("Fully received", "Partially received", "Receive later"),
                when (purchaseReceipt) {
                    "PART_RECEIVED" -> "Partially received"
                    "AWAITING" -> "Receive later"
                    else -> "Fully received"
                },
            ) { form.receiptState = it }
        }
        if (purchaseFlags.showReceivedQty) {
            EditField("Quantity received now", form.quantityReceived, "Less than ordered qty") { form.quantityReceived = it }
            OpsQaFieldError(form, "quantity")
        }
        if (purchaseFlags.showReceiptDue) {
            ReadField("Receipt due date", form.goodsDueText) { form.goodsDueOpen = true }
        }
        if (!itemized) {
            Text("Quick cost does not add stock until goods are received on a later record.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        } else {
            Text("Stock moves only for the quantity received now.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        MoreDetails(form.moreOpen, "Tax, FX, ownership, and note. Optional.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) {
            ChoiceBlock("Ownership", listOf("Owned", "Consignment"), form.ownership) { form.ownership = it }
            TaxFxFields(currency, form.taxMode, form.taxAmount, form.originalCurrency, form.fxRate, { form.taxMode = it }, { form.taxAmount = it }, { form.originalCurrency = it }, { form.fxRate = it }, hideTax = model.gstTracking == "YES")
            NoteField("Note", form.note, "Optional") { form.note = it }
        }
        TradingWhyPanel(opsQaWhy("PURCHASE", form.entryMode, distribution))
    } else if (contractFamily) {
        if (lovTrade) {
            val linked = model.activity.firstOrNull { it.id == form.parentId }?.title.orEmpty()
            LovField("Purchase order", linked, "None · optional") { form.lovKind = "PURCHASE_ORDER" }
            LovItemLine(form.itemName, form.quantity, form.unit, form.unitPrice, { form.lovKind = "PRODUCT" }, { form.lovKind = "UOM" }, { form.quantity = it }, { form.unitPrice = it }, form = form)
        } else {
            ItemLine(
                form.itemName, form.quantity, form.unit, form.unitPrice,
                { form.itemName = it }, { form.quantity = it }, { form.unit = it }, { form.unitPrice = it },
                model.masters.orEmpty(),
                purchase = true,
                onMasterPick = { master ->
                    form.itemName = master.name
                    form.productMasterId = master.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
                    OperatingSeedUoms.canonical(master.unit).takeIf { it.isNotBlank() }?.let { form.unit = it }
                    if (form.quantity.isBlank()) form.quantity = "1"
                    form.applyProductMasterPrefill(master, "PURCHASE")
                },
            )
        }
        BusinessAddLineButton(form, label = "+ Add item to purchase")
        BusinessPosLineCart(form, currency, title = "Purchase items")
        AmountBlock("Amount", currency, form.amount, "Positive amount, or leave blank when items have prices") { form.amount = it }
        GstPriceFields(form, model, purchase = true)
        if (lovTrade) LovField(if (distribution) "Principal / supplier" else "Supplier", form.party, "supplier") { form.lovKind = "SUPPLIER" }
        else EditField(if (distribution) "Principal / supplier" else "Supplier", form.party, "Required") { form.party = it }
        ReadField("Purchase date", form.dateText) { form.dateOpen = true }
        if (lovTrade) {
            ChoiceBlock("Goods receipt", listOf("Fully received", "Partially received", "Receive later"), form.receiptState) { form.receiptState = it }
            if (form.receiptState != "Fully received") {
                ReadField("Receipt due date", form.goodsDueText) { form.goodsDueOpen = true }
            }
        } else {
            ChoiceBlock("Goods receipt", listOf("Received", "Part received", "Awaiting receipt"), form.receiptState) { form.receiptState = it }
        }
        if (form.receiptState == "Part received" || form.receiptState == "Partially received") {
            EditField("Quantity received", form.quantityReceived, "Less than ordered qty") { form.quantityReceived = it }
        }
        if (distribution) {
            ChoiceBlock("Ownership", listOf("Owned", "Consignment"), form.ownership) { form.ownership = it }
            Text("Consignment is not owned stock.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        ChoiceBlock("Payment state", listOf("Paid", "Part paid", "Pay later"), form.choice) { form.choice = it }
        if (form.choice == "Part paid") EditField("Amount paid", form.receivedAmount, "Less than the total") { form.receivedAmount = it }
        if (trading) OpsQaFieldError(form, "received")
        if (form.choice != "Paid") {
            ReadField(
                if (lovTrade) "Payment due date (C)" else "Due date",
                form.dueDateText,
                dangerLabel = lovTrade,
            ) { form.dueDateOpen = true }
            if (trading) OpsQaFieldError(form, "dueDate")
        }
        Text("Purchase obligation is not payment. Stock moves only for received quantity.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        MoreDetails(form.moreOpen, if (lovTrade) "Tax, FX, and note. Optional." else "Note. Optional.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) {
            if (lovTrade) {
                TaxFxFields(currency, form.taxMode, form.taxAmount, form.originalCurrency, form.fxRate, { form.taxMode = it }, { form.taxAmount = it }, { form.originalCurrency = it }, { form.fxRate = it }, hideTax = model.gstTracking == "YES")
            }
            NoteField("Note", form.note, "Optional") { form.note = it }
        }
        SummaryCard("After save", purchaseSummary(model, currency, typed, form.choice != "Paid"))
    } else {
        ItemLine(
            form.itemName, form.quantity, form.unit, form.unitPrice,
            { form.itemName = it }, { form.quantity = it }, { form.unit = it }, { form.unitPrice = it },
            model.masters.orEmpty(),
            purchase = true,
            onMasterPick = { master ->
                form.itemName = master.name
                form.productMasterId = master.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
                OperatingSeedUoms.canonical(master.unit).takeIf { it.isNotBlank() }?.let { form.unit = it }
                if (form.quantity.isBlank()) form.quantity = "1"
                form.applyProductMasterPrefill(master, "PURCHASE")
            },
        )
        AmountBlock("Amount", currency, form.amount, "Positive amount · 2 decimal places") { form.amount = it }
        FieldRow {
            EditField("Supplier · Optional", form.party, "Name", Modifier.weight(1f)) { form.party = it }
            ReadField("Date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        EditField("Purpose", form.purpose, "What was bought") { form.purpose = it }
        ChoiceBlock("Payment state", listOf("Pending / unpaid", "Paid"), form.choice) { form.choice = it }
        Text("Pending approval. Submission is not payment.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        MoreDetails(form.moreOpen, "Due date, reference and evidence. Optional.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        SummaryCard("After approval", purchaseSummary(model, currency, typed, form.choice.startsWith("Pending")))
    }
}

@Composable
private fun SpendCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
    channels: List<String>,
    channelLabel: String,
    actor: String,
    production: Boolean,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
    restaurant: Boolean,
    service: Boolean,
) {
    val typed = amountBd(form.amount)
    if (production) {
        AmountBlock("Amount", currency, form.amount, "Positive amount · 2 decimal places") { form.amount = it }
        FieldRow {
            EditField("Purpose", form.purpose, "What this was for", Modifier.weight(1f)) { form.purpose = it }
            ReadField("Expense date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        ChoiceBlock("Funding source", listOf("Business", "Personal"), form.choice) { form.choice = it }
        EditField("Paid by", form.party, actor.substringBefore(" ·")) { form.party = it }
        ChoiceBlock("Claim after approval?", listOf("Yes · Reimburse", "No"), form.detail) { form.detail = it }
        Text(
            "A personal claim is reimbursed later. It is not a second expense.",
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        MoreDetails(form.moreOpen, "Reference and note. Optional.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        SummaryCard("After approval", spendSummary(model, currency, typed))
    } else if (trading) {
        LaunchedEffect(form.choice) {
            if (form.choice.equals("Paid", ignoreCase = true)) {
                form.party = ""
                form.receivedAmount = ""
            }
        }
        // TRD-QA-05 — Quick · Detailed; amount-first; Paid / Part paid / Pay later; Payee (C).
        ChoiceBlock(
            "",
            listOf("Quick", "Detailed"),
            if (form.entryMode.contains("Detail", ignoreCase = true)) "Detailed" else "Quick",
        ) { form.entryMode = it }
        AmountBlock("Amount (M)", currency, form.amount, ">0") { form.amount = it }
        if (lovTrade) {
            LovField("Expense type (M)", form.expenseGroup.ifBlank { form.expenseCategory }, "expense type") {
                form.lovKind = OperatingLovKind.EXPENSE_TYPE
            }
            LovField("Payment method", form.detail, "method") { form.lovKind = OperatingLovKind.PAYMENT_METHOD }
            // UPI / Cheque expenses carry a UTR / cheque no. — the server rejects them without one.
            if (DistributionQuickAddCopy.referenceRequired(form.detail)) OpsQaReferenceField(form)
        } else {
            ChoiceBlock("Expense type (M)", ExpenseGroups.map { it.first }, form.expenseGroup.ifBlank { ExpenseGroups.first().first }) {
                form.expenseGroup = it
                form.expenseCategory = ""
            }
        }
        OpsQaFieldError(form, "category")
        if (form.entryMode.contains("Detail", ignoreCase = true)) {
            ChoiceBlock(
                "Subcategory",
                ExpenseGroups.firstOrNull { it.first == form.expenseGroup }?.second.orEmpty(),
                form.expenseCategory,
            ) { form.expenseCategory = it }
            EditField("Purpose", form.purpose, "What this was for") { form.purpose = it }
        } else {
            val sub = ExpenseGroups.firstOrNull { it.first == form.expenseGroup }?.second?.firstOrNull().orEmpty()
            if (form.expenseCategory.isBlank() && sub.isNotBlank()) form.expenseCategory = sub
        }
        ReadField("Date (M)", form.dateText) { form.dateOpen = true }
        ChoiceBlock("Payment state (M)", listOf("Paid", "Part paid", "Pay later"), form.choice.ifBlank { "Paid" }) { form.choice = it }
        if (form.choice != "Paid") {
            if (lovTrade) {
                LovField("Payee (C)", form.party, "payee") { form.lovKind = OperatingLovKind.EXPENSE_PAYEE }
            } else {
                EditField("Payee (C)", form.party, "Required") { form.party = it }
            }
            OpsQaFieldError(form, "party")
            ReadField("Due date (C)", form.dueDateText, dangerLabel = true) { form.dueDateOpen = true }
            OpsQaFieldError(form, "dueDate")
        }
        if (form.choice == "Part paid") EditField("Amount paid", form.receivedAmount, "Less than the total") { form.receivedAmount = it }
        MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(opsQaWhy("SPEND", distribution))
    } else if (lovTrade) {
        AmountBlock("Amount", currency, form.amount, "Positive amount · 2 decimal places") { form.amount = it }
        ChoiceBlock("Category", ExpenseGroups.map { it.first }, form.expenseGroup) {
            form.expenseGroup = it
            form.expenseCategory = ""
        }
        ChoiceBlock(
            "Subcategory",
            ExpenseGroups.firstOrNull { it.first == form.expenseGroup }?.second.orEmpty(),
            form.expenseCategory,
        ) { form.expenseCategory = it }
        FieldRow {
            EditField("Purpose", form.purpose, "What this was for", Modifier.weight(1f)) { form.purpose = it }
            ReadField("Expense date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        ChoiceBlock("Payment state", listOf("Paid", "Part paid", "Pay later"), form.choice) { form.choice = it }
        if (form.choice != "Paid") {
            EditField("Payee", form.party, "Required") { form.party = it }
            ReadField("Due date", form.dueDateText) { form.dueDateOpen = true }
        }
        if (form.choice == "Part paid") EditField("Amount paid", form.receivedAmount, "Less than the total") { form.receivedAmount = it }
        MoreDetails(form.moreOpen, "Note. Optional.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        SummaryCard("After save", spendSummary(model, currency, typed))
    } else if (marketing) {
        // MKT-QA-03 / MKT-OWN-QA-03 — Incurred · Accrued · Reimbursable · Payment (routes to PAYMENT).
        ChoiceBlock(
            "",
            listOf("Incurred", "Accrued", "Reimbursable", "Payment"),
            form.choice.ifBlank { "Incurred" },
        ) { form.choice = it }
        val ownSpend = model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)
        AmountBlock("Spend amount (M)", currency, form.amount, ">0 · Spend ≠ payment") { form.amount = it }
        EditField("Vendor (M)", form.party, "Required") { form.party = it }
        EditField("Activity (M)", form.purpose, "Linked activity") { form.purpose = it }
        ReadField("Spend date (M)", form.dateText) { form.dateOpen = true }
        if (channels.isNotEmpty()) ChoiceBlock("Channel (C)", channels, form.channel) { form.channel = it }
        else EditField("Channel (C)", form.channel, "Optional") { form.channel = it }
        // Own Figma: Due date (C · payable)
        ReadField(if (ownSpend) "Due date (C · payable)" else "Due (C)", form.dueDateText) { form.dueDateOpen = true }
        if (form.choice.equals("Reimbursable", true)) {
            form.costBasis = if (model.subtype.equals("CLIENT_CAMPAIGN", ignoreCase = true)) "Client reimbursable" else "Reimbursable"
        }
        MoreDetails(form.moreOpen, marketingQaMoreDetails(ownSpend)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(marketingQaWhy("SPEND", ownSpend))
    } else {
        if (restaurant) {
            // Kitchen-first categories, all present in the backend's `EXPENSE_CATEGORIES`.
            if (form.purpose !in KitchenExpenseCategories) form.purpose = KitchenExpenseCategories.first()
            ChoiceBlock("Category", KitchenExpenseCategories, form.purpose) { form.purpose = it }
        }
        AmountBlock("Amount", currency, form.amount, "Positive amount · 2 decimal places") { form.amount = it }
        FieldRow {
            EditField("Purpose", form.purpose, "What this was for", Modifier.weight(1f)) { form.purpose = it }
            ReadField(if (restaurant || service) "Expense date" else "Date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        ChoiceBlock("Funding source", listOf("Business", "Personal"), form.choice) { form.choice = it }
        EditField("Paid by", form.party, actor.substringBefore(" ·")) { form.party = it }
        if (service) {
            Text(
                "A personal claim is reimbursed later. It is not a second expense.",
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
        MoreDetails(form.moreOpen, "Reference and note. Optional.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        SummaryCard("After approval", spendSummary(model, currency, typed))
    }
}

private fun settlementOpenBalanceLines(
    row: com.example.momentra.data.api.OperatingPaymentDto?,
    currency: String,
    collection: Boolean,
): List<String>? {
    val outstanding = row?.amount?.takeIf { it.isNotBlank() } ?: return null
    val original = row.total?.takeIf { it.isNotBlank() } ?: outstanding
    val settledLabel = if (collection) "Previously collected" else "Previously paid"
    val originalLabel = if (collection) "Original sale" else "Original"
    val settled = runCatching {
        val o = original.toBigDecimalOrNull() ?: return@runCatching null
        val rem = outstanding.toBigDecimalOrNull() ?: return@runCatching null
        o.subtract(rem).coerceAtLeast(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP).toPlainString()
    }.getOrNull()
    return listOfNotNull(
        "$originalLabel · $currency $original",
        settled?.takeIf { bd -> (bd.toBigDecimalOrNull() ?: BigDecimal.ZERO) > BigDecimal.ZERO }
            ?.let { "$settledLabel · $currency $it" },
        "Outstanding · $currency $outstanding",
    )
}

@Composable
private fun TradingSettlementAmountRefresh(
    form: CaptureForm,
    model: OperatingProjectionDto,
    mode: String,
) {
    if (model.subtype !in setOf("TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP")) return
    if (mode != "COLLECTION" && mode != "PAYMENT") return
    val remaining = model.paymentReadiness.firstOrNull { it.id == form.parentId }?.amount.orEmpty()
    LaunchedEffect(form.parentId, remaining) {
        if (form.parentId.isBlank() || remaining.isBlank()) return@LaunchedEffect
        form.amount = TradingQuickAddPolicy.settlementPrefill(
            sourceChanged = false,
            current = form.amount,
            previousSuggestion = form.settlementAmountSuggestion,
            remaining = remaining,
        )
        form.settlementAmountSuggestion = remaining
    }
}

@Composable
private fun PaymentReimburseCapture(
    form: CaptureForm,
    mode: String,
    model: OperatingProjectionDto,
    currency: String,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
    restaurant: Boolean,
    service: Boolean,
) {
    if (marketing && mode == "PAYMENT") {
        // MKT-QA-04 / MKT-OWN-QA-04 — Partial · Full; amount-first; open payable.
        ChoiceBlock("", listOf("Partial", "Full"), form.choice.ifBlank { "Full" }) { form.choice = it }
        AmountBlock("Payment amount (M)", currency, form.amount, "≤ outstanding") { form.amount = it }
        OpenRecords(
            mode,
            model.paymentReadiness,
            form.parentId,
            title = "Open payable (M)",
            empty = "Record a spend before paying a vendor.",
        ) { row ->
            form.parentId = row.id
            if (form.amount.isBlank()) row.amount?.let { form.amount = it }
            row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
        }
        ReadField("Paid on (M)", form.dateText) { form.dateOpen = true }
        if (lovTrade) {
            LovField("Payment method (M)", form.detail, "method") { form.lovKind = OperatingLovKind.PAYMENT_METHOD }
            LovField("Reference / carrier (O)", form.purpose, "carrier") { form.lovKind = OperatingLovKind.CARRIER }
        } else {
            EditField("Method (M)", form.detail, "Cash/UPI/Bank…") { form.detail = it }
            EditField("Reference (O)", form.purpose, "Optional") { form.purpose = it }
        }
        MoreDetails(form.moreOpen, marketingQaMoreDetails(model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true))) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(marketingQaWhy("PAYMENT", model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)))
    } else if (trading && mode == "PAYMENT") {
        // TRD-QA-04 — source-first; remaining balance; editable payment amount.
        TradingSettlementAmountRefresh(form, model, mode)
        val open = model.paymentReadiness.firstOrNull { it.id == form.parentId }
        val selected = open?.title.orEmpty()
        if (model.paymentReadiness.none { it.relevance == "PAYABLE" }) {
            // DST-QA-04 `44:17101` / TRD `44:15726` empty: Payment never creates a purchase.
            OpsQaEmptyCard(opsQaEmptyTitle("PAYMENT", distribution).orEmpty(), opsQaEmptyBody("PAYMENT", form.party, distribution))
        } else {
            LovField(
                "Open payables (M)",
                selected,
                if (model.paymentReadiness.none { it.relevance == "PAYABLE" }) "Nothing is open" else "LOV",
            ) { form.lovKind = "OBLIGATION" }
        }
        OpsQaFieldError(form, "source")
        settlementOpenBalanceLines(open, currency, collection = false)?.let { lines ->
            SummaryCard("Payable balance", lines)
        }
        AmountBlock("Payment amount (M)", currency, form.amount, "≤ outstanding") { form.amount = it }
        OpsQaFieldError(form, "amount")
        LovField("Supplier / payee (M)", form.party, "Supplier name") { form.lovKind = "SUPPLIER" }
        ReadField("Payment date (M)", form.dateText) { form.dateOpen = true }
        // `43:16820` method picker on both verticals; UPI / Cheque need the reference.
        LovField("Payment method (O)", form.detail, "method") { form.lovKind = OperatingLovKind.PAYMENT_METHOD }
        if (opsQaShowsReference(distribution, form.detail)) OpsQaReferenceField(form)
        MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(opsQaWhy("PAYMENT", distribution))
    } else {
        if (lovTrade && mode == "PAYMENT") {
            val selected = model.paymentReadiness.firstOrNull { it.id == form.parentId }?.title.orEmpty()
            LovField("Unpaid purchase or expense", selected, if (model.paymentReadiness.none { it.relevance == "PAYABLE" }) "Nothing is open" else "Search open records") {
                form.lovKind = "OBLIGATION"
            }
        } else {
            OpenRecords(mode, model.paymentReadiness, form.parentId) { row ->
                form.parentId = row.id
                row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
            }
        }
        AmountBlock(if (mode == "REIMBURSE") "Reimbursement amount" else "Amount", currency, form.amount, "Positive amount · 2 decimal places") { form.amount = it }
        EditField(
            when {
                (service || trading || distribution) && mode == "REIMBURSE" -> "Business payer"
                mode == "REIMBURSE" -> "Payee"
                else -> "Paid to"
            },
            form.party,
            "Name",
        ) { form.party = it }
        ReadField(if ((restaurant || service || trading || distribution) && mode == "REIMBURSE") "Recorded date" else "Date", form.dateText) { form.dateOpen = true }
        NoteField("Reference · Optional", form.note, "Optional") { form.note = it }
        SummaryCard(
            "After save",
            listOf("Business paid moves by the amount you enter.", "This settles an existing claim. It is not a second expense."),
        )
    }
}

@Composable
private fun CollectionCapture(
    form: CaptureForm,
    mode: String,
    model: OperatingProjectionDto,
    currency: String,
    channels: List<String>,
    actor: String,
    production: Boolean,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    client: Boolean,
    own: Boolean,
) {
    val typed = amountBd(form.amount)
    if (production) {
        MfgAdvanceCapture(form, model, currency)
        if (!form.mfg.applyAdvance) OpenRecords(mode, model.paymentReadiness, form.parentId) { row ->
            form.parentId = row.id
            row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
        }
        if (channels.isNotEmpty()) {
            ChoiceBlock("Received from", channels, form.channel) { form.channel = it }
        } else {
            EditField("Received from", form.party, "Required") { form.party = it }
        }
        AmountBlock("Amount received", currency, form.amount, "Positive amount") { form.amount = it }
        FieldRow {
            ReadField("Received by", actor.substringBefore(" ·"), Modifier.weight(1f))
            ReadField("Date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        NoteField("Note", form.note, "Optional") { form.note = it }
        Text("Records the receipt. This is not a live transfer.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        SummaryCard("After mark received", collectionSummary(model, currency, typed))
    } else if (client) {
        // MKT-QA-06 — Client-only gate · Partial · Full.
        MarketingClientOnlyGate()
        ChoiceBlock("", listOf("Partial", "Full"), form.choice.ifBlank { "Full" }) { form.choice = it }
        AmountBlock("Collection amount (M)", currency, form.amount, "≤ outstanding") { form.amount = it }
        OpenRecords(
            mode,
            model.paymentReadiness,
            form.parentId,
            title = "Open invoice (M)",
            empty = "Record an invoice before collecting.",
        ) { row ->
            form.parentId = row.id
            if (form.amount.isBlank()) row.amount?.let { form.amount = it }
            row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
        }
        ReadField("Received on (M)", form.dateText) { form.dateOpen = true }
        if (lovTrade) {
            LovField("Payment method (M)", form.detail, "method") { form.lovKind = OperatingLovKind.PAYMENT_METHOD }
            LovField("Open payables", model.paymentReadiness.firstOrNull { it.id == form.parentId }?.title.orEmpty(), "payable") {
                form.lovKind = OperatingLovKind.OPEN_PAYABLES
            }
        } else {
            EditField("Method (M)", form.detail, "Cash/UPI/Bank…") { form.detail = it }
        }
        EditField("TDS (C)", form.purpose, "Optional") { form.purpose = it }
        MoreDetails(form.moreOpen, MarketingClientQuickAddCopy.MORE_DETAILS_LABEL) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(MarketingClientQuickAddCopy.why("COLLECTION"))
    } else if (own) {
        OpenRecords(mode, model.paymentReadiness, form.parentId) { row ->
            form.parentId = row.id
            row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
        }
        ChoiceBlock("Received from", listOf("Linked campaign receipt", "Other campaign receipt"), form.choice) { form.choice = it }
        Text(
            "Campaign-linked receipt only. No client billing or receivable.",
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        AmountBlock("Amount received", currency, form.amount, "Positive amount") { form.amount = it }
        FieldRow {
            ReadField("Received by", actor.substringBefore(" ·"), Modifier.weight(1f))
            ReadField("Date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        EditField("Purpose / reference", form.purpose, "Required") { form.purpose = it }
        SummaryCard("After mark received", collectionSummary(model, currency, typed))
    } else if (trading) {
        // TRD-QA-03 — source-first; remaining balance; editable collection amount.
        TradingSettlementAmountRefresh(form, model, mode)
        val open = model.paymentReadiness.firstOrNull { it.id == form.parentId }
        if (model.paymentReadiness.none { it.relevance == "RECEIVABLE" }) {
            // DST-QA-03 `39:15815` / TRD `39:15741` empty: Collection never creates a sale.
            OpsQaEmptyCard(opsQaEmptyTitle("COLLECTION", distribution).orEmpty(), opsQaEmptyBody("COLLECTION", form.party, distribution))
        } else {
            LovField(
                "Open invoices (M)",
                open?.title.orEmpty(),
                if (model.paymentReadiness.none { it.relevance == "RECEIVABLE" }) "Nothing is open" else "LOV",
            ) { form.lovKind = "OBLIGATION" }
        }
        OpsQaFieldError(form, "source")
        settlementOpenBalanceLines(open, currency, collection = true)?.let { lines ->
            SummaryCard("Sale balance", lines)
        }
        AmountBlock("Collection amount (M)", currency, form.amount, "≤ outstanding") { form.amount = it }
        OpsQaFieldError(form, "amount")
        LovField("Customer (M)", form.party, "Customer / dealer") { form.lovKind = "BUYER" }
        ReadField("Collection date (M)", form.dateText) { form.dateOpen = true }
        if (lovTrade) {
            LovField("Payment method (O)", form.detail, "method") { form.lovKind = OperatingLovKind.PAYMENT_METHOD }
            if (opsQaShowsReference(distribution, form.detail)) OpsQaReferenceField(form)
        } else {
            EditField("Method (O)", form.detail, "Cash/UPI/Bank…") { form.detail = it }
        }
        MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) {
            if (lovTrade) LovField("Note", form.note, "note") { form.lovKind = OperatingLovKind.NOTE }
            else NoteField("Note", form.note, "Optional") { form.note = it }
        }
        TradingWhyPanel(opsQaWhy("COLLECTION", distribution))
    } else {
        // QA-05 / CF-07 — collection continuity: original / collected / outstanding / remaining.
        val open = model.paymentReadiness.firstOrNull { it.id == form.parentId }
        if (lovTrade) {
            val selected = open?.title.orEmpty()
            LovField(
                "Reference sale",
                selected,
                if (model.paymentReadiness.none { it.relevance == "RECEIVABLE" }) "Nothing is open" else "Search outstanding sales",
            ) {
                form.lovKind = "OBLIGATION"
            }
        } else {
            OpenRecords(mode, model.paymentReadiness, form.parentId) { row ->
                form.parentId = row.id
                row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
            }
        }
        open?.counterpartyName?.takeIf { it.isNotBlank() }?.let { name ->
            if (form.party.isBlank()) form.party = name
        }
        if (lovTrade) {
            LovField("Customer", form.party, "customer") { form.lovKind = "BUYER" }
        } else if (form.party.isNotBlank() || open != null) {
            EditField("Customer", form.party, "Auto-filled from the sale") { form.party = it }
        }
        open?.let { row ->
            val original = row.total?.takeIf { it.isNotBlank() } ?: row.amount
            val outstanding = row.amount
            val collected = runCatching {
                val o = original.toBigDecimalOrNull() ?: return@runCatching null
                val rem = outstanding.toBigDecimalOrNull() ?: return@runCatching null
                o.subtract(rem).coerceAtLeast(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP).toPlainString()
            }.getOrNull()
            SummaryCard(
                "Sale balance",
                listOfNotNull(
                    "Original sale · $currency $original",
                    collected?.let { "Previously collected · $currency $it" },
                    "Outstanding · $currency $outstanding",
                ),
            )
        }
        if (channels.isNotEmpty()) ChoiceBlock(if (distribution) "Buyer / dealer" else "Received from", channels, form.channel) { form.channel = it }
        AmountBlock("Collection amount", currency, form.amount, "Positive · at most outstanding") { form.amount = it }
        typed?.let { entered ->
            open?.amount?.toBigDecimalOrNull()?.let { rem ->
                val left = rem.subtract(entered).coerceAtLeast(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP)
                Text("Remaining balance · $currency ${left.toPlainString()}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            }
        }
        FieldRow {
            ReadField("Received by", actor.substringBefore(" ·"), Modifier.weight(1f))
            ReadField("Collection date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        NoteField("Note · Optional", form.note, "Optional") { form.note = it }
        Text("Collection updates the sale outstanding. It does not create another sale.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        SummaryCard("After mark received", collectionSummary(model, currency, typed))
    }
}

@Composable
private fun BudgetTargetCapture(
    form: CaptureForm,
    mode: String,
    model: OperatingProjectionDto,
    currency: String,
    production: Boolean,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
    client: Boolean,
    own: Boolean,
) {
    val typed = amountBd(form.amount)
    if (production && mode == "BUDGET") {
        ReadField("Plan month", monthPickerLabel(form.eventDate)) { form.monthOpen = true }
        ChoiceBlock("Revise", listOf("Budget", "Target"), form.choice) { form.choice = it }
        SummaryCard(
            "Current plan",
            listOf(
                "Budget ${formatMoney(money(model.budget?.amount), currency)} · Target ${formatMoney(money(model.target?.value), currency)}",
                "The current plan stays active until this revision is approved.",
            ),
        )
        AmountBlock(if (form.choice == "Target") "Proposed target" else "Proposed budget", currency, form.amount, "Proposal only") { form.amount = it }
        EditField("Revision reason", form.purpose, "Required") { form.purpose = it }
        SummaryCard("After approval", budgetSummary(model, currency, typed))
    } else if (client && mode == "TARGET") {
        ReadField("Campaign", model.title.orEmpty().ifBlank { "This campaign" })
        EditField("Metric", form.purpose, "Required") { form.purpose = it }
        ChoiceBlock(
            "Revision reason",
            listOf("Extend launch outcome", "Change launch scope", "Correct planning error"),
            form.choice,
        ) { form.choice = it }
        NoteField("Revision note", form.note, "Required") { form.note = it }
        ReadField("Effective date", form.dateText) { form.dateOpen = true }
        AmountBlock("Proposed target", currency, form.amount, "Proposal only") { form.amount = it }
        SummaryCard(
            "Current plan",
            listOf("The current target stays active until this revision is approved."),
        )
    } else if (own && mode == "TARGET") {
        ReadField("Effective date", form.dateText) { form.dateOpen = true }
        ChoiceBlock(
            "Target measure",
            listOf("Leads", "Revenue / Sales", "Orders / Conversions", "Custom Count"),
            form.choice,
        ) { form.choice = it }
        AmountBlock("Proposed target", currency, form.amount, "Positive value") { form.amount = it }
        EditField("Revision reason", form.purpose, "Required") { form.purpose = it }
        SummaryCard(
            "Current plan",
            listOf("The current target stays active until this revision is approved."),
        )
    } else if (marketing && mode == "BUDGET") {
        // MKT-QA-07 / MKT-OWN-QA-07 — Budget · Target · Transfer (routes to TRANSFER).
        ChoiceBlock(
            "",
            listOf("Budget", "Target", "Transfer"),
            when {
                form.choice.equals("Transfer", true) -> "Transfer"
                form.choice.contains("Target", ignoreCase = true) -> "Target"
                else -> "Budget"
            },
        ) { form.choice = it }
        Text(
            "Current: Budget ${formatMoney(money(model.budget?.amount), currency)} · Target ${formatMoney(money(model.target?.value), currency)}",
            color = LocalOperatingCaptureChrome.current.label,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        AmountBlock(
            if (form.choice.contains("Target", ignoreCase = true)) "New target (M)" else "New budget (M)",
            currency,
            form.amount,
            "≥ 0",
        ) { form.amount = it }
        ReadField("Effective from (M)", form.dateText) { form.dateOpen = true }
        EditField("Reason (M)", form.purpose, "Required") { form.purpose = it }
        EditField("Approver (C)", form.party, "Optional") { form.party = it }
        MoreDetails(form.moreOpen, marketingQaMoreDetails(model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true))) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(marketingQaWhy("BUDGET", model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)))
    } else if (trading && mode == "BUDGET") {
        // TRD-QA-08 — Budget · Sales target; New amount first; Period; Effective date; Reason (O).
        ChoiceBlock(
            "",
            listOf("Budget", "Sales target"),
            if (form.choice.contains("target", ignoreCase = true) || form.choice.contains("Sales", ignoreCase = true)) "Sales target" else "Budget",
        ) { form.choice = it }
        AmountBlock("New amount (M)", currency, form.amount, "≥ 0") { form.amount = it }
        OpsQaFieldError(form, "amount")
        OpsQaBudgetPreview(form, model)
        ReadField("Period (M)", monthPickerLabel(form.eventDate)) { form.monthOpen = true }
        ReadField("Effective date (M)", form.dateText) { form.dateOpen = true }
        EditField("Reason (O)", form.purpose, "Policy may require") { form.purpose = it }
        MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(opsQaWhy("BUDGET", distribution))
    } else if (lovTrade && mode == "BUDGET") {
        ReadField("Plan month", monthPickerLabel(form.eventDate)) { form.monthOpen = true }
        if (model.budget?.configured == true) {
            SummaryCard(
                "Current plan",
                listOf(
                    "Budget ${formatMoney(money(model.budget?.amount), currency)} · Used ${formatMoney(money(model.budget?.spent), currency)}",
                    "The current plan stays active until this revision is approved.",
                ),
            )
        } else {
            Text(
                "No budget yet. A proposal stays inactive until it is approved.",
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        }
        AmountBlock("Proposed budget", currency, form.amount, "Proposal only") { form.amount = it }
        EditField("Revision reason", form.purpose, "Why this changes") { form.purpose = it }
        SummaryCard("After approval", budgetSummary(model, currency, typed))
    } else {
        ReadField(if (mode == "TARGET") "Plan" else "Plan month", monthPickerLabel(form.eventDate)) { form.monthOpen = true }
        SummaryCard(
            "Current plan",
            listOf(
                "Budget ${formatMoney(money(model.budget?.amount), currency)} · Used ${formatMoney(money(model.budget?.spent), currency)}",
                "The current plan stays active until this revision is approved.",
            ),
        )
        AmountBlock(if (mode == "TARGET") "Proposed target" else "Proposed budget", currency, form.amount, "Proposal only") { form.amount = it }
        EditField("Revision reason", form.purpose, "Why this changes") { form.purpose = it }
        SummaryCard("After approval", budgetSummary(model, currency, typed))
    }
}

@Composable
private fun OrderCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
    channels: List<String>,
    actor: String,
    production: Boolean,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    restaurant: Boolean,
    purchaseOrder: Boolean = false,
) {
    if (production) {
        val mfgP1 = com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1
        val mto = model.subtype == "MADE_TO_ORDER"
        val actions = if (mto) listOf("New order / quote", "Cancel order") else listOf("Customer order", "Work order", "Cancel order")
        ChoiceBlock(
            "Record",
            actions,
            when (form.mfg.action) {
                mfgP1.ACTION_WORK_ORDER -> "Work order"
                mfgP1.ACTION_CANCEL_ORDER -> "Cancel order"
                else -> actions.first()
            },
        ) {
            form.mfg.action = when (it) {
                "Work order" -> mfgP1.ACTION_WORK_ORDER
                "Cancel order" -> mfgP1.ACTION_CANCEL_ORDER
                else -> ""
            }
            form.parentId = ""
        }
        when (form.mfg.action) {
            mfgP1.ACTION_WORK_ORDER -> MfgWorkOrderCapture(form, model)
            mfgP1.ACTION_CANCEL_ORDER -> MfgOrderCancelCapture(form, model)
            else -> {
                EditField("Buyer", form.party, "Required") { form.party = it }
                EditField("Quantity", form.quantity, "Required") { form.quantity = it }
                EditField("Unit", form.unit, "pcs") { form.unit = it }
                AmountBlock("Order value · Optional", currency, form.amount, "Leave blank when the order is unpriced") { form.amount = it }
                ReadField("Order date", form.dateText) { form.dateOpen = true }
                if (mto) {
                    ChoiceBlock("Quotation", listOf("Draft", "Sent", "Accepted", "Rejected", "Expired"), form.goodsStatusLabel.ifBlank { "Accepted" }) {
                        form.goodsStatusLabel = it
                    }
                    if (form.goodsStatusLabel in setOf("Draft", "Sent")) MfgQuoteValidUntil(form)
                    MfgFieldError(form, ManufacturingCapture.FIELD_QUOTATION)
                    Text("Accepted confirms the order. It does not post revenue, a receivable, or GST.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                } else {
                    Text("An order is optional. It is not revenue, cash, stock, or a receivable.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
            }
        }
    } else when {
        restaurant || model.subtype == "RESTAURANT_FOOD" -> {
            RestaurantOrderCapture(form, model, currency, channels, purchaseOrder)
        }
        model.subtype == "RETAIL_STORE" -> {
            val purchase = purchaseOrder || RetailCapture.isPurchaseOrder("ORDER", form.orderSideLabel)
            if (purchase && form.orderSideLabel.isBlank()) form.orderSideLabel = "Purchase order"
            if (!purchase) form.orderSideLabel = "Sales order"
            EditField(if (purchase) "Supplier" else "Customer", form.party, "Required") { form.party = it }
            if (channels.isNotEmpty()) ChoiceBlock("Channel", channels, form.channel) { form.channel = it }
            else EditField("Channel", form.channel, "Optional") { form.channel = it }
            ChoiceBlock(
                "Status",
                if (purchase) RetailCapture.purchaseOrderStatuses() else RetailCapture.salesOrderStatuses(),
                form.choice.ifBlank { "Placed" },
            ) { form.choice = it }
            AmountBlock(
                if (purchase) "Commitment amount" else "Order amount",
                currency,
                form.amount,
                if (purchase) "Commitment only · never posts GST" else "Not a sale until you bill it",
            ) { form.amount = it }
            EditField("Reference", form.purpose, "Optional") { form.purpose = it }
            ReadField("Order date", form.dateText) { form.dateOpen = true }
            Text(
                if (purchase) "A purchase order is a commitment. It never posts GST, stock, or a bill."
                else "A sales order can be Confirmed. It is not a sale until you bill it.",
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
        lovTrade && trading -> {
            TradingOrderCapture(form, currency, distribution)
        }
        lovTrade -> {
            // QA-02 / CF-05 — Quotation ≠ Sales order ≠ Purchase order (non-Trading lovTrade).
            ChoiceBlock(
                "Document type",
                listOf("Quotation", "Sales order", "Purchase order"),
                form.orderSideLabel.ifBlank { "Sales order" },
            ) { form.orderSideLabel = it }
            LovItemLine(form.itemName, form.quantity, form.unit, form.unitPrice, { form.lovKind = "PRODUCT" }, { form.lovKind = "UOM" }, { form.quantity = it }, { form.unitPrice = it }, form = form)
            LovField(
                when {
                    form.orderSideLabel.startsWith("Purchase") -> "Supplier"
                    else -> "Customer"
                },
                form.party,
                "party",
            ) {
                form.lovKind = if (form.orderSideLabel.startsWith("Purchase")) "SUPPLIER" else "BUYER"
            }
            LovField("Channel", form.channel, "channel") { form.lovKind = "CHANNEL" }
            if (form.orderSideLabel.startsWith("Quotation")) {
                ChoiceBlock("Quote status", listOf("Draft", "Sent", "Accepted", "Rejected", "Expired"), form.choice.ifBlank { "Sent" }) { form.choice = it }
            } else {
                ChoiceBlock("Status", listOf("Placed", "Preparing", "Completed", "Cancelled"), form.choice.ifBlank { "Placed" }) { form.choice = it }
            }
            AmountBlock("Estimated amount", currency, form.amount, "Commitment only") { form.amount = it }
            EditField("Promised / expected date", form.link, "YYYY-MM-DD") { form.link = it }
            Text(
                if (form.orderSideLabel.startsWith("Quotation")) {
                    "A quotation is not a confirmed sales order and does not post revenue."
                } else {
                    "An order is not a sale or a purchase until you bill it."
                },
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
        trading -> {
            EditField("Buyer / order reference", form.purpose, "Who and which order") { form.purpose = it }
            ChoiceBlock(
                "Dispatch status",
                listOf("Pending", "Ready for dispatch", "In progress", "Delayed", "Blocked", "Completed"),
                form.choice,
            ) { form.choice = it }
            NoteField("Dispatch note", form.note, "What changed") { form.note = it }
            FieldRow {
                ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
                ReadField("Draft time", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
            }
            SummaryCard(
                "After save",
                listOf("Saves an operational note.", "Money totals stay unchanged."),
            )
        }
        else -> {
            NoteField("Order", form.purpose, "What happened") { form.purpose = it }
            EditField("Name", form.party, "Who this is for") { form.party = it }
            FieldRow {
                ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
                ReadField("Draft time", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
            }
            SummaryCard("After save", listOf("Saved as activity on this business.", "Money totals stay as they are unless this record carries an amount."))
        }
    }
}

@Composable
private fun TradingOrderCapture(
    form: CaptureForm,
    currency: String,
    distribution: Boolean,
) {
    val extras = TradingOrderSheetPolicy.extraLineTotals(form.savedLines)
    val prefill = TradingOrderSheetPolicy.commitmentPrefill(form.quantity, form.unitPrice, extras)
    LaunchedEffect(form.orderSideLabel) {
        val normalized = TradingOrderSheetPolicy.resolvedOrderSideLabel(form.orderSideLabel)
        if (form.orderSideLabel != normalized) form.orderSideLabel = normalized
    }
    LaunchedEffect(prefill) {
        if (prefill != null) form.amount = prefill
    }
    val orderChip = TradingOrderSheetPolicy.resolvedChip(form.orderSideLabel)
    ChoiceBlock("", TradingOrderSheetPolicy.modeChips, orderChip) {
        form.orderSideLabel = when (it) {
            "Supplier order" -> "Purchase order"
            else -> "Sales order"
        }
    }
    LovField(
        TradingOrderSheetPolicy.partyLabel(form.orderSideLabel.startsWith("Purchase"), distribution),
        form.party,
        "party",
    ) {
        form.lovKind = if (form.orderSideLabel.startsWith("Purchase")) "SUPPLIER" else "BUYER"
    }
    ReadField("Order date (M)", form.dateText) { form.dateOpen = true }
    LovItemLine(form.itemName, form.quantity, form.unit, form.unitPrice, { form.lovKind = "PRODUCT" }, { form.lovKind = "UOM" }, { form.quantity = it }, { form.unitPrice = it }, form = form)
    BusinessAddLineButton(form, label = "+ Add line")
    BusinessPosLineCart(form, currency, title = "Lines")
    AmountBlock(
        "Commitment amount",
        currency,
        form.amount,
        "Sum of lines · read-only",
        readOnly = true,
    ) {}
    EditField("Expected delivery", form.link, "Terms") { form.link = it }
    ChoiceBlock("Status (H)", listOf("Open confirmed", "Draft", "Cancelled"), form.choice.ifBlank { "Open confirmed" }) { form.choice = it }
    MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) {
        ChoiceBlock(
            "Also available (CF-05)",
            listOf("Keep as order", "Save as Quotation"),
            if (form.goodsStatusLabel.startsWith("Quotation", true)) "Save as Quotation" else "Keep as order",
        ) {
            form.goodsStatusLabel = if (it.startsWith("Save")) "Quotation" else ""
            if (form.goodsStatusLabel.startsWith("Quotation")) form.orderSideLabel = "Quotation"
        }
        if (form.orderSideLabel.startsWith("Quotation")) {
            ChoiceBlock("Quote status", listOf("Draft", "Sent", "Accepted", "Rejected", "Expired"), form.choice.ifBlank { "Sent" }) { form.choice = it }
        }
        NoteField("Note", form.note, "Optional") { form.note = it }
    }
    TradingWhyPanel(opsQaWhy("ORDER", distribution))
}

@Composable
private fun ShipmentCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
    actor: String,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
) {
    if (lovTrade) {
        // TRD-QA-12 / CF-06 — Outgoing · Incoming (Hold DO stays on the HOLD Quick Add tile).
        ChoiceBlock(
            if (trading) "" else "Movement",
            if (trading) listOf("Outgoing", "Incoming") else listOf("Outgoing sale", "Incoming purchase"),
            form.movementLabel.ifBlank { if (trading) "Outgoing" else "Outgoing sale" },
        ) {
            form.movementLabel = it
            form.parentId = ""
            form.purpose = ""
            form.quantity = ""
            form.party = ""
            form.receivedAmount = ""
            form.link = ""
            form.savedLines = emptyList()
        }
        val sourceType = if (form.movementLabel.contains("Incoming", ignoreCase = true)) "PURCHASE" else "SALE"
        val sources = model.activity.filter { it.eventType == sourceType }
        if (trading && form.parentId.isNotBlank()) {
            LaunchedEffect(form.parentId, model.activity) {
                val parent = model.activity.firstOrNull { it.id == form.parentId } ?: return@LaunchedEffect
                val remaining = TradingDeliveryPrefillPolicy.remainingLines(parent, model.activity)
                if (remaining.isNotEmpty()) {
                    form.savedLines = remaining
                    TradingDeliveryPrefillPolicy.sumLineQty(remaining).takeIf { it.isNotBlank() }?.let { form.quantity = it }
                    remaining.firstOrNull()?.unit?.takeIf { it.isNotBlank() }?.let { form.unit = it }
                } else if (parent.lines.orEmpty().isEmpty()) {
                    form.savedLines = emptyList()
                }
            }
            LaunchedEffect(form.savedLines) {
                TradingDeliveryPrefillPolicy.sumLineQty(form.savedLines).takeIf { it.isNotBlank() }?.let { form.quantity = it }
            }
        }
        if (trading) {
            val sourceLabel = if (sourceType == "SALE") "Sale source (M)" else "Purchase source (M)"
            LovField(sourceLabel, form.purpose.ifBlank {
                sources.firstOrNull { it.id == form.parentId }?.title.orEmpty()
            }, "delivery") { form.lovKind = OperatingLovKind.PENDING_DELIVERIES }
            OpsQaFieldError(form, "source")
            if (form.savedLines.isNotEmpty()) {
                BusinessPosLineCart(form, currency, title = "Deliver now")
            }
            AmountBlock("Qty delivered (M)", "Qty · ${form.unit.ifBlank { "pc" }}", form.quantity, "≤ remaining") { form.quantity = it }
            OpsQaFieldError(form, "quantity")
        }
        Text(
            if (sources.isEmpty()) {
                if (sourceType == "SALE") "No posted sale to deliver." else "No posted purchase to receive."
            } else if (sourceType == "SALE") {
                if (trading) "Sale source (M · outgoing)" else "Reference sale / sales order"
            } else {
                if (trading) "Source purchase (M · incoming)" else "Reference purchase"
            },
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        if (!trading) sources.take(8).forEach { row ->
            TextButton(onClick = {
                form.parentId = row.id
                form.purpose = row.title
                row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
                row.quantity?.takeIf { it.isNotBlank() }?.let { form.quantity = it }
                row.unit?.takeIf { it.isNotBlank() }?.let { form.unit = it }
                form.link = row.quantity.orEmpty()
                form.receivedAmount = ""
            }) {
                Text(if (form.parentId == row.id) "Using ${row.title}" else row.title, color = Color.White, fontSize = 13.sp, fontFamily = PlusJakartaSans)
            }
        }
        val selected = sources.firstOrNull { it.id == form.parentId }
        selected?.counterpartyName?.takeIf { it.isNotBlank() }?.let { name ->
            if (form.party.isBlank()) form.party = name
        }
        if (trading) {
            val orderedQty = selected?.quantity?.toBigDecimalOrNull()
            val previously = form.receivedAmount.toBigDecimalOrNull() ?: BigDecimal.ZERO
            val pending = orderedQty?.subtract(previously)?.coerceAtLeast(BigDecimal.ZERO)
            val prefill = pending?.let { "${it.stripTrailingZeros().toPlainString()} ${form.unit.ifBlank { "pc" }} ${selected?.title.orEmpty()}" }.orEmpty()
            ReadField("Prefill remaining", prefill.ifBlank { "Select a source" }) {}
            ReadField("Delivery date (M)", form.dateText) { form.dateOpen = true }
            LovField("Carrier / ref (O)", form.detail.ifBlank { form.purpose }, "carrier") {
                form.lovKind = OperatingLovKind.CARRIER
            }
            MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
            if (form.moreOpen) {
                LovField("Unit", form.unit, "UOM") { form.lovKind = "UOM" }
                LovField("Location", form.channel, "location") { form.lovKind = OperatingLovKind.LOCATION }
                LovField("Note", form.note, "note") { form.lovKind = OperatingLovKind.NOTE }
            }
            TradingWhyPanel(opsQaWhy("SHIPMENT", distribution))
        } else {
            if (form.party.isNotBlank()) {
                Text("Customer · ${form.party}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            }
            selected?.title?.takeIf { it.isNotBlank() }?.let { item ->
                Text("Product · $item", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            }
            val orderedQty = selected?.quantity?.toBigDecimalOrNull()
            val previously = form.receivedAmount.toBigDecimalOrNull() ?: BigDecimal.ZERO
            val pending = orderedQty?.subtract(previously)?.coerceAtLeast(BigDecimal.ZERO)
            orderedQty?.let {
                Text("Ordered quantity · ${it.stripTrailingZeros().toPlainString()} ${form.unit}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            }
            pending?.let {
                Text("Pending quantity · ${it.stripTrailingZeros().toPlainString()} ${form.unit}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            }
            EditField("Delivering now", form.quantity, "At most pending") { form.quantity = it }
            LovField("Unit", form.unit, "UOM") { form.lovKind = "UOM" }
            ChoiceBlock("Status", listOf("Placed", "In transit", "Delivered", "Cancelled"), form.choice.ifBlank { "In transit" }) { form.choice = it }
            Text("Delivery moves goods against the source. It does not create another sale or purchase.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    } else if (trading) {
        EditField("Shipment / delivery reference", form.purpose, "Which shipment") { form.purpose = it }
        ChoiceBlock(
            "Delivery status",
            listOf("Pending", "Out for delivery", "Delayed", "Blocked", "Delivered"),
            form.choice,
        ) { form.choice = it }
        NoteField("Delivery note", form.note, "What changed") { form.note = it }
        FieldRow {
            ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
            ReadField("Draft time", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        SummaryCard(
            "After save",
            listOf("Saves a shipment note.", "Money totals stay unchanged."),
        )
    } else {
        NoteField("Shipment", form.purpose, "What happened") { form.purpose = it }
        EditField("Name", form.party, "Who this is for") { form.party = it }
        FieldRow {
            ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
            ReadField("Draft time", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        SummaryCard("After save", listOf("Saved as activity on this business.", "Money totals stay as they are unless this record carries an amount."))
    }
}

@Composable
private fun AppointmentCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    actor: String,
    service: Boolean,
    seed: OperatingActivityDto?,
) {
    if (service) {
        LovField(
            "Service",
            form.purpose,
            "Pick from Services",
        ) { OperatingChromeState.servicesBrowserOpen = "APPOINTMENT" }
        ReadField("Appointment time", form.dateText) { form.dateOpen = true }
        EditField("Guest or customer", form.party, "Optional for a walk-in") { form.party = it }
        EditField("Assigned person", form.detail, "Optional") { form.detail = it }
        model.activity.filter { it.eventType == "APPOINTMENT" }.forEach { row ->
            TextButton(onClick = { form.parentId = row.id }) {
                Text(if (form.parentId == row.id) "Updating ${row.title}" else row.title, color = Color.White, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
        }
        if (form.parentId.isNotBlank() || seed?.id?.isNotBlank() == true) {
            ChoiceBlock("Action", listOf("Reschedule", "Cancel", "No-show", "Start", "Complete"), form.choice) { form.choice = it }
        }
        Text(
            "Booking, starting, and completing do not post revenue. Finalize a charge separately.",
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
    } else {
        NoteField("Appointment", form.purpose, "What happened") { form.purpose = it }
        EditField("Name", form.party, "Who this is for") { form.party = it }
        FieldRow {
            ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
            ReadField("Draft time", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        SummaryCard("After save", listOf("Saved as activity on this business.", "Money totals stay as they are unless this record carries an amount."))
    }
}

@Composable
private fun ActivityCapture(
    form: CaptureForm,
    mode: String,
    model: OperatingProjectionDto,
    currency: String,
    channels: List<String>,
    channelLabel: String,
    actor: String,
    production: Boolean,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
    restaurant: Boolean,
    service: Boolean,
    eventType: String = "",
) {
    if (lovTrade && mode == "UPDATE") {
        if (trading) {
            // TRD-QA-09 — Update · Issue · Approval (Approval opens QA-10).
            ChoiceBlock(
                "",
                listOf("Update", "Issue", "Approval"),
                form.choice.ifBlank { "Update" },
            ) { form.choice = it }
            NoteField("Description (M)", form.purpose, "What happened") { form.purpose = it }
            LovField("Linked source (O)", form.itemName, "Search · optional") { form.lovKind = "LINKED_SOURCE" }
            if (form.choice == "Issue") {
                EditField("Owner (C · Issue)", form.party, actor.substringBefore(" ·")) { form.party = it }
                ReadField("Due date (C · assigned)", form.dateText, dangerLabel = true) { form.dateOpen = true }
            } else {
                ReadField("Date", form.dateText) { form.dateOpen = true }
            }
            MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
            if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
            TradingWhyPanel(opsQaWhy("UPDATE", distribution))
        } else {
            EditField("Update", form.purpose, "What happened") { form.purpose = it }
            ReadField("Date", form.dateText) { form.dateOpen = true }
            Text("Saved as activity. Money totals stay unchanged.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    } else if (production && mode == "PRODUCTION") {
        MfgProductionCapture(form, model, currency)
    } else if (production && mode == "ISSUE") {
        NoteField("What happened", form.purpose, "Required") { form.purpose = it }
        EditField("Owner / area", form.party, "Required") { form.party = it }
        Text("Posts a real update with updateType = ISSUE.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (production && mode == "UPDATE") {
        ChoiceBlock("Record", listOf("Update", "Issue", "Approval", "Budget", "Target"), form.choice) { form.choice = it }
        if (form.choice == "Budget" || form.choice == "Target") {
            AmountBlock(if (form.choice == "Target") "Proposed target" else "Proposed budget", currency, form.amount, "Effective when approved") { form.amount = it }
        }
        NoteField("What happened", form.purpose, "Required") { form.purpose = it }
    } else if (production && mode == "DELIVERY") {
        val deliveryParents = com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1.openDeliveryParents(model.activity)
        if (deliveryParents.isEmpty()) {
            OpsQaEmptyCard("NOTHING TO DELIVER", "No open order or invoice to deliver.")
        } else {
            MfgParentPicker(form, "Customer order / invoice", deliveryParents, "No open order or invoice to deliver.")
        }
        ChoiceBlock("Delivery", listOf("Quick status", "Itemized"), form.entryMode) { form.entryMode = it }
        ChoiceBlock("Status", listOf("Planned", "Dispatched", "Delivered", "Accepted", "Returned"), form.choice) { form.choice = it }
        if (form.entryMode == "Itemized") {
            EditField("Delivered quantity", form.quantity, "Cannot exceed the open order") { form.quantity = it }
            EditField("Unit", form.unit, "pcs") { form.unit = it }
        }
        MfgBatchLocationFields(form, model, batch = form.entryMode == "Itemized")
        ReadField("Delivery date", form.dateText) { form.dateOpen = true }
        Text("A status-only delivery does not post a quantity or a sale. Itemized deliveries can be reprinted as a challan.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (marketing && eventType.equals("ACTIVITY", true)) {
        // MKT-QA-01 / MKT-OWN-QA-01 — Creative · Publish · Booking · Event · Hold (routes to HOLD).
        val ownActivity = model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)
        ChoiceBlock(
            "",
            listOf("Creative", "Publish", "Booking", "Event", "Hold"),
            form.choice.ifBlank { "Creative" },
        ) { form.choice = it }
        EditField("Activity name (M)", form.purpose, "Required") { form.purpose = it }
        // Own Figma: Activity type (M) · Due date (M) · Channel (C · media type)
        EditField(if (ownActivity) "Activity type (M)" else "Type (M)", form.detail, "Required") { form.detail = it }
        EditField("Owner (M)", form.party, actor.substringBefore(" ·")) { form.party = it }
        ReadField(if (ownActivity) "Due date (M)" else "Due (M)", form.dueDateText, dangerLabel = true) { form.dueDateOpen = true }
        EditField("Milestone (O)", form.itemName, "Optional") { form.itemName = it }
        val activityChannelLabel = if (ownActivity) "Channel (C · media type)" else "Channel (C)"
        if (channels.isNotEmpty()) ChoiceBlock(activityChannelLabel, channels, form.channel) { form.channel = it }
        else EditField(activityChannelLabel, form.channel, "Optional") { form.channel = it }
        MoreDetails(form.moreOpen, marketingQaMoreDetails(ownActivity)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(marketingQaWhy("ACTIVITY", ownActivity))
    } else if (marketing && mode == "RESULT" && eventType == "PROGRESS") {
        // MKT-QA-02 / MKT-OWN-QA-02 — Incremental · Cumulative.
        val ownProgress = model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)
        ChoiceBlock(
            "",
            listOf("Incremental", "Cumulative"),
            form.reportingMode.ifBlank { "Incremental" },
        ) { form.reportingMode = it }
        // Own Figma: Progress (M) with amber `%` unit pill (not INR).
        AmountBlock(
            if (ownProgress) "Progress (M)" else "Progress % (M)",
            currency,
            form.amount,
            if (ownProgress) "Incremental adds · never exceeds 100%" else "0–100",
            unitOverride = if (ownProgress) "%" else null,
        ) { form.amount = it } // trailing lambda = onValue
        val open = model.activity.filter { it.eventType == "ACTIVITY" && it.approvalStatus != "REJECTED" && it.approvalStatus != "PENDING" }
        Text(if (open.isEmpty()) "Add an activity before updating progress." else "Activity (M)", color = LocalOperatingCaptureChrome.current.label, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        open.forEach { row ->
            TextButton(onClick = { form.parentId = row.id }) {
                Text(if (form.parentId == row.id) "Selected ${row.title}" else row.title, color = Color.White, fontFamily = PlusJakartaSans)
            }
        }
        ReadField("As of (M)", form.dateText) { form.dateOpen = true }
        // Own Figma: Planned · In progress · Blocked · Done · Cancelled
        val progressStatuses = if (ownProgress) {
            listOf("Planned", "In progress", "Blocked", "Done", "Cancelled")
        } else {
            listOf("In progress", "Blocked", "Postponed", "Completed", "Cancelled")
        }
        val selectedStatus = form.activityStatus.takeIf { it in progressStatuses } ?: "In progress"
        ChoiceBlock("Status (M)", progressStatuses, selectedStatus) { form.activityStatus = it }
        EditField("Note (O)", form.note, "Optional") { form.note = it }
        MoreDetails(form.moreOpen, marketingQaMoreDetails(ownProgress)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Extra note", form.purpose, "Optional") { form.purpose = it }
        TradingWhyPanel(marketingQaWhy("PROGRESS", ownProgress))
    } else if (marketing && mode == "RESULT") {
        // MKT-QA-10 — Leads · Reach · Clicks · Orders · Sales.
        ChoiceBlock(
            "",
            listOf("Leads", "Reach", "Clicks", "Orders", "Sales"),
            form.choice.ifBlank { "Leads" },
        ) {
            form.choice = it
            form.metricCode = it.uppercase()
        }
        AmountBlock("Value (M)", currency, form.amount, "Leave blank when not measured") { form.amount = it }
        ChoiceBlock("Metric (M)", listOf("LEADS", "REACH", "CLICKS", "ORDERS", "SALES", "CONVERSIONS", "ENGAGEMENT"), form.metricCode.ifBlank { "LEADS" }) { form.metricCode = it }
        if (channels.isNotEmpty()) ChoiceBlock("Channel (M)", channels, form.channel) { form.channel = it }
        else EditField("Channel (M)", form.channel, "Required") { form.channel = it }
        EditField("Period (M)", form.periodStart, "YYYY-MM-DD →") { form.periodStart = it }
        EditField("Coverage (M)", form.periodEnd, "Period end / coverage") { form.periodEnd = it }
        EditField("Attributed sales (O)", form.receivedAmount, "Observational only") { form.receivedAmount = it }
        MoreDetails(form.moreOpen, marketingQaMoreDetails(model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true))) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(marketingQaWhy("RESULT", model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)))
    } else if (marketing && mode == "UPDATE") {
        // MKT-QA-09 — Update · Issue · Risk · Approval (routes to APPROVAL).
        ChoiceBlock(
            "",
            listOf("Update", "Issue", "Risk", "Approval"),
            form.choice.ifBlank { "Update" },
        ) { form.choice = it }
        EditField("Title (M)", form.purpose, "Required") { form.purpose = it }
        EditField("Activity (C)", form.itemName, "Optional link") { form.itemName = it }
        if (form.choice == "Issue" || form.choice == "Risk") {
            ChoiceBlock("Severity (C)", listOf("Low", "Normal", "High"), form.detail.ifBlank { "Normal" }) { form.detail = it }
            EditField("Assignee (O)", form.party, actor.substringBefore(" ·")) { form.party = it }
            ReadField("Due (O)", form.dueDateText) { form.dueDateOpen = true }
        }
        MoreDetails(form.moreOpen, marketingQaMoreDetails(model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true))) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(marketingQaWhy("UPDATE", model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)))
    } else if (marketing && mode == "RESULT" && eventType == "PROGRESS") {
        val open = model.activity.filter { it.eventType == "ACTIVITY" && it.approvalStatus != "REJECTED" && it.approvalStatus != "PENDING" }
        Text(if (open.isEmpty()) "Add an activity before updating progress." else "Open activity", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        open.forEach { row ->
            TextButton(onClick = { form.parentId = row.id }) {
                Text(if (form.parentId == row.id) "Selected ${row.title}" else row.title, color = Color.White, fontFamily = PlusJakartaSans)
            }
        }
        ChoiceBlock("Status", listOf("In progress", "Blocked", "Postponed", "Completed", "Cancelled"), form.activityStatus) { form.activityStatus = it }
        AmountBlock("Result quantity", currency, form.amount, "Leave blank to update status only") { form.amount = it }
        ChoiceBlock("Reporting", listOf("Incremental", "Cumulative"), form.reportingMode) { form.reportingMode = it }
        ChoiceBlock("Metric", listOf("LEADS", "CONVERSIONS", "REACH", "ENGAGEMENT", "ORDERS"), form.metricCode) { form.metricCode = it }
        Text("A status update does not add to the target.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (marketing && mode == "RESULT") {
        AmountBlock("Value", currency, form.amount, "Positive amount · 2 decimal places") { form.amount = it }
        if (channels.isNotEmpty()) ChoiceBlock(channelLabel, channels, form.channel) { form.channel = it }
        ReadField("Result date", form.dateText) { form.dateOpen = true }
        ChoiceBlock("Reporting", listOf("Incremental", "Cumulative"), form.reportingMode) { form.reportingMode = it }
        ChoiceBlock("Metric", listOf("LEADS", "CONVERSIONS", "REACH", "ENGAGEMENT", "ORDERS"), form.metricCode) { form.metricCode = it }
        ChoiceBlock("Status", listOf("Accepted", "Pending"), form.choice) { form.choice = it }
        MoreDetails(form.moreOpen, "Optional note, evidence link or source context.") { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        Text("Accepted Result counts toward target, not its Receipt.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (marketing && mode == "UPDATE") {
        ChoiceBlock(
            "Status",
            listOf("In progress", "Blocked", "Postponed", "Completed", "Cancelled"),
            form.activityStatus,
        ) { form.activityStatus = it }
        NoteField("Update text", form.purpose, "Required") { form.purpose = it }
        EditField("Linked operational context", form.note, "Optional") { form.note = it }
        FieldRow {
            ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
            ReadField("Draft time", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        SummaryCard("After save", listOf("Saved as campaign activity.", "Money totals stay unchanged."))
    } else if (marketing && mode == "DELIVERABLE") {
        EditField("Deliverable / milestone name", form.purpose, "Required") { form.purpose = it }
        ChoiceBlock("Type", listOf("Deliverable", "Milestone"), form.choice) { form.choice = it }
        EditField("Owner", form.party, "Required") { form.party = it }
        FieldRow {
            ReadField("Due date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
            Column(Modifier.weight(1f)) {
                ChoiceBlock("Status", listOf("Launched", "Due", "Complete", "Blocked"), form.detail) { form.detail = it }
            }
        }
        if (channels.isNotEmpty()) ChoiceBlock("Channel", channels, form.channel) { form.channel = it }
        EditField("Dependency", form.note, "Optional") { form.note = it }
        Text("Launched, Due, Complete, or Blocked. Closing retains obligations.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (marketing && mode == "COMPLETE") {
        EditField("Result / deliverable reference", form.purpose, "Required") { form.purpose = it }
        ChoiceBlock("Completion status", listOf("Assigned", "In review", "Blocked", "Complete", "Partial"), form.choice) { form.choice = it }
        NoteField("Completion note", form.note, "Required") { form.note = it }
        ReadField("Completion date", form.dateText) { form.dateOpen = true }
        Text(
            "Completion does not add revenue or a receipt.",
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
    } else {
        if (mode == "RESULT" || mode == "PRODUCTION") {
            AmountBlock(if (mode == "PRODUCTION") "Output" else "Result", currency, form.amount, "Amount for this record") { form.amount = it }
            if (channels.isNotEmpty()) ChoiceBlock(channelLabel, channels, form.channel) { form.channel = it }
        }
        NoteField(
            when {
                (service || trading || distribution) && mode == "UPDATE" -> "Update text"
                restaurant && mode == "UPDATE" -> "Update"
                else -> textLabel(mode)
            },
            form.purpose,
            "What happened",
        ) { form.purpose = it }
        if ((restaurant || service || trading || distribution) && mode == "UPDATE") {
            EditField(if (service || trading || distribution) "Linked operational context" else "Linked context", form.note, "Optional") { form.note = it }
        }
        if (mode == "DELIVERY") {
            EditField("Name", form.party, "Who this is for") { form.party = it }
        }
        FieldRow {
            ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
            ReadField("Draft time", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
        }
        SummaryCard(
            "After save",
            when {
                (trading || distribution) && mode == "UPDATE" -> listOf("Saved as activity on this business.", "Money totals stay unchanged.")
                service && mode == "UPDATE" -> listOf("Saved as activity on this service.", "Money totals stay unchanged.")
                restaurant && mode == "UPDATE" -> listOf("Saved as activity on this restaurant.", "Money totals stay unchanged.")
                else -> listOf("Saved as activity on this business.", "Money totals stay as they are unless this record carries an amount.")
            },
        )
    }
}

@Composable
private fun IssueCapture(
    form: CaptureForm,
    actor: String,
    production: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
    restaurant: Boolean,
    service: Boolean,
) {
    if (trading || distribution) {
        // TRD-QA-09 / DST-QA-09 — standalone Issue sheet parity with the UPDATE→Issue chip path.
        NoteField("Description (M)", form.purpose, "What needs attention") { form.purpose = it }
        LovField("Linked source (O)", form.itemName, "Search · optional") { form.lovKind = "LINKED_SOURCE" }
        ChoiceBlock("Priority", listOf("Low", "Normal", "High"), form.choice.ifBlank { "Normal" }) { form.choice = it }
        EditField("Owner (C · Issue)", form.party, actor.substringBefore(" ·")) { form.party = it }
        ReadField("Due date (C · assigned)", form.dateText, dangerLabel = true) { form.dateOpen = true }
        MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(opsQaWhy("ISSUE", distribution))
    } else {
        NoteField("Issue", form.purpose, "What needs attention") { form.purpose = it }
        ChoiceBlock("Priority", listOf("Low", "Normal", "High"), form.choice) { form.choice = it }
        EditField("Owner", form.party, actor.substringBefore(" ·")) { form.party = it }
        if (restaurant || service || marketing || production) {
            ReadField("Due date", form.dateText) { form.dateOpen = true }
            EditField("Operational context", form.note, "Optional") { form.note = it }
        }
        SummaryCard(
            "After save",
            listOf("Opens an attention item.", "Money totals stay unchanged."),
        )
    }
}

@Composable
private fun StockCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    actor: String,
    production: Boolean,
    contractFamily: Boolean,
    lovTrade: Boolean,
    trading: Boolean,
    distribution: Boolean,
    restaurant: Boolean,
    service: Boolean,
) {
    if (trading && contractFamily) {
        // TRD-QA-06 — Set current · Add · Reduce · Transfer; quantity-first; Transfer opens TRANSFER.
        val stockChip = when {
            form.stockAction.equals("Transfer", true) -> "Transfer"
            form.stockAction.startsWith("Add", true) -> "Add"
            form.stockAction.startsWith("Reduce", true) -> "Reduce"
            else -> "Set current"
        }
        ChoiceBlock("", listOf("Set current", "Add", "Reduce", "Transfer"), stockChip) {
            form.stockAction = when (it) {
                "Transfer" -> "Transfer"
                "Add" -> "Add"
                "Reduce" -> "Reduce"
                else -> "Set current stock"
            }
        }
        if (!form.stockAction.equals("Transfer", true)) {
            LovField("Item / SKU (M)", form.purpose, "product") { form.lovKind = "PRODUCT" }
            OpsQaFieldError(form, "item")
            if (lovTrade) BrowserLaunchRow(isTradingSale = true)
            LovField("UOM (M)", form.unit, "Compatible LOV") { form.lovKind = "UOM" }
            AmountBlock("Quantity (M)", "Qty · ${form.unit.ifBlank { "pc" }}", form.quantity, "Shows prior → delta → result") { form.quantity = it }
            OpsQaFieldError(form, "quantity")
            if (lovTrade) {
                LovField("Location (C)", form.channel, "location") { form.lovKind = OperatingLovKind.LOCATION }
                LovField("Stock reason (M)", form.stockReason, "reason") { form.lovKind = OperatingLovKind.STOCK_REASON }
                OpsQaFieldError(form, "reason")
                if (OperatingStockReasons.reasonCode(form.stockReason) == "loss") {
                    Text("Loss / theft waits for an owner or admin approval before stock moves.", color = Color(0xFFFBBF24), fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
            } else {
                EditField("Location (C)", form.channel, "If multi-location") { form.channel = it }
                ChoiceBlock("Reason (M)", listOf("Opening count", "Stocktake", "Damage", "Waste", "Return", "Correction"), form.stockReason.ifBlank { "Stocktake" }) {
                    form.stockReason = it
                }
            }
            ReadField("Count date (M)", form.dateText) { form.dateOpen = true }
            MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
            if (form.moreOpen) {
                ChoiceBlock("Ownership", listOf("Owned", "Consignment"), form.ownership) { form.ownership = it }
                ReadField(
                    "FEFO / nearest expiry",
                    fefoFactLabel(
                        model.masters.orEmpty().firstOrNull { it.id == form.productMasterId || it.name.equals(form.purpose, true) },
                    ),
                )
                NoteField("Note", form.note, "Optional") { form.note = it }
            }
            TradingWhyPanel(opsQaWhy("STOCK", distribution))
        }
    } else if (contractFamily && (distribution || restaurant || service)) {
        if (lovTrade) LovField("Item", form.purpose, "product") { form.lovKind = "PRODUCT" }
        else EditField("Item", form.purpose, "Product or SKU") { form.purpose = it }
        ChoiceBlock("Action", listOf("Set current stock", "Add", "Reduce"), form.stockAction) { form.stockAction = it }
        EditField("Quantity", form.quantity, "Required") { form.quantity = it }
        if (lovTrade) LovField("Unit", form.unit, "UOM") { form.lovKind = "UOM" }
        else EditField("Unit", form.unit, "pcs, kg, L") { form.unit = it }
        ChoiceBlock("Reason", listOf("Opening count", "Stocktake", "Damage", "Waste", "Return", "Correction"), form.stockReason) { form.stockReason = it }
        if (distribution) {
            ChoiceBlock("Ownership", listOf("Owned", "Consignment"), form.ownership) { form.ownership = it }
        }
        // FEFO binds projection batch identity only — never invent an expiry date.
        ReadField(
            "FEFO / nearest expiry",
            fefoFactLabel(
                model.masters.orEmpty().firstOrNull { it.id == form.productMasterId || it.name.equals(form.purpose, true) },
            ),
        )
        EditField("Reorder point", form.detail, "Optional") { form.detail = it }
        Text("Set replaces the count. Add and reduce move it. This is not a purchase.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (production) {
        EditField("Item", form.purpose, "Required") { form.purpose = it }
        ChoiceBlock("Action", listOf("Set", "Add", "Reduce"), form.choice) { form.choice = it }
        ChoiceBlock("Reason", listOf("opening", "stocktake", "damage", "waste", "return", "correction"), form.note) { form.note = it }
        FieldRow {
            EditField("Quantity", form.quantity, "Required", Modifier.weight(1f)) { form.quantity = it }
            EditField("Unit", form.unit, "kg", Modifier.weight(1f)) { form.unit = it }
        }
        ReadField(
            "FEFO / nearest expiry",
            fefoFactLabel(
                model.masters.orEmpty().firstOrNull { it.id == form.productMasterId || it.name.equals(form.purpose, true) },
            ),
        )
        Text("Damage is not an expense or a sale.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else {
        EditField(if (distribution) "Availability context" else "Stock context", form.purpose, "What changed") { form.purpose = it }
        ChoiceBlock(
            if (distribution) "Availability status" else "Stock status",
            when {
                distribution -> listOf("Available", "Needs check", "Limited availability")
                trading -> listOf("Available", "Needs check", "Low availability")
                else -> listOf("In stock", "Needs check", "Low stock")
            },
            form.choice,
        ) { form.choice = it }
        NoteField(if (distribution) "Availability note" else "Stock note", form.note, if (trading || distribution) "Required" else "What you saw") { form.note = it }
        if (trading || distribution) {
            FieldRow {
                ReadField("Recorded by", actor.substringBefore(" ·"), Modifier.weight(1f))
                ReadField("Draft time", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
            }
        } else {
            ReadField("Recorded by", actor.substringBefore(" ·"))
        }
        SummaryCard("After save", listOf("Saves an operational signal.", "No purchase, sale, or money record is created."))
    }
}

@Composable
private fun ReturnCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
    trading: Boolean,
    distribution: Boolean,
    lovTrade: Boolean = trading || distribution,
) {
    val customerReturn = TradingReturnableSources.isCustomerReturn(form.returnDirection)
    ChoiceBlock(
        if (trading) "" else "Return type",
        listOf("Customer return", "Supplier return"),
        form.returnDirection.ifBlank { "Customer return" },
    ) {
        form.returnDirection = it
        form.parentId = ""
        form.amount = ""
        form.party = ""
        form.quantity = ""
        form.savedLines = emptyList()
    }
    val sources = model.activity
        .filter { TradingReturnableSources.isEligible(it, customerReturn) }
        .take(25)
    if (trading && sources.isEmpty()) {
        // DST-QA-07 `44:17159` / TRD `44:15784` empty: no free-standing credit/debit note.
        OpsQaEmptyCard(
            opsQaEmptyTitle("RETURN", distribution).orEmpty(),
            opsQaEmptyBody("RETURN", form.party, distribution, form.returnDirection),
        )
    }
    if (trading) {
        LovField(
            "Returnable source *",
            model.activity.firstOrNull { it.id == form.parentId }?.title.orEmpty(),
            "source",
        ) {
            form.lovKind = OperatingLovKind.RETURNABLE
        }
        OpsQaFieldError(form, "source")
    }
    if (!(trading && sources.isEmpty())) Text(
        if (sources.isEmpty()) {
            if (customerReturn) "No posted sale to return against." else "No posted purchase to return against."
        } else if (customerReturn) {
            if (trading) "Source sale (M)" else "Source sale"
        } else {
            if (trading) "Source purchase (M)" else "Source purchase"
        },
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
    sources.forEach { row ->
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(if (form.parentId == row.id) SheetHigh else Color.Transparent)
                .border(1.dp, if (form.parentId == row.id) SheetAccent else SheetBorder, RoundedCornerShape(12.dp))
                .clickable {
                    form.parentId = row.id
                    if (form.amount.isBlank()) row.amount?.takeIf { it.isNotBlank() }?.let { form.amount = it }
                    row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
                }
                .padding(10.dp),
        ) {
            Text(row.title, color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Text(
                listOfNotNull(row.counterpartyName, row.amount, row.occurredAt.take(10)).filter { it.isNotBlank() }.joinToString(" · "),
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
    }
    if (trading) {
        AmountBlock("Credit amount (M)", currency, form.amount, "Within eligible") { form.amount = it }
        OpsQaFieldError(form, "amount")
    }
    if (!trading) {
        AmountBlock("Credit amount", currency, form.amount, "Positive amount · cannot exceed the source") { form.amount = it }
    }
    if (trading) {
        EditField("Item / qty (C · itemized)", form.itemName, "≤ unreturned") {
            form.itemName = it
            form.entryMode = "Itemized"
        }
        if (form.itemName.isNotBlank() || form.entryMode == "Itemized") {
            LovItemLine(form.itemName, form.quantity, form.unit, form.unitPrice, { form.lovKind = "PRODUCT" }, { form.lovKind = "UOM" }, { form.quantity = it }, { form.unitPrice = it }, showPrice = false, form = form)
        }
        val goodsChip = when {
            form.goodsOutcome.contains("Pending", true) -> "Pending inspection"
            form.goodsOutcome.contains("Not", true) -> "Not returned"
            else -> "Returned to stock"
        }
        ChoiceBlock("Goods movement (M)", listOf("Returned to stock", "Pending inspection", "Not returned"), goodsChip) {
            form.goodsOutcome = when (it) {
                "Pending inspection" -> "Pending inspection"
                "Not returned" -> "Not returned"
                else -> "To stock"
            }
        }
        if (lovTrade) {
            LovField("Return reason (M)", form.returnReason, "reason") { form.lovKind = OperatingLovKind.RETURN_REASON }
        } else {
            EditField("Reason (M)", form.returnReason, "Damage/Defect…") { form.returnReason = it.take(80) }
        }
        ReadField("Return date (M)", form.dateText) { form.dateOpen = true }
        MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
        TradingWhyPanel(opsQaWhy("RETURN", distribution))
    } else {
        ChoiceBlock("Goods", listOf("To stock", "Not returned", "Pending inspection"), form.goodsOutcome) { form.goodsOutcome = it }
        EditField("Reason", form.returnReason, "Required") { form.returnReason = it.take(80) }
        ChoiceBlock("Items", listOf("Quick amount", "Itemized"), form.entryMode) { form.entryMode = it }
        if (form.entryMode == "Itemized") {
            LovItemLine(form.itemName, form.quantity, form.unit, form.unitPrice, { form.lovKind = "PRODUCT" }, { form.lovKind = "UOM" }, { form.quantity = it }, { form.unitPrice = it }, showPrice = false, form = form)
        } else if (form.goodsOutcome == "To stock") {
            FieldRow {
                EditField("Qty returned", form.quantity, "Required", Modifier.weight(1f)) { form.quantity = it }
                LovField("UOM", form.unit, "UOM", Modifier.weight(1f)) { form.lovKind = "UOM" }
            }
        }
        ReadField("Return date", form.dateText) { form.dateOpen = true }
        NoteField("Note · Optional", form.note, "Optional") { form.note = it }
        Text(
            "A return is a credit against the source. Stock moves only when goods go to stock.",
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        SummaryCard(
            "After save",
            listOf(
                if (customerReturn) "Credits the customer against the source sale." else "Credits the supplier against the source purchase.",
                "No refund is paid by this record.",
            ),
        )
    }
}

@Composable
private fun PersonCapture(
    form: CaptureForm,
    production: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
    restaurant: Boolean,
    service: Boolean,
) {
    EditField("Name", form.party, "Person") { form.party = it }
        EditField(
            when {
                restaurant -> "Restaurant-facing role"
                service -> "Service-facing role"
                trading -> "Trade-facing role"
                distribution -> "Distribution-facing role"
                marketing -> "Campaign-facing role"
                production -> "Manufacturing role"
                else -> "Role"
            },
            form.purpose,
            "How they work here",
        ) { form.purpose = it }
        ChoiceBlock("Access", OperatingMomentCatalog.roles.map { it.second }, form.choice) { form.choice = it }
        if (restaurant || service || trading || distribution || marketing || production) EditField("Scope", form.note, "Optional") { form.note = it }
        Text("A job label is not a grant. Access applies after the invitation is accepted.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

@Composable
private fun SupplierPartnerCapture(
    form: CaptureForm,
    mode: String,
    currency: String,
    channels: List<String>,
    production: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
    restaurant: Boolean,
    service: Boolean,
    client: Boolean,
    own: Boolean,
) {
    if (production && mode == "PARTNER") {
        EditField("Supplier name", form.party, "Required") { form.party = it }
        Text("Enter a supplier name to enable Save.", color = SheetAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        EditField("What they supply", form.purpose, "Optional") { form.purpose = it }
        EditField("Payment terms", form.note, "Optional") { form.note = it }
        AmountBlock("Opening due · Optional", currency, form.amount, "Leave blank if nothing is owed") { form.amount = it }
        if (channels.isNotEmpty()) ChoiceBlock("Channel", channels, form.channel) { form.channel = it }
        Text("Saving creates no purchase or expense.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (marketing && mode == "PARTNER") {
        if (client) {
            // MKT-FORM · New / Edit Client or Vendor — fields that existing PARTNER write accepts.
            EditField("Party name", form.party, "Required") { form.party = it }
            Text("Enter a name to enable Save.", color = LocalOperatingCaptureChrome.current.accent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            EditField("Legal / trade name", form.purpose, "As on GST certificate") { form.purpose = it }
            EditField("GSTIN", form.partyGstin, "15 chars · optional") { form.partyGstin = it.take(15) }
            EditField("Phone", form.supplierPhone, "Optional") { form.supplierPhone = it }
            EditField("Email (optional)", form.detail, "Optional") { form.detail = it }
            ChoiceBlock(
                "Type",
                listOf("Client", "Retainer", "Media", "Events", "Content", "Vendor"),
                form.choice.ifBlank { "Client" },
            ) { form.choice = it }
            EditField("Payment terms", form.note, "e.g. Net 7 days") { form.note = it }
            EditField("Address", form.supplierAddress, "Optional") { form.supplierAddress = it }
            if (channels.isNotEmpty()) ChoiceBlock("Channel", channels, form.channel) { form.channel = it }
            TradingWhyPanel("Party is a master write. GSTIN state code decides CGST+SGST vs IGST on invoice / bill.")
        } else {
            EditField("Partner / counterparty", form.party, "Required") { form.party = it }
            Text("Enter a name to enable Save.", color = SheetAccent, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            if (channels.isNotEmpty()) ChoiceBlock("Accepted channel", channels, form.channel) { form.channel = it }
            Text("Saving creates no spend event.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    } else {
        EditField(
            when {
                distribution -> "Principal / supplier name"
                restaurant || service || trading -> "Supplier name"
                else -> "Name"
            },
            form.party,
            "Name",
        ) { form.party = it }
        if (restaurant || service || trading || distribution) {
            Text(
                when {
                    service -> "A name is required to save this relationship."
                    distribution -> "Enter principal / supplier name to enable Save."
                    else -> "Enter a supplier name to enable Save."
                },
                color = SheetAccent,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
        if (trading || distribution) {
            EditField("GSTIN · Optional", form.partyGstin, "Optional") { form.partyGstin = it.take(15) }
            EditField("Phone · Optional", form.supplierPhone, "Optional") { form.supplierPhone = it }
            EditField("Address · Optional", form.supplierAddress, "Optional") { form.supplierAddress = it }
        }
        EditField(
            if (distribution) "Goods supplied" else "What they supply",
            form.purpose,
            when {
                restaurant -> "Ingredients or packaging"
                trading || distribution -> "Stock or packaging"
                else -> "Goods or service"
            },
        ) { form.purpose = it }
        ChoiceBlock("Payment terms", listOf("Due on receipt", "7 days", "30 days"), form.choice) { form.choice = it }
        AmountBlock("Opening due", currency, form.amount, "Leave at 0 if nothing is owed") { form.amount = it }
        if (channels.isNotEmpty()) ChoiceBlock(if (restaurant || service || trading || distribution) "Where you sell" else "Channel", channels, form.channel) { form.channel = it }
        Text("Saving creates the relationship. It does not create a purchase or an expense.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}

@Composable
private fun MastersCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    title: String = "",
    marketing: Boolean = false,
    client: Boolean = false,
) {
    // `TRD-QA-11` masters capture: link an existing row by id, or create a new one.
    // Linking is what makes `UPDATE` events reference `masterId` instead of re-declaring
    // a name, so a posted bill never rewrites a master's identity.
    val tradingMaster = model.subtype in setOf("TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP")
    val kinds = masterKinds(model.subtype)
    val existing = model.masters.orEmpty().filter { master ->
        kinds.any { it.equals(master.kind, true) }
    }
    val servicesRateHub = marketing && client && (
        title.contains("service", ignoreCase = true) || title.contains("rate", ignoreCase = true)
    )
    // Client masters hub: Channels & teams → CHANNEL; Services & rate card → BUDGET_CATEGORY.
    androidx.compose.runtime.LaunchedEffect(title, marketing, client) {
        if (!marketing || !client) return@LaunchedEffect
        val lower = title.lowercase()
        when {
            "channel" in lower || "team" in lower -> form.masterKind = "CHANNEL"
            "service" in lower || "rate" in lower -> {
                form.masterKind = "BUDGET_CATEGORY"
                if (form.entryMode.isBlank()) form.entryMode = "Create service"
            }
        }
    }
    if (servicesRateHub) {
        MarketingClientServiceRateCapture(form, model)
        return
    }
    if (tradingMaster) {
        ChoiceBlock("Master", kinds, form.masterKind) { form.masterKind = it }
        Text(
            if (existing.isEmpty()) "No master recorded yet — create the first one." else "Link an existing record",
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        existing
            .filter { it.kind.equals(form.masterKind, true) }
            .take(10)
            .forEach { master ->
                val on = form.masterId == master.id
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (on) SheetHigh else Color.Transparent)
                        .border(1.dp, if (on) SheetAccent else SheetBorder, RoundedCornerShape(12.dp))
                        .clickable {
                            if (on) {
                                form.masterId = null
                                form.itemName = ""
                            } else {
                                form.masterId = master.id
                                form.itemName = master.name
                                master.unit?.takeIf { it.isNotBlank() }?.let { form.unit = it }
                                form.applyProductMasterPrefill(master, "SALE") // Mode doesn't matter much for plain masters capture, defaulting to SALE
                            }
                        }
                        .padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            master.name,
                            color = SheetInk,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 14.sp,
                        )
                        Text(
                            listOfNotNull(
                                master.kind,
                                master.unit?.takeIf { it.isNotBlank() },
                                if (master.source == "EVENT") "From activity" else "Master",
                            ).joinToString(" · "),
                            color = SheetMuted,
                            fontFamily = PlusJakartaSans,
                            fontSize = 11.sp,
                        )
                    }
                    if (on) OperatingBadgeChip("Linked", TradeSheetThemePlaceholder)
                }
            }
        if (form.masterId != null) {
            OperatingWhyFootnote(
                "Saving links this record by id. It does not rewrite the master's name or price.",
                TradeSheetThemePlaceholder,
            )
        }
        Text("Or create a new record", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (marketing && client) {
        val kindLabels = kinds.map { marketingMasterKindLabel(it) }
        val selectedLabel = marketingMasterKindLabel(form.masterKind)
        ChoiceBlock("Master", kindLabels, selectedLabel) { picked ->
            form.masterKind = kinds.firstOrNull { marketingMasterKindLabel(it) == picked } ?: form.masterKind
        }
    } else {
        ChoiceBlock("Master", kinds, form.masterKind) { form.masterKind = it }
    }
    EditField(
        when {
            marketing && client && form.masterKind.equals("CHANNEL", true) -> "Channel / team name"
            marketing && client && form.masterKind.equals("BUDGET_CATEGORY", true) -> "Service / rate name"
            marketing && client && form.masterKind.equals("PARTY", true) -> "Party name"
            else -> "Name"
        },
        form.itemName,
        "Required",
    ) {
        form.itemName = it
        form.masterId = null
    }
    if (form.masterKind in setOf("PRODUCT", "MATERIAL", "CONSUMABLE")) {
        val units = if (tradingMaster) OperatingSeedUoms.all.map { it.name } else listOf("piece", "kg", "litre", "count")
        ChoiceBlock(if (tradingMaster) "Base unit" else "Unit", units, form.unit) { form.unit = it }
    }
    EditField("Detail", form.purpose, "Optional") { form.purpose = it }
    MasterGstFields(form, model)
    Text(
        if (marketing && client) {
            "Saving adds a selectable master. It does not post spend, invoice, or collection."
        } else {
            "Saving adds a selectable record. It does not create a sale or a cost."
        },
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
}

private fun marketingMasterKindLabel(kind: String): String = when (kind.uppercase()) {
    "METRIC" -> "Metric"
    "CHANNEL" -> "Channel / team"
    "BUDGET_CATEGORY" -> "Service / rate"
    "PARTY" -> "Client / vendor"
    else -> kind.lowercase().replace('_', ' ').replaceFirstChar { it.uppercase() }
}

/**
 * Figma `MKT-MASTER · Create service` (`2569:29780`) + `Create rate card` (`2569:29905`).
 * Posts via existing `MASTERS` + `BUDGET_CATEGORY` — no invented master kinds.
 */
@Composable
private fun MarketingClientServiceRateCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
) {
    form.masterKind = "BUDGET_CATEGORY"
    val createService = !form.entryMode.equals("Create rate card", true)
    ChoiceBlock(
        "",
        listOf("Create service", "Create rate card"),
        if (createService) "Create service" else "Create rate card",
    ) { form.entryMode = it }
    Text(
        if (createService) {
            "Service master · SAC, GST, unit + rate before it appears in estimate / PO"
        } else {
            "Client rate card · service rates, discount %, validity before an estimate can use it"
        },
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
    )
    ChoiceBlock("", listOf("Create", "Edit existing"), form.choice.ifBlank { "Create" }) {
        form.choice = it
    }
    if (form.choice.equals("Edit existing", true)) {
        val existing = model.masters.orEmpty().filter { it.kind.equals("BUDGET_CATEGORY", true) }.take(8)
        if (existing.isEmpty()) {
            Text("No services or rate cards yet — create the first one.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        } else {
            existing.forEach { master ->
                val on = form.masterId == master.id
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (on) SheetHigh else Color.Transparent)
                        .border(1.dp, if (on) SheetAccent else SheetBorder, RoundedCornerShape(12.dp))
                        .clickable {
                            form.masterId = if (on) null else master.id
                            form.itemName = master.name
                            master.unit?.takeIf { it.isNotBlank() }?.let { form.unit = it }
                            master.sellPrice?.removePrefix("₹")?.trim()?.takeIf { it.isNotBlank() }?.let { form.unitPrice = it }
                            master.gstRate?.takeIf { it.isNotBlank() }?.let { form.gstRate = it }
                            master.hsn?.takeIf { it.isNotBlank() }?.let { form.hsn = it }
                        }
                        .padding(10.dp),
                ) {
                    Text(master.name, color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                }
            }
        }
    }
    EditField(
        if (createService) "Service name" else "Rate card name",
        form.itemName,
        if (createService) "e.g. Social retainer · monthly" else "e.g. FY27 · client rates",
    ) {
        form.itemName = it
        if (!form.choice.equals("Edit existing", true)) form.masterId = null
    }
    if (createService) {
        ChoiceBlock(
            "Category",
            listOf("Retainer", "Project", "Media", "Content", "Events"),
            form.detail.ifBlank { "Retainer" },
        ) { form.detail = it }
        ChoiceBlock(
            "Billing",
            listOf("Media", "Retainer", "Project"),
            form.reportingMode.ifBlank { "Media" },
        ) { form.reportingMode = it }
        EditField("Sell price", form.unitPrice, "₹") { form.unitPrice = it.filter { c -> c.isDigit() || c == '.' || c == ',' } }
        EditField("Internal cost", form.amount, "Optional") { form.amount = it.filter { c -> c.isDigit() || c == '.' || c == ',' } }
        ChoiceBlock("GST on service", listOf("18%", "5%", "Exempt"), form.gstRate.ifBlank { "18%" }) {
            form.gstRate = it.removeSuffix("%").let { r -> if (r == "Exempt") "0" else r }
            form.gstApplicable = if (it == "Exempt") "No" else "Yes"
            form.gstClassification = if (it == "Exempt") "Exempt" else "Taxable"
        }
        EditField("HSN / SAC", form.hsn, "e.g. 99831100") { form.hsn = it.filter { ch -> ch.isDigit() }.take(8) }
        ChoiceBlock("Unit", listOf("month", "deliverable", "hour", "project"), form.unit.ifBlank { "month" }) { form.unit = it }
        EditField("Scope doc", form.purpose, "Optional · SOW ref") { form.purpose = it }
    } else {
        ChoiceBlock(
            "Scope",
            listOf("Strategy", "Creative", "Media", "Content", "Influencer", "Reporting"),
            form.detail.ifBlank { "Strategy" },
        ) { form.detail = it }
        ChoiceBlock("Rate unit", listOf("month", "hour", "deliverable", "project"), form.unit.ifBlank { "month" }) { form.unit = it }
        EditField("Default margin %", form.unitPrice, "e.g. 22") { form.unitPrice = it.filter { c -> c.isDigit() || c == '.' } }
        ChoiceBlock("GST", listOf("0%", "18%", "12%", "5%"), form.gstRate.ifBlank { "18" }.let { if (it.endsWith("%")) it else "$it%" }) {
            form.gstRate = it.removeSuffix("%")
            form.gstApplicable = if (it == "0%") "No" else "Yes"
            form.gstClassification = if (it == "0%") "Exempt" else "Taxable"
        }
        EditField("Valid from", form.gstEffectiveFrom, "YYYY-MM-DD") { form.gstEffectiveFrom = it.take(10) }
        EditField("Min retainer", form.purpose, "e.g. 3 months") { form.purpose = it }
        EditField("Default channel", form.channel, "Optional") { form.channel = it }
    }
    ChoiceBlock("", listOf("Active", "Inactive"), if (form.activityStatus.equals("Inactive", true)) "Inactive" else "Active") {
        form.activityStatus = it
    }
    Text(
        if (createService) {
            "Create service is a master write. Estimates and POs only pick saved services; GST posts on invoice / bill, not on save."
        } else {
            "Rate card is a master write. Estimates pick rates from it; ledger moves only on invoice and vendor bill."
        },
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 11.sp,
    )
}

@Composable
private fun ApprovalCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
    marketing: Boolean,
    trading: Boolean,
    distribution: Boolean,
    actor: String,
    onDecide: (suspend (String, String) -> Unit)?,
) {
    if (trading) {
        // TRD-QA-10 — Approve · Reject · Reimburse (Reimburse opens Payment).
        ChoiceBlock("", listOf("Approve", "Reject", "Reimburse"), form.choice.ifBlank { "Approve" }) { form.choice = it }
        if (form.choice.equals("Reimburse", true)) return
        val pending = model.attention.filter { it.kind == "APPROVAL" }
        if (pending.isEmpty()) {
            Text("Nothing is waiting for a decision.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
        } else {
            pending.take(6).forEach { item ->
                val on = form.parentId == item.id || (form.parentId.isBlank() && pending.firstOrNull()?.id == item.id)
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (on) SheetHigh else Color.Transparent)
                        .border(1.dp, if (on) SheetAccent else SheetBorder, RoundedCornerShape(12.dp))
                        .clickable {
                            form.parentId = item.id
                            item.amount?.takeIf { it.isNotBlank() }?.let { form.amount = it }
                        }
                        .padding(10.dp),
                ) {
                    Text(item.title, color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                    Text("Pending only", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
            }
            if (form.parentId.isBlank()) form.parentId = pending.first().id
        }
        if (form.choice.equals("Reject", true)) {
            EditField("Reason (C · reject)", form.note, "Required on reject") { form.note = it }
        }
        ReadField("Decide by (C)", form.dueDateText, dangerLabel = true) { form.dueDateOpen = true }
        ReadField("Acting role (H)", actor) {}
        MoreDetails(form.moreOpen, opsQaMoreDetailsLabel(distribution)) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.purpose, "Optional") { form.purpose = it }
        TradingWhyPanel(opsQaWhy("APPROVAL", distribution))
    } else if (marketing) {
        // MKT-QA-08 — Approve · Reject · Changes; secondary: Item, Requested by, Decision note, Effective, Decide by.
        ChoiceBlock("", listOf("Approve", "Reject", "Changes"), form.choice.ifBlank { "Approve" }) { form.choice = it }
        val pending = model.attention.filter { it.kind == "APPROVAL" }
        val selected = pending.firstOrNull { it.id == form.parentId } ?: pending.firstOrNull()
        if (pending.isEmpty()) {
            Text("Nothing is waiting for a decision.", color = LocalOperatingCaptureChrome.current.hint, fontFamily = PlusJakartaSans, fontSize = 14.sp)
        } else {
            Text("Item (M)", color = LocalOperatingCaptureChrome.current.label, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            pending.take(6).forEach { item ->
                val on = form.parentId == item.id || (form.parentId.isBlank() && pending.firstOrNull()?.id == item.id)
                val amountBit = item.amount?.takeIf { it.isNotBlank() }?.let { " · $it" }.orEmpty()
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (on) LocalOperatingCaptureChrome.current.accentFillSoft else Color.Transparent)
                        .border(1.dp, if (on) LocalOperatingCaptureChrome.current.accent else LocalOperatingCaptureChrome.current.border, RoundedCornerShape(12.dp))
                        .clickable {
                            form.parentId = item.id
                            item.amount?.takeIf { it.isNotBlank() }?.let { form.amount = it }
                        }
                        .padding(10.dp),
                ) {
                    Text(
                        item.title + amountBit,
                        color = LocalOperatingCaptureChrome.current.ink,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 14.sp,
                    )
                    Text("Pending only", color = LocalOperatingCaptureChrome.current.label, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
            }
            if (form.parentId.isBlank()) form.parentId = pending.first().id
        }
        ReadField(
            "Requested by",
            selected?.counterpartyName?.takeIf { it.isNotBlank() } ?: "—",
        ) {}
        EditField(
            "Decision note (C · reject/hold)",
            form.note,
            "Add reason",
        ) { form.note = it }
        val effectiveLabel = if (form.eventDate == java.time.LocalDate.now()) "Today" else form.dateText
        ReadField("Effective (O)", effectiveLabel) { form.dateOpen = true }
        MoreDetails(form.moreOpen, marketingQaMoreDetails(model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true))) { form.moreOpen = !form.moreOpen }
        if (form.moreOpen) NoteField("Note", form.purpose, "Optional") { form.purpose = it }
        ReadField("Decide by (C)", form.dueDateText, dangerLabel = true) { form.dueDateOpen = true }
        TradingWhyPanel(marketingQaWhy("APPROVAL", model.subtype.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)))
    } else {
        ApprovalBody(
            model,
            currency,
            form.choice,
            form.note,
            { form.choice = it },
            { form.note = it },
            onDecide,
            if (marketing) listOf("Approve", "Reject", "Return") else listOf("Approve", "Reject"),
        )
    }
}

@Composable
private fun FallbackNoteCapture(
    form: CaptureForm,
) {
    NoteField("Note", form.purpose, "What happened") { form.purpose = it }
}

@Composable
private fun CaptureSheetFooter(
    form: CaptureForm,
    mode: String,
    eventType: String,
    title: String,
    model: OperatingProjectionDto,
    restaurant: Boolean,
    service: Boolean,
    trading: Boolean,
    distribution: Boolean,
    marketing: Boolean,
    client: Boolean,
    own: Boolean,
    production: Boolean,
    job: Boolean,
    standard: Boolean,
    lovTrade: Boolean,
    seed: OperatingActivityDto?,
    onDecide: (suspend (String, String) -> Unit)?,
    onDismiss: () -> Unit,
    onSubmit: suspend (OperatingCaptureDraft) -> Unit,
    scope: kotlinx.coroutines.CoroutineScope,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .border(1.dp, SheetBorder, RoundedCornerShape(0.dp))
            .padding(horizontal = 17.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        val chrome = LocalOperatingCaptureChrome.current
        // Meta above CTA for legacy/trading footers; Client (+ Service) match Figma: CTA then draft meta.
        if (!service && !client && !own) {
            Text(
                when {
                    (trading || production || model.subtype == "RETAIL_STORE") && form.fieldErrors.isNotEmpty() ->
                        DistributionQuickAddCopy.validationFooter(form.fieldErrors.size)
                    trading -> opsQaFooter(mode, form, model) ?: tradingFooterMeta(mode, form, model)
                    else -> footerLine(mode, restaurant, service, trading, distribution, marketing, client, production, job)
                },
                color = when {
                    production && form.fieldErrors.isNotEmpty() -> com.example.momentra.ui.theme.ManufacturingAmber.negative
                    (trading || model.subtype == "RETAIL_STORE") && form.fieldErrors.isNotEmpty() -> Color(0xFFF87171)
                    trading -> chrome.hint
                    else -> SheetMuted
                },
                fontFamily = PlusJakartaSans,
                fontWeight = if (trading) FontWeight.Medium else FontWeight.Normal,
                fontSize = 12.sp,
            )
        }
        val action = actionLabel(
            mode,
            form.choice,
            restaurant,
            service,
            trading,
            distribution,
            marketing,
            client,
            own,
            production,
            eventType,
            entryMode = form.entryMode,
        )
        val roseSheet = model.subtype == "RETAIL_STORE"
        val enabledByFields = when {
            service && mode in setOf("SERVICE", "APPOINTMENT", "HOLD", "STATUS", "TRANSFER", "REPRINT", "RETURN") -> {
                val parent = model.activity.firstOrNull { it.id == form.parentId }
                com.example.momentra.ui.shell.business.service.ConsumerCapture.canSave(
                    mode,
                    com.example.momentra.ui.shell.business.service.ConsumerCapture.SaveForm(
                        entryMode = form.entryMode,
                        amount = form.amount,
                        lines = form.savedLines,
                        paymentState = form.choice.ifBlank { form.activityStatus },
                        counterpartyName = form.party,
                        parentEventId = form.parentId,
                        revisesEventId = form.parentId,
                        staffName = form.detail,
                        staffMasterId = form.staffMasterId,
                        roomName = form.roomName,
                        roomMasterId = form.roomMasterId,
                        locationName = form.locationName.ifBlank { form.channel },
                        estimatedAmount = form.amount,
                        advanceApplied = form.advanceApplied,
                        action = form.choice,
                        parent = parent,
                        reprintSourceId = form.reprintSourceId,
                        idempotencyKey = form.idempotencyKey,
                        occurredAt = form.slotStartIso,
                        endsAt = form.slotEndIso,
                        receivedAmount = form.receivedAmount,
                        p1Charge = form.svc.chargeExtras(consumerServiceMaster(form, model)?.id),
                        creditBalance = com.example.momentra.ui.shell.business.service.ConsumerP1.creditBalance(model.consumerService, form.party),
                        p1Cancel = form.svc.cancelExtras(),
                        hasDeposit = com.example.momentra.ui.shell.business.service.ConsumerP1.depositOn(model.activity, form.parentId) > java.math.BigDecimal.ZERO,
                        refund = if (mode == "RETURN") consumerRefundInput(form, model) else null,
                    ),
                )
            }
            mode == "HOLD" && roseSheet -> when {
                form.choice.equals("Void", true) -> form.parentId.isNotBlank()
                form.choice.equals("Charge", true) -> form.parentId.isNotBlank() &&
                    (form.channel.isNotBlank() || model.life?.channels.orEmpty().isEmpty())
                else -> {
                    val itemized = RetailCapture.isItemized(form.entryMode)
                    if (itemized) form.itemName.isNotBlank() || form.savedLines.isNotEmpty()
                    else amountBd(form.amount)?.let { it > java.math.BigDecimal.ZERO } == true
                }
            }
            mode == "HOLD" -> form.parentId.isNotBlank() && (production || form.holdReason.isNotBlank())
            mode == "TRANSFER" && roseSheet -> form.quantity.toBigDecimalOrNull()?.let { it > java.math.BigDecimal.ZERO } == true &&
                form.transferFromName.isNotBlank() && form.transferToName.isNotBlank() && form.transferFromName != form.transferToName
            mode == "TRANSFER" -> form.purpose.isNotBlank() && form.quantity.toBigDecimalOrNull()?.let { it > BigDecimal.ZERO } == true &&
                form.transferToName.isNotBlank() && form.transferFromName != form.transferToName
            mode == "REPRINT" || mode == "KOT_REPRINT" -> form.reprintSourceId.isNotBlank()
            mode == "RETURN" -> form.parentId.isNotBlank() && form.returnReason.isNotBlank()
            lovTrade && mode == "SPEND" -> form.expenseCategory.isNotBlank() && amountBd(form.amount)?.let { it > BigDecimal.ZERO } == true && (form.choice == "Paid" || form.party.isNotBlank())
            lovTrade && mode == "SALE" -> {
                val itemized = form.entryMode.contains("Itemised", ignoreCase = true) || form.entryMode.equals("Itemized", ignoreCase = true)
                val amountOk = if (itemized) {
                    form.itemName.isNotBlank() || form.savedLines.isNotEmpty()
                } else {
                    amountBd(form.amount)?.let { it > BigDecimal.ZERO } == true
                }
                val knownChannel = model.life?.channels.orEmpty().any { it.isNotBlank() } || model.masters.orEmpty().any { it.kind.equals("CHANNEL", true) && it.name.isNotBlank() }
                amountOk && (form.channel.isNotBlank() || !knownChannel) && (saleSettled(form.choice) || form.party.isNotBlank())
            }
            lovTrade && mode == "STOCK" -> form.purpose.isNotBlank() && form.quantity.isNotBlank()
            lovTrade && mode == "UPDATE" -> form.purpose.isNotBlank()
            lovTrade && mode == "ISSUE" -> form.purpose.isNotBlank()
            lovTrade && (mode == "ORDER" || mode == "PURCHASE_ORDER") -> form.party.isNotBlank() || form.channel.isNotBlank()
            lovTrade && mode == "SHIPMENT" -> {
                form.parentId.isNotBlank() &&
                    (form.quantity.isNotBlank() || form.savedLines.isNotEmpty())
            }
            lovTrade && mode == "BUDGET" -> form.purpose.isNotBlank() && amountBd(form.amount)?.let { it > BigDecimal.ZERO } == true
            lovTrade && (mode == "COLLECTION" || mode == "PAYMENT") -> {
                val entered = amountBd(form.amount)
                val cap = model.paymentReadiness.firstOrNull { it.id == form.parentId }?.amount?.toBigDecimalOrNull()
                entered != null && entered > BigDecimal.ZERO && form.parentId.isNotBlank() && (cap == null || entered <= cap)
            }
            mode == "SUPPLIER" || mode == "PARTNER" -> form.party.isNotBlank()
            marketing && mode == "VENDOR" -> form.party.isNotBlank()
            client && mode == "COLLECTION" -> form.party.isNotBlank() && form.purpose.isNotBlank()
            own && mode == "COLLECTION" -> form.purpose.isNotBlank()
            client && mode == "TARGET" -> form.purpose.isNotBlank() && form.note.isNotBlank()
            own && mode == "TARGET" -> form.purpose.isNotBlank()
            marketing && mode == "BUDGET" -> form.purpose.isNotBlank()
            marketing && mode == "DELIVERABLE" -> form.purpose.isNotBlank() && form.party.isNotBlank()
            marketing && mode == "COMPLETE" -> form.purpose.isNotBlank() && form.note.isNotBlank()
            marketing && mode == "PAYMENT" -> amountBd(form.amount)?.let { it > BigDecimal.ZERO } == true && form.parentId.isNotBlank()
            marketing && mode == "ISSUE" -> form.purpose.isNotBlank() && form.party.isNotBlank()
            production && mode == "SALE" -> amountBd(form.amount)?.let { it > BigDecimal.ZERO } == true && (form.choice == "Received" || form.party.isNotBlank() || form.channel.isNotBlank())
            production && mode == "PURCHASE" -> form.party.isNotBlank() && amountBd(form.amount)?.let { it > BigDecimal.ZERO } == true
            production && form.mfg.action == com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1.ACTION_CANCEL_ORDER &&
                mode in setOf("ORDER", "JOB_STATUS", "CONFIRM", "QUOTE_REVISE") -> form.parentId.isNotBlank()
            production && mode == "ORDER" && form.mfg.action == com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1.ACTION_WORK_ORDER -> form.purpose.isNotBlank()
            production && mode == "ORDER" -> form.party.isNotBlank() && form.quantity.isNotBlank()
            production && mode == "CONFIRM" -> form.parentId.isNotBlank() && form.party.isNotBlank() && form.quantity.isNotBlank()
            production && mode == "QUOTE_REVISE" -> form.parentId.isNotBlank() && form.party.isNotBlank() && form.quantity.isNotBlank()
            production && mode == "OPEN_JOB" -> form.parentId.isNotBlank() && form.purpose.isNotBlank()
            production && mode == "JOB_STATUS" -> form.parentId.isNotBlank() && form.purpose.isNotBlank() &&
                com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1.allowedStatusChoices(model.activity.firstOrNull { it.id == form.parentId }).isNotEmpty()
            production && mode == "REWORK" -> form.quantity.toBigDecimalOrNull()?.let { it > BigDecimal.ZERO } == true && form.purpose.isNotBlank()
            production && mode == "DELIVERY" -> form.parentId.isNotBlank() && (form.entryMode != "Itemized" || form.quantity.isNotBlank())
            production && mode == "STOCK" -> form.purpose.isNotBlank() && form.quantity.isNotBlank()
            production && mode == "PRODUCTION" -> amountBd(form.amount)?.let { it > BigDecimal.ZERO } == true && form.mfg.outputUnit.isNotBlank() && (form.entryMode != "Detailed batch" || form.purpose.isNotBlank()) && (!job || form.parentId.isNotBlank())
            production && mode == "UPDATE" -> form.purpose.isNotBlank() || form.choice == "Budget" || form.choice == "Target"
            production && mode == "BUDGET" -> form.purpose.isNotBlank()
            production && mode == "ISSUE" -> form.purpose.isNotBlank() && form.party.isNotBlank()
            production && mode == "UPDATE" -> form.purpose.isNotBlank()
            else -> true
        }
        // `33:16306` — Save stays dimmed while any red field is open.
        val enabled = enabledByFields && !((trading || production || roseSheet) && form.fieldErrors.isNotEmpty())
        val theme = BusinessActiveTheme.forTypeCode(model.subtype)
        val accentGradient = when {
            client || own -> Brush.horizontalGradient(listOf(chrome.accent, chrome.accentSoft))
            trading -> Brush.horizontalGradient(listOf(chrome.accent, chrome.accent))
            service -> Brush.horizontalGradient(listOf(ServicesTeal.teal, ServicesTeal.lime))
            else -> Brush.horizontalGradient(listOf(theme.accent, theme.accentLight))
        }
        Text(
            action,
            color = when {
                !enabled && (trading || client) -> chrome.hint
                !enabled -> SheetMuted
                service -> ServicesTeal.inkOnTeal
                else -> Color.White
            },
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = if (trading || service || client) 15.sp else 15.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .height(if (trading || service || client || own) 54.dp else 52.dp)
                .then(
                    if ((trading || service || client || own) && enabled) {
                        Modifier.shadow(
                            12.dp,
                            RoundedCornerShape(16.dp),
                            ambientColor = (if (service) ServicesTeal.teal else chrome.accent).copy(alpha = 0.4f),
                            spotColor = (if (service) ServicesTeal.teal else chrome.accent).copy(alpha = 0.4f),
                        )
                    } else {
                        Modifier
                    },
                )
                .clip(RoundedCornerShape(if (trading || service || client || own) 16.dp else 12.dp))
                .background(if (enabled) accentGradient else Brush.horizontalGradient(listOf(Color(0xFF353A59), Color(0xFF353A59))))
                .clickable(enabled = enabled) {
                    if (mode == "REPRINT" || mode == "KOT_REPRINT") {
                        // Reprint is a read: the layout already loaded the document.
                        onDismiss()
                        return@clickable
                    }
                    if (mode == "APPROVAL") {
                        val item = model.attention.firstOrNull { it.kind == "APPROVAL" }
                        val decide = onDecide
                        if (item == null || decide == null) {
                            form.error = "Nothing is waiting."
                            return@clickable
                        }
                        if ((form.choice == "Reject" || form.choice == "Return" || form.choice == "Changes") && form.note.isBlank()) {
                            form.error = "A reason is required."
                            return@clickable
                        }
                        form.error = null
                        scope.launch {
                            decide(item.id, if (form.choice == "Approve") "APPROVED" else "REJECTED")
                            onDismiss()
                        }
                        return@clickable
                    }
                    if (lovTrade && mode in setOf("SALE", "PURCHASE") && model.gstTracking == "YES") {
                        val taxOn = form.taxMode == "Inclusive" || form.taxMode == "Exclusive"
                        if (taxOn) {
                            var blocked = false
                            if (form.supplyChoice != "INTRA" && form.supplyChoice != "INTER") {
                                form.highlightSupply = true
                                form.error = "Confirm whether this supply is inside your state or outside it."
                                blocked = true
                            } else {
                                form.highlightSupply = false
                            }
                            val rateVal = amountBd(form.gstRate)
                            if (rateVal == null || rateVal <= BigDecimal.ZERO) {
                                form.highlightGstRate = true
                                if (!blocked) form.error = "Choose a GST rate before saving."
                                blocked = true
                            } else {
                                form.highlightGstRate = false
                            }
                            if (blocked) return@clickable
                        } else {
                            form.highlightSupply = false
                            form.highlightGstRate = false
                        }
                    }
                    if (lovTrade && mode in setOf("SALE", "PURCHASE") && form.originalCurrency.isNotBlank()) {
                        val rate = amountBd(form.fxRate)
                        if (rate == null || rate <= BigDecimal.ZERO) {
                            form.error = "Enter an FX rate for the original currency."
                            return@clickable
                        }
                    }
                    val supplierContact = if (mode == "SUPPLIER" || mode == "PARTNER") {
                        listOfNotNull(
                            form.supplierPhone.trim().takeIf { it.isNotBlank() }?.let { "Phone $it" },
                            form.supplierAddress.trim().takeIf { it.isNotBlank() }?.let { "Address $it" },
                        ).joinToString(" · ")
                    } else {
                        ""
                    }
                    val draftNote = if (distribution && mode == "SHIPMENT" && form.link.isNotBlank()) {
                        listOf(form.note, form.link).filter { it.isNotBlank() }.joinToString(" · ")
                    } else {
                        listOf(form.note, supplierContact).filter { it.isNotBlank() }.joinToString(" · ")
                    }
                    val unpaidDue = when (mode) {
                        "SALE", "SERVICE" -> !saleSettled(form.choice)
                        "PURCHASE", "SPEND" -> form.choice != "Paid"
                        "APPROVAL" -> true // Decide by (C) — local/display; server may ignore
                        else -> false
                    }
                    val draft = buildDraft(
                        mode, eventType, title, form.amount, form.channel, form.party, form.purpose, draftNote, form.choice,
                        occurredAtValue(form.eventDate), trading, distribution, client, own, form.detail,
                        standard, job, form.link, form.itemName, form.quantity, form.unit, form.unitPrice, form.parentId,
                        seed?.id, form.masterKind, model.paymentReadiness,
                        retail = model.subtype in setOf(
                            "RETAIL_STORE",
                            "RESTAURANT_FOOD",
                            "CONSUMER_SERVICE",
                            "TRADING_WHOLESALE",
                            "DISTRIBUTION_DEALERSHIP",
                        ) || trading || distribution,
                        restaurant = restaurant,
                        service = service,
                        entryMode = form.entryMode,
                        receiptState = form.receiptState,
                        ownership = form.ownership,
                        stockActionLabel = form.stockAction,
                        stockReasonLabel = form.stockReason,
                        receivedAmount = form.receivedAmount,
                        productMasterId = form.productMasterId,
                        mfgFields = form.mfg.snapshot(),
                        mfgParent = model.activity.firstOrNull { it.id == form.parentId },
                        taxModeLabel = form.taxMode,
                        taxAmount = form.taxAmount,
                        originalCurrency = form.originalCurrency,
                        fxRate = form.fxRate,
                        returnDirectionLabel = form.returnDirection,
                        goodsOutcomeLabel = form.goodsOutcome,
                        returnReason = form.returnReason,
                        expenseCategory = form.expenseCategory,
                        lovTrade = lovTrade,
                        quantityReceived = form.quantityReceived,
                        orderSideLabel = form.orderSideLabel,
                        movementLabel = form.movementLabel,
                        goodsStatusLabel = form.goodsStatusLabel,
                        goodsDueDay = form.goodsDueDate.toString(),
                        gstRate = form.gstRate,
                        supplyChoice = form.supplyChoice,
                        gstOn = model.gstTracking == "YES" && (trading || distribution || roseSheet || restaurant) && mode != "PURCHASE_ORDER" && !RetailCapture.isPurchaseOrder(mode, form.orderSideLabel) && !RestaurantCapture.isPurchaseOrder(mode, form.orderSideLabel),
                        gstApplicable = form.gstApplicable,
                        gstClassification = form.gstClassification,
                        hsn = form.hsn,
                        masterPurchasePrice = form.purchasePrice,
                        masterPriceIncludes = form.masterSaleIncludes,
                        masterPurchaseIncludes = form.masterPurchaseIncludes,
                        gstEffectiveFrom = form.gstEffectiveFrom,
                        partyGstRegistration = form.partyGstRegistration,
                        businessState = form.businessState,
                        billingState = form.billingState,
                        deliveryState = form.deliveryState,
                        partyGstin = form.partyGstin,
                        reportingMode = form.reportingMode,
                        metricCode = form.metricCode,
                        activityStatus = form.activityStatus,
                        costBasis = form.costBasis,
                        overlapDeduped = form.overlapDeduped,
                        creativeVersion = form.creativeVersion,
                        resultSource = form.resultSource,
                        idempotencyKey = form.idempotencyKey,
                        periodStart = form.periodStart,
                        periodEnd = form.periodEnd,
                        supersedesId = form.supersedesId,
                        effectiveDay = form.eventDate.toString(),
                        holdTargetLabel = form.holdTarget,
                        holdLabel = form.choice,
                        holdReason = form.holdReason,
                        linkedMasterId = form.masterId,
                        transferFromMasterId = form.transferFromId,
                        transferFromName = form.transferFromName,
                        transferToMasterId = form.transferToId,
                        transferToName = form.transferToName,
                        existingOrderStatus = seed?.status?.takeIf { it.isNotBlank() },
                        existingShipmentStatus = seed?.status?.takeIf { it.isNotBlank() },
                        consumptionLines = form.consumptionLines.takeIf { it.isNotEmpty() },
                        stockDisposition = ManufacturingCapture.dispositionCode(form.choice),
                        retailStore = roseSheet,
                        tableName = form.tableName,
                        covers = form.covers,
                        serviceCharge = form.serviceCharge,
                        platformOrderId = form.platformOrderId,
                        packaging = form.packaging,
                        kotId = form.kotId,
                        kotAction = when (mode) {
                            "KOT_SEND" -> "SEND"
                            "KOT_FIRE" -> "FIRE"
                            else -> ""
                        },
                        heldLines = form.heldLines.takeIf { it.isNotEmpty() },
                        posLane = form.posLane,
                        staffNameArg = form.detail,
                        staffMasterIdArg = form.staffMasterId,
                        roomNameArg = form.roomName,
                        roomMasterIdArg = form.roomMasterId,
                        locationNameArg = form.locationName.ifBlank { form.channel },
                        advanceAppliedArg = form.advanceApplied,
                        serviceSlotStart = if (service) form.slotStartIso else null,
                        serviceSlotEnd = if (service) form.slotEndIso else null,
                        serviceParent = if (service) model.activity.firstOrNull { it.id == form.parentId } ?: seed else null,
                        serviceLines = if (service) form.savedLines else emptyList(),
                        serviceP1 = if (service) form.svc else null,
                        serviceMaster = if (service) consumerServiceMaster(form, model) else null,
                        serviceCredit = if (service) com.example.momentra.ui.shell.business.service.ConsumerP1.creditBalance(model.consumerService, form.party) else null,
                        serviceRefund = if (service && mode == "RETURN") consumerRefundInput(form, model) else null,
                        serviceHasDeposit = service && com.example.momentra.ui.shell.business.service.ConsumerP1.depositOn(model.activity, form.parentId) > java.math.BigDecimal.ZERO,
                        dueAtDay = when {
                            mode == "ISSUE" -> form.eventDate.toString()
                            trading && mode == "UPDATE" && form.choice.equals("Issue", true) -> form.eventDate.toString()
                            unpaidDue -> form.dueDate.toString()
                            else -> form.link.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}.*""")) }
                        },
                    )
                    if (trading) {
                        val errors = DistributionCaptureValidation.validate(opsQaValidationInput(mode, form, model))
                        form.fieldErrors = errors
                        if (errors.isNotEmpty()) {
                            form.error = errors.values.first()
                            form.onValidationFailed?.invoke()
                            return@clickable
                        }
                    }
                    if (production) {
                        val parent = model.activity.firstOrNull { it.id == form.parentId }
                        val errors = ManufacturingCapture.validate(
                            mode = mode,
                            subtype = model.subtype,
                            parentId = form.parentId,
                            parent = parent,
                            transferFromName = form.transferFromName,
                            transferToName = form.transferToName,
                            dispositionChoice = form.choice,
                            quotationAttempt = standard && form.goodsStatusLabel.startsWith("Quotation", true),
                            consumptionLines = form.consumptionLines,
                        )
                        form.fieldErrors = errors
                        if (errors.isNotEmpty()) {
                            form.error = errors.values.first()
                            form.onValidationFailed?.invoke()
                            return@clickable
                        }
                    }
                    if (service) {
                        val parent = model.activity.firstOrNull { it.id == form.parentId }
                        val errors = when (mode) {
                            "SERVICE" -> com.example.momentra.ui.shell.business.service.ConsumerCapture.validateCharge(
                                com.example.momentra.ui.shell.business.service.ConsumerCapture.ChargeInput(
                                    entryMode = form.entryMode,
                                    amount = form.amount,
                                    lines = form.savedLines,
                                    paymentState = form.choice.ifBlank { form.activityStatus },
                                    counterpartyName = form.party,
                                    parentEventId = form.parentId.ifBlank { null },
                                    advanceApplied = form.advanceApplied,
                                    idempotencyKey = form.idempotencyKey,
                                    receivedAmount = form.receivedAmount,
                                    p1 = form.svc.chargeExtras(consumerServiceMaster(form, model)?.id),
                                    creditBalance = com.example.momentra.ui.shell.business.service.ConsumerP1.creditBalance(model.consumerService, form.party),
                                ),
                            ).let { base ->
                                val payable = com.example.momentra.ui.shell.business.service.ConsumerP1.payablePreview(com.example.momentra.ui.shell.business.service.ConsumerP1.grossOf(form.amount, form.savedLines), form.svc.chargeExtras())
                                val deposit = if (form.advanceApplied) com.example.momentra.ui.shell.business.service.ConsumerP1.depositOn(model.activity, form.parentId) else java.math.BigDecimal.ZERO
                                val pay = com.example.momentra.ui.shell.business.service.ConsumerCapture.paymentState(form.choice.ifBlank { form.activityStatus })
                                val cashNow = if (pay == "PART_PAID") com.example.momentra.ui.shell.business.service.ConsumerP1.decimal(form.receivedAmount) else com.example.momentra.ui.shell.business.service.ConsumerP1.cashDue(payable, deposit, form.svc.chargeExtras())
                                val split = if (form.svc.splitOn) com.example.momentra.ui.shell.business.service.ConsumerP1.splitMismatch(form.svc.chargeExtras(), cashNow) else null
                                if (split != null) base + (com.example.momentra.ui.shell.business.service.ConsumerP1.FIELD_SPLIT to split) else base
                            }
                            "RETURN" -> com.example.momentra.ui.shell.business.service.ConsumerP1.validateRefund(consumerRefundInput(form, model))
                            "APPOINTMENT" -> com.example.momentra.ui.shell.business.service.ConsumerCapture.validateBooking(
                                com.example.momentra.ui.shell.business.service.ConsumerCapture.BookingInput(
                                    counterpartyName = form.party,
                                    staffName = form.detail,
                                    staffMasterId = form.staffMasterId,
                                    roomName = form.roomName,
                                    roomMasterId = form.roomMasterId,
                                    locationName = form.locationName.ifBlank { form.channel },
                                    estimatedAmount = form.amount,
                                    idempotencyKey = form.idempotencyKey,
                                    occurredAt = form.slotStartIso,
                                    endsAt = form.slotEndIso,
                                ),
                            )
                            "STATUS" -> com.example.momentra.ui.shell.business.service.ConsumerCapture.validateStatus(
                                com.example.momentra.ui.shell.business.service.ConsumerCapture.StatusInput(
                                    action = form.choice,
                                    bookingId = form.parentId.ifBlank { seed?.id },
                                    booking = parent ?: seed,
                                    occurredAt = form.slotStartIso,
                                    endsAt = form.slotEndIso,
                                    cancel = form.svc.cancelExtras(),
                                    hasDeposit = com.example.momentra.ui.shell.business.service.ConsumerP1.depositOn(model.activity, form.parentId.ifBlank { seed?.id }) > java.math.BigDecimal.ZERO,
                                ),
                            )
                            "HOLD" -> com.example.momentra.ui.shell.business.service.ConsumerCapture.validateHold(
                                com.example.momentra.ui.shell.business.service.ConsumerCapture.HoldInput(
                                    action = form.choice,
                                    counterpartyName = form.party,
                                    parentEventId = form.parentId.ifBlank { null },
                                    revisesEventId = form.parentId.ifBlank { null },
                                    staffName = form.detail,
                                    staffMasterId = form.staffMasterId,
                                    roomName = form.roomName,
                                    roomMasterId = form.roomMasterId,
                                    locationName = form.locationName.ifBlank { form.channel },
                                    idempotencyKey = form.idempotencyKey,
                                    occurredAt = form.slotStartIso,
                                    endsAt = form.slotEndIso,
                                    parent = parent,
                                ),
                            )
                            "TRANSFER" -> com.example.momentra.ui.shell.business.service.ConsumerCapture.validateTransfer(
                                com.example.momentra.ui.shell.business.service.ConsumerCapture.TransferInput(
                                    parentEventId = form.parentId.ifBlank { null },
                                    parent = parent,
                                    staffName = form.detail,
                                    staffMasterId = form.staffMasterId,
                                    roomName = form.roomName,
                                    roomMasterId = form.roomMasterId,
                                    idempotencyKey = form.idempotencyKey,
                                ),
                            )
                            else -> emptyMap()
                        }
                        form.fieldErrors = errors
                        if (errors.isNotEmpty()) {
                            form.error = errors.values.first()
                            form.onValidationFailed?.invoke()
                            return@clickable
                        }
                    }
                    if (roseSheet) {
                        val payState = when {
                            mode == "HOLD" && form.choice.equals("Charge", true) -> form.activityStatus
                            mode == "SALE" && RetailCapture.isHoldRecall(form.entryMode) -> form.activityStatus.ifBlank { form.choice }
                            else -> form.choice
                        }
                        val errors = RetailCapture.validate(
                            mode = if (mode == "SALE" && RetailCapture.isHoldRecall(form.entryMode) && form.choice.equals("Void", true)) "HOLD" else if (mode == "SALE" && RetailCapture.isHoldRecall(form.entryMode)) "HOLD" else mode,
                            entryMode = form.entryMode,
                            amount = form.amount,
                            lines = form.savedLines,
                            paymentState = payState,
                            counterpartyName = form.party,
                            channelName = form.channel,
                            transferFromName = form.transferFromName,
                            transferToName = form.transferToName,
                            quantity = form.quantity,
                            parentId = form.parentId,
                            holdAction = form.choice,
                            balanceRemains = RetailCapture.creditRequiresCustomer(payState),
                            reprintSourceId = form.reprintSourceId,
                            masters = model.masters.orEmpty(),
                        )
                        form.fieldErrors = errors
                        if (errors.isNotEmpty()) {
                            form.error = errors.values.first()
                            form.onValidationFailed?.invoke()
                            return@clickable
                        }
                    }
                    if (restaurant) {
                        val errors = when (mode) {
                            "SALE" -> RestaurantCapture.validatePos(
                                RestaurantCapture.PosInput(
                                    lane = form.posLane,
                                    entryMode = form.entryMode,
                                    amount = form.amount,
                                    lines = form.savedLines,
                                    channelName = form.channel,
                                    paymentState = form.choice,
                                    counterpartyName = form.party,
                                    tableName = form.tableName,
                                    covers = form.covers,
                                    serviceCharge = form.serviceCharge,
                                    platformOrderId = form.platformOrderId,
                                    packaging = form.packaging,
                                    idempotencyKey = form.idempotencyKey,
                                ),
                            )
                            "KOT_SEND" -> RestaurantCapture.validateKotSend(
                                RestaurantCapture.KotSendInput(
                                    tableName = form.tableName,
                                    covers = form.covers,
                                    channelName = form.channel,
                                    heldLines = form.heldLines,
                                    kotId = form.kotId,
                                    idempotencyKey = form.idempotencyKey,
                                ),
                            )
                            "KOT_FIRE" -> RestaurantCapture.validateKotFire(
                                RestaurantCapture.KotFireInput(
                                    parentEventId = form.parentId,
                                    kotId = form.kotId,
                                    heldLines = form.heldLines,
                                    channelName = form.channel,
                                    idempotencyKey = form.idempotencyKey,
                                ),
                            )
                            else -> emptyMap()
                        }
                        form.fieldErrors = errors
                        if (errors.isNotEmpty()) {
                            form.error = errors.values.first()
                            form.onValidationFailed?.invoke()
                            return@clickable
                        }
                    }
                    if (draft == null) {
                        form.error = requiredMessage(mode)
                        if (trading || production || roseSheet || restaurant) form.onValidationFailed?.invoke()
                        return@clickable
                    }
                    form.error = null
                    // Attach the itemized cart, folding in any half-entered line still in the editor.
                    val pendingLineTax = when (form.taxMode) {
                        "Inclusive" -> "INCLUSIVE"
                        "Exclusive" -> "EXCLUSIVE"
                        else -> null
                    }
                    val pendingLine = form.itemName.trim().takeIf { it.isNotBlank() }?.let {
                        com.example.momentra.data.api.OperatingLineBody(
                            itemName = it,
                            quantity = amountPlain(form.quantity).ifBlank { null },
                            unit = form.unit.ifBlank { null },
                            unitPrice = amountPlain(form.unitPrice).ifBlank { null },
                            masterId = form.productMasterId,
                            taxMode = pendingLineTax,
                            gstRate = if (pendingLineTax == null) null
                            else form.gstRate.filter { c -> c.isDigit() || c == '.' }.ifBlank { null },
                            tracked = if (roseSheet && mode == "SALE" && RetailCapture.isItemized(form.entryMode) &&
                                model.masters.orEmpty().any { m -> m.id == form.productMasterId && m.tracked == true }
                            ) true else null,
                        )
                    }
                    val draftLines = (form.savedLines + listOfNotNull(pendingLine)).map { line ->
                        val tax = when (line.taxMode?.uppercase()) {
                            "INCLUSIVE", "EXCLUSIVE" -> line.taxMode!!.uppercase()
                            else -> null
                        }
                        line.copy(
                            quantity = amountPlain(line.quantity).ifBlank { null },
                            unitPrice = amountPlain(line.unitPrice).ifBlank { null },
                            taxMode = tax,
                            gstRate = if (tax == null) null
                            else line.gstRate?.filter { c -> c.isDigit() || c == '.' }?.ifBlank { null },
                        )
                    }
                    val trackedLines = if (roseSheet && mode == "SALE") {
                        RetailCapture.applyTracked(draftLines, model.masters.orEmpty(), RetailCapture.isItemized(form.entryMode))
                    } else {
                        draftLines
                    }
                    val finalDraft = if (trackedLines.isNotEmpty()) {
                        draft.copy(
                            lines = trackedLines,
                            itemName = draft.itemName ?: draftLines.first().itemName,
                            quantity = draft.quantity ?: draftLines.first().quantity,
                            unit = draft.unit ?: draftLines.first().unit,
                            unitPrice = draft.unitPrice ?: draftLines.first().unitPrice,
                            amount = draft.amount ?: businessLinesTotal(draftLines)?.toPlainString(),
                        )
                    } else {
                        draft
                    }
                    val postedDraft = if (trading) {
                        opsQaEnrichContract(mode, form, finalDraft)
                            .copy(idempotencyKey = finalDraft.idempotencyKey ?: form.idempotencyKey)
                    } else if (production || roseSheet || restaurant) {
                        finalDraft.copy(idempotencyKey = finalDraft.idempotencyKey ?: form.idempotencyKey)
                    } else {
                        finalDraft
                    }
                    scope.launch {
                        try {
                            onSubmit(postedDraft)
                            // Confirmed save: the next draft on this sheet gets a fresh key.
                            if (trading || production || roseSheet || restaurant || service) form.idempotencyKey = java.util.UUID.randomUUID().toString()
                        } catch (failure: Exception) {
                            val message = failure.message?.takeIf { it.isNotBlank() } ?: "Could not save."
                            form.error = message
                            val serverFields = when (failure) {
                                is ApiResultException.Validation -> failure.fieldErrors
                                is ApiResultException.Forbidden -> failure.fieldErrors
                                // Manufacturing order cancel: 409 ORDER_HAS_DEPENDENTS carries fieldErrors.orderStatus.
                                is ApiResultException.Conflict -> failure.fieldErrors
                                else -> emptyMap()
                            }
                            if (serverFields.isNotEmpty()) {
                                form.fieldErrors = form.fieldErrors + serverFields
                                form.onValidationFailed?.invoke()
                            } else if (trading) {
                                TradingCaptureValidation.fieldForServerMessage(message)?.let { key ->
                                    form.fieldErrors = form.fieldErrors + (key to message)
                                }
                            } else if (production) {
                                ManufacturingCapture.fieldForServerMessage(message)?.let { key ->
                                    form.fieldErrors = form.fieldErrors + (key to message)
                                }
                                form.onValidationFailed?.invoke()
                            } else if (roseSheet) {
                                RetailCapture.fieldForServerMessage(message)?.let { key ->
                                    form.fieldErrors = form.fieldErrors + (key to message)
                                }
                                form.onValidationFailed?.invoke()
                            } else if (restaurant) {
                                RestaurantCapture.fieldForServerMessage(message)?.let { key ->
                                    form.fieldErrors = form.fieldErrors + (key to message)
                                }
                                form.onValidationFailed?.invoke()
                            } else if (service) {
                                val overlap = com.example.momentra.ui.shell.business.service.ConsumerCapture.STAFF_OVERLAP
                                if (message.contains("overlapping appointment", ignoreCase = true) || message == overlap) {
                                    form.fieldErrors = form.fieldErrors + com.example.momentra.ui.shell.business.service.ConsumerCapture.overlapFieldErrors(message)
                                } else {
                                    com.example.momentra.ui.shell.business.service.ConsumerCapture.fieldForServerMessage(message)?.let { key ->
                                        form.fieldErrors = form.fieldErrors + (key to message)
                                    }
                                }
                                form.onValidationFailed?.invoke()
                            }
                        }
                    }
                }
                .padding(vertical = 15.dp),
        )
        if (client || own) {
            Text(
                marketingQaSticky(own),
                color = chrome.hint,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Normal,
                fontSize = 10.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
        } else if (service) {
            Text(
                ServiceCaptureCopy.DRAFT_FOOTER,
                color = ServicesTeal.textBody,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Normal,
                fontSize = 10.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun CaptureDateDialogs(form: CaptureForm) {
    // Pickers inherit the active capture chrome (Trading emerald / Dist orange) so
    // DST-PICKER frames are not painted with Group lilac.
    val chrome = LocalOperatingCaptureChrome.current
    val pickerTheme = remember(chrome) {
        OperatingSheetTheme(
            accent = chrome.accent,
            accentSoft = chrome.accentSoft,
            canvas = chrome.sheet,
            surface = chrome.sheet,
            inset = chrome.field,
            border = chrome.hairline,
            ink = chrome.ink,
            body = chrome.label,
            warning = OperatingSheetWarning,
            negative = OperatingSheetNegative,
        )
    }
    val distPicker = OperatingCaptureChromeTokens.isOpsQa(chrome) &&
        chrome === OperatingCaptureChromeTokens.Distribution
    // The state picker is shared with the setup document and the masters sheet, so a state is
    // written back as the same canonical name everywhere.
    form.statePicker?.let { field ->
        IndiaStateSheet(
            selected = if (field == StatePickerField.BUSINESS) form.businessState else form.billingState,
            theme = pickerTheme,
            onDismiss = { form.statePicker = null },
            onPick = { picked ->
                if (field == StatePickerField.BUSINESS) form.businessState = picked.name
                else form.billingState = picked.name
                form.statePicker = null
            },
        )
    }
    // The three Figma pickers (`TRD-PICKER` / `DST-PICKER`) replace the stock Material
    // dialogs so a trading capture matches the frame instead of the platform calendar.
    if (form.dateOpen) {
        OperatingSheetScrim(onDismiss = { form.dateOpen = false }, accent = chrome.accent, surface = chrome.sheet) {
            OperatingPickerSheet(
                mode = OperatingPickerMode.DAY,
                initial = form.eventDate,
                theme = pickerTheme,
                title = if (distPicker) "Select date" else null,
                onDismiss = { form.dateOpen = false },
                onDay = {
                    form.eventDate = it
                    form.dateOpen = false
                },
            )
        }
    }
    if (form.dueDateOpen) {
        OperatingSheetScrim(onDismiss = { form.dueDateOpen = false }, accent = chrome.accent, surface = chrome.sheet) {
            OperatingPickerSheet(
                mode = OperatingPickerMode.DAY,
                initial = form.dueDate,
                theme = pickerTheme,
                title = "When is this due?",
                onDismiss = { form.dueDateOpen = false },
                onDay = {
                    form.dueDate = it
                    form.dueDateOpen = false
                },
            )
        }
    }
    if (form.goodsDueOpen) {
        OperatingSheetScrim(onDismiss = { form.goodsDueOpen = false }, accent = chrome.accent, surface = chrome.sheet) {
            OperatingPickerSheet(
                mode = OperatingPickerMode.DATE_TIME,
                initial = form.goodsDueDate,
                theme = pickerTheme,
                title = if (distPicker) DistributionMasterCopy.PICKER_DATETIME_TITLE else "When will the goods arrive?",
                onDismiss = { form.goodsDueOpen = false },
                onDay = {
                    form.goodsDueDate = it
                    form.goodsDueOpen = false
                },
            )
        }
    }
    if (form.monthOpen) {
        // `TRD-PICKER` / `DST-PICKER` month variant — a budget or a target is planned by month.
        OperatingSheetScrim(onDismiss = { form.monthOpen = false }, accent = chrome.accent, surface = chrome.sheet) {
            OperatingPickerSheet(
                mode = OperatingPickerMode.MONTH,
                initial = form.eventDate,
                theme = pickerTheme,
                title = if (distPicker) DistributionMasterCopy.PICKER_MONTH_TITLE else "Plan month",
                onDismiss = { form.monthOpen = false },
                onDay = {},
                onMonth = {
                    form.eventDate = it.atDay(1)
                    form.monthOpen = false
                },
            )
        }
    }
}

@Composable
private fun CaptureLovHost(
    form: CaptureForm,
    model: OperatingProjectionDto,
    mode: String,
    channels: List<String>,
    distribution: Boolean,
    onCreateMaster: (suspend (String, String, String?, String?) -> Unit)?,
    scope: kotlinx.coroutines.CoroutineScope,
) {
    val roseSheet = model.subtype == "RETAIL_STORE"
    form.lovKind?.let { kind ->
        val pickerKind = kind.uppercase()
        val projectionProductOptions = remember(kind, model.masters, channels, form.localMasters) {
            if (pickerKind != "PRODUCT") emptyList()
            else lovOptions(kind, model.masters.orEmpty(), channels, form.localMasters)
        }
        // Catalogue listMasters is the price authority — merge onto PRODUCT LOV when the picker opens.
        var productLovOptions by remember(kind, model.masters, channels, form.localMasters) {
            mutableStateOf(projectionProductOptions)
        }
        val companyId = model.companyId
        val momentId = OperatingChromeState.momentId
        val repo = remember { BusinessSliceRepository() }
        var tableMasters by remember(companyId, momentId) {
            mutableStateOf<List<OperatingMasterDto>>(emptyList())
        }
        LaunchedEffect(companyId, momentId) {
            if (companyId.isNullOrBlank()) return@LaunchedEffect
            repo.listMasters(companyId, momentId = momentId).fold(
                onSuccess = {
                    tableMasters = it
                    // Keep capture resolve on the same catalogue authority as LOV merge (HSN/GST).
                    form.catalogueMasters = mergeOperatingMasters(it, form.catalogueMasters)
                },
                onFailure = { },
            )
        }
        LaunchedEffect(pickerKind, projectionProductOptions, tableMasters) {
            if (pickerKind != "PRODUCT") {
                productLovOptions = projectionProductOptions
                return@LaunchedEffect
            }
            productLovOptions = mergeProductLovCommercial(projectionProductOptions, tableMasters)
        }
        val allMasters = tableMasters + model.masters.orEmpty()
        val product = allMasters.firstOrNull { it.id.isNotBlank() && it.id == form.productMasterId }
            ?: allMasters.firstOrNull { it.name.equals(form.itemName, true) }
        val openAmt = model.paymentReadiness.firstOrNull { it.id == form.parentId }?.amount
        val locationSeed = model.location?.trim().orEmpty()
        val builtBase = if (pickerKind == "PRODUCT") {
            productLovOptions
        } else {
            buildOperatingLovOptions(
                kind = pickerKind,
                model = model,
                channels = channels,
                local = form.localMasters + if (
                    pickerKind == OperatingLovKind.LOCATION && locationSeed.isNotEmpty()
                ) {
                    listOf(
                        OperatingLovOption(
                            id = "seed-loc-$locationSeed",
                            name = locationSeed,
                            kind = OperatingLovKind.LOCATION,
                            subtitle = "From setup",
                            category = "All",
                        ),
                    )
                } else {
                    emptyList()
                },
                mode = mode,
                openAmount = openAmt,
                productSell = product?.sellPrice,
                productBuy = product?.purchasePrice,
                productMrp = product?.mrp,
                onHandQty = form.quantity.takeIf { it.isNotBlank() },
                returnDirection = form.returnDirection,
                deliveryDirection = if (mode in setOf("SHIPMENT", "DELIVERY")) form.movementLabel else "",
                // LOCATION (and other master-backed kinds) need live table rows after masters save.
                tableMasters = tableMasters,
            )
        }.let { rows ->
            val listed = if (
                pickerKind in setOf(OperatingLovKind.EXPENSE_CATEGORY, OperatingLovKind.EXPENSE_TYPE) &&
                model.subtype in setOf("TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP")
            ) {
                rows.filter { !campaignExpenseName(it.name) }
            } else {
                rows
            }
            if (pickerKind != OperatingLovKind.UOM) listed
            else {
                val base = OperatingSeedUoms.canonical(
                    product?.unit
                        ?: form.localMasters.firstOrNull {
                            it.kind.equals("PRODUCT", true) && (it.name == form.itemName || it.name == form.purpose)
                        }?.unit,
                )
                val conversion = product?.conversionToBase
                if (base.isBlank()) listed else listed.filter { OperatingSeedUoms.compatible(it.name, base, conversion) }
            }
        }
        val selectedId = when (pickerKind) {
            OperatingLovKind.PRODUCT -> form.productMasterId ?: form.itemName
            OperatingLovKind.BUYER, OperatingLovKind.CUSTOMER, OperatingLovKind.SUPPLIER,
            OperatingLovKind.PAYEE, OperatingLovKind.EXPENSE_PAYEE, OperatingLovKind.STAFF,
            -> form.party
            OperatingLovKind.CHANNEL, OperatingLovKind.LOCATION -> form.channel
            OperatingLovKind.UOM -> form.unit
            OperatingLovKind.PAYMENT_METHOD -> form.detail
            OperatingLovKind.PAYMENT_TERMS -> form.link
            OperatingLovKind.CARRIER -> form.purpose
            OperatingLovKind.STOCK_REASON -> form.stockReason
            OperatingLovKind.RETURN_REASON -> form.returnReason
            OperatingLovKind.NOTE -> form.note
            else -> form.parentId.ifBlank { null }
        }
        SearchableOperatingLovSheet(
            title = OperatingLovKind.title(kind),
            kind = kind,
            pageSize = if (pickerKind in setOf(
                "SALES_ORDER", "PURCHASE_ORDER", "OBLIGATION", "LINKED_SOURCE",
                "OPEN_ORDERS", "OPEN_INVOICES", "OPEN_PAYABLES",
                "PENDING_DELIVERIES", "RETURNABLE", "PENDING_REQUESTS",
            )) 20 else null,
            options = builtBase,
            selectedId = selectedId,
            canAdd = OperatingLovKind.allowsFreeTextEntry(pickerKind) ||
                (onCreateMaster != null && OperatingLovKind.canCreateMaster(pickerKind)),
            unitChoices = if (pickerKind == OperatingLovKind.PRODUCT) OperatingSeedUoms.all else emptyList(),
            accent = when {
                roseSheet -> RetailRose.rose
                distribution -> Color(0xFFEA580C)
                else -> Color(0xFF10B981)
            },
            onSelect = { option -> form.applyLov(kind, option, mode, model) },
            onAdd = { name, unitArg, conversion ->
                if (OperatingLovKind.allowsFreeTextEntry(pickerKind)) {
                    val trimmed = name.trim()
                    if (trimmed.isNotEmpty()) {
                        form.applyLov(
                            kind,
                            OperatingLovOption(
                                id = "custom-expense-payee-${trimmed.lowercase()}",
                                name = trimmed,
                                kind = pickerKind,
                                category = "All",
                            ),
                            mode,
                            model,
                        )
                    }
                } else {
                    val createKind = OperatingLovKind.masterKindForCreate(kind)
                    val created = OperatingLovOption(
                        id = "local-$createKind-${name.lowercase()}",
                        name = name,
                        kind = kind,
                        unit = unitArg ?: if (kind.equals("UOM", true)) name else null,
                        subtitle = unitArg,
                        category = "All",
                    )
                    form.localMasters = form.localMasters + created
                    form.applyLov(kind, created, mode, model)
                    onCreateMaster?.let { create ->
                        scope.launch {
                            create(createKind, name, unitArg, conversion)
                            // Refresh catalogue so a recreate with HSN/GST can prefill on next pick.
                            val companyId = model.companyId?.takeIf { it.isNotBlank() } ?: return@launch
                            BusinessSliceRepository().listMasters(companyId, momentId = OperatingChromeState.momentId).fold(
                                onSuccess = { form.catalogueMasters = it },
                                onFailure = { },
                            )
                        }
                    }
                }
            },
            onDismiss = { form.lovKind = null },
        )
    }
}

@Composable
private fun ApprovalBody(
    model: OperatingProjectionDto,
    currency: String,
    choice: String,
    reason: String,
    onChoice: (String) -> Unit,
    onReason: (String) -> Unit,
    onDecide: (suspend (String, String) -> Unit)?,
    decisions: List<String> = listOf("Approve", "Reject"),
) {
    val pending = model.attention.filter { it.kind == "APPROVAL" }
    if (pending.isEmpty() || onDecide == null) {
        Text("Nothing is waiting for a decision.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
        return
    }
    pending.forEach { item ->
        SummaryCard("Waiting", listOf(item.title, "Still pending until you decide."))
    }
    ChoiceBlock("Decision", decisions, choice, onSelect = onChoice)
    NoteField("Decision reason", reason, if (decisions.contains("Return")) "Required for Reject or Return" else "Required when you reject") { onReason(it) }
    Text("Approval records the decision. It does not move money by itself.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

private fun defaultChoice(mode: String): String = when (mode) {
    "SALE", "SERVICE" -> "Received"
    "PURCHASE", "VENDOR" -> "Pending / unpaid"
    "SPEND" -> "Business"
    "ISSUE" -> "Normal"
    "STOCK" -> "Needs check"
    "PERSON", "ROLE", "INVITE" -> "Contributor"
    "SUPPLIER", "PARTNER" -> "Due on receipt"
    "APPROVAL" -> "Approve"
    else -> ""
}

private fun statusLine(mode: String): String = when (mode) {
    "PURCHASE", "VENDOR", "SPEND", "BUDGET", "TARGET" -> "Draft · Not yet submitted"
    "APPROVAL" -> "Decision draft · Still pending"
    else -> "Draft · Not yet saved"
}

private fun footerLine(mode: String, restaurant: Boolean = false, service: Boolean = false, trading: Boolean = false, distribution: Boolean = false, marketing: Boolean = false, client: Boolean = false, production: Boolean = false, job: Boolean = false): String = when (mode) {
    "SALE" -> if (service || distribution) "Draft · Sale entry granted · Not yet saved" else "Draft · Not yet saved"
    "SERVICE" -> "Draft · Not yet saved"
    "PURCHASE", "VENDOR", "SPEND" -> "Submission is not approval or payment"
    "COLLECTION" -> if (marketing || production) "Draft · No live transfer" else "Records the receipt. No live transfer."
    "BUDGET", "TARGET" -> if (marketing && mode == "TARGET") "Draft · Not yet submitted" else "Pending until approved. The current plan stays active."
    "APPROVAL" -> if (marketing) "Decision only · No money execution · Audit preserved" else "Decision only · Audit is kept"
    "SUPPLIER", "PARTNER" -> when {
        service -> "Ready to save. No purchase or expense is created."
        restaurant -> "Relationship only. Saving does not create a purchase or an expense."
        marketing && !client -> "Saving creates no spend event."
        trading || distribution || marketing || production -> "Saving creates no purchase or expense."
        else -> "A name is required"
    }
    "STOCK", "ORDER", "SHIPMENT" -> when {
        production && job && mode == "ORDER" -> "Draft · Value / evidence optional · Not yet saved"
        production && (mode == "ORDER" || mode == "STOCK") -> "Draft · Operational signal, not an inventory ledger"
        restaurant && mode == "ORDER" -> "Draft · Operational note only"
        distribution && mode == "ORDER" -> "Draft · Value optional · Not yet saved"
        distribution && mode == "SHIPMENT" -> "Draft · Not yet saved"
        trading || (distribution && mode == "STOCK") -> "Draft · Operational signal, not an inventory ledger"
        else -> "Draft · Nothing saved yet"
    }
    "APPOINTMENT" -> if (service) "Draft · Assigned job scope · Not yet saved" else "Draft · Nothing saved yet"
    "UPDATE" -> when {
        production -> "Draft · Production activity only · Nothing saved yet"
        marketing -> "Draft · Campaign activity only · Nothing saved yet"
        service -> "Draft · Service activity only · Nothing saved yet"
        trading -> "Draft · Trade activity only · Nothing saved yet"
        distribution -> "Draft · Distribution activity only · Nothing saved yet"
        else -> "Draft · Nothing saved yet"
    }
    "ISSUE" -> if (production || marketing || service || trading || distribution) "Draft · Opens an attention item only after save" else "Draft · Nothing saved yet"
    "REIMBURSE" -> if (service || trading || distribution) "Records the reimbursement. No live transfer." else "Draft · Nothing saved yet"
    "PERSON", "ROLE", "INVITE" -> if (production || marketing || service || trading || distribution) "No access until the invitation is accepted." else "Draft · Nothing saved yet"
    "PAYMENT" -> if (marketing) "Draft · Manual confirmation only · No live transfer" else "Draft · Nothing saved yet"
    "RESULT", "COMPLETE" -> "Draft · Not yet saved"
    "RETURN" -> "Draft · Credit note only · No refund is paid"
    "HOLD" -> "Draft · A hold freezes the record · Nothing is posted"
    "TRANSFER" -> "Draft · Stock moves between two places · Total on-hand unchanged"
    "REPRINT" -> "Read only · Reprinting never posts a new record"
    "DELIVERABLE" -> if (marketing) "Assigned work only" else "Draft · Nothing saved yet"
    "PRODUCTION" -> "Draft · Not yet saved"
    "CONFIRM" -> "Draft · Commitment only · No revenue until invoice"
    "QUOTE_REVISE" -> "Draft · Quote status change · No AR"
    "OPEN_JOB" -> "Draft · Opens a job · No output or stock"
    "JOB_STATUS" -> "Draft · Operational signal only"
    "REWORK" -> "Draft · Distinct event · Scrap never becomes finished stock"
    "DELIVERY" -> if (production && job) "Draft · No evidence attached · Not yet saved" else if (production) "Draft · Operational signal, not an inventory ledger" else "Draft · Nothing saved yet"
    else -> "Draft · Nothing saved yet"
}

private fun captureLinesTotalRaw(form: CaptureForm): String? {
    val pending = form.itemName.trim().takeIf { it.isNotBlank() }?.let { name ->
        // Default qty to 1 when a priced product sits in the editor so Sale/Purchase total
        // updates immediately after PRODUCT LOV (before "+ Add item").
        val qty = form.quantity.trim().ifBlank {
            if (form.unitPrice.trim().isNotBlank()) "1" else ""
        }.ifBlank { null }
        com.example.momentra.data.api.OperatingLineBody(
            itemName = name,
            quantity = qty,
            unit = form.unit.ifBlank { null },
            unitPrice = form.unitPrice.ifBlank { null },
        )
    }
    return businessLinesTotal(form.savedLines + listOfNotNull(pending))?.toPlainString()
}

private fun tradingEffectiveAmountRaw(form: CaptureForm): String? =
    captureLinesTotalRaw(form) ?: form.amount.trim().takeIf { it.isNotBlank() }

private fun tradingFooterMeta(mode: String, form: CaptureForm, model: OperatingProjectionDto): String {
    val currency = model.currency?.ifBlank { null } ?: "INR"
    return TradingQuickAddCopy.stickyMeta(
        mode = mode,
        currency = currency,
        amountRaw = tradingEffectiveAmountRaw(form),
        receivedRaw = form.receivedAmount.trim().takeIf { it.isNotBlank() },
        paymentChoice = form.choice.ifBlank { null },
        receiptState = form.receiptState.ifBlank { null },
        quantity = form.quantity.ifBlank { null },
        unit = form.unit.ifBlank { null },
        approvalChoice = form.choice.ifBlank { null },
    )
}

private fun actionLabel(
    mode: String,
    choice: String,
    restaurant: Boolean = false,
    service: Boolean = false,
    trading: Boolean = false,
    distribution: Boolean = false,
    marketing: Boolean = false,
    client: Boolean = false,
    own: Boolean = false,
    production: Boolean = false,
    eventType: String = "",
    entryMode: String = "",
): String {
    if (service) return ServiceCaptureCopy.cta(mode)
    if (client || own) {
        if (mode == "MASTERS") {
            return if (entryMode.equals("Create rate card", true)) "Save rate card" else "Save service"
        }
        return marketingQaCta(mode, eventType, own = own)
    }
    if (marketing) {
        if (mode == "MASTERS") {
            return if (entryMode.equals("Create rate card", true)) "Save rate card" else "Save service"
        }
        val key = MarketingOwnQuickAddCopy.catalogMode(eventType.ifBlank { mode }, mode)
        return MarketingOwnQuickAddCopy.cta(key)
    }
    return when (mode) {
    "SALE" -> when {
        trading -> opsQaCta("SALE", distribution)
        else -> "Save Sale"
    }
    "SERVICE" -> "Save Service"
    "PURCHASE" -> if (trading) opsQaCta("PURCHASE", distribution) else "Submit for approval"
    "VENDOR", "SPEND" -> if (trading && mode == "SPEND") opsQaCta("SPEND", distribution) else "Submit for approval"
    "PAYMENT" -> when {
        marketing -> "Mark Paid"
        trading -> opsQaCta("PAYMENT", distribution)
        else -> "Record Payment"
    }
    "REIMBURSE" -> "Mark Reimbursed"
    "RETURN" -> if (trading) opsQaCta("RETURN", distribution) else "Save return"
    "HOLD" -> if (choice == "No hold") "Release hold" else if (distribution) opsQaCta("HOLD", true) else "Hold record"
    "TRANSFER" -> if (distribution) opsQaCta("TRANSFER", true) else "Save transfer"
    "REPRINT" -> if (distribution) opsQaCta("REPRINT", true) else "Print / share"
    "COLLECTION" -> if (trading) opsQaCta("COLLECTION", distribution) else "Mark Received"
    "BUDGET" -> when {
        marketing -> "Submit plan revision"
        trading -> opsQaCta("BUDGET", distribution)
        else -> "Submit revision"
    }
    "TARGET" -> when {
        marketing && choice in setOf("Extend launch outcome", "Change launch scope", "Correct planning error") -> "Submit target revision"
        marketing -> "Submit revision"
        else -> "Submit target"
    }
    "UPDATE" -> if (trading) opsQaCta("UPDATE", distribution) else "Save update"
    "ISSUE" -> if (trading) opsQaCta("ISSUE", distribution) else "Save issue"
    "STOCK" -> when {
        trading -> opsQaCta("STOCK", distribution)
        else -> "Save stock update"
    }
    "PRODUCTION" -> "Save production"
    "CONFIRM" -> "Confirm order"
    "QUOTE_REVISE" -> "Save quote revise"
    "OPEN_JOB" -> "Open job"
    "JOB_STATUS" -> "Save job status"
    "REWORK" -> "Post action"
    "RESULT" -> if (marketing) "Save Result" else "Save result"
    "PERSON", "ROLE", "INVITE" -> "Save person"
    "SUPPLIER", "PARTNER" -> when {
        distribution && mode == "SUPPLIER" -> "Save Principal / Supplier"
        (restaurant || service || trading) && mode == "SUPPLIER" -> "Save Supplier"
        marketing && mode == "PARTNER" -> if (client) "Save party" else "Save Partners & Channels"
        production && mode == "PARTNER" -> "Save Supplier"
        else -> "Save"
    }
    "APPROVAL" -> when {
        trading -> opsQaCta("APPROVAL", distribution)
        choice == "Reject" -> "Reject"
        choice == "Return" || choice == "Changes" -> "Return"
        else -> "Approve"
    }
    "ORDER" -> when {
        production -> "Save order"
        restaurant -> "Save order update"
        trading -> opsQaCta("ORDER", distribution)
        else -> "Save order"
    }
    "SHIPMENT" -> when {
        trading -> opsQaCta("SHIPMENT", distribution)
        else -> "Save shipment"
    }
    "DELIVERY" -> "Save delivery"
    "APPOINTMENT" -> "Save appointment"
    "DELIVERABLE" -> if (marketing) "Add Deliverable" else "Save deliverable"
    "COMPLETE" -> if (marketing) "Mark Complete" else "Mark complete"
    else -> "Save"
    }
}

private fun textLabel(mode: String): String = when (mode) {
    "UPDATE" -> "Update"
    "PRODUCTION" -> "Production note"
    "RESULT" -> "Result note"
    "ORDER" -> "Order"
    "SHIPMENT" -> "Shipment"
    "DELIVERY" -> "Delivery"
    "APPOINTMENT" -> "Appointment"
    "DELIVERABLE" -> "Deliverable"
    "COMPLETE" -> "What was completed"
    else -> "Note"
}

private fun requiredMessage(mode: String): String = when (mode) {
    "SALE", "SERVICE", "PURCHASE", "VENDOR", "SPEND", "PAYMENT", "REIMBURSE", "COLLECTION", "BUDGET", "TARGET", "RESULT", "PRODUCTION" ->
        "Amount must be positive."
    "ISSUE", "UPDATE", "STOCK", "ORDER", "SHIPMENT", "DELIVERY", "APPOINTMENT", "DELIVERABLE", "COMPLETE" ->
        "A description is required."
    "PERSON", "ROLE", "INVITE", "SUPPLIER", "PARTNER" -> "A name is required."
    "RETURN" -> "Choose the source, a positive credit amount, and a reason."
    "HOLD" -> "Choose the record and add a reason for the hold."
    "TRANSFER" -> "Choose the item, both locations, and a positive quantity."
    "REPRINT" -> "Choose the record to reprint."
    else -> "Check the fields and try again."
}

private fun occurredAtValue(date: LocalDate): String? {
    if (date == LocalDate.now()) return null
    return DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX")
        .format(date.atStartOfDay(ZoneId.systemDefault()))
}

/** `September 2026` — the label the month picker returns, matching `TRD-PICKER`. */
internal fun monthPickerLabel(date: LocalDate): String =
    date.format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH))

private fun payCode(label: String): String = when {    label.equals("Received", true) || label.equals("Walk-in", true) -> "RECEIVED"
    label.equals("Paid", true) -> "PAID"
    label.equals("Part paid", true) -> "PART_PAID"
    else -> "PAY_LATER"
}

/** Manufacturing / MTO wire mapping — `internal` so `ManufacturingPayloadTest` asserts the exact body. */
internal fun manufacturingDraft(
    mode: String,
    eventType: String,
    title: String,
    amount: String,
    channel: String,
    party: String,
    purpose: String,
    note: String,
    choice: String,
    occurredAt: String?,
    detail: String,
    link: String,
    itemName: String,
    quantity: String,
    unit: String,
    parentId: String,
    entryMode: String,
    receiptState: String,
    receivedAmount: String,
    quantityReceived: String,
    taxMode: String? = null,
    gstRate: String? = null,
    taxJurisdiction: String? = null,
    quotationStatus: String? = null,
    scrapQuantity: String? = null,
    idempotencyKey: String? = null,
    consumptionLines: List<OperatingConsumptionLineBody>? = null,
    stockDisposition: String? = null,
    /** Typed P1 fields (output unit, rejected / scrap qty, batch, location, quote validity, advance). */
    p1: com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1Fields =
        com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1Fields(),
    /** Selected parent row (order cancel keeps its title; quote status PATCH). */
    parentRow: com.example.momentra.data.api.OperatingActivityDto? = null,
): OperatingCaptureDraft? {
    val mfg = com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1
    val batch = p1.batchNumber.trim().ifBlank { null }
    val batchMaster = p1.batchMasterId?.takeIf { it.isNotBlank() }
    val location = p1.locationMasterId?.takeIf { it.isNotBlank() }
    val productMaster = p1.productMasterId?.takeIf { it.isNotBlank() }
    val validUntil = mfg.validDate(p1.quoteValidUntil)
    fun draft(
        type: String,
        savedTitle: String,
        savedAmount: String?,
        qty: String? = null,
        savedUnit: String? = null,
        parent: String? = null,
        payment: String? = null,
        contract: com.example.momentra.data.api.OperatingContractBody? = null,
        rejected: String? = null,
        item: String? = null,
    ) = OperatingCaptureDraft(
        eventType = type,
        title = savedTitle.ifBlank { title },
        amount = savedAmount,
        note = null,
        channelName = channel.ifBlank { null },
        counterpartyName = party.ifBlank { null },
        paymentStatus = payment,
        occurredAt = occurredAt,
        quantity = qty,
        unit = savedUnit,
        itemName = item,
        parentEventId = parent,
        contract = contract,
        rejectedQuantity = rejected,
        idempotencyKey = idempotencyKey,
    )
    // Item + positive quantity itemizes a sale / purchase (backend reads `lines`, not `itemName`).
    val itemLines = if (itemName.isNotBlank() && (amountBd(quantity) ?: BigDecimal.ZERO) > BigDecimal.ZERO) {
        listOf(
            com.example.momentra.data.api.OperatingLineBody(
                itemName = itemName.trim(),
                quantity = amountPlain(quantity),
                unit = unit.ifBlank { null },
                batchNumber = if (mode == "SALE") batch else null,
                batchMasterId = if (mode == "SALE") batchMaster else null,
            ),
        )
    } else {
        null
    }
    // Output unit is a dedicated typed field (no longer borrowed from `detail`).
    val outputUnit = p1.outputUnit.trim()
    return when (mfg.effectiveMode(mode, p1.action)) {
        "PRODUCTION" -> {
            val output = amountBd(amount)
            if (output == null || output <= BigDecimal.ZERO || outputUnit.isBlank()) return null
            val detailed = entryMode.equals("Detailed batch", true)
            if (detailed && purpose.isBlank()) return null
            draft(
                "PRODUCTION",
                if (detailed) purpose else purpose.ifBlank { title },
                // Output is a quantity, never money: the produced count rides on `quantity` only.
                null,
                qty = amount,
                savedUnit = outputUnit,
                parent = parentId.ifBlank { null },
                contract = com.example.momentra.data.api.OperatingContractBody(
                    entryMode = if (detailed) "ITEMIZED" else "QUICK",
                    acceptedQuantity = if (detailed) quantity.ifBlank { null } else null,
                    productionStatus = if (!detailed) null else
                        com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture.productionStatus(choice) ?: "COMPLETED",
                    scrapQuantity = if (detailed) (mfg.decimal(p1.scrapQuantity) ?: scrapQuantity) else null,
                    consumptionLines = consumptionLines?.takeIf { it.isNotEmpty() },
                    productMasterId = productMaster,
                    locationMasterId = location,
                    batchNumber = batch,
                    batchMasterId = batchMaster,
                ),
                rejected = if (detailed) mfg.decimal(p1.rejectedQuantity) else null,
            )
        }
        "PURCHASE" -> {
            val value = amountBd(amount)
            if (party.isBlank() || value == null || value <= BigDecimal.ZERO) return null
            val receipt = when {
                receiptState.contains("Part", ignoreCase = true) -> "PART_RECEIVED"
                receiptState.contains("later", ignoreCase = true)
                    || receiptState.contains("Await", ignoreCase = true) -> "AWAITING"
                else -> "RECEIVED"
            }
            draft(
                "PURCHASE",
                itemName.ifBlank { purpose.ifBlank { title } },
                amount,
                qty = quantity.ifBlank { null },
                savedUnit = unit.ifBlank { null },
                contract = com.example.momentra.data.api.OperatingContractBody(
                    entryMode = if (itemLines == null) "QUICK" else "ITEMIZED",
                    paymentState = payCode(choice),
                    receiptState = receipt,
                    receivedAmount = if (choice.equals("Part paid", true)) receivedAmount.ifBlank { null } else null,
                    quantityReceived = if (receipt == "PART_RECEIVED") quantityReceived.ifBlank { null } else quantity.ifBlank { null },
                    taxMode = taxMode,
                    gstRate = gstRate,
                    taxJurisdiction = taxJurisdiction,
                ),
                item = itemName.ifBlank { null },
            ).copy(lines = itemLines)
        }
        "SPEND" -> {
            val value = amountBd(amount)
            if (value == null || value <= BigDecimal.ZERO) return null
            if (!choice.equals("Paid", true) && party.isBlank()) return null
            draft("SPEND", purpose.ifBlank { title }, amount, contract = com.example.momentra.data.api.OperatingContractBody(paymentState = payCode(choice), taxMode = taxMode, gstRate = gstRate, taxJurisdiction = taxJurisdiction))
        }
        "SALE" -> {
            val value = amountBd(amount)
            if (value == null || value <= BigDecimal.ZERO) return null
            if (!choice.equals("Received", true) && party.isBlank() && channel.isBlank()) return null
            draft(
                "SALE",
                title,
                amount,
                parent = parentId.ifBlank { null },
                qty = if (itemLines != null) quantity else null,
                savedUnit = if (itemLines != null) unit.ifBlank { null } else null,
                item = if (itemLines != null) itemName.trim() else null,
                contract = com.example.momentra.data.api.OperatingContractBody(
                    entryMode = if (itemLines == null) "QUICK" else "ITEMIZED",
                    paymentState = payCode(choice),
                    receivedAmount = if (choice.equals("Part paid", true)) receivedAmount.ifBlank { null } else null,
                    taxMode = taxMode,
                    gstRate = gstRate,
                    taxJurisdiction = taxJurisdiction,
                    batchNumber = batch,
                    batchMasterId = batchMaster,
                    locationMasterId = location,
                ),
            ).copy(lines = itemLines)
        }
        "ORDER", "CONFIRM", "QUOTE_REVISE" -> {
            if (party.isBlank() || quantity.isBlank()) return null
            if ((mode == "QUOTE_REVISE" || mode == "CONFIRM") && parentId.isBlank()) return null
            val status = quotationStatus?.uppercase()
            // A REJECTED / EXPIRED revise is a status change on the same quote (PATCH in place).
            // Confirming or re-issuing a quote writes a new CUSTOMER_ORDER that supersedes it.
            val statusOnly = mode == "QUOTE_REVISE" && (status == "REJECTED" || status == "EXPIRED")
            val superseding = (mode == "CONFIRM" || mode == "QUOTE_REVISE") && !statusOnly
            // Validity rides on quotes and on confirm / re-issue (a fresh date lifts an expired quote).
            val quoteRow = status != null && !statusOnly
            draft(
                "CUSTOMER_ORDER",
                party,
                amount.ifBlank { null },
                qty = quantity,
                savedUnit = unit.ifBlank { null },
                payment = "NONE",
                parent = if (mode == "ORDER") parentId.ifBlank { null } else null,
                contract = com.example.momentra.data.api.OperatingContractBody(
                    orderStatus = if (statusOnly) null else if (status == null || status == "ACCEPTED") "PLACED" else null,
                    estimatedAmount = amount.ifBlank { null },
                    quotationStatus = quotationStatus,
                    quoteValidUntil = if (quoteRow) validUntil else null,
                    supersedesQuotationId = if (superseding) parentId else null,
                    productMasterId = productMaster,
                ),
            ).copy(
                revisesEventId = if (statusOnly) parentId else null,
                title = if (statusOnly) parentRow?.title?.ifBlank { null } ?: party else party,
            )
        }
        com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1.ACTION_WORK_ORDER -> {
            // Standard work order quick add: an UPDATE that opens a PLANNED job (optional parent order).
            if (purpose.isBlank()) return null
            draft(
                "UPDATE",
                purpose,
                null,
                qty = quantity.ifBlank { null },
                savedUnit = unit.ifBlank { null },
                parent = parentId.ifBlank { null },
                contract = com.example.momentra.data.api.OperatingContractBody(
                    productionStatus = "PLANNED",
                    productMasterId = productMaster,
                    locationMasterId = location,
                ),
            ).copy(note = note.ifBlank { null }, counterpartyName = null)
        }
        com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1.ACTION_CANCEL_ORDER -> {
            // Cancel an open customer order in place; the server refuses (409) while dependents live.
            if (parentId.isBlank()) return null
            draft(
                "CUSTOMER_ORDER",
                parentRow?.title?.ifBlank { null } ?: party.ifBlank { "Customer order" },
                null,
                payment = null,
                contract = com.example.momentra.data.api.OperatingContractBody(orderStatus = "CANCELLED"),
            ).copy(
                revisesEventId = parentId,
                counterpartyName = null,
                channelName = null,
                note = note.ifBlank { purpose.ifBlank { null } },
            )
        }
        "OPEN_JOB" -> {
            if (parentId.isBlank() || purpose.isBlank()) return null
            draft(
                "UPDATE",
                purpose,
                null,
                qty = quantity.ifBlank { null },
                savedUnit = unit.ifBlank { null },
                parent = parentId,
                contract = com.example.momentra.data.api.OperatingContractBody(
                    productionStatus = "PLANNED",
                ),
            ).copy(note = note.ifBlank { "Open production job against confirmed order" })
        }
        "JOB_STATUS" -> {
            if (parentId.isBlank() || purpose.isBlank()) return null
            draft(
                "UPDATE",
                purpose.ifBlank { "Job status · $choice" },
                null,
                parent = parentId,
                contract = com.example.momentra.data.api.OperatingContractBody(
                    productionStatus = com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture
                        .productionStatus(choice) ?: "IN_PROGRESS",
                    updateType = "STATUS",
                ),
            )
        }
        "REWORK" -> {
            val qty = quantity.toBigDecimalOrNull()
            if (qty == null || qty <= BigDecimal.ZERO || purpose.isBlank()) return null
            val disposition = stockDisposition
                ?: com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture.dispositionCode(choice)
                ?: return null
            draft(
                "STOCK",
                purpose.ifBlank { choice.ifBlank { "Disposition" } },
                null,
                qty = quantity,
                savedUnit = unit.ifBlank { "pcs" },
                parent = parentId.ifBlank { null },
                item = link.ifBlank { null },
                contract = com.example.momentra.data.api.OperatingContractBody(
                    stockDisposition = disposition,
                    stockAction = if (disposition == "SCRAP") "REDUCE" else null,
                    stockReason = if (disposition == "SCRAP") "waste" else null,
                    ownership = "OWNED",
                    consumptionLines = consumptionLines?.takeIf { it.isNotEmpty() },
                ),
                rejected = if (disposition == "SCRAP") quantity else null,
            ).copy(
                note = note.ifBlank { "$disposition — dedicated QA-14 disposition, never a sale" },
                counterpartyName = party.ifBlank { null },
            )
        }
        "DELIVERY" -> {
            if (parentId.isBlank()) return null
            val itemized = entryMode.equals("Itemized", true)
            if (itemized && (quantity.toBigDecimalOrNull() ?: BigDecimal.ZERO) <= BigDecimal.ZERO) return null
            draft(
                "DELIVERY",
                "Delivery",
                null,
                qty = if (itemized) quantity else null,
                savedUnit = if (itemized) unit.ifBlank { null } else null,
                parent = parentId,
                contract = com.example.momentra.data.api.OperatingContractBody(
                    entryMode = if (itemized) "ITEMIZED" else "QUICK",
                    deliveryStatus = when (choice) {
                        "Planned" -> "PLANNED"
                        "Dispatched" -> "DISPATCHED"
                        "Accepted" -> "ACCEPTED"
                        "Returned" -> "RETURNED"
                        else -> "DELIVERED"
                    },
                    batchNumber = if (itemized) batch else null,
                    batchMasterId = if (itemized) batchMaster else null,
                    locationMasterId = location,
                ),
            )
        }
        "COLLECTION" -> {
            val value = amountBd(amount)
            if (value == null || value <= BigDecimal.ZERO || party.isBlank()) return null
            if (p1.applyAdvance) {
                // Apply an advance: parent = the advance, allocations = the invoice it settles.
                val advance = p1.advanceId?.takeIf { it.isNotBlank() } ?: return null
                val allocations = mfg.allocations(p1.allocationSaleId, p1.allocationAmount.ifBlank { amount }) ?: return null
                draft(
                    "COLLECTION",
                    "Advance applied",
                    amount,
                    parent = advance,
                    payment = "COLLECTED",
                    contract = com.example.momentra.data.api.OperatingContractBody(
                        advanceApplied = true,
                        allocations = allocations,
                    ),
                )
            } else {
                draft("COLLECTION", "Collection", amount, parent = parentId.ifBlank { null }, payment = "COLLECTED")
            }
        }
        "PAYMENT" -> {
            val value = amountBd(amount)
            if (value == null || value <= BigDecimal.ZERO || parentId.isBlank()) return null
            draft("PAYMENT", "Payment", amount, parent = parentId, payment = "PAID")
        }
        "STOCK" -> {
            if (purpose.isBlank()) return null
            val action = when (choice.lowercase()) {
                "reduce" -> "REDUCE"
                "add" -> "ADD"
                else -> "SET"
            }
            if (action != "SET" && (quantity.toBigDecimalOrNull() ?: BigDecimal.ZERO) <= BigDecimal.ZERO) return null
            draft(
                "STOCK",
                purpose,
                null,
                qty = quantity.ifBlank { "0" },
                savedUnit = unit.ifBlank { null },
                contract = com.example.momentra.data.api.OperatingContractBody(
                    stockAction = action,
                    stockReason = note.ifBlank { "correction" },
                    declaredQuantity = if (action == "SET") quantity.ifBlank { null } else null,
                ),
            )
        }
        "BUDGET" -> {
            val value = amountBd(amount)
            if (value == null || value <= BigDecimal.ZERO || purpose.isBlank()) return null
            draft(if (choice == "Target") "TARGET" else "BUDGET", purpose, amount)
        }
        "UPDATE", "ISSUE" -> {
            if (mode != "ISSUE" && (choice == "Budget" || choice == "Target")) {
                val value = amountBd(amount)
                if (value == null || value <= BigDecimal.ZERO || purpose.isBlank()) return null
                draft(if (choice == "Target") "TARGET" else "BUDGET", purpose, amount)
            } else {
                if (purpose.isBlank()) return null
                val issue = mode == "ISSUE" || choice == "Issue"
                val code = when {
                    issue -> "ISSUE"
                    choice == "Approval" -> "APPROVAL"
                    else -> "UPDATE"
                }
                draft(
                    code,
                    purpose,
                    null,
                    parent = parentId.ifBlank { null },
                    contract = com.example.momentra.data.api.OperatingContractBody(
                        updateType = if (issue) "ISSUE" else null,
                    ),
                )
            }
        }
        else -> null
    }
}

private fun buildDraft(
    mode: String,
    eventType: String,
    title: String,
    amount: String,
    channel: String,
    party: String,
    purpose: String,
    note: String,
    choice: String,
    occurredAt: String?,
    trading: Boolean = false,
    distribution: Boolean = false,
    client: Boolean = false,
    own: Boolean = false,
    detail: String = "",
    standard: Boolean = false,
    job: Boolean = false,
    link: String = "",
    itemName: String = "",
    quantity: String = "",
    unit: String = "",
    unitPrice: String = "",
    parentId: String = "",
    revisesEventId: String? = null,
    masterKind: String = "",
    readiness: List<OperatingPaymentDto> = emptyList(),
    retail: Boolean = false,
    restaurant: Boolean = false,
    service: Boolean = false,
    entryMode: String = "Quick amount",
    receiptState: String = "Received",
    ownership: String = "Owned",
    stockActionLabel: String = "Set current stock",
    stockReasonLabel: String = "Stocktake",
    receivedAmount: String = "",
    productMasterId: String? = null,
    /** Manufacturing P1 typed fields + selected parent row (production / order / collection). */
    mfgFields: com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1Fields =
        com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1Fields(),
    mfgParent: OperatingActivityDto? = null,
    taxModeLabel: String = "Not configured",
    taxAmount: String = "",
    originalCurrency: String = "",
    fxRate: String = "",
    returnDirectionLabel: String = "Customer return",
    goodsOutcomeLabel: String = "To stock",
    returnReason: String = "",
    expenseCategory: String = "",
    lovTrade: Boolean = false,
    quantityReceived: String = "",
    dueAtDay: String? = null,
    orderSideLabel: String = "Sales order",
    movementLabel: String = "Outgoing",
    goodsStatusLabel: String = "Deliver later",
    goodsDueDay: String? = null,
    gstRate: String = "",
    supplyChoice: String = "",
    gstOn: Boolean = false,
    gstApplicable: String = "",
    gstClassification: String = "",
    hsn: String = "",
    masterPurchasePrice: String = "",
    masterPriceIncludes: String = "",
    masterPurchaseIncludes: String = "",
    gstEffectiveFrom: String = "",
    partyGstRegistration: String = "",
    businessState: String = "",
    billingState: String = "",
    deliveryState: String = "",
    partyGstin: String = "",
    reportingMode: String = "INCREMENTAL",
    metricCode: String = "LEADS",
    activityStatus: String = "IN_PROGRESS",
    costBasis: String = "Agency borne",
    overlapDeduped: Boolean = false,
    creativeVersion: String = "1",
    resultSource: String = "",
    idempotencyKey: String = "",
    periodStart: String = "",
    periodEnd: String = "",
    supersedesId: String = "",
    effectiveDay: String = "",
    holdTargetLabel: String = "Order",
    holdLabel: String = "No hold",
    holdReason: String = "",
    linkedMasterId: String? = null,
    transferFromMasterId: String? = null,
    transferFromName: String = "",
    transferToMasterId: String? = null,
    transferToName: String = "",
    existingOrderStatus: String? = null,
    existingShipmentStatus: String? = null,
    consumptionLines: List<OperatingConsumptionLineBody>? = null,
    stockDisposition: String? = null,
    retailStore: Boolean = false,
    tableName: String = "",
    covers: String = "",
    serviceCharge: String = "",
    platformOrderId: String = "",
    packaging: String = "",
    kotId: String = "",
    kotAction: String = "",
    heldLines: List<OperatingKotHeldLineBody>? = null,
    posLane: String = "",
    staffNameArg: String = "",
    staffMasterIdArg: String? = null,
    roomNameArg: String = "",
    roomMasterIdArg: String? = null,
    locationNameArg: String = "",
    advanceAppliedArg: Boolean = false,
    /** Consumer Services: full ISO slot start / end from the date + time + duration pickers. */
    serviceSlotStart: String? = null,
    serviceSlotEnd: String? = null,
    /** Consumer Services: the booking / held slot the capture acts on (version + time ride along). */
    serviceParent: OperatingActivityDto? = null,
    serviceLines: List<com.example.momentra.data.api.OperatingLineBody> = emptyList(),
    /** Consumer Services P1 extras (charge / cancel / refund) and the linked SERVICE master. */
    serviceP1: com.example.momentra.ui.shell.business.service.ConsumerP1FormState? = null,
    serviceMaster: com.example.momentra.data.api.OperatingMasterDto? = null,
    serviceCredit: java.math.BigDecimal? = null,
    serviceRefund: com.example.momentra.ui.shell.business.service.ConsumerP1.RefundInput? = null,
    serviceHasDeposit: Boolean = false,
): OperatingCaptureDraft? {
    if (lovTrade && (mode == "UPDATE" || mode == "ISSUE")) {
        if (purpose.isBlank()) return null
        val isIssue = mode == "ISSUE" || choice.equals("Issue", ignoreCase = true)
        val activityNote = listOfNotNull(
            if (isIssue && choice.isNotBlank() && !choice.equals("Issue", true)) choice.trim() else null,
            note.trim().ifBlank { null },
            itemName.trim().takeIf { it.isNotBlank() }?.let { "Linked: $it" },
        ).joinToString(" · ").ifBlank { null }
        return OperatingCaptureDraft(
            eventType = if (isIssue) "ISSUE" else "UPDATE",
            title = purpose.trim(),
            amount = null,
            note = activityNote,
            channelName = null,
            counterpartyName = if (isIssue) party.trim().ifBlank { null } else null,
            paymentStatus = "NONE",
            occurredAt = occurredAt,
            parentEventId = parentId.trim().ifBlank { null },
            dueAt = if (isIssue) (dueAtDay ?: occurredAt) else null,
        )
    }
    if (mode == "MASTERS") {
        // A linked master is referenced by id; only a new master needs a name.
        val linked = linkedMasterId?.takeIf { it.isNotBlank() }
        if (itemName.isBlank() && linked == null) return null
        val productMaster = masterKind in setOf("PRODUCT", "MATERIAL", "CONSUMABLE")
        val savedUnit = if (lovTrade) OperatingSeedUoms.canonical(unit).ifBlank { null } else unit.ifBlank { null }
        if (productMaster && lovTrade && savedUnit.isNullOrBlank() && linked == null) return null
        val masterNote = listOfNotNull(
            purpose.trim().ifBlank { null },
            detail.trim().takeIf { it.isNotBlank() }?.let { "Category: $it" },
        ).joinToString(" · ").ifBlank { null }
        return OperatingCaptureDraft(
            eventType = "UPDATE",
            title = itemName.ifBlank { "Linked master" }.trim(),
            amount = null,
            note = masterNote,
            channelName = channel.trim().ifBlank { null },
            counterpartyName = null,
            paymentStatus = null,
            occurredAt = occurredAt,
            unit = savedUnit,
            unitPrice = amountPlain(unitPrice).ifBlank { null },
            itemName = itemName.trim().ifBlank { null },
            masterKind = masterKind,
            masterId = linked,
            masterGstApplicable = when (gstApplicable) {
                "Yes" -> "YES"
                "No" -> "NO"
                "Not sure" -> "NOT_SURE"
                else -> null
            },
            masterGstClassification = when (gstClassification) {
                "Taxable" -> "TAXABLE"
                "Exempt" -> "EXEMPT"
                "Nil-rated" -> "NIL"
                "Non-GST" -> "NON_GST"
                else -> null
            },
            masterGstRate = gstRate.filter { it.isDigit() || it == '.' }.ifBlank { null },
            masterPurchasePrice = amountPlain(masterPurchasePrice).ifBlank { null },
            masterSalePriceIncludesGst = priceModeCode(masterPriceIncludes),
            masterPurchasePriceIncludesGst = priceModeCode(masterPurchaseIncludes),
            masterPriceIncludesGst = priceModeCode(masterPriceIncludes),
            masterHsn = hsn.trim().ifBlank { null },
            masterGstEffectiveFrom = gstEffectiveFrom.trim().takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}""")) },
        )
    }
    if (restaurant && mode == "KOT_SEND") {
        return OperatingCaptureDraft(
            eventType = "ORDER",
            title = tableName.trim().takeIf { it.isNotBlank() }?.let { "KOT Table $it" } ?: "KOT Send",
            amount = null,
            note = null,
            channelName = channel.trim().ifBlank { null },
            counterpartyName = null,
            paymentStatus = "NONE",
            occurredAt = occurredAt,
            contract = com.example.momentra.data.api.OperatingContractBody(
                kotAction = "SEND",
                kotId = kotId.trim().ifBlank { null },
                tableName = tableName.trim().ifBlank { null },
                tableNumber = tableName.trim().ifBlank { null },
                covers = covers.trim().ifBlank { null },
                heldLines = heldLines?.takeIf { it.isNotEmpty() },
                orderStatus = "PLACED",
            ),
            idempotencyKey = idempotencyKey.ifBlank { null },
        )
    }
    if (restaurant && mode == "KOT_FIRE") {
        if (parentId.isBlank() && kotId.isBlank()) return null
        return OperatingCaptureDraft(
            eventType = "UPDATE",
            title = "KOT Fire",
            amount = null,
            note = null,
            channelName = channel.trim().ifBlank { null },
            counterpartyName = null,
            paymentStatus = "NONE",
            occurredAt = occurredAt,
            parentEventId = parentId.trim().ifBlank { null },
            contract = com.example.momentra.data.api.OperatingContractBody(
                kotAction = "FIRE",
                kotId = kotId.trim().ifBlank { null },
                heldLines = heldLines?.takeIf { it.isNotEmpty() },
            ),
            idempotencyKey = idempotencyKey.ifBlank { null },
        )
    }
    // Consumer Services (BrightCare): Charge, Booking and Status post the ConsumerCapture payloads —
    // full ISO slot times, status as a PATCH with `appointmentAction`, and `expectedVersion` on edits.
    if (service && mode == "RETURN") {
        return serviceRefund?.let { com.example.momentra.ui.shell.business.service.ConsumerP1.refundDraft(it) }
    }
    if (service && mode in setOf("SERVICE", "APPOINTMENT", "STATUS")) {
        val svc = com.example.momentra.ui.shell.business.service.ConsumerCapture
        val revising = revisesEventId?.trim()?.ifBlank { null }
        val revisingVersion = serviceParent?.takeIf { it.id == revising }?.version
        return when (mode) {
            "SERVICE" -> {
                val typed = amountBd(amount)?.takeIf { it > BigDecimal.ZERO }
                val computed = quantity.toBigDecimalOrNull()?.multiply(amountBd(unitPrice) ?: BigDecimal.ZERO)
                    ?.takeIf { it > BigDecimal.ZERO }
                val chargeAmount = (typed ?: computed)?.setScale(2, RoundingMode.HALF_UP)?.toPlainString()
                val pendingLine = itemName.trim().takeIf { it.isNotBlank() && svc.isItemized(entryMode) }?.let {
                    com.example.momentra.data.api.OperatingLineBody(
                        itemName = it,
                        quantity = amountPlain(quantity).ifBlank { "1" },
                        unit = unit.ifBlank { null },
                        unitPrice = amountPlain(unitPrice).ifBlank { null },
                    )
                }
                svc.chargeDraft(
                    com.example.momentra.ui.shell.business.service.ConsumerCapture.ChargeInput(
                        entryMode = entryMode,
                        amount = chargeAmount,
                        lines = serviceLines + listOfNotNull(pendingLine),
                        paymentState = choice.ifBlank { activityStatus },
                        counterpartyName = party,
                        parentEventId = parentId.ifBlank { null },
                        advanceApplied = advanceAppliedArg,
                        idempotencyKey = idempotencyKey.ifBlank { null },
                        title = itemName.trim().ifBlank { purpose.trim() }.ifBlank { title },
                        channelName = channel,
                        receivedAmount = amountPlain(receivedAmount).ifBlank { null },
                        occurredAt = occurredAt,
                        note = note,
                        itemName = itemName.trim().ifBlank { null },
                        quantity = quantity.ifBlank { null },
                        unit = unit.ifBlank { null },
                        unitPrice = amountPlain(unitPrice).ifBlank { null },
                        staffName = staffNameArg.ifBlank { detail },
                        staffMasterId = staffMasterIdArg,
                        roomName = roomNameArg,
                        roomMasterId = roomMasterIdArg,
                        locationName = locationNameArg.ifBlank { channel },
                        dueAt = dueAtDay?.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}.*""")) },
                        masterId = productMasterId,
                        revisesEventId = revising,
                        expectedVersion = revisingVersion,
                        p1 = serviceP1?.chargeExtras(serviceMaster?.id),
                        serviceMasterId = serviceMaster?.id,
                        sacCode = serviceMaster?.let { com.example.momentra.ui.shell.business.service.ConsumerP1.sacForService(listOf(it), it.id, it.name) },
                        creditBalance = serviceCredit,
                    ),
                )
            }
            "APPOINTMENT" -> svc.bookingDraft(
                com.example.momentra.ui.shell.business.service.ConsumerCapture.BookingInput(
                    counterpartyName = party,
                    staffName = staffNameArg.ifBlank { detail },
                    staffMasterId = staffMasterIdArg,
                    roomName = roomNameArg,
                    roomMasterId = roomMasterIdArg,
                    locationName = locationNameArg.ifBlank { channel },
                    estimatedAmount = amountPlain(amount).ifBlank { null },
                    idempotencyKey = idempotencyKey.ifBlank { null },
                    occurredAt = serviceSlotStart,
                    endsAt = serviceSlotEnd,
                    title = purpose.trim().ifBlank { itemName.trim() }.take(80).ifBlank { null },
                    note = note.trim().ifBlank { null },
                    revisesEventId = revising,
                    expectedVersion = revisingVersion,
                ),
            )
            else -> svc.statusDraft(
                com.example.momentra.ui.shell.business.service.ConsumerCapture.StatusInput(
                    action = choice,
                    bookingId = parentId.ifBlank { revising.orEmpty() }.ifBlank { null },
                    booking = serviceParent,
                    occurredAt = serviceSlotStart,
                    endsAt = serviceSlotEnd,
                    note = note.trim().ifBlank { null },
                    idempotencyKey = idempotencyKey.ifBlank { null },
                    cancel = serviceP1?.cancelExtras(),
                    hasDeposit = serviceHasDeposit,
                ),
            )
        }
    }
    if (mode == "HOLD" || (retailStore && mode == "SALE" && (RetailCapture.isHoldRecall(entryMode) || choice.equals("Charge", true) || choice.equals("Void", true)) && parentId.isNotBlank())) {
        if (service) {
            return com.example.momentra.ui.shell.business.service.ConsumerCapture.holdDraft(
                com.example.momentra.ui.shell.business.service.ConsumerCapture.HoldInput(
                    action = choice.ifBlank { "HOLD" },
                    counterpartyName = party,
                    parentEventId = parentId.ifBlank { null },
                    revisesEventId = parentId.ifBlank { null },
                    staffName = staffNameArg.ifBlank { detail },
                    staffMasterId = staffMasterIdArg,
                    roomName = roomNameArg,
                    roomMasterId = roomMasterIdArg,
                    locationName = locationNameArg.ifBlank { channel },
                    idempotencyKey = idempotencyKey.ifBlank { null },
                    occurredAt = serviceSlotStart,
                    endsAt = serviceSlotEnd,
                    parent = serviceParent,
                    title = purpose.trim().ifBlank { itemName.trim() }.ifBlank { null },
                ),
            )
        }
        if (retailStore) {
            val action = when {
                choice.equals("Void", true) -> "VOID"
                choice.equals("Charge", true) || (RetailCapture.isHoldRecall(entryMode) && parentId.isNotBlank() && !choice.equals("Park", true)) -> "CHARGE"
                else -> "PARK"
            }
            if (action == "VOID") {
                if (parentId.isBlank()) return null
                return OperatingCaptureDraft(
                    eventType = "SALE",
                    title = title.ifBlank { "Void parked bill" },
                    amount = null,
                    note = null,
                    channelName = null,
                    counterpartyName = null,
                    paymentStatus = "NONE",
                    occurredAt = occurredAt,
                    revisesEventId = parentId,
                    contract = RetailCapture.voidContract(),
                    idempotencyKey = idempotencyKey.ifBlank { null },
                )
            }
            if (action == "CHARGE") {
                if (parentId.isBlank()) return null
                val pay = when {
                    activityStatus in setOf("RECEIVED", "PART_PAID", "PAY_LATER", "PAID") -> activityStatus
                    choice.equals("Received", true) -> "RECEIVED"
                    choice.equals("Part paid", true) -> "PART_PAID"
                    choice.equals("Pay later", true) -> "PAY_LATER"
                    else -> "RECEIVED"
                }
                return OperatingCaptureDraft(
                    eventType = "SALE",
                    title = title.ifBlank { "Charge parked bill" },
                    amount = amount.ifBlank { null },
                    note = null,
                    channelName = channel.trim().ifBlank { null },
                    counterpartyName = party.trim().ifBlank { null },
                    paymentStatus = null,
                    occurredAt = occurredAt,
                    revisesEventId = parentId,
                    contract = RetailCapture.chargeContract(entryMode, pay, channel),
                    idempotencyKey = idempotencyKey.ifBlank { null },
                )
            }
            return OperatingCaptureDraft(
                eventType = "HOLD",
                title = title.ifBlank { "Parked bill" },
                amount = amount.ifBlank { null },
                note = null,
                channelName = channel.trim().ifBlank { null },
                counterpartyName = party.trim().ifBlank { null },
                paymentStatus = "NONE",
                occurredAt = occurredAt,
                contract = RetailCapture.parkContract(entryMode),
                idempotencyKey = idempotencyKey.ifBlank { null },
            )
        }
        if (standard || job) {
            if (parentId.isBlank()) return null
            val status = com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture.holdStatus(choice)
            return OperatingCaptureDraft(
                eventType = "HOLD",
                title = title,
                amount = null,
                note = holdReason.trim().ifBlank { null },
                channelName = null,
                counterpartyName = null,
                paymentStatus = null,
                occurredAt = occurredAt,
                parentEventId = parentId,
                contract = com.example.momentra.data.api.OperatingContractBody(
                    holdStatus = status,
                    holdReason = holdReason.trim().takeIf { it.isNotBlank() }?.take(200),
                    productionStatus = if (status == "HELD") "ON_HOLD" else null,
                ),
                idempotencyKey = idempotencyKey.ifBlank { null },
            )
        }
        // `TRD-QA-HOLD`: a hold revises the open record, it never creates a new one.
        if (parentId.isBlank() || holdReason.isBlank()) return null
        val target = if (holdTargetLabel == "Dispatch") "SHIPMENT" else "ORDER"
        val held = choice != "No hold"
        return OperatingCaptureDraft(
            eventType = target,
            title = title,
            amount = null,
            note = holdReason.trim(),
            channelName = null,
            counterpartyName = null,
            paymentStatus = null,
            occurredAt = occurredAt,
            parentEventId = parentId,
            revisesEventId = parentId,
            contract = com.example.momentra.data.api.OperatingContractBody(
                holdStatus = if (held) "HELD" else "RELEASED",
                holdReason = if (held) holdReason.trim().take(200) else null,
                orderStatus = if (target == "ORDER") existingOrderStatus else null,
                shipmentStatus = if (target == "SHIPMENT") existingShipmentStatus else null,
            ),
        )
    }
    if (mode == "TRANSFER") {
        if (service) {
            return com.example.momentra.ui.shell.business.service.ConsumerCapture.transferDraft(
                com.example.momentra.ui.shell.business.service.ConsumerCapture.TransferInput(
                    parentEventId = parentId.ifBlank { null },
                    parent = null,
                    staffName = staffNameArg.ifBlank { detail },
                    staffMasterId = staffMasterIdArg,
                    roomName = roomNameArg,
                    roomMasterId = roomMasterIdArg,
                    idempotencyKey = idempotencyKey.ifBlank { null },
                ),
            )
        }
        // `TRD-QA-TRANSFER`: one quantity leaves one location and enters another.
        val qty = quantity.toBigDecimalOrNull()?.takeIf { it > BigDecimal.ZERO } ?: return null
        if (retailStore) {
            if (transferFromName.isBlank() || transferToName.isBlank()) return null
            if (transferFromName == transferToName) return null
            return OperatingCaptureDraft(
                eventType = "TRANSFER",
                title = purpose.trim().ifBlank { itemName.trim() }.ifBlank { "Stock transfer" },
                amount = null,
                note = null,
                channelName = null,
                counterpartyName = null,
                paymentStatus = "NONE",
                occurredAt = occurredAt,
                quantity = qty.setScale(2, java.math.RoundingMode.HALF_UP).toPlainString(),
                unit = OperatingSeedUoms.canonical(unit).ifBlank { null },
                itemName = (itemName.ifBlank { purpose }).trim().ifBlank { null },
                contract = RetailCapture.transferContract(
                    transferFromName,
                    transferToName,
                    transferFromMasterId,
                    transferToMasterId,
                ),
                idempotencyKey = idempotencyKey.ifBlank { null },
            )
        }
        if (purpose.isBlank() || transferToName.isBlank()) return null
        if (transferFromName.isNotBlank() && transferFromName == transferToName) return null
        // The contract accepts these reasons only, in this case. Anything else is a 400,
        // so an unmapped label falls back to the transfer itself.
        val reason = OperatingStockReasons.contractCode(stockReasonLabel) ?: "TRANSFER"
        return OperatingCaptureDraft(
            eventType = "STOCK",
            title = purpose.trim(),
            amount = null,
            note = null,
            channelName = null,
            counterpartyName = null,
            paymentStatus = "NONE",
            occurredAt = occurredAt,
            quantity = qty.setScale(2, RoundingMode.HALF_UP).toPlainString(),
            unit = OperatingSeedUoms.canonical(unit).ifBlank { null },
            itemName = purpose.trim(),
            contract = com.example.momentra.data.api.OperatingContractBody(
                stockAction = "TRANSFER",
                stockReason = reason,
                ownership = if (ownership.equals("Consignment", true)) "CONSIGNMENT" else "OWNED",
                transferFromMasterId = transferFromMasterId,
                transferFromName = transferFromName.takeIf { it.isNotBlank() },
                transferToMasterId = transferToMasterId,
                transferToName = transferToName.trim(),
            ),
        )
    }
    val marketing = client || own
    val production = standard || job
    if (production && mode in setOf(
            "PRODUCTION", "PURCHASE", "SPEND", "SALE", "ORDER", "DELIVERY", "PAYMENT", "COLLECTION",
            "STOCK", "BUDGET", "UPDATE", "ISSUE", "CONFIRM", "QUOTE_REVISE", "OPEN_JOB", "JOB_STATUS", "REWORK",
        )
    ) {
        val postedTax = if (gstOn && mode in setOf("SALE", "PURCHASE", "SPEND")) when (taxModeLabel.lowercase()) {
            "inclusive" -> "INCLUSIVE"
            "exclusive" -> "EXCLUSIVE"
            else -> null
        } else null
        val quote = if (job && mode in setOf("ORDER", "CONFIRM", "QUOTE_REVISE")) when {
            mode == "CONFIRM" -> "ACCEPTED"
            goodsStatusLabel == "Draft" -> "DRAFT"
            goodsStatusLabel == "Sent" -> "SENT"
            goodsStatusLabel == "Rejected" -> "REJECTED"
            goodsStatusLabel == "Expired" -> "EXPIRED"
            goodsStatusLabel == "Accepted" -> "ACCEPTED"
            else -> "ACCEPTED"
        } else null
        return manufacturingDraft(
            mode, eventType, title, amount, channel, party, purpose, note, choice, occurredAt,
            detail, link, itemName, quantity, unit, parentId, entryMode, receiptState, receivedAmount, quantityReceived,
            taxMode = postedTax,
            gstRate = if (postedTax != null) gstRate.filter { it.isDigit() || it == '.' }.ifBlank { null } else null,
            taxJurisdiction = if (postedTax != null && (supplyChoice == "INTRA" || supplyChoice == "INTER")) supplyChoice else null,
            quotationStatus = quote,
            idempotencyKey = idempotencyKey.ifBlank { null },
            consumptionLines = consumptionLines,
            stockDisposition = stockDisposition,
            p1 = mfgFields.copy(productMasterId = mfgFields.productMasterId ?: productMasterId?.takeIf { it.isNotBlank() }),
            parentRow = mfgParent,
        )
    }
    val statusOnlyProgress = marketing && eventType == "PROGRESS" && amount.isBlank()
    val needsAmount = mode in setOf("SALE", "SERVICE", "PURCHASE", "VENDOR", "SPEND", "PAYMENT", "REIMBURSE", "COLLECTION", "BUDGET", "TARGET", "RESULT", "PRODUCTION", "RETURN") && !statusOnlyProgress
    val computed = quantity.toBigDecimalOrNull()?.multiply(amountBd(unitPrice) ?: BigDecimal.ZERO)
    val typedAmount = amountBd(amount)?.takeIf { it > BigDecimal.ZERO }
    val resolvedAmount = typedAmount?.setScale(2, RoundingMode.HALF_UP)?.toPlainString()
        ?: computed?.takeIf { it > BigDecimal.ZERO }?.setScale(2, RoundingMode.HALF_UP)?.toPlainString()
        ?: ""
    val plainUnitPrice = amountPlain(unitPrice).ifBlank { null }
    val value = resolvedAmount.toBigDecimalOrNull()
    if (needsAmount && (value == null || value <= BigDecimal.ZERO)) return null
    val contractStock = (retail || lovTrade) && mode == "STOCK"
    val governedTrade = lovTrade && mode in setOf("SALE", "PURCHASE", "SPEND", "STOCK", "ORDER", "COLLECTION", "PAYMENT", "SHIPMENT", "DELIVERY", "RETURN", "UPDATE", "ISSUE")
    val needsText = mode in setOf("UPDATE", "ISSUE", "STOCK", "ORDER", "SHIPMENT", "DELIVERY", "APPOINTMENT", "STATUS", "DELIVERABLE", "COMPLETE")
    if (needsText && !(production && mode == "ORDER") && !contractStock && !governedTrade && purpose.isBlank() && note.isBlank()) return null
    // Contract STOCK has no note field — item + quantity are enough (iOS retailDraft parity).
    if (contractStock && (purpose.isBlank() || quantity.isBlank())) return null
    if (lovTrade && mode == "SALE" && !saleSettled(choice) && party.isBlank()) return null
    if (lovTrade && mode == "ORDER" && party.isBlank() && channel.isBlank()) return null
    if (lovTrade && mode == "SHIPMENT" && (parentId.isBlank() || quantity.isBlank())) return null
    if (lovTrade && mode in setOf("UPDATE", "ISSUE") && purpose.isBlank()) return null
    if (marketing && mode == "RESULT" && eventType != "PROGRESS" && purpose.isBlank()) return null
    if (marketing && eventType == "PROGRESS" && parentId.isBlank()) return null
    if (marketing && mode == "VENDOR" && party.isBlank()) return null
    if (client && mode == "COLLECTION" && (party.isBlank() || purpose.isBlank())) return null
    if (own && mode == "COLLECTION" && purpose.isBlank()) return null
    if (client && mode == "TARGET" && (purpose.isBlank() || note.isBlank())) return null
    if (own && mode == "TARGET" && purpose.isBlank()) return null
    if (marketing && mode == "BUDGET" && purpose.isBlank()) return null
    if (marketing && mode == "DELIVERABLE" && (purpose.isBlank() || party.isBlank())) return null
    if (marketing && mode == "COMPLETE" && (purpose.isBlank() || note.isBlank())) return null
    if (marketing && mode == "PAYMENT" && (party.isBlank() || purpose.isBlank())) return null
    if (marketing && mode == "ISSUE" && (purpose.isBlank() || party.isBlank())) return null
    if (production && mode == "PRODUCTION" && (detail.isBlank() || purpose.isBlank())) return null
    if (production && mode == "SALE" && channel.isBlank() && party.isBlank()) return null
    if (production && mode == "PURCHASE" && party.isBlank()) return null
    if (production && mode == "ORDER" && (party.isBlank() || value == null || value <= BigDecimal.ZERO)) return null
    if (production && mode == "DELIVERY" && (purpose.isBlank() || note.isBlank() || (job && party.isBlank()))) return null
    if (production && mode == "DELIVERY" && amount.isNotBlank() && (value == null || value <= BigDecimal.ZERO)) return null
    if (production && mode == "STOCK" && (purpose.isBlank() || note.isBlank())) return null
    if (production && mode == "BUDGET" && purpose.isBlank()) return null
    if (production && mode == "ISSUE" && (purpose.isBlank() || party.isBlank())) return null
    if (mode in setOf("PERSON", "ROLE", "INVITE", "SUPPLIER", "PARTNER") && party.isBlank()) return null
    val open = readiness.filter { row ->
        if (mode == "COLLECTION") row.relevance == "RECEIVABLE" else row.relevance == "PAYABLE" || row.relevance == "REIMBURSEMENT"
    }
    if (mode == "RETURN" && (parentId.isBlank() || returnReason.isBlank())) return null
    if (mode in setOf("PAYMENT", "REIMBURSE", "COLLECTION") && open.isNotEmpty() && parentId.isBlank() && !(client && mode == "COLLECTION" && choice == "Create Receivable")) return null
    if (lovTrade && mode in setOf("PAYMENT", "COLLECTION")) {
        val cap = readiness.firstOrNull { it.id == parentId }?.amount?.toBigDecimalOrNull()
        if (value == null || value <= BigDecimal.ZERO || (cap != null && value > cap)) return null
    }
    if (lovTrade && mode == "BUDGET" && (purpose.isBlank() || value == null || value <= BigDecimal.ZERO)) return null
    val lineItemName = if (mode == "RETURN" && !entryMode.equals("Itemized", ignoreCase = true)) "" else itemName
    val savedTitle = when (mode) {
        "PERSON", "ROLE", "INVITE", "SUPPLIER", "PARTNER" -> party.trim()
        "UPDATE", "ISSUE", "ORDER", "SHIPMENT", "DELIVERY", "APPOINTMENT", "STATUS", "DELIVERABLE", "COMPLETE" ->
            when {
                production && mode == "ORDER" -> party.trim()
                lovTrade && mode == "ORDER" -> itemName.trim().ifBlank { party.trim() }.ifBlank { title }
                lovTrade && mode in setOf("UPDATE", "ISSUE", "SHIPMENT") -> purpose.trim().ifBlank { title }
                mode == "STATUS" -> purpose.trim().ifBlank { title }
                else -> purpose.trim().take(80)
            }
        "STOCK" -> purpose.trim().ifBlank { title }
        "PURCHASE", "VENDOR", "SPEND" -> itemName.trim().ifBlank { purpose.trim() }.ifBlank { title }
        "SALE", "SERVICE" -> itemName.trim().ifBlank { title }
        "RETURN" -> lineItemName.trim().ifBlank { title }
        else -> title
    }
    val payment = when (mode) {
        "SALE", "SERVICE" -> when {
            production && choice == "Paid" -> "COLLECTED"
            production -> "PENDING"
            saleSettled(choice) -> "COLLECTED"
            else -> "PENDING"
        }
        "PURCHASE", "VENDOR" -> if (choice == "Paid") "PAID" else "PENDING"
        "SPEND" -> if (marketing) if (choice == "Paid") "PAID" else "PENDING" else null
        "PAYMENT", "REIMBURSE" -> "PAID"
        "COLLECTION" -> if (client && choice == "Create Receivable") "PENDING" else "COLLECTED"
        else -> null
    }
    val marketingNote = if (marketing) {
        when (mode) {
            "RESULT" -> listOf(purpose, choice, note)
            "COLLECTION" -> listOf(choice, purpose, note)
            "TARGET" -> if (client) listOf(purpose, choice, note) else listOf(choice, purpose)
            "DELIVERABLE" -> listOf(choice, detail, note)
            "COMPLETE" -> listOf(choice, note)
            "PAYMENT" -> listOf(purpose, detail)
            "UPDATE" -> listOf(note)
            "SPEND", "VENDOR" -> listOf(note, choice)
            "BUDGET" -> listOf(purpose)
            "PARTNER" -> if (client) listOf(purpose, choice) else listOf(purpose)
            else -> null
        }?.filter { it.isNotBlank() }?.joinToString(" · ")?.ifBlank { null }
    } else {
        null
    }
    val productionNote = if (production) {
        when (mode) {
            "PRODUCTION" -> listOf(detail, purpose, link, party, note)
            "SALE" -> listOf(detail, note)
            "SPEND" -> listOf(note, choice, detail)
            "ORDER" -> listOf(choice, purpose, note)
            "DELIVERY" -> listOf(choice, note, if (job) party else "", link)
            "STOCK" -> listOf(choice, note)
            "BUDGET" -> listOf(choice, purpose)
            "PARTNER" -> listOf(purpose, note)
            "UPDATE" -> listOf(note)
            else -> null
        }?.filter { it.isNotBlank() }?.joinToString(" · ")?.ifBlank { null }
    } else {
        null
    }
    val savedNote = marketingNote ?: productionNote ?: listOfNotNull(
        purpose.takeIf { it.isNotBlank() && mode !in setOf("PURCHASE", "VENDOR", "SPEND", "UPDATE", "ISSUE") },
        note.takeIf { it.isNotBlank() },
        choice.takeIf { it.isNotBlank() && mode in setOf("ISSUE", "STOCK", "ORDER", "SHIPMENT", "APPOINTMENT", "SPEND", "PERSON", "ROLE", "INVITE", "SUPPLIER", "PARTNER") },
    ).joinToString(" · ").ifBlank { null }
    val spendNorm = if (lovTrade && mode == "SPEND") {
        TradingQuickAddPolicy.normalizeExpensePayload(
            choice,
            party,
            receivedAmount,
            dueAtDay ?: link.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}.*""")) },
        )
    } else null
    val retailContract = if (retail || restaurant || service || trading || distribution) {
        val itemized = entryMode.contains("Itemised", ignoreCase = true) ||
            entryMode.equals("Itemized", ignoreCase = true) ||
            (itemName.isNotBlank() && quantity.isNotBlank() && unitPrice.isNotBlank())
        val salePay = when {
            choice.equals("Received", ignoreCase = true) ||
                choice.equals("Walk-in", ignoreCase = true) ||
                choice.equals("Paid", ignoreCase = true) ||
                choice.equals("Fully Paid", ignoreCase = true) ||
                choice.equals("Collect now", ignoreCase = true) -> "RECEIVED"
            choice.equals("Part paid", ignoreCase = true) ||
                choice.equals("Partially Paid", ignoreCase = true) ||
                choice.equals("Part collect", ignoreCase = true) -> "PART_PAID"
            choice.equals("Pay later", ignoreCase = true) ||
                choice.equals("Pay Later", ignoreCase = true) ||
                choice.equals("Named credit", ignoreCase = true) ||
                choice.equals("Pending", ignoreCase = true) -> "PAY_LATER"
            else -> "PAY_LATER"
        }
        val purchasePay = when {
            choice.equals("Paid", ignoreCase = true) -> "PAID"
            choice.equals("Part paid", ignoreCase = true) -> "PART_PAID"
            else -> "PAY_LATER"
        }
        val stockActionCode = when {
            stockActionLabel.contains("transfer", ignoreCase = true) -> "TRANSFER"
            stockActionLabel.contains("add", ignoreCase = true) -> "ADD"
            stockActionLabel.contains("reduce", ignoreCase = true) -> "REDUCE"
            stockActionLabel.contains("set", ignoreCase = true) -> "SET"
            mode == "STOCK" -> "SET"
            else -> null
        }
        val stockReasonCode = OperatingStockReasons.reasonCode(stockReasonLabel)
            ?: if (mode == "STOCK") "stocktake" else null
        val orderStatus = when {
            mode != "ORDER" && mode != "PURCHASE_ORDER" -> null
            choice.equals("Confirmed", ignoreCase = true) -> "CONFIRMED"
            choice.equals("Preparing", ignoreCase = true) || choice.equals("Scheduled", ignoreCase = true) -> "PREPARING"
            choice.equals("Ready", ignoreCase = true) -> "READY"
            choice.equals("Completed", ignoreCase = true) || choice.equals("Fulfilled", ignoreCase = true) -> "COMPLETED"
            choice.equals("Cancelled", ignoreCase = true) -> "CANCELLED"
            choice.equals("Draft", ignoreCase = true) -> "DRAFT"
            choice.contains("Open", ignoreCase = true) -> "PLACED"
            else -> "PLACED"
        }
        val shipmentStatus = when {
            mode !in setOf("SHIPMENT", "DELIVERY") -> null
            choice.contains("deliver", ignoreCase = true) -> "DELIVERED"
            choice.contains("cancel", ignoreCase = true) -> "CANCELLED"
            choice.contains("placed", ignoreCase = true) -> "PLACED"
            else -> "IN_TRANSIT"
        }
        val ownershipCode = when {
            mode !in setOf("PURCHASE", "STOCK") || !(trading || distribution) -> null
            ownership.equals("Consignment", ignoreCase = true) -> "CONSIGNMENT"
            else -> "OWNED"
        }
        val purchaseItemizedEntry = entryMode.contains("Item", ignoreCase = true)
        val purchaseNorm = if (lovTrade && mode == "PURCHASE") {
            TradingQuickAddPolicy.normalizePurchasePayload(
                itemized = purchaseItemizedEntry,
                paymentLabelOrWire = choice,
                receiptLabelOrWire = receiptState,
                receivedAmount = receivedAmount,
                quantityReceived = quantityReceived,
                promisedAt = goodsDueDay,
            )
        } else {
            null
        }
        val purchasePayWire = purchaseNorm?.paymentState ?: purchasePay
        val receiptCode = when {
            mode != "PURCHASE" -> null
            purchaseNorm != null -> purchaseNorm.receiptState
            entryMode.equals("Quick amount", ignoreCase = true) && itemName.isBlank() -> "AWAITING"
            !purchaseItemizedEntry && entryMode.contains("Quick", ignoreCase = true) -> "AWAITING"
            receiptState.equals("Part received", ignoreCase = true) || receiptState.equals("Partially received", ignoreCase = true) -> "PART_RECEIVED"
            receiptState.equals("Awaiting receipt", ignoreCase = true) || receiptState.equals("Receive later", ignoreCase = true) -> "AWAITING"
            else -> "RECEIVED"
        }
        val appointmentAction = when (choice.lowercase()) {
            "reschedule", "rescheduled" -> "RESCHEDULE"
            "cancel", "cancelled", "canceled" -> "CANCEL"
            "no-show", "no show" -> "NO_SHOW"
            "start", "in progress" -> "START"
            "complete", "completed" -> "COMPLETE"
            "confirm", "confirmed" -> "CONFIRM"
            "release", "released" -> "RELEASE"
            else -> null
        }
        val allocations = if (mode in setOf("COLLECTION", "PAYMENT", "REIMBURSE") && parentId.isNotBlank() && resolvedAmount.isNotBlank()) {
            listOf(com.example.momentra.data.api.OperatingAllocationBody(parentId, resolvedAmount))
        } else null
        val promised = link.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}.*""")) }
        val paidOrReceived = when {
            mode in setOf("SALE", "SERVICE") && salePay == "PART_PAID" -> receivedAmount.ifBlank { null }
            mode in setOf("SALE", "SERVICE") && salePay == "RECEIVED" -> resolvedAmount.ifBlank { null }
            mode == "PURCHASE" && purchasePayWire == "PART_PAID" -> (purchaseNorm?.receivedAmount ?: receivedAmount.ifBlank { null })
            mode == "PURCHASE" && purchasePayWire == "PAID" -> resolvedAmount.ifBlank { null }
            mode == "SPEND" && purchasePay == "PART_PAID" ->
                (spendNorm?.receivedAmount ?: receivedAmount.ifBlank { null })
            mode == "SPEND" && purchasePay == "PAID" -> resolvedAmount.ifBlank { null }
            else -> null
        }
        val taxApplies = lovTrade && mode in setOf("SALE", "PURCHASE")
        val fxApplies = taxApplies && originalCurrency.isNotBlank()
        val taxCode = when (taxModeLabel.lowercase()) {
            "inclusive" -> "INCLUSIVE"
            "exclusive" -> "EXCLUSIVE"
            else -> "NOT_CONFIGURED"
        }
        com.example.momentra.data.api.OperatingContractBody(
            entryMode = if (mode in setOf("SALE", "SERVICE")) if (itemized) "ITEMIZED" else "QUICK" else if (mode == "PURCHASE") if (itemized) "ITEMIZED" else "QUICK" else null,
            paymentState = when (mode) {
                "SALE", "SERVICE" -> salePay
                "PURCHASE" -> purchasePayWire
                "SPEND" -> spendNorm?.paymentState ?: purchasePay
                else -> null
            },
            receiptState = receiptCode,
            receivedAmount = paidOrReceived,
            quantityReceived = when {
                mode == "PURCHASE" && receiptCode == "PART_RECEIVED" ->
                    (purchaseNorm?.quantityReceived ?: quantityReceived.ifBlank { null })
                // QA-04 — quantity delivered now on partially delivered itemised sale.
                lovTrade && mode in setOf("SALE", "SERVICE") && goodsStatusLabel.contains("Partial", ignoreCase = true) ->
                    quantityReceived.ifBlank { null }
                else -> null
            },
            stockAction = stockActionCode,
            stockReason = stockReasonCode,
            appointmentAction = appointmentAction,
            orderStatus = if (lovTrade && mode in setOf("ORDER", "PURCHASE_ORDER") && orderSideLabel.startsWith("Quotation")) null else orderStatus,
            staffName = if (mode in setOf("APPOINTMENT", "STATUS", "HOLD", "TRANSFER") || (service && mode == "SERVICE")) staffNameArg.ifBlank { detail.ifBlank { null } } else if (mode == "APPOINTMENT" || mode == "STATUS") detail.ifBlank { null } else null,
            staffMasterId = if (service) staffMasterIdArg?.trim()?.ifBlank { null } else null,
            roomName = if (service) roomNameArg.trim().ifBlank { null } else null,
            roomMasterId = if (service) roomMasterIdArg?.trim()?.ifBlank { null } else null,
            locationName = if (service) locationNameArg.trim().ifBlank { channel.trim().ifBlank { null } } else null,
            advanceApplied = if (service && mode == "SERVICE" && advanceAppliedArg) true else null,
            estimatedAmount = if (mode in setOf("ORDER", "APPOINTMENT")) resolvedAmount.ifBlank { null } else null,
            allocations = allocations,
            ownership = ownershipCode,
            shipmentStatus = shipmentStatus,
            promisedAt = when {
                purchaseNorm?.promisedAt != null -> purchaseNorm.promisedAt
                lovTrade && (
                    (mode in setOf("SALE", "SERVICE") && !goodsStatusLabel.contains("Fully", ignoreCase = true)) ||
                        (mode == "PURCHASE" && receiptState != "Fully received" && receiptState != "Received")
                    ) -> goodsDueDay
                mode in setOf("ORDER", "SHIPMENT", "DELIVERY") -> promised
                else -> null
            },
            declaredQuantity = if (mode == "STOCK" && stockActionCode == "SET") quantity.ifBlank { null } else null,
            expenseCategory = if (lovTrade && mode == "SPEND") expenseCategory.trim().ifBlank { null } else null,
            taxMode = if (taxApplies) taxCode else null,
            taxAmount = if (taxApplies && taxCode != "NOT_CONFIGURED" && !gstOn) amountPlain(taxAmount).ifBlank { null } else null,
            gstRate = if (gstOn && taxApplies && taxCode != "NOT_CONFIGURED") {
                gstRate.filter { it.isDigit() || it == '.' }.ifBlank { null }
            } else null,
            taxJurisdiction = if (gstOn && taxApplies && taxCode != "NOT_CONFIGURED") {
                supplyChoice.takeIf { it == "INTRA" || it == "INTER" }
            } else null,
            originalCurrency = if (fxApplies) originalCurrency.trim().uppercase() else null,
            fxRate = if (fxApplies) amountPlain(fxRate).ifBlank { null } else null,
            returnDirection = if (mode == "RETURN") {
                if (returnDirectionLabel.startsWith("Supplier", ignoreCase = true)) "SUPPLIER" else "CUSTOMER"
            } else null,
            goodsOutcome = if (mode == "RETURN") {
                when (goodsOutcomeLabel.lowercase()) {
                    "not returned" -> "NOT_RETURNED"
                    "pending inspection" -> "PENDING_INSPECTION"
                    else -> "TO_STOCK"
                }
            } else null,
            returnReason = if (mode == "RETURN") returnReason.trim().take(80).ifBlank { null } else null,
            orderSide = when {
                lovTrade && mode in setOf("SHIPMENT", "DELIVERY") ->
                    if (movementLabel.contains("Incoming", ignoreCase = true)) "PURCHASE" else "SALES"
                (lovTrade || restaurant) && mode in setOf("ORDER", "PURCHASE_ORDER") -> when {
                    mode == "PURCHASE_ORDER" || orderSideLabel.startsWith("Purchase") -> "PURCHASE"
                    else -> "SALES"
                }
                else -> null
            },
            quotationStatus = if (lovTrade && mode in setOf("ORDER", "PURCHASE_ORDER")) {
                when {
                    orderSideLabel.startsWith("Quotation") -> when (choice.lowercase()) {
                        "draft" -> "DRAFT"
                        "accepted" -> "ACCEPTED"
                        "rejected" -> "REJECTED"
                        "expired" -> "EXPIRED"
                        else -> "SENT"
                    }
                    // Confirmed sales/purchase orders are ACCEPTED so board metrics count them.
                    else -> "ACCEPTED"
                }
            } else null,
            goodsStatus = if (lovTrade && mode in setOf("SALE", "SERVICE")) when {
                goodsStatusLabel.contains("Fully", ignoreCase = true) -> "DELIVERED"
                goodsStatusLabel.contains("Partial", ignoreCase = true) -> "PARTIAL"
                else -> "LATER"
            } else null,
            tableName = if (restaurant) tableName.trim().ifBlank { null } else null,
            tableNumber = if (restaurant) tableName.trim().ifBlank { null } else null,
            covers = if (restaurant) covers.trim().ifBlank { null } else null,
            serviceCharge = if (restaurant && mode == "SALE") serviceCharge.trim().ifBlank { null } else null,
            platformOrderId = if (restaurant) platformOrderId.trim().ifBlank { null } else null,
            packaging = if (restaurant) packaging.trim().ifBlank { null } else null,
            kotId = if (restaurant) kotId.trim().ifBlank { null } else null,
            kotAction = if (restaurant) kotAction.trim().ifBlank { null } else null,
            heldLines = if (restaurant) heldLines?.takeIf { it.isNotEmpty() } else null,
        )
    } else null
    val stockTitle = if (mode == "STOCK" && purpose.isNotBlank()) purpose else savedTitle
    return OperatingCaptureDraft(
        eventType = if (production && mode == "BUDGET" && choice == "Target") "TARGET" else eventType,
        title = if (mode == "STOCK") stockTitle.ifBlank { title } else savedTitle.ifBlank { title },
        amount = resolvedAmount.ifBlank { null },
        note = savedNote,
        channelName = channel.ifBlank { null },
        counterpartyName = when {
            production && mode == "PRODUCTION" -> null
            spendNorm != null -> spendNorm.counterpartyName
            else -> party.ifBlank { null }
        },
        paymentStatus = payment,
        occurredAt = occurredAt,
        quantity = quantity.ifBlank { null },
        unit = if (lovTrade) OperatingSeedUoms.canonical(unit).ifBlank { null } else unit.ifBlank { null },
        unitPrice = plainUnitPrice,
        itemName = lineItemName.ifBlank { null },
        parentEventId = when {
            mode == "STATUS" -> parentId.ifBlank { null }
            mode == "ORDER" || mode == "APPOINTMENT" -> null
            else -> parentId.ifBlank { null }
        },
        revisesEventId = if ((mode == "ORDER" || mode == "APPOINTMENT") && parentId.isNotBlank()) parentId else revisesEventId?.takeIf { it.isNotBlank() },
        // Relationship Quick Adds (Add Supplier / Partner) must post nested payload.master
        // so companyMasters EVENT fallback lists them in itemized LOVs for every member —
        // same path as LOV "Create" which already sets masterKind on UPDATE.
        masterKind = when (mode) {
            "MASTERS" -> masterKind.ifBlank { null }
            "SUPPLIER" -> if (distribution) "PRINCIPAL" else "SUPPLIER"
            "PARTNER" -> when {
                choice.equals("Vendor", ignoreCase = true) -> "VENDOR"
                client -> "CUSTOMER"
                else -> "SUPPLIER"
            }
            else -> null
        },
        masterGstApplicable = if (mode == "MASTERS") when (gstApplicable) {
            "Yes" -> "YES"
            "No" -> "NO"
            "Not sure" -> "NOT_SURE"
            else -> null
        } else null,
        masterGstClassification = if (mode == "MASTERS") when (gstClassification) {
            "Taxable" -> "TAXABLE"
            "Exempt" -> "EXEMPT"
            "Nil-rated" -> "NIL"
            "Non-GST" -> "NON_GST"
            else -> null
        } else null,
        masterGstRate = if (mode == "MASTERS") gstRate.filter { it.isDigit() || it == '.' }.ifBlank { null } else null,
        masterPriceIncludesGst = if (mode == "MASTERS") priceModeCode(masterPriceIncludes) else null,
        masterSalePriceIncludesGst = if (mode == "MASTERS") priceModeCode(masterPriceIncludes) else null,
        masterPurchasePriceIncludesGst = if (mode == "MASTERS") priceModeCode(masterPurchaseIncludes) else null,
        masterPurchasePrice = if (mode == "MASTERS") amountPlain(masterPurchasePrice).ifBlank { null } else null,
        masterGstEffectiveFrom = if (mode == "MASTERS") gstEffectiveFrom.trim().takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}""")) } else null,
        masterHsn = if (mode == "MASTERS") hsn.trim().ifBlank { null } else null,
        masterGstRegistration = if (mode == "MASTERS") when (partyGstRegistration) {
            "Registered" -> "REGISTERED"
            "Unregistered" -> "UNREGISTERED"
            "Not sure" -> "NOT_SURE"
            else -> null
        } else null,
        masterBusinessState = if (mode == "MASTERS") businessState.trim().ifBlank { null } else null,
        masterBillingState = if (mode == "MASTERS") billingState.trim().ifBlank { null } else null,
        masterDeliveryState = if (mode == "MASTERS") deliveryState.trim().ifBlank { null } else null,
        masterGstin = if (mode == "MASTERS" || mode == "SUPPLIER" || mode == "PARTNER") partyGstin.trim().ifBlank { null } else null,
        reportingMode = if (marketing && mode == "RESULT" && !statusOnlyProgress) {
            if (reportingMode == "Cumulative") "CUMULATIVE" else "INCREMENTAL"
        } else null,
        metricCode = if (marketing && mode == "RESULT" && !statusOnlyProgress) metricCode else null,
        activityStatus = when {
            mode == "STATUS" -> when {
                activityStatus.contains("Complete", ignoreCase = true) -> "COMPLETED"
                activityStatus.contains("Cancel", ignoreCase = true) -> "CANCELLED"
                activityStatus.contains("Reschedule", ignoreCase = true) -> "RESCHEDULED"
                activityStatus.contains("No-show", ignoreCase = true) || activityStatus.contains("No show", ignoreCase = true) -> "NO_SHOW"
                else -> "IN_PROGRESS"
            }
            marketing && (mode == "UPDATE" || eventType == "PROGRESS") -> when (activityStatus) {
                "Planned" -> "OPEN"
                "Blocked" -> "BLOCKED"
                "Postponed" -> "POSTPONED"
                "Done" -> "DONE"
                "Completed" -> "COMPLETED"
                "Cancelled" -> "CANCELLED"
                else -> "IN_PROGRESS"
            }
            else -> null
        },
        costBasis = if (marketing && mode == "SPEND" && client) {
            if (costBasis == "Client reimbursable") "REIMBURSABLE" else "AGENCY"
        } else null,
        overlapDeduped = if (marketing && mode == "RESULT") overlapDeduped else null,
        creativeVersion = if (marketing && mode == "APPROVAL") creativeVersion.ifBlank { "1" } else null,
        resultSource = if (marketing && mode == "RESULT" && eventType != "PROGRESS") resultSource.ifBlank { null } else null,
        revisionKind = if (marketing && mode == "BUDGET") "BUDGET" else if (marketing && mode == "TARGET") "TARGET" else null,
        effectiveFrom = if (marketing && mode in setOf("BUDGET", "TARGET")) effectiveDay.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}""")) } else null,
        periodStart = if (marketing && mode == "RESULT" && eventType != "PROGRESS") periodStart.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}""")) } else null,
        periodEnd = if (marketing && mode == "RESULT" && eventType != "PROGRESS") periodEnd.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}""")) } else null,
        supersedesEventId = if (marketing && mode == "RESULT") supersedesId.ifBlank { null } else null,
        idempotencyKey = if (marketing || retail || restaurant || service || standard || job) idempotencyKey else null,
        dueAt = when {
            spendNorm != null -> spendNorm.dueAt?.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}.*""")) }
            else -> dueAtDay?.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}.*""")) }
                ?: link.takeIf { it.matches(Regex("""\d{4}-\d{2}-\d{2}.*""")) }
        },
        contract = retailContract,
        masterId = if (lineItemName.isNotBlank()) productMasterId?.takeIf { it.isNotBlank() } else null,
    )
}

private fun priceModeCode(label: String): String? = when (label) {
    "GST included in price", "Prices include GST" -> "YES"
    "GST added separately" -> "NO"
    else -> null
}

private fun saleSummary(model: OperatingProjectionDto, currency: String, typed: BigDecimal?, received: Boolean): List<String> {
    val add = typed ?: BigDecimal.ZERO
    val sales = money(model.finance?.sales)
    val got = money(model.finance?.received)
    val due = money(model.finance?.outstanding)
    val lines = mutableListOf("Sales ${formatMoney(sales, currency)} → ${formatMoney(sales + add, currency)}")
    if (received) lines += "Received ${formatMoney(got, currency)} → ${formatMoney(got + add, currency)}"
    else lines += "Outstanding ${formatMoney(due, currency)} → ${formatMoney(due + add, currency)}"
    return lines
}

private fun purchaseSummary(model: OperatingProjectionDto, currency: String, typed: BigDecimal?, pending: Boolean): List<String> {
    val add = typed ?: BigDecimal.ZERO
    val used = money(model.budget?.spent)
    val due = money(model.finance?.outstanding)
    val lines = mutableListOf("Used ${formatMoney(used, currency)} → ${formatMoney(used + add, currency)}")
    if (pending) lines += "Payables ${formatMoney(due, currency)} → ${formatMoney(due + add, currency)}"
    lines += "Draft and pending records stay out of the totals until approved."
    return lines
}

private fun spendSummary(model: OperatingProjectionDto, currency: String, typed: BigDecimal?): List<String> {
    val add = typed ?: BigDecimal.ZERO
    val used = money(model.budget?.spent)
    return listOf(
        "Used ${formatMoney(used, currency)} → ${formatMoney(used + add, currency)}",
        "A personal claim is reimbursed later. That is not a second expense.",
    )
}

private fun collectionSummary(model: OperatingProjectionDto, currency: String, typed: BigDecimal?): List<String> {
    val add = typed ?: BigDecimal.ZERO
    val got = money(model.finance?.received)
    val due = money(model.finance?.outstanding)
    return listOf(
        "Received ${formatMoney(got, currency)} → ${formatMoney(got + add, currency)}",
        "Outstanding ${formatMoney(due, currency)} → ${formatMoney((due - add).coerceAtLeast(BigDecimal.ZERO), currency)}",
        "Sales stay unchanged.",
    )
}

private fun budgetSummary(model: OperatingProjectionDto, currency: String, typed: BigDecimal?): List<String> {
    val proposed = typed ?: money(model.budget?.amount)
    val used = money(model.budget?.spent)
    val remaining = (proposed - used).coerceAtLeast(BigDecimal.ZERO)
    return listOf(
        "Used ${formatMoney(used, currency)} of ${formatMoney(proposed, currency)}",
        "Remaining ${formatMoney(remaining, currency)}",
    )
}

@Composable
internal fun AmountBlock(
    label: String,
    currency: String,
    value: String,
    hint: String,
    unitOverride: String? = null,
    readOnly: Boolean = false,
    onValue: (String) -> Unit,
) {
    val chrome = LocalOperatingCaptureChrome.current
    val trading = OperatingCaptureChromeTokens.isOpsQa(chrome)
    val ownQa = OperatingCaptureChromeTokens.isMarketingOwnQa(chrome)
    // Own Figma amount heroes tint the unit / INR pill amber (`accentSoft`), not magenta.
    val unitTint = if (ownQa) chrome.accentSoft else chrome.accent
    val unitFill = if (ownQa) chrome.accentSoft.copy(alpha = 0.12f) else chrome.accentFillSoft
    val unitLabel = unitOverride
        ?: if (trading && currency.equals("INR", true)) "INR ₹" else currency
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(if (trading) 20.dp else 12.dp))
            .background(chrome.field)
            .border(1.dp, if (trading) chrome.amountBorder else chrome.brand, RoundedCornerShape(if (trading) 20.dp else 12.dp))
            .padding(if (trading) 16.dp else 10.dp),
        verticalArrangement = Arrangement.spacedBy(if (trading) 6.dp else 0.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(label, color = chrome.label, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Medium, fontSize = 12.sp)
            Text(
                unitLabel,
                color = unitTint,
                fontFamily = PlusJakartaSans,
                fontWeight = if (trading) FontWeight.Bold else FontWeight.Normal,
                fontSize = 12.sp,
                modifier = if (trading) {
                    Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(unitFill)
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                } else {
                    Modifier
                },
            )
        }
        if (readOnly) {
            val display = if (value.isBlank()) {
                "0.00"
            } else if (currency.equals("INR", true)) {
                BusinessSetupAmountFormatting.formatIndianAmount(value).ifBlank { value }
            } else {
                value
            }
            Text(
                display,
                color = if (value.isBlank()) chrome.hint else chrome.ink,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = if (trading) 40.sp else 30.sp,
                letterSpacing = if (trading) (-1).sp else 0.sp,
                modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
            )
        } else {
            BasicTextField(
                value = value,
                onValueChange = { raw ->
                    onValue(
                        if (currency.equals("INR", true)) {
                            BusinessSetupAmountFormatting.formatIndianAmount(raw)
                        } else {
                            BusinessSetupAmountFormatting.plainAmount(raw)
                        },
                    )
                },
                textStyle = TextStyle(
                    color = chrome.ink,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = if (trading) 40.sp else 30.sp,
                    letterSpacing = if (trading) (-1).sp else 0.sp,
                ),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                cursorBrush = SolidColor(chrome.brand),
                decorationBox = { inner ->
                    if (value.isEmpty()) {
                        Text(
                            "0.00",
                            color = chrome.hint,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.Bold,
                            fontSize = if (trading) 40.sp else 30.sp,
                        )
                    }
                    inner()
                },
                modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
            )
        }
        Text(hint, color = chrome.hint, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ChoiceBlock(
    label: String,
    options: List<String>,
    selected: String,
    error: Boolean = false,
    onSelect: (String) -> Unit,
) {
    val chrome = LocalOperatingCaptureChrome.current
    val trading = OperatingCaptureChromeTokens.isOpsQa(chrome)
    Column(verticalArrangement = Arrangement.spacedBy(if (trading) 8.dp else 6.dp)) {
        if (label.isNotBlank()) {
            Text(
                label,
                color = if (error) OperatingSheetNegative else chrome.label,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = 12.sp,
            )
        }
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(if (trading) 8.dp else 6.dp),
            verticalArrangement = Arrangement.spacedBy(if (trading) 8.dp else 6.dp),
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (error) {
                        Modifier
                            .border(1.dp, OperatingSheetNegative, RoundedCornerShape(12.dp))
                            .padding(6.dp)
                    } else {
                        Modifier
                    },
                ),
        ) {
            options.forEach { option ->
                val on = option == selected
                Text(
                    if (on && !trading) "✓ $option" else option,
                    color = when {
                        on && trading -> chrome.onAccent
                        on -> chrome.accent
                        trading -> chrome.chipIdleText
                        else -> chrome.label
                    },
                    fontFamily = PlusJakartaSans,
                    fontWeight = if (on) FontWeight.Bold else FontWeight.Medium,
                    fontSize = if (trading) 13.sp else 12.sp,
                    modifier = Modifier
                        .clip(RoundedCornerShape(if (trading) 999.dp else 10.dp))
                        .background(if (on) chrome.identity else chrome.field)
                        .border(1.dp, if (on) chrome.brand else chrome.chipBorder, RoundedCornerShape(if (trading) 999.dp else 10.dp))
                        .clickable { onSelect(option) }
                        .padding(horizontal = if (trading) 14.dp else 10.dp, vertical = if (trading) 9.dp else 8.dp),
                )
            }
        }
    }
}

@Composable
internal fun FieldRow(content: @Composable RowScope.() -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp), content = content)
}

@Composable
internal fun ReadField(
    label: String,
    value: String,
    modifier: Modifier = Modifier.fillMaxWidth(),
    trailing: String? = null,
    trailingAccent: Boolean = false,
    dangerLabel: Boolean = false,
    onClick: (() -> Unit)? = null,
) {
    val chrome = LocalOperatingCaptureChrome.current
    val trading = OperatingCaptureChromeTokens.isOpsQa(chrome)
    Column(
        modifier,
        verticalArrangement = Arrangement.spacedBy(if (trading) 6.dp else 0.dp),
    ) {
        if (trading) {
            Text(
                label,
                color = if (dangerLabel) chrome.danger else chrome.label,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = 12.sp,
            )
        }
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(if (trading) 14.dp else 12.dp))
                .background(chrome.field)
                .border(1.dp, if (trading) chrome.hairline else chrome.border, RoundedCornerShape(if (trading) 14.dp else 12.dp))
                .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
                .padding(horizontal = if (trading) 14.dp else 10.dp, vertical = if (trading) 12.dp else 7.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                if (!trading) {
                    Text(label, color = chrome.label, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
                Text(value, color = if (trading) chrome.value else chrome.ink, fontFamily = PlusJakartaSans, fontSize = if (trading) 15.sp else 14.sp)
            }
            if (!trailing.isNullOrBlank()) {
                Text(
                    trailing,
                    color = if (trailingAccent) chrome.accent else chrome.hint,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                )
            }
        }
    }
}

@Composable
internal fun EditField(
    label: String,
    value: String,
    placeholder: String,
    modifier: Modifier = Modifier.fillMaxWidth(),
    error: Boolean = false,
    focusRequester: FocusRequester? = null,
    onValue: (String) -> Unit,
) {
    val chrome = LocalOperatingCaptureChrome.current
    val trading = OperatingCaptureChromeTokens.isOpsQa(chrome)
    val border = when {
        error -> OperatingSheetNegative
        trading -> chrome.hairline
        else -> chrome.border
    }
    Column(
        modifier,
        verticalArrangement = Arrangement.spacedBy(if (trading) 6.dp else 0.dp),
    ) {
        if (trading) {
            Text(
                label,
                color = if (error) OperatingSheetNegative else chrome.label,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = 12.sp,
            )
        }
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(if (trading) 14.dp else 12.dp))
                .background(chrome.field)
                .border(1.dp, border, RoundedCornerShape(if (trading) 14.dp else 12.dp))
                .padding(horizontal = if (trading) 14.dp else 10.dp, vertical = if (trading) 12.dp else 7.dp),
        ) {
            if (!trading) {
                Text(
                    label,
                    color = if (error) OperatingSheetNegative else chrome.label,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                )
            }
            BasicTextField(
                value = value,
                onValueChange = onValue,
                textStyle = TextStyle(color = if (trading) chrome.value else chrome.ink, fontFamily = PlusJakartaSans, fontSize = if (trading) 15.sp else 14.sp),
                cursorBrush = SolidColor(chrome.brand),
                decorationBox = { inner ->
                    if (value.isEmpty()) Text(placeholder, color = chrome.hint, fontFamily = PlusJakartaSans, fontSize = if (trading) 15.sp else 14.sp)
                    inner()
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .then(if (focusRequester != null) Modifier.focusRequester(focusRequester) else Modifier),
            )
        }
    }
}

@Composable
internal fun NoteField(label: String, value: String, placeholder: String, onValue: (String) -> Unit) {
    EditField(label, value, placeholder, Modifier.fillMaxWidth(), onValue = onValue)
}

@Composable
internal fun MoreDetails(open: Boolean, hint: String, onToggle: () -> Unit) {
    val chrome = LocalOperatingCaptureChrome.current
    val trading = OperatingCaptureChromeTokens.isOpsQa(chrome)
    val marketingQa = OperatingCaptureChromeTokens.isMarketingQa(chrome)
    val marketingOwn = OperatingCaptureChromeTokens.isMarketingOwnQa(chrome)
    if (trading) {
        Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .border(1.dp, chrome.moreBorder, RoundedCornerShape(14.dp))
                    .clickable(onClick = onToggle)
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    when {
                        marketingOwn -> MarketingOwnQuickAddCopy.MORE_DETAILS_LABEL
                        marketingQa -> MarketingClientQuickAddCopy.MORE_DETAILS_LABEL
                        else -> hint.ifBlank { TradingQuickAddCopy.MORE_DETAILS_LABEL }
                    },
                    color = if (marketingQa) chrome.cyan else chrome.chipIdleText,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Medium,
                    fontSize = 13.sp,
                    modifier = Modifier.weight(1f),
                )
                Text(if (open) "∧" else "›", color = chrome.label, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            }
            if (!open && marketingQa) {
                Text(
                    if (marketingOwn) MarketingOwnQuickAddCopy.MORE_DETAILS_HINT
                    else MarketingClientQuickAddCopy.MORE_DETAILS_HINT,
                    color = chrome.hint,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                )
            } else if (open && hint.isNotBlank() && !marketingQa) {
                Text(hint, color = chrome.hint, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            }
        }
    } else {
        Column(Modifier.fillMaxWidth().clickable(onClick = onToggle)) {
            Text(if (open) "More details  ∧" else "More details  ∨", color = chrome.accent, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            Text(hint, color = chrome.label, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    }
}

/** Rose `#F43F5E` Client-only chip + helper for Invoice / Collection (MKT-QA-05/06). */
@Composable
internal fun MarketingClientOnlyGate() {
    val rose = Color(0xFFF43F5E)
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Box(
            Modifier
                .clip(RoundedCornerShape(999.dp))
                .background(rose.copy(alpha = 0.14f))
                .border(1.dp, rose.copy(alpha = 0.55f), RoundedCornerShape(999.dp))
                .padding(horizontal = 12.dp, vertical = 6.dp),
        ) {
            Text(
                MarketingClientQuickAddCopy.CLIENT_ONLY_CHIP,
                color = rose,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 12.sp,
            )
        }
        Text(
            MarketingClientQuickAddCopy.CLIENT_ONLY_GATE,
            color = rose.copy(alpha = 0.92f),
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Medium,
            fontSize = 12.sp,
        )
    }
}

@Composable
internal fun SummaryCard(title: String, lines: List<String>) {
    val chrome = LocalOperatingCaptureChrome.current
    val trading = OperatingCaptureChromeTokens.isOpsQa(chrome)
    if (trading) {
        TradingWhyPanel(body = lines.joinToString(" "))
        return
    }
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(chrome.elevated)
            .border(1.dp, chrome.border, RoundedCornerShape(12.dp))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(title, color = chrome.accent, fontFamily = PlusJakartaSans, fontSize = 14.sp)
        lines.forEach { Text(it, color = chrome.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp) }
    }
}

/** Figma TRD-QA WHY callout — cyan border/fill, tracked label, light body. */
@Composable
internal fun TradingWhyPanel(body: String) {
    val chrome = LocalOperatingCaptureChrome.current
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(chrome.whyFill)
            .border(1.dp, chrome.whyBorder, RoundedCornerShape(14.dp))
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(
            "WHY",
            color = chrome.cyan,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 11.sp,
            letterSpacing = 1.sp,
        )
        Text(body, color = chrome.whyBody, fontFamily = PlusJakartaSans, fontSize = 13.sp, lineHeight = 19.sp)
    }
}

private fun tradingContextLine(mode: String, model: OperatingProjectionDto): String =
    TradingQuickAddCopy.context(mode, model.title)

private fun opsQaContextLine(mode: String, model: OperatingProjectionDto, distribution: Boolean): String =
    if (distribution) DistributionQuickAddCopy.context(mode, model.title)
    else TradingQuickAddCopy.context(mode, model.title)

private fun opsQaWhy(mode: String, distribution: Boolean): String =
    if (distribution) DistributionQuickAddCopy.why(mode) else TradingQuickAddCopy.why(mode)

private fun opsQaWhy(mode: String, entryMode: String?, distribution: Boolean): String =
    if (distribution) DistributionQuickAddCopy.why(mode, entryMode) else TradingQuickAddCopy.why(mode, entryMode)

private fun opsQaCta(mode: String, distribution: Boolean): String =
    if (distribution) DistributionQuickAddCopy.cta(mode) else TradingQuickAddCopy.cta(mode)

private fun opsQaMoreDetailsLabel(distribution: Boolean): String =
    if (distribution) DistributionQuickAddCopy.MORE_DETAILS_LABEL else TradingQuickAddCopy.MORE_DETAILS_LABEL

private fun opsQaEmptyTitle(mode: String, distribution: Boolean): String? =
    if (distribution) DistributionQuickAddCopy.emptyTitle(mode) else TradingQuickAddCopy.emptyTitle(mode)

private fun opsQaEmptyBody(mode: String, party: String?, distribution: Boolean, returnDirection: String? = null): String =
    if (distribution) {
        DistributionQuickAddCopy.emptyBody(mode, party, returnDirection)
    } else {
        TradingQuickAddCopy.emptyBody(mode, party, returnDirection)
    }

private fun marketingClientContextLine(eventType: String, mode: String, model: OperatingProjectionDto): String {
    val key = MarketingClientQuickAddCopy.catalogMode(eventType, mode)
    val period = OperatingV12Date.monthYear(model.startDate)
    return MarketingClientQuickAddCopy.context(key, model.title, period)
}

private fun marketingOwnContextLine(eventType: String, mode: String, model: OperatingProjectionDto): String {
    val key = MarketingOwnQuickAddCopy.catalogMode(eventType, mode)
    val period = OperatingV12Date.monthYear(model.startDate)
    val apAmount = if (model.financeVisible) {
        OperatingV12Money.number(model.finance?.payable)
            ?.takeIf { it > 0.0 }
            ?.let { OperatingV12Money.compact(it, model.currency) }
    } else {
        null
    }
    val budgetAmount = model.budget?.amount
        ?.let { OperatingV12Money.compact(it, model.currency) }
        ?.takeIf { it != "—" }
    val budgetPacing = model.marketing?.pacing?.takeIf { it.isNotBlank() }
    return MarketingOwnQuickAddCopy.context(
        key,
        model.title,
        period,
        apAmount = apAmount,
        budgetAmount = budgetAmount,
        budgetPacing = budgetPacing,
    )
}

private fun marketingQaWhy(mode: String, own: Boolean): String =
    if (own) MarketingOwnQuickAddCopy.why(mode) else MarketingClientQuickAddCopy.why(mode)

private fun marketingQaMoreDetailsLabel(own: Boolean): String =
    if (own) MarketingOwnQuickAddCopy.MORE_DETAILS_LABEL else MarketingClientQuickAddCopy.MORE_DETAILS_LABEL

private fun marketingQaMoreDetails(own: Boolean): String = marketingQaMoreDetailsLabel(own)

private fun marketingQaSticky(own: Boolean): String =
    if (own) MarketingOwnQuickAddCopy.STICKY_META else MarketingClientQuickAddCopy.STICKY_META

private fun marketingQaCta(mode: String, eventType: String, own: Boolean, budgetVersion: Int? = null): String {
    val key = if (own) {
        MarketingOwnQuickAddCopy.catalogMode(eventType.ifBlank { mode }, mode)
    } else {
        MarketingClientQuickAddCopy.catalogMode(eventType.ifBlank { mode }, mode)
    }
    return if (own) MarketingOwnQuickAddCopy.cta(key, budgetVersion) else MarketingClientQuickAddCopy.cta(key, budgetVersion)
}

internal fun masterKinds(subtype: String?): List<String> = when (subtype) {
    "CONSUMER_SERVICE" -> listOf("SERVICE", "STAFF", "CUSTOMER", "SUPPLIER", "CONSUMABLE", "CHANNEL")
    "CLIENT_CAMPAIGN", "OWN_BUSINESS_CAMPAIGN" -> listOf("METRIC", "CHANNEL", "BUDGET_CATEGORY", "PARTY")
    "STANDARD_PRODUCTION", "MADE_TO_ORDER" -> listOf("MATERIAL", "PRODUCT", "SUPPLIER", "BUYER", "STAFF")
    "TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP" -> listOf("PRODUCT", "SUPPLIER", "BUYER", "CHANNEL")
    else -> listOf("PRODUCT", "SUPPLIER", "CUSTOMER", "CHANNEL", "STAFF")
}


private fun campaignExpenseName(name: String): Boolean {
    val key = name.trim().uppercase().replace(' ', '_')
    return key in setOf(
        "DIGITAL_ADS",
        "SOCIAL_CONTENT",
        "INFLUENCER",
        "EMAIL_DIRECT",
        "PRINT",
        "RADIO_AUDIO",
        "OUTDOOR",
        "EVENTS",
        "OUTREACH",
        "CREATIVE",
        "RESEARCH",
        "MARKETING",
        "ADVERTISING",
    )
}

private val ExpenseGroups = listOf(
    "Premises" to listOf("Rent", "Utilities", "Maintenance"),
    "People" to listOf("Salaries"),
    "Movement" to listOf("Transport", "Freight"),
    "Selling" to listOf("Packaging"),
    "Office" to listOf("Office supplies", "Insurance", "Fees and charges"),
    "Other" to listOf("Other"),
)

private val ExpenseCategorySeeds = listOf(
    "Rent", "Salaries", "Transport", "Freight", "Utilities", "Packaging", "Marketing",
    "Maintenance", "Office supplies", "Insurance", "Fees and charges", "Other",
).map { OperatingLovOption(id = "seed-expense-$it", name = it, kind = "EXPENSE_CATEGORY") }

/** Kitchen-first order for the restaurant expense sheet (`RST-QA-06`). */
private val KitchenExpenseCategories = listOf(
    "Kitchen supplies", "Food wastage", "Gas/fuel", "Aggregator fees",
    "Hygiene/pest control", "Contract labour", "Disposables", "Laundry",
)

private fun lovTitle(kind: String): String = OperatingLovKind.title(kind)

/** Recent operational rows for TRD-QA-09 Linked source (O) search. */
private fun linkedSourceLovOptions(model: OperatingProjectionDto): List<OperatingLovOption> {
    val allowed = setOf(
        "SALE", "PURCHASE", "ORDER", "CUSTOMER_ORDER", "SHIPMENT", "DELIVERY",
        "COLLECTION", "PAYMENT", "SPEND", "STOCK", "RETURN", "BUDGET",
    )
    return model.activity.mapNotNull { row ->
        val type = row.eventType.uppercase()
        if (type !in allowed) return@mapNotNull null
        val subtitle = listOfNotNull(
            type,
            row.counterpartyName?.takeIf { it.isNotBlank() },
            row.amount?.takeIf { it.isNotBlank() },
            row.occurredAt?.take(10)?.takeIf { it.isNotBlank() },
        ).joinToString(" · ")
        OperatingLovOption(
            id = row.id,
            name = row.title.ifBlank { type },
            kind = "LINKED_SOURCE",
            subtitle = subtitle.ifBlank { null },
        )
    }
}

private fun orderLovOptions(model: OperatingProjectionDto, side: String): List<OperatingLovOption> {
    val childType = if (side == "PURCHASE_ORDER") "PURCHASE" else "SALE"
    return model.activity.mapNotNull { row ->
        if (row.eventType != "ORDER" || row.status == "COMPLETED" || row.status == "CANCELLED") return@mapNotNull null
        if (side == "PURCHASE_ORDER") {
            if (row.orderSide != "PURCHASE") return@mapNotNull null
        } else if (row.orderSide == "PURCHASE") {
            return@mapNotNull null
        }
        val estimated = row.estimatedAmount?.toBigDecimalOrNull() ?: BigDecimal.ZERO
        val executed = model.activity
            .filter { it.parentEventId == row.id && it.eventType == childType }
            .fold(BigDecimal.ZERO) { total, child -> total + (child.amount?.toBigDecimalOrNull() ?: BigDecimal.ZERO) }
        if (estimated > BigDecimal.ZERO && executed >= estimated) return@mapNotNull null
        val remaining = estimated - executed
        val subtitle = listOfNotNull(
            row.counterpartyName?.takeIf { it.isNotBlank() },
            if (estimated > BigDecimal.ZERO) "Ordered ${estimated.stripTrailingZeros().toPlainString()}" else null,
            "Executed ${executed.stripTrailingZeros().toPlainString()}",
            if (estimated > BigDecimal.ZERO) "Remaining ${remaining.stripTrailingZeros().toPlainString()}" else null,
        ).joinToString(" · ")
        OperatingLovOption(id = row.id, name = row.title, kind = side, subtitle = subtitle.ifBlank { null })
    }
}

private fun obligationLovOptions(mode: String, model: OperatingProjectionDto): List<OperatingLovOption> {
    return model.paymentReadiness.mapNotNull { row ->
        val wanted = if (mode == "COLLECTION") row.relevance == "RECEIVABLE" else row.relevance == "PAYABLE" || row.relevance == "REIMBURSEMENT"
        if (!wanted) return@mapNotNull null
        val subtitle = listOfNotNull(
            row.counterpartyName?.takeIf { it.isNotBlank() },
            row.occurredAt?.take(10)?.takeIf { it.isNotBlank() },
            row.total?.takeIf { it.isNotBlank() }?.let { "Total $it" },
            "Open ${row.amount}",
            row.dueAt?.take(10)?.takeIf { it.isNotBlank() },
        ).joinToString(" · ")
        OperatingLovOption(id = row.id, name = row.title, kind = "OBLIGATION", subtitle = subtitle.ifBlank { null }, detailAmount = row.amount)
    }
}

private fun masterHasCommercialPrice(master: OperatingMasterDto): Boolean =
    listOf(master.sellPrice, master.mrp, master.purchasePrice).any { !it.isNullOrBlank() }

/** Same-name product rows: prefer table MASTER, then any row with sell/buy/MRP. */
private fun preferPricedMastersByName(rows: List<OperatingMasterDto>): List<OperatingMasterDto> {
    fun rank(master: OperatingMasterDto): Int {
        var score = 0
        if (master.source.equals("MASTER", ignoreCase = true)) score += 2
        if (masterHasCommercialPrice(master)) score += 1
        return score
    }
    return rows
        .groupBy { it.name.trim().lowercase() }
        .values
        .map { group -> group.maxBy { rank(it) } }
}

/**
 * Resolve the product master used for Sale/Purchase prefill.
 * Prefer same-name MASTER rows that carry HSN/GST — projection EVENT duplicates often have
 * sell/MRP price but empty tax fields, which must not win over the catalogue row.
 */
/** Attach master HSN/GST/taxMode onto an open-order remaining line. */
internal fun enrichOpenOrderLineFromMaster(
    line: OperatingLineBody,
    mode: String,
    masters: List<OperatingMasterDto>,
): OperatingLineBody {
    val probe = OperatingLovOption(
        id = line.masterId.orEmpty(),
        name = line.itemName,
        kind = "PRODUCT",
        unit = line.unit,
        sellPrice = line.unitPrice,
        purchasePrice = line.unitPrice,
        hsn = null,
        gstRate = line.gstRate,
    )
    val master = resolveProductMasterForPrefill(probe, masters) ?: return line
    val purchase = mode.equals("PURCHASE", ignoreCase = true)
    val includes = (if (purchase) master.purchasePriceIncludesGst else master.salePriceIncludesGst)
        ?.trim()?.uppercase()
    val tax = when (includes) {
        "YES" -> "INCLUSIVE"
        "NO" -> "EXCLUSIVE"
        else -> line.taxMode
    }
    return line.copy(
        masterId = master.id.takeIf { it.isNotBlank() } ?: line.masterId,
        gstRate = master.gstRate?.takeIf { it.isNotBlank() } ?: line.gstRate,
        taxMode = tax,
    )
}

internal fun resolveProductMasterForPrefill(
    option: OperatingLovOption,
    masters: List<OperatingMasterDto>,
): OperatingMasterDto? {
    fun hasTax(m: OperatingMasterDto) =
        !m.hsn.isNullOrBlank() || !m.gstRate.isNullOrBlank()
    fun isMaster(m: OperatingMasterDto) =
        m.source.equals("MASTER", ignoreCase = true)
    val byId = masters.firstOrNull { it.id == option.id }
    if (byId != null && masterHasCommercialPrice(byId) && hasTax(byId)) return byId
    val byName = masters.filter { it.name.equals(option.name, ignoreCase = true) }
    return byName.firstOrNull { isMaster(it) && masterHasCommercialPrice(it) && hasTax(it) }
        ?: byName.firstOrNull { isMaster(it) && hasTax(it) }
        ?: byName.firstOrNull { masterHasCommercialPrice(it) && hasTax(it) }
        ?: byName.firstOrNull { hasTax(it) }
        ?: byId?.takeIf { masterHasCommercialPrice(it) }
        ?: byName.firstOrNull { isMaster(it) && masterHasCommercialPrice(it) }
        ?: byName.firstOrNull { masterHasCommercialPrice(it) }
        ?: byId
        ?: byName.firstOrNull()
}

/** Overlay catalogue listMasters commercial fields onto PRODUCT LOV options by id, then name. */
internal fun mergeProductLovCommercial(
    options: List<OperatingLovOption>,
    tableMasters: List<OperatingMasterDto>,
): List<OperatingLovOption> {
    val productKinds = setOf("PRODUCT", "SKU", "BATCH", "PART", "MATERIAL", "RAW", "BOM")
    val products = tableMasters.filter {
        val k = it.kind.uppercase()
        k in productKinds || k.isBlank()
    }
    if (products.isEmpty()) return options
    val byId = products.associateBy { it.id }
    val byName = preferPricedMastersByName(products).associateBy { it.name.trim().lowercase() }
    val merged = options.map { option ->
        val table = byId[option.id]
            ?: byName[option.name.trim().lowercase()]
            ?: return@map option
        option.copy(
            id = table.id.takeIf { it.isNotBlank() } ?: option.id,
            unit = OperatingSeedUoms.canonical(table.unit ?: option.unit).ifBlank { option.unit },
            conversionToBase = table.conversionToBase ?: option.conversionToBase,
            sellPrice = table.sellPrice?.takeIf { it.isNotBlank() } ?: option.sellPrice,
            purchasePrice = table.purchasePrice?.takeIf { it.isNotBlank() } ?: option.purchasePrice,
            mrp = table.mrp?.takeIf { it.isNotBlank() } ?: option.mrp,
            hsn = table.hsn?.takeIf { it.isNotBlank() } ?: option.hsn,
            gstRate = table.gstRate?.takeIf { it.isNotBlank() } ?: option.gstRate,
            salePriceIncludesGst = table.salePriceIncludesGst?.takeIf { it.isNotBlank() }
                ?: option.salePriceIncludesGst,
            purchasePriceIncludesGst = table.purchasePriceIncludesGst?.takeIf { it.isNotBlank() }
                ?: option.purchasePriceIncludesGst,
            subtitle = listOfNotNull(
                OperatingSeedUoms.canonical(table.unit ?: option.unit).takeIf { it.isNotBlank() }?.let { "Base unit: $it" },
                table.code?.takeIf { it.isNotBlank() },
            ).joinToString(" · ").ifBlank { option.subtitle },
        )
    }.toMutableList()
    val seenIds = merged.map { it.id }.filter { it.isNotBlank() }.toMutableSet()
    val seenNames = merged.map { it.name.trim().lowercase() }.filter { it.isNotBlank() }.toMutableSet()
    for (product in preferPricedMastersByName(products)) {
        val nameKey = product.name.trim().lowercase()
        if (product.id in seenIds || nameKey in seenNames) continue
        if (product.id.isBlank() || nameKey.isBlank()) continue
        seenIds += product.id
        seenNames += nameKey
        val unit = OperatingSeedUoms.canonical(product.unit).ifBlank { product.unit.orEmpty() }.takeIf { it.isNotBlank() }
        val subtitle = listOfNotNull(
            unit?.let { "Base unit: $it" },
            product.code?.takeIf { it.isNotBlank() },
        ).joinToString(" · ").ifBlank { null }
        merged += OperatingLovOption(
            id = product.id,
            name = product.name,
            kind = "PRODUCT",
            unit = unit,
            subtitle = subtitle,
            conversionToBase = product.conversionToBase,
            sellPrice = product.sellPrice,
            purchasePrice = product.purchasePrice,
            mrp = product.mrp,
            hsn = product.hsn,
            gstRate = product.gstRate,
            salePriceIncludesGst = product.salePriceIncludesGst,
            purchasePriceIncludesGst = product.purchasePriceIncludesGst,
        )
    }
    return merged
}

private fun lovOptions(
    kind: String,
    masters: List<OperatingMasterDto>,
    channels: List<String>,
    local: List<OperatingLovOption>,
): List<OperatingLovOption> {
    val picker = kind.uppercase()
    val filtered = masters
        .filter { master -> OperatingLovKindMatch.masterMatchesLovKind(picker, master.kind) }
        .let { rows -> if (picker == "PRODUCT") preferPricedMastersByName(rows) else rows }
    val fromMasters = filtered
        .map { master ->
            val masterKind = master.kind.uppercase()
            val unitLabel = if (kind == "PRODUCT" || kind == "UOM") {
                OperatingSeedUoms.canonical(master.unit ?: if (kind == "UOM") master.name else null).ifBlank { null }
            } else {
                master.unit
            }
            val subtitle = when (kind) {
                "PRODUCT" -> listOfNotNull(
                    unitLabel?.let { "Base unit: $it" },
                    master.code?.takeIf { it.isNotBlank() },
                    // Bind batch identity; FEFO expiry math is Unavailable until the API exposes it.
                    if (masterKind == "BATCH") fefoFactLabel(master) else null,
                ).joinToString(" · ").ifBlank { null }
                else -> null
            }
            OperatingLovOption(
                id = master.id,
                name = master.name,
                kind = kind,
                unit = unitLabel,
                subtitle = subtitle,
                conversionToBase = master.conversionToBase,
                sellPrice = master.sellPrice,
                purchasePrice = master.purchasePrice,
                mrp = master.mrp,
                hsn = master.hsn,
                gstRate = master.gstRate,
                salePriceIncludesGst = master.salePriceIncludesGst,
                purchasePriceIncludesGst = master.purchasePriceIncludesGst,
            )
        }
    val seeds = when (kind) {
        "UOM" -> OperatingSeedUoms.all
        "CHANNEL" -> channels.map { OperatingLovOption(id = "seed-channel-$it", name = it, kind = "CHANNEL") }
        "EXPENSE_CATEGORY" -> ExpenseCategorySeeds
        else -> emptyList()
    }
    // Masters first so local/seed duplicates lose; PRODUCT already preferred priced MASTER above.
    return (fromMasters + local.filter { it.kind == kind } + seeds)
        .distinctBy { it.name.trim().lowercase() }
}

@Composable
private fun OpenOrdersLaunchLink() {
    val accent = LocalOperatingCaptureChrome.current.accent
    Text(
        TradingSaleSheetPolicy.OPEN_ORDERS_LABEL,
        color = accent,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 12.sp,
        modifier = Modifier.clickable { OperatingChromeState.partsBrowserOpen = "orders" },
    )
}

@Composable
private fun BrowserLaunchRow(isTradingSale: Boolean = false) {
    val accent = LocalOperatingCaptureChrome.current.accent
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        TradingSaleSheetPolicy.linksBelowItem(isTradingSale = isTradingSale).forEach { label ->
            Text(
                label,
                color = accent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 12.sp,
                modifier = Modifier.clickable {
                    OperatingChromeState.partsBrowserOpen = when (label) {
                        TradingSaleSheetPolicy.OPEN_ORDERS_LABEL -> "orders"
                        "Batch FEFO" -> "batch"
                        else -> "parts"
                    }
                },
            )
        }
    }
}

@Composable
internal fun LovField(label: String, value: String, placeholder: String, modifier: Modifier = Modifier.fillMaxWidth(), onClick: () -> Unit) {
    ReadField(label = label, value = value.ifBlank { "Select $placeholder  ›" }, modifier = modifier, onClick = onClick)
}

@Composable
internal fun LovItemLine(
    itemName: String,
    quantity: String,
    unit: String,
    unitPrice: String,
    onPickProduct: () -> Unit,
    onPickUom: () -> Unit,
    onQuantity: (String) -> Unit,
    onPrice: (String) -> Unit,
    showPrice: Boolean = true,
    form: CaptureForm? = null,
) {
    val priceFocus = remember { FocusRequester() }
    LaunchedEffect(form?.typeInKind) {
        if (form?.typeInKind?.equals(OperatingLovKind.PRICE, ignoreCase = true) == true) {
            runCatching { priceFocus.requestFocus() }
            form?.typeInKind = null
        }
    }
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        // Product field: change the pending row. Accent +: commit pending (if any) then pick the next SKU.
        LovField("Product", itemName, "product", Modifier.weight(1f), onPickProduct)
        Text(
            "+",
            color = Color(0xFF14121B),
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 18.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .size(40.dp)
                .shadow(10.dp, RoundedCornerShape(12.dp), ambientColor = SheetAccent.copy(alpha = 0.4f), spotColor = SheetAccent.copy(alpha = 0.4f))
                .clip(RoundedCornerShape(12.dp))
                .background(SheetAccent)
                .clickable {
                    form?.commitPendingLine()
                    onPickProduct()
                }
                .padding(top = 6.dp),
        )
    }
    FieldRow {
        EditField("Qty", quantity, "1", Modifier.weight(1f)) { onQuantity(it) }
        LovField("UOM", unit, "UOM", Modifier.weight(1f), onPickUom)
        if (showPrice) EditField("Price", unitPrice, "0", Modifier.weight(1f), focusRequester = priceFocus) { onPrice(it) }
    }
    if (showPrice) {
        val qty = quantity.toBigDecimalOrNull()
        val price = amountBd(unitPrice)
        val total = if (qty != null && price != null) qty.multiply(price) else null
        if (total != null && total.signum() > 0) {
            Text("Total ${total.setScale(2, RoundingMode.HALF_UP).toPlainString()}", color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
        }
    }
    if (showPrice) {
        Text("Quantity, unit, and price stay on the sale or purchase. Stock changes only when you record that the goods were received or dispatched.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}

/**
 * POS-style add button: appends the line currently in the editor to the itemized cart,
 * then clears the editor for the next item.
 */
@Composable
private fun BusinessAddLineButton(form: CaptureForm, label: String) {
    if (form.itemName.isBlank()) return
    Text(
        label,
        color = SheetAccent,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.sp,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .clickable { form.commitPendingLine() }
            .padding(vertical = 10.dp),
    )
}

/**
 * POS-style cart for itemized capture: saved lines with a remove action, then a sticky
 * subtotal bar showing quantity × unit price across every line.
 */
@Composable
private fun BusinessPosLineCart(form: CaptureForm, currency: String, title: String) {
    val lines = form.savedLines
    if (lines.isEmpty()) {
        Text(
            "Add products to build this line by line.",
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        return
    }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(SheetFieldBg)
            .border(1.dp, SheetBorder, RoundedCornerShape(14.dp)),
    ) {
        Text(
            title,
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 11.sp,
            modifier = Modifier.padding(start = 12.dp, top = 10.dp),
        )
        lines.forEachIndexed { index, line ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        line.itemName,
                        color = SheetInk,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 14.sp,
                    )
                    val meta = listOfNotNull(
                        line.quantity?.let { q -> listOfNotNull(q, line.unit).joinToString(" ") },
                        line.unitPrice?.let { price -> "@ $price" },
                    ).joinToString(" · ")
                    if (meta.isNotBlank()) {
                        Text(meta, color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                    }
                }
                val lineTotal = businessLineTotal(line.quantity, line.unitPrice)
                if (lineTotal != null) {
                    Text(
                        formatOperatingAmount(currency, lineTotal.toPlainString()),
                        color = SheetAccent,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp,
                    )
                }
                Text(
                    "×",
                    color = SheetMuted,
                    fontFamily = PlusJakartaSans,
                    fontSize = 16.sp,
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .clickable {
                            form.savedLines = form.savedLines.filterIndexed { i, _ -> i != index }
                        }
                        .padding(6.dp),
                )
            }
            if (index < lines.lastIndex) {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .padding(start = 12.dp)
                        .height(1.dp)
                        .background(SheetBorder),
                )
            }
        }
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(SheetAccent.copy(alpha = 0.10f))
                .padding(horizontal = 12.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                "${lines.size} ${if (lines.size == 1) "item" else "items"}",
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
            Text(
                formatOperatingAmount(currency, businessLinesTotal(lines)?.toPlainString()),
                color = SheetAccent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp,
            )
        }
    }
}

/** Sum of quantity × unit price across itemized lines; null when no line has a price. */
fun businessLinesTotal(
    lines: List<com.example.momentra.data.api.OperatingLineBody>,
): BigDecimal? {
    val totals = lines.mapNotNull { businessLineTotal(it.quantity, it.unitPrice) }
    return if (totals.isEmpty()) null else totals.reduce { a, b -> a.add(b) }
}

private data class GstPreview(
    val taxable: BigDecimal,
    val cgst: BigDecimal,
    val sgst: BigDecimal,
    val igst: BigDecimal,
    val gst: BigDecimal,
    val invoice: BigDecimal,
)

private fun previewGst(form: CaptureForm): GstPreview? {
    val rate = form.gstRate.toBigDecimalOrNull() ?: return null
    if (rate.signum() < 0) return null
    val qty = form.quantity.toBigDecimalOrNull()?.takeIf { it.signum() > 0 } ?: BigDecimal.ONE
    val price = amountBd(form.unitPrice)?.takeIf { it.signum() > 0 }
    val entered = if (price != null) qty.multiply(price) else amountBd(form.amount) ?: return null
    if (entered.signum() <= 0) return null
    val moneyScale = 2
    val inclusive = form.taxMode == "Inclusive"
    val taxable: BigDecimal
    val gst: BigDecimal
    val invoice: BigDecimal
    if (inclusive) {
        invoice = entered.setScale(moneyScale, RoundingMode.HALF_UP)
        taxable = invoice.divide(BigDecimal.ONE.add(rate.movePointLeft(2)), moneyScale, RoundingMode.HALF_UP)
        gst = invoice.subtract(taxable)
    } else {
        taxable = entered.setScale(moneyScale, RoundingMode.HALF_UP)
        gst = taxable.multiply(rate).movePointLeft(2).setScale(moneyScale, RoundingMode.HALF_UP)
        invoice = taxable.add(gst)
    }
    val intra = form.supplyChoice == "INTRA"
    val cgst = if (intra) gst.divide(BigDecimal(2), moneyScale, RoundingMode.HALF_UP) else BigDecimal.ZERO.setScale(moneyScale)
    val sgst = if (intra) gst.subtract(cgst) else BigDecimal.ZERO.setScale(moneyScale)
    val igst = if (form.supplyChoice == "INTER") gst else BigDecimal.ZERO.setScale(moneyScale)
    return GstPreview(taxable, cgst, sgst, igst, gst, invoice)
}

@Composable
private fun GstPriceFields(form: CaptureForm, model: OperatingProjectionDto, purchase: Boolean) {
    if (model.gstTracking != "YES") return
    val tradingChrome = OperatingCaptureChromeTokens.isOpsQa(LocalOperatingCaptureChrome.current)
    // Short labels on trading sheets — long Figma copy wraps into a second row and hides Supply.
    val included = if (tradingChrome) "GST included" else "GST included in price"
    val added = if (tradingChrome) "GST added" else "GST added separately"
    val blank = if (tradingChrome) "No GST" else "Not configured"
    val selected = when (form.taxMode) {
        "Inclusive" -> included
        "Exclusive" -> added
        else -> blank
    }
    val taxConfigured = form.taxMode == "Inclusive" || form.taxMode == "Exclusive"
    // HSN typeahead (same as Create SKU) — pick fills HSN + suggested GST rate.
    HsnLookupField(form)
    EditField(
        "GST rate %",
        form.gstRate,
        "From the product / HSN, or type a rate",
        onValue = {
            form.gstRate = it.filter { c -> c.isDigit() || c == '.' }
            if (form.gstRate.isNotBlank()) form.highlightGstRate = false
        },
        error = form.highlightGstRate && form.gstRate.isBlank(),
    )
    ChoiceBlock(if (purchase) "Purchase price" else "Sale price", listOf(blank, included, added), selected) {
        form.taxMode = when (it) {
            included -> "Inclusive"
            added -> "Exclusive"
            else -> "Not configured"
        }
        form.highlightSupply = false
        form.highlightGstRate = false
        if (form.taxMode == "Not configured") {
            form.supplyChoice = ""
        }
    }
    if (!taxConfigured) {
        Text("Tax is optional. Leave Not configured to save without GST.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        return
    }
    ChoiceBlock(
        if (purchase) "Supplier location" else "Supply",
        listOf("Inside your state", "Outside your state"),
        when (form.supplyChoice) {
            "INTRA" -> "Inside your state"
            "INTER" -> "Outside your state"
            else -> ""
        },
        onSelect = {
            form.supplyChoice = if (it.startsWith("Inside")) "INTRA" else "INTER"
            form.highlightSupply = false
        },
        error = form.highlightSupply && form.supplyChoice.isBlank(),
    )
    if (form.supplyChoice.isBlank() || form.highlightSupply) {
        Text(
            "Confirm whether this supply is inside your state or outside it.",
            color = if (form.highlightSupply) OperatingSheetNegative else SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
    }
    val preview = previewGst(form)
    val rateLabel = form.gstRate.ifBlank { "—" }
    Text(
        if (form.gstDetailsOpen) "GST $rateLabel% · Hide" else "GST $rateLabel% · View",
        color = SheetAccent,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.clickable { form.gstDetailsOpen = !form.gstDetailsOpen },
    )
    if (purchase && preview != null) {
        Text("Supplier invoice total ${formatMoney(preview.invoice, model.currency ?: "INR")}", color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
        Text("Amount paid stays separate from this invoice total.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
    if (form.gstDetailsOpen && preview != null) {
        Text("Taxable ${formatMoney(preview.taxable, model.currency ?: "INR")}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        if (form.supplyChoice == "INTER") {
            Text("IGST ${formatMoney(preview.igst, model.currency ?: "INR")}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        } else if (form.supplyChoice == "INTRA") {
            Text("CGST ${formatMoney(preview.cgst, model.currency ?: "INR")} · SGST ${formatMoney(preview.sgst, model.currency ?: "INR")}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        Text("GST ${formatMoney(preview.gst, model.currency ?: "INR")} · Invoice ${formatMoney(preview.invoice, model.currency ?: "INR")}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        Text("Place of supply ${if (form.supplyChoice == "INTER") "outside your state" else if (form.supplyChoice == "INTRA") "inside your state" else "not confirmed"}", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (form.gstRate.toBigDecimalOrNull()?.signum() == 0) {
        Text("No GST on this bill.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else if (preview == null) {
        Text("A missing rate is not treated as 0%.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}

@Composable
private fun MasterGstFields(form: CaptureForm, model: OperatingProjectionDto) {
    val gstFamily = model.subtype in setOf("TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP", "RETAIL_STORE", "RESTAURANT_FOOD", "CONSUMER_SERVICE", "STANDARD_PRODUCTION", "MADE_TO_ORDER")
    if (!gstFamily || model.gstTracking != "YES") return
    // The quick sheet's own tokens, adapted to the row component's theme shape.
    val sheetTheme = OperatingSheetTheme(
        accent = SheetAccent,
        accentSoft = SheetAccent.copy(alpha = 0.16f),
        canvas = BusinessSheetTokens.field,
        surface = BusinessSheetTokens.field,
        inset = SheetFieldBg,
        border = SheetBorder,
        ink = SheetInk,
        body = SheetMuted,
        warning = OperatingSheetWarning,
        negative = OperatingSheetNegative,
    )
    val product = form.masterKind in setOf("PRODUCT", "MATERIAL", "CONSUMABLE")
    val party = form.masterKind in setOf("CUSTOMER", "BUYER", "SUPPLIER")
    if (!product && !party) return
    if (party) {
        EditField("Delivery location", form.deliveryState, "Where goods usually go") { form.deliveryState = it }
    }
    Text(
        if (product) "Add GST Details (optional)" else "GST & Business Location",
        color = SheetAccent,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.clickable { form.gstDetailsOpen = !form.gstDetailsOpen },
    )
    if (!form.gstDetailsOpen) return
    if (product) {
        Text("Optional prices and tax for Sale / Purchase prefill.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        EditField("Sale price (optional)", form.unitPrice, "₹") {
            form.unitPrice = BusinessSetupAmountFormatting.formatIndianAmount(it)
        }
        EditField("Purchase price (optional)", form.purchasePrice, "₹") {
            form.purchasePrice = BusinessSetupAmountFormatting.formatIndianAmount(it)
        }
        ChoiceBlock(
            "GST",
            listOf("Use business default", "GST included in price", "GST added separately"),
            form.masterSaleIncludes.ifBlank { form.masterPurchaseIncludes },
        ) {
            // Sale and purchase GST inclusion are the same on a SKU.
            form.masterSaleIncludes = it
            form.masterPurchaseIncludes = it
        }
        ChoiceBlock("GST applicable", listOf("Yes", "No", "Not sure"), form.gstApplicable) { form.gstApplicable = it }
        ChoiceBlock("Classification", listOf("Taxable", "Exempt", "Nil-rated", "Non-GST"), form.gstClassification) { form.gstClassification = it }
        EditField("GST rate %", form.gstRate, "Your rate") { form.gstRate = it.filter { c -> c.isDigit() || c == '.' } }
        HsnLookupField(form)
        EditField("Effective from", form.gstEffectiveFrom, "YYYY-MM-DD optional") { form.gstEffectiveFrom = it.take(10) }
    } else {
        Text("Save their tax details for future transactions.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        ChoiceBlock("GST registration", listOf("Registered", "Unregistered", "Not sure"), form.partyGstRegistration) { form.partyGstRegistration = it }
        OperatingPickerRow(
            label = "Business state",
            value = form.businessState,
            theme = sheetTheme,
            placeholder = "Pick a state",
            onClick = { form.statePicker = StatePickerField.BUSINESS },
        )
        OperatingPickerRow(
            label = "Billing state",
            value = form.billingState,
            theme = sheetTheme,
            hint = IndiaStateCatalog.gstinStateHint(form.partyGstin, form.billingState),
            placeholder = "Pick a state",
            onClick = { form.statePicker = StatePickerField.BILLING },
        )
        EditField("GSTIN (Optional)", form.partyGstin, "Add their GST number if you have it") { form.partyGstin = it.uppercase().take(15) }
    }
}

/** Free in-API HSN search — pick fills HSN + suggested GST rate (overridable). */
@Composable
private fun HsnLookupField(form: CaptureForm) {
    val repo = remember { BusinessSliceRepository() }
    val scope = rememberCoroutineScope()
    var results by remember { mutableStateOf<List<HsnLookupResultDto>>(emptyList()) }
    var note by remember { mutableStateOf<String?>(null) }
    var searching by remember { mutableStateOf(false) }
    EditField("HSN Code (2/4/6/8)", form.hsn, "Search code or description") { raw ->
        form.hsn = raw.filter { it.isDigit() }.take(8)
        val q = form.hsn.ifBlank { raw.trim() }
        scope.launch {
            searching = true
            repo.searchHsn(q, 12).fold(
                onSuccess = {
                    results = it.results
                    note = it.note
                },
                onFailure = {
                    results = emptyList()
                    note = null
                },
            )
            searching = false
        }
    }
    if (searching) {
        Text("Looking up HSN…", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
    }
    results.take(8).forEach { row ->
        val rate = row.gstRate?.takeIf { it.isNotBlank() }
        Text(
            listOfNotNull(row.code, row.description.takeIf { it.isNotBlank() }, rate?.let { "$it%" }).joinToString(" · "),
            color = SheetInk,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .border(1.dp, SheetBorder, RoundedCornerShape(10.dp))
                .clickable {
                    form.hsn = row.code.filter { it.isDigit() }.take(8)
                    rate?.let {
                        form.gstRate = displayGstRate(it) ?: it
                        form.highlightGstRate = false
                    }
                    when (row.classification?.uppercase()) {
                        "EXEMPT" -> {
                            form.gstClassification = "Exempt"
                            form.gstApplicable = "No"
                        }
                        "NIL" -> {
                            form.gstClassification = "Nil-rated"
                            form.gstApplicable = "Yes"
                        }
                        "NON_GST" -> {
                            form.gstClassification = "Non-GST"
                            form.gstApplicable = "No"
                        }
                        "TAXABLE" -> {
                            form.gstClassification = "Taxable"
                            form.gstApplicable = "Yes"
                        }
                    }
                    results = emptyList()
                }
                .padding(horizontal = 10.dp, vertical = 8.dp),
        )
    }
    note?.takeIf { it.isNotBlank() }?.let {
        Text(it, color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
    }
}

@Composable
private fun TaxFxFields(
    currency: String,
    taxMode: String,
    taxAmount: String,
    originalCurrency: String,
    fxRate: String,
    onTaxMode: (String) -> Unit,
    onTaxAmount: (String) -> Unit,
    onOriginalCurrency: (String) -> Unit,
    onFxRate: (String) -> Unit,
    hideTax: Boolean = false,
) {
    if (!hideTax) {
        ChoiceBlock("Tax", listOf("Not configured", "Inclusive", "Exclusive"), taxMode, onSelect = onTaxMode)
        if (taxMode != "Not configured") {
            EditField("Tax amount", taxAmount, "0.00") { onTaxAmount(it.filter { c -> c.isDigit() || c == '.' }) }
        }
    }
    FieldRow {
        EditField("Original currency", originalCurrency, "USD", Modifier.weight(1f)) {
            onOriginalCurrency(it.filter { c -> c.isLetter() }.take(3).uppercase())
        }
        EditField("FX rate", fxRate, if (originalCurrency.isBlank()) "Needs currency" else "Required", Modifier.weight(1f)) {
            onFxRate(it.filter { c -> c.isDigit() || c == '.' })
        }
    }
    Text(
        "Amounts are saved in $currency. An FX rate is only needed when an original currency is set.",
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
}

@Composable
private fun ItemLine(
    itemName: String,
    quantity: String,
    unit: String,
    unitPrice: String,
    onItem: (String) -> Unit,
    onQuantity: (String) -> Unit,
    onUnit: (String) -> Unit,
    onPrice: (String) -> Unit,
    masters: List<OperatingMasterDto> = emptyList(),
    /** Purchase chips use buy price; sale/other use sell then MRP. */
    purchase: Boolean = false,
    /** Full SKU prefill (price + HSN + GST). When set, replaces chip price/unit wiring. */
    onMasterPick: ((OperatingMasterDto) -> Unit)? = null,
) {
    if (masters.isNotEmpty()) {
        Text("Saved items", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        masters.forEach { master ->
            Text(
                master.name,
                color = SheetInk,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .border(1.dp, SheetBorder, RoundedCornerShape(8.dp))
                    .clickable {
                        if (onMasterPick != null) {
                            onMasterPick(master)
                            return@clickable
                        }
                        onItem(master.name)
                        master.unit?.let { onUnit(OperatingSeedUoms.canonical(it).ifBlank { it }) }
                        val raw = if (purchase) {
                            master.purchasePrice
                        } else {
                            listOfNotNull(master.sellPrice, master.mrp).firstOrNull { !it.isNullOrBlank() }
                        }
                        val plain = raw
                            ?.removePrefix("₹")
                            ?.trim()
                            ?.let { amountPlain(it) }
                            ?.takeIf { it.isNotBlank() && it.toBigDecimalOrNull()?.signum() != 0 }
                        if (plain != null) {
                            onPrice(BusinessSetupAmountFormatting.formatIndianAmount(plain))
                        }
                    }
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            )
        }
    }
    EditField("Item", itemName, "Item name") { onItem(it) }
    FieldRow {
        EditField("Qty", quantity, "1", Modifier.weight(1f)) { onQuantity(it) }
        EditField("Unit", unit, "piece", Modifier.weight(1f)) { onUnit(it) }
        EditField("Price", unitPrice, "0", Modifier.weight(1f)) { onPrice(it) }
    }
    Text("Quantity, unit, and price stay on the sale or purchase. Stock changes only when you record that the goods were received or dispatched.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

@Composable
private fun OpenRecords(
    mode: String,
    readiness: List<OperatingPaymentDto>,
    selected: String,
    title: String? = null,
    empty: String? = null,
    onPick: (OperatingPaymentDto) -> Unit,
) {
    val rows = readiness.filter { row ->
        if (mode == "COLLECTION") row.relevance == "RECEIVABLE" else row.relevance == "PAYABLE" || row.relevance == "REIMBURSEMENT"
    }
    Text(
        if (rows.isEmpty()) {
            empty ?: if (mode == "COLLECTION") "No unpaid sale is open." else "No unpaid purchase or expense is open."
        } else {
            title ?: if (mode == "COLLECTION") "Unpaid sales" else "Unpaid purchases and expenses"
        },
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
    rows.forEach { row ->
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(if (selected == row.id) SheetHigh else Color.Transparent)
                .border(1.dp, if (selected == row.id) SheetAccent else SheetBorder, RoundedCornerShape(12.dp))
                .clickable { onPick(row) }
                .padding(10.dp),
        ) {
            Text(row.title, color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Text(
                listOfNotNull(row.counterpartyName, row.amount, row.dueAt).filter { it.isNotBlank() }.joinToString(" · "),
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
    }
}


// ---- DST / TRD Quick Add QA helpers (Figma `rknfN9EikSCdqmqXogR29o`) ----

/** True once the operator has typed or picked anything worth a Discard prompt. */
internal fun opsQaHasInput(form: CaptureForm): Boolean =
    form.amount.isNotBlank() || form.party.isNotBlank() || form.itemName.isNotBlank() ||
        form.note.isNotBlank() || form.quantity.isNotBlank() || form.savedLines.isNotEmpty() ||
        form.parentId.isNotBlank() || form.receivedAmount.isNotBlank() || form.paymentReference.isNotBlank()

private fun opsQaValidationInput(mode: String, form: CaptureForm, model: OperatingProjectionDto): DistributionCaptureValidation.Input {
    val key = mode.uppercase()
    val hasOpen = when (key) {
        "COLLECTION" -> model.paymentReadiness.any { it.relevance == "RECEIVABLE" }
        "PAYMENT" -> model.paymentReadiness.any { it.relevance == "PAYABLE" }
        "RETURN" -> {
            val customer = TradingReturnableSources.isCustomerReturn(form.returnDirection)
            model.activity.any { TradingReturnableSources.isEligible(it, customer) }
        }
        else -> true
    }
    // Compute order/shipment status the same way buildDraft does.
    val orderStatus = when {
        mode == "ORDER" -> when {
            form.choice.equals("Confirmed", ignoreCase = true) -> "CONFIRMED"
            form.choice.equals("Preparing", ignoreCase = true) || form.choice.equals("Scheduled", ignoreCase = true) -> "PREPARING"
            form.choice.equals("Ready", ignoreCase = true) -> "READY"
            form.choice.equals("Completed", ignoreCase = true) || form.choice.equals("Fulfilled", ignoreCase = true) -> "COMPLETED"
            form.choice.equals("Cancelled", ignoreCase = true) -> "CANCELLED"
            form.choice.equals("Draft", ignoreCase = true) -> "DRAFT"
            form.choice.contains("Open", ignoreCase = true) -> "PLACED"
            else -> "PLACED"
        }
        mode in setOf("SHIPMENT", "DELIVERY") -> when {
            form.choice.contains("deliver", ignoreCase = true) -> "DELIVERED"
            form.choice.contains("cancel", ignoreCase = true) -> "CANCELLED"
            form.choice.contains("placed", ignoreCase = true) -> "PLACED"
            else -> "IN_TRANSIT"
        }
        else -> null
    }
    return DistributionCaptureValidation.Input(
        mode = key,
        amount = if (key == "SALE" || key == "PURCHASE") form.amount.ifBlank { captureLinesTotalRaw(form).orEmpty() } else form.amount,
        party = form.party,
        paymentChoice = form.choice,
        receivedAmount = form.receivedAmount,
        parentId = form.parentId,
        hasOpenSource = hasOpen,
        method = form.detail,
        reference = form.paymentReference,
        item = form.purpose.ifBlank { form.itemName },
        quantity = form.quantity,
        stockAction = form.stockAction,
        stockReason = form.stockReason,
        expenseCategory = form.expenseGroup.ifBlank { form.expenseCategory },
        returnReason = form.returnReason,
        channel = form.channel,
        orderStatus = orderStatus ?: "",
    )
}

/** Adds the DST/TRD contract extras (method, reference, expense detail, stock reason code). */
private fun opsQaEnrichContract(mode: String, form: CaptureForm, draft: OperatingCaptureDraft): OperatingCaptureDraft {
    val base = draft.contract ?: com.example.momentra.data.api.OperatingContractBody()
    val method = DistributionQuickAddCopy.paymentMethodCode(form.detail)
    val reference = form.paymentReference.trim().ifBlank { null }
    val detailed = form.entryMode.contains("Detail", ignoreCase = true)
    val enriched = when (mode.uppercase()) {
        "COLLECTION", "PAYMENT" -> base.copy(paymentMethod = method, paymentReference = reference)
        "SPEND" -> base.copy(
            paymentMethod = method,
            paymentReference = reference,
            expenseSubcategory = if (detailed) form.expenseCategory.trim().ifBlank { null } else null,
            purpose = if (detailed) form.purpose.trim().ifBlank { null } else null,
        )
        "STOCK" -> {
            val code = OperatingStockReasons.reasonCode(form.stockReason)
            if (code == "loss" || code == "expiry") base.copy(stockReason = code) else return draft
        }
        "BUDGET", "TARGET" -> base.copy(budgetPeriodKind = "MONTH")
        else -> return draft
    }
    return draft.copy(contract = enriched)
}

/** Sticky meta for Distribution sheets (`5:7126`, `44:17332`, `5:7447`, `5:12352`, empty states). */
private fun opsQaFooter(mode: String, form: CaptureForm, model: OperatingProjectionDto): String? {
    val key = mode.uppercase()
    return when (key) {
        "SALE" -> DistributionQuickAddCopy.saleFooter(
            form.choice.ifBlank { "Received" },
            form.amount.ifBlank { captureLinesTotalRaw(form).orEmpty() },
            form.receivedAmount,
        )
        "COLLECTION" -> if (model.paymentReadiness.none { it.relevance == "RECEIVABLE" }) DistributionQuickAddCopy.stickyEmpty(key) else null
        "PAYMENT" -> if (model.paymentReadiness.none { it.relevance == "PAYABLE" }) DistributionQuickAddCopy.stickyEmpty(key) else null
        "STOCK" -> DistributionQuickAddCopy.stockFooter(form.stockAction.ifBlank { "Set current" }, form.priorOnHand, form.quantity, form.unit)
        "RETURN" -> {
            val toStock = form.goodsOutcome.ifBlank { "To stock" } == "To stock"
            if (form.returnDirection.startsWith("Supplier")) {
                DistributionQuickAddCopy.supplierReturnFooter(form.amount, form.quantity, form.unit, toStock)
            } else {
                val sourceExists = model.activity.any { it.eventType == "SALE" && it.approvalStatus != "REJECTED" }
                if (!sourceExists) DistributionQuickAddCopy.stickyEmpty(key)
                else DistributionQuickAddCopy.customerReturnFooter(form.amount, form.quantity, form.unit, toStock)
            }
        }
        "BUDGET", "TARGET" -> DistributionQuickAddCopy.budgetFootnote(opsQaPlanVersion(model, form))
        else -> null
    }
}

/** Effective plan version on this Moment (BUDGET revisions posted so far; v1 when none). */
private fun opsQaPlanVersion(model: OperatingProjectionDto, form: CaptureForm): Int {
    val target = form.choice.contains("target", ignoreCase = true)
    val revisions = model.activity.count { row ->
        row.eventType == (if (target) "TARGET" else "BUDGET") && row.approvalStatus != "REJECTED"
    }
    return revisions.coerceAtLeast(1)
}

@Composable
private fun OpsQaFieldError(form: CaptureForm, key: String) {
    val message = form.fieldErrors[key] ?: return
    Text(
        message,
        color = Color(0xFFF87171),
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        modifier = Modifier.padding(top = 2.dp),
    )
}

/** Reference row shows when the method requires one (UPI / Cheque) on both verticals. */
internal fun opsQaShowsReference(distribution: Boolean, methodLabel: String?): Boolean =
    DistributionQuickAddCopy.referenceRequired(methodLabel)

/** Reference / UTR / cheque no. — required for UPI and Cheque (`43:16820`). */
@Composable
private fun OpsQaReferenceField(form: CaptureForm) {
    EditField(
        DistributionQuickAddCopy.referenceLabel(form.detail),
        form.paymentReference,
        if (DistributionQuickAddCopy.referenceRequired(form.detail)) "Required" else "Optional",
    ) {
        form.paymentReference = it
        if (form.fieldErrors.containsKey("reference")) form.fieldErrors = form.fieldErrors - "reference"
    }
    OpsQaFieldError(form, "reference")
}

/** Empty source card — NOTHING TO COLLECT / PAY / RETURN (`39:15815`, `44:17101`, `44:17159`). */
@Composable
private fun OpsQaEmptyCard(title: String, body: String) {
    val chrome = LocalOperatingCaptureChrome.current
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xFF111827))
            .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(16.dp))
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(title, color = chrome.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = 0.8.sp)
        Text(body, color = Color(0xFFC7D1E0), fontFamily = PlusJakartaSans, fontSize = 13.sp, lineHeight = 19.sp)
    }
}

/** Brief placeholder shown while a chip handoff (Hold DO, Delivery) fires the next sheet. */
@Composable
private fun OpsQaHandoffPlaceholder(message: String) {
    val chrome = LocalOperatingCaptureChrome.current
    Box(
        Modifier
            .fillMaxWidth()
            .padding(vertical = 32.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            message,
            color = chrome.hint,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
        )
    }
}

/** DST-QA-08 `5:6839` — PREVIEW · V2 → V3 · OCT 2026, previous → new, delta. */
@Composable
private fun OpsQaBudgetPreview(form: CaptureForm, model: OperatingProjectionDto) {
    val chrome = LocalOperatingCaptureChrome.current
    val target = form.choice.contains("target", ignoreCase = true)
    val previous = if (target) model.target?.value else model.budget?.amount
    val version = opsQaPlanVersion(model, form)
    val period = form.eventDate.format(DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH))
    val prevBd = DistributionQuickAddCopy.parse(previous)
    val newBd = DistributionQuickAddCopy.parse(form.amount)
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xFF111827))
            .border(1.dp, chrome.accent.copy(alpha = 0.35f), RoundedCornerShape(16.dp))
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(DistributionQuickAddCopy.budgetPreviewTitle(version, period), color = chrome.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 11.sp, letterSpacing = 0.8.sp)
        Text(
            "Previous ${prevBd?.let { DistributionQuickAddCopy.inr(it) } ?: "—"} → New ${newBd?.let { DistributionQuickAddCopy.inr(it) } ?: "—"}",
            color = Color.White,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 14.sp,
        )
        DistributionQuickAddCopy.budgetDelta(previous, form.amount)?.let {
            Text(it, color = Color(0xFFC7D1E0), fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        Text("Prior version kept", color = Color(0xFF8B97AD), fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}


@Composable
private fun RestaurantPosCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
    channels: List<String>,
) {
    val lanes = listOf("In-dining", "Cloud", "Takeaway")
    val lane = form.posLane.ifBlank { "In-dining" }
    ChoiceBlock("Service", lanes, lane) { form.posLane = it }
    ChoiceBlock(
        "Entry",
        listOf("Quick amount", "Itemized"),
        if (RestaurantCapture.isItemized(form.entryMode)) "Itemized" else "Quick amount",
    ) { form.entryMode = it }
    if (RestaurantCapture.isItemized(form.entryMode)) {
        ItemLine(
            form.itemName, form.quantity, form.unit, form.unitPrice,
            { form.itemName = it }, { form.quantity = it }, { form.unit = it }, { form.unitPrice = it },
            model.masters.orEmpty(),
            onMasterPick = { master ->
                form.itemName = master.name
                form.productMasterId = master.id.takeUnless { it.startsWith("local-") || it.startsWith("seed-") }
                form.unit = master.unit?.ifBlank { form.unit } ?: form.unit
                if (form.quantity.isBlank()) form.quantity = "1"
            },
        )
        BusinessAddLineButton(form, label = "+ Add line")
        BusinessPosLineCart(form, currency, title = "Items")
        Text("Itemized lines post the bill. Recipe auto-consumption is not applied.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else {
        AmountBlock("Quick amount", currency, form.amount, "Never moves stock") { form.amount = it }
        Text("A quick amount posts the tender only. It never moves stock.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
    when (lane) {
        "In-dining" -> {
            EditField("Table", form.tableName, "Required") { form.tableName = it }
            EditField("Covers", form.covers, "Optional") { form.covers = it }
            EditField("Service charge", form.serviceCharge, "Optional") { form.serviceCharge = it }
        }
        "Cloud" -> {
            EditField("Platform order id", form.platformOrderId, "Required") { form.platformOrderId = it }
            Text("This bill posts revenue now. Platform settlement is a later Collection.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        else -> {
            EditField("Packaging", form.packaging, "Optional") { form.packaging = it }
        }
    }
    if (channels.isNotEmpty()) ChoiceBlock("Channel", channels, form.channel) { form.channel = it }
    else EditField("Channel", form.channel, "Required") { form.channel = it }
    EditField("Customer", form.party, "Required when a balance remains") { form.party = it }
    ChoiceBlock("Payment state", listOf("Received", "Part paid", "Pay later"), form.choice.ifBlank { "Received" }) { form.choice = it }
    if (form.choice == "Part paid") EditField("Received now", form.receivedAmount, "Required") { form.receivedAmount = it }
    if (model.gstTracking == "YES") GstPriceFields(form, model, purchase = false)
    form.fieldErrors.forEach { (_, message) ->
        Text(message, color = Color(0xFFF87171), fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}

@Composable
private fun RestaurantOrderCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
    channels: List<String>,
    purchaseOrder: Boolean,
) {
    val purchase = purchaseOrder || RestaurantCapture.isPurchaseOrder("ORDER", form.orderSideLabel)
    if (purchase && form.orderSideLabel.isBlank()) form.orderSideLabel = "Purchase order"
    if (!purchase) form.orderSideLabel = "Sales order"
    if (channels.isNotEmpty()) ChoiceBlock(if (purchase) "Supplier channel" else "Order channel", channels, form.channel) { form.channel = it }
    else EditField(if (purchase) "Supplier channel" else "Order channel", form.channel, if (purchase) "Optional" else "Required") { form.channel = it }
    ChoiceBlock(
        "Order status",
        if (purchase) RestaurantCapture.purchaseOrderStatuses() else RestaurantCapture.salesOrderStatuses(),
        form.choice.ifBlank { if (purchase) "Placed" else "Accepted" },
    ) { form.choice = it }
    model.activity.filter { it.eventType == "ORDER" }.forEach { row ->
        TextButton(onClick = { form.parentId = row.id }) {
            Text(if (form.parentId == row.id) "Updating ${row.title}" else row.title, color = Color.White, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        }
    }
    EditField(if (purchase) "Supplier" else "Guest or customer", form.party, if (purchase) "Required" else "Optional") { form.party = it }
    AmountBlock(if (purchase) "Commitment amount" else "Estimated amount", currency, form.amount, if (purchase) "Commitment only" else "Pipeline only") { form.amount = it }
    ReadField("Order time", form.dateText) { form.dateOpen = true }
    Text(
        if (purchase) "A purchase order is a commitment. It never posts a bill, stock, or GST."
        else "A sales order does not post a sale. Bill the ticket when you take payment.",
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
}

@Composable
private fun RestaurantKotSendCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    channels: List<String>,
) {
    if (channels.isNotEmpty()) ChoiceBlock("Order channel", channels, form.channel) { form.channel = it }
    else EditField("Order channel", form.channel, "Required") { form.channel = it }
    EditField("Table", form.tableName, "Optional") { form.tableName = it }
    EditField("Covers", form.covers, "Optional") { form.covers = it }
    EditField("KOT id", form.kotId, "Auto if blank") { form.kotId = it }
    ItemLine(
        form.itemName, form.quantity, form.unit, form.unitPrice,
        { form.itemName = it }, { form.quantity = it }, { form.unit = it }, { form.unitPrice = it },
        model.masters.orEmpty(),
    )
    Text(
        "+ Add held line",
        color = RestaurantEmber.ember,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.sp,
        modifier = Modifier.clickable {
            val name = form.itemName.trim()
            if (name.isBlank()) return@clickable
            form.heldLines = form.heldLines + com.example.momentra.data.api.OperatingKotHeldLineBody(
                itemName = name,
                quantity = form.quantity.trim().ifBlank { null },
                unit = form.unit.trim().ifBlank { null },
                note = form.note.trim().ifBlank { null },
                held = true,
            )
            form.itemName = ""
            form.quantity = ""
        },
    )
    form.heldLines.forEach { line ->
        Text(
            listOfNotNull(line.itemName, line.quantity, line.unit).joinToString(" · "),
            color = SheetInk,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
        )
    }
    Text("KOT Send never posts revenue or stock.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

@Composable
private fun RestaurantKotFireCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
) {
    val tickets = model.activity.filter { RestaurantCapture.isKotTicket(it) }
    Text(
        if (tickets.isEmpty()) "No kitchen tickets in activity yet." else "Choose the ticket to fire. Held lines are released; nothing is billed.",
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
    tickets.take(16).forEach { row ->
        val on = form.parentId == row.id
        val label = listOfNotNull(
            RestaurantCapture.kotTicketId(row) ?: row.title.ifBlank { "KOT" },
            row.tableName ?: row.tableNumber,
            row.channelName,
        ).joinToString(" · ")
        Text(
            label,
            color = if (on) SheetInk else SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(if (on) SheetHigh else Color.Transparent)
                .clickable {
                    form.parentId = row.id
                    form.kotId = RestaurantCapture.kotTicketId(row).orEmpty()
                }
                .padding(8.dp),
        )
    }
    EditField("KOT id", form.kotId, "Required if no ticket is picked") { form.kotId = it }
    Text("KOT Fire never posts revenue or stock.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

@Composable
private fun RestaurantKotReprintCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    momentId: String?,
    repo: BusinessSliceRepository = remember { BusinessSliceRepository() },
) {
    val tickets = model.activity.filter { RestaurantCapture.isKotTicket(it) }
    var document by remember { mutableStateOf<OperatingDocumentDto?>(null) }
    var loading by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }
    Text(
        if (tickets.isEmpty()) "No kitchen tickets to reprint yet." else "Reprint loads the same ticket. It never posts a new order.",
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
    tickets.take(16).forEach { row ->
        val on = form.reprintSourceId == row.id
        val kotId = RestaurantCapture.kotTicketId(row)
        Text(
            listOfNotNull(kotId ?: row.title, row.tableName ?: row.tableNumber).joinToString(" · "),
            color = if (on) SheetInk else SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(if (on) SheetHigh else Color.Transparent)
                .clickable {
                    form.reprintSourceId = row.id
                    form.kotId = kotId.orEmpty()
                    form.parentId = row.id
                }
                .padding(8.dp),
        )
    }
    val mid = momentId
    val eventId = form.reprintSourceId
    LaunchedEffect(mid, eventId) {
        if (mid.isNullOrBlank() || eventId.isBlank()) {
            document = null
            return@LaunchedEffect
        }
        loading = true
        error = null
        repo.getOperatingDocument(mid, eventId, RestaurantCapture.reprintKind()).fold(
            onSuccess = {
                document = it
                loading = false
                if (!RestaurantCapture.isValidKotReprint(it, form.kotId.ifBlank { null })) {
                    error = "This document is not a KOT reprint of the same ticket."
                }
            },
            onFailure = {
                loading = false
                document = null
                error = it.message ?: "Could not load the KOT."
            },
        )
    }
    if (loading) Text("Loading ticket…", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    error?.let { Text(it, color = Color(0xFFF87171), fontFamily = PlusJakartaSans, fontSize = 12.sp) }
    document?.let { doc ->
        val kot = doc.kot
        SummaryCard(
            "KOT ${doc.documentNumber.ifBlank { kot?.kotId.orEmpty() }}",
            listOfNotNull(
                "Reprint: ${doc.reprint}",
                kot?.tableName?.let { "Table $it" },
                kot?.covers?.let { "Covers $it" },
                kot?.platformOrderId?.let { "Platform $it" },
                kot?.packaging?.let { "Packaging $it" },
                kot?.kotAction?.let { "Action $it" },
            ),
        )
        kot?.heldLines.orEmpty().forEach { line ->
            Text(
                listOfNotNull(line.itemName, line.quantity, line.unit).joinToString(" · "),
                color = SheetInk,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        }
    }
}
