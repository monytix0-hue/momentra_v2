package com.example.momentra.ui.shell.business.manufacturing

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.async
import kotlinx.coroutines.launch
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.R
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.ui.shell.business.appstate.BusinessAppStateAccent
import com.example.momentra.ui.shell.business.appstate.BusinessAppStateBody
import com.example.momentra.ui.shell.business.appstate.BusinessAppStatePhase
import com.example.momentra.ui.shell.business.appstate.BusinessAppStateScreen
import com.example.momentra.ui.shell.business.appstate.BusinessAppStateSpecs
import com.example.momentra.ui.shell.business.shared.BusinessMomentFamilyConfig
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.shared.OperatingCaptureSheet
import com.example.momentra.ui.shell.business.shared.OperatingChromeState
import com.example.momentra.ui.shell.business.shared.OperatingQaController
import com.example.momentra.ui.shell.business.shared.OperatingQaOverlay
import com.example.momentra.ui.shell.business.shared.OperatingQaState
import com.example.momentra.ui.shell.business.shared.OperatingQaStates
import com.example.momentra.ui.shell.business.shared.OperatingSheetScrim
import com.example.momentra.ui.shell.business.shared.OperatingTab
import com.example.momentra.ui.shell.business.shared.OperatingV12HubScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12LifeScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12MemoryScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12MomentsScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12PulseScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12Theme
import com.example.momentra.ui.shell.business.shared.hasUsefulPulseChrome
import com.example.momentra.ui.shell.business.trading.TradingEventDraft
import com.example.momentra.ui.theme.ManufacturingAmber
import com.example.momentra.ui.theme.PlusJakartaSans
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.draw.clip
import com.example.momentra.ui.theme.generated.BusinessTokens

/** Domain palette manufacturing — MFG-PULSE-v12 / MFG-HUB-v3 amber on zinc. */
internal val MfgBg = BusinessTokens.Colors.MANUFACTURINGCanvas
internal val MfgSurface = BusinessTokens.Colors.MANUFACTURINGSurface
internal val MfgBrand = BusinessTokens.Colors.MANUFACTURINGAccent
internal val MfgAccentSoft = BusinessTokens.Colors.MANUFACTURINGAccentSoft

typealias ManufacturingEventDraft = TradingEventDraft

@Composable
fun ManufacturingActive(
    model: OperatingProjectionDto,
    tab: OperatingTab,
    onOpenQuickAdd: () -> Unit,
    onRecord: suspend (ManufacturingEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    companyId: String? = null,
    momentId: String? = null,
    modifier: Modifier = Modifier,
) {
    val theme = remember { OperatingV12Theme.manufacturing() }
    val resolvedMomentId = momentId ?: OperatingChromeState.momentId
    var viewAll by remember { mutableStateOf<String?>(null) }
    val openViewAll: (String) -> Unit = { viewAll = it }
    LaunchedEffect(Unit) {
        OperatingChromeState.storyAccent = ManufacturingAmber.accent
        OperatingChromeState.storyAccentSoft = ManufacturingAmber.accent
        OperatingChromeState.storySurface = ManufacturingAmber.canvasDeep
    }
    val openCapture: (String) -> Unit = { code ->
        resolvedMomentId?.let { BusinessMomentFamilyConfig.setPendingQuickAdd(it, code) }
        OperatingChromeState.quickAddHint = code.uppercase()
        onOpenQuickAdd()
    }

    Box(modifier.fillMaxSize().background(theme.canvas)) {
        if (tab == OperatingTab.QUICK_ADD) {
            ManufacturingQuickAddHub(
                model = model,
                onRecord = onRecord,
                onDecide = onDecide,
                momentId = resolvedMomentId,
            )
        } else if (tab == OperatingTab.PULSE && !model.hasUsefulPulseChrome()) {
            BusinessAppStateBody(
                spec = BusinessAppStateSpecs.spec(
                    BusinessAppStateScreen.Pulse,
                    BusinessAppStatePhase.Empty,
                ),
                accent = BusinessAppStateAccent.Amber,
                onPrimary = { openCapture("PRODUCTION") },
                onSecondary = onOpenQuickAdd,
            )
        } else {
            Column(
                Modifier
                    .fillMaxSize()
                    .background(theme.canvas)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                if (tab == OperatingTab.PULSE || tab == OperatingTab.LIFE) {
                    ManufacturingP1BoardStrip(model, onViewAll = openViewAll)
                }
                when (tab) {
                    OperatingTab.PULSE -> OperatingV12PulseScreen(
                        model = model,
                        theme = theme,
                        onCapture = openCapture,
                        onViewAll = openViewAll,
                        onOpenRow = { OperatingChromeState.editing = it },
                    )
                    OperatingTab.MOMENTS -> OperatingV12MomentsScreen(
                        model = model,
                        theme = theme,
                        onCapture = openCapture,
                        onViewAll = openViewAll,
                        onOpenRow = { OperatingChromeState.editing = it },
                    )
                    OperatingTab.LIFE -> OperatingV12LifeScreen(
                        model = model,
                        theme = theme,
                        onCapture = openCapture,
                        onViewAll = openViewAll,
                        onOpenRow = { OperatingChromeState.editing = it },
                    )
                    OperatingTab.MEMORY -> OperatingV12MemoryScreen(
                        model = model,
                        theme = theme,
                        onCapture = openCapture,
                        onStory = { OperatingChromeState.storyConfigOpen = true },
                        onViewAll = openViewAll,
                        onOpenRow = { OperatingChromeState.editing = it },
                    )
                    OperatingTab.QUICK_ADD -> Unit
                }
            }
        }
        viewAll?.let { code ->
            val mid = resolvedMomentId
            if (!mid.isNullOrBlank()) {
                OperatingSheetScrim(
                    onDismiss = { viewAll = null },
                    accent = MfgBrand,
                    surface = MfgSurface,
                    border = ManufacturingAmber.chipStroke,
                    expandFully = true,
                ) {
                    ManufacturingViewAllSheet(
                        widgetId = code,
                        momentId = mid,
                        model = model,
                        onDismiss = { viewAll = null },
                    )
                }
            }
        }
        com.example.momentra.ui.shell.business.shared.OperatingChromeSheets(model, companyId)
    }
}

@Composable
fun ManufacturingQuickAddHub(
    model: OperatingProjectionDto,
    onRecord: suspend (ManufacturingEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    momentId: String? = null,
) {
    val allowed = model.quickAdds.map { it.code }.toSet()
    var sheet by remember { mutableStateOf<ManufacturingSheet?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var approvalOpen by remember { mutableStateOf(false) }
    var chromeNotice by remember { mutableStateOf<String?>(null) }
    val theme = remember { OperatingV12Theme.manufacturing() }
    val qa = remember { OperatingQaController() }
    val hubScope = rememberCoroutineScope()

    fun resolveSheet(code: String): ManufacturingSheet? {
        val hint = code.uppercase()
        return ManufacturingSheet.entries.firstOrNull { it.captureMode == hint || it.name == hint }
            ?: when (hint) {
                "CUSTOMER_ORDER", "ORDER" -> ManufacturingSheet.ORDER
                "SHIPMENT", "DELIVERY" -> ManufacturingSheet.DELIVERY
                "SPEND", "EXPENSE" -> ManufacturingSheet.SPEND
                "BUDGET", "TARGET" -> ManufacturingSheet.BUDGET
                "UPDATE" -> ManufacturingSheet.UPDATE
                "ISSUE" -> ManufacturingSheet.ISSUE
                "REWORK" -> ManufacturingSheet.REWORK
                "APPROVAL", "REIMBURSE" -> ManufacturingSheet.APPROVAL
                "HOLD" -> ManufacturingSheet.HOLD
                "TRANSFER" -> ManufacturingSheet.TRANSFER
                "REPRINT" -> ManufacturingSheet.REPRINT
                else -> null
            }
    }

    fun openFromCode(code: String) {
        val hint = code.uppercase()
        when (hint) {
            "APPROVAL", "REIMBURSE" -> approvalOpen = true
            else -> sheet = resolveSheet(hint) ?: ManufacturingSheet.UPDATE
        }
    }

    LaunchedEffect(momentId) {
        val pending = momentId?.let { BusinessMomentFamilyConfig.consumePendingQuickAdd(it) }
        if (!pending.isNullOrBlank()) openFromCode(pending)
    }
    LaunchedEffect(OperatingChromeState.quickAddHint) {
        val hint = OperatingChromeState.quickAddHint ?: return@LaunchedEffect
        OperatingChromeState.quickAddHint = null
        openFromCode(hint)
    }

    Box(Modifier.fillMaxSize()) {
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            OperatingV12HubScreen(
                model = model,
                theme = theme,
                onCapture = { code -> openFromCode(code) },
                onOpenMasters = { tabName -> OperatingChromeState.mastersOpen = tabName },
            )
            chromeNotice?.let {
                Text(it, color = MfgAccentSoft, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            error?.let {
                Text(it, color = ManufacturingAmber.negative, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            Text(
                "Review approvals",
                color = MfgBrand,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .clickable { approvalOpen = true }
                    .padding(vertical = 4.dp),
            )
        }

        val createMaster: suspend (String, String, String?, String?) -> Unit = { kind, name, unit, conversion ->
            onRecord(
                ManufacturingEventDraft(
                    eventType = "UPDATE",
                    title = name,
                    amount = null,
                    note = null,
                    channelName = null,
                    counterpartyName = null,
                    paymentStatus = null,
                    unit = unit,
                    itemName = name,
                    masterKind = kind,
                    conversionToBase = conversion,
                ),
            )
        }

        suspend fun submitDraft(draft: ManufacturingEventDraft, dismiss: () -> Unit) {
            qa.overlay = OperatingQaState.Saving
            qa.backgrounded = false
            val job = hubScope.async { runCatching { onRecord(draft) } }
            hubScope.launch {
                val result = job.await()
                result
                    .onSuccess {
                        val stillOpen = !qa.backgrounded
                        qa.reset()
                        error = null
                        if (stillOpen) dismiss()
                        OperatingQaStates.showSaved(MfgBrand)
                    }
                    .onFailure {
                        if (qa.backgrounded) {
                            qa.reset()
                            error = it.message ?: "Could not save"
                        } else {
                            qa.overlay = OperatingQaStates.stateForFailure(it.message)
                        }
                    }
            }
            job.await().getOrThrow()
        }

        sheet?.let { open ->
            OperatingSheetScrim(
                onDismiss = { qa.requestDismiss { sheet = null } },
                accent = MfgBrand,
                surface = MfgSurface,
                border = ManufacturingAmber.chipStroke,
                expandFully = true,
            ) {
                OperatingCaptureSheet(
                    title = open.title,
                    icon = open.hubIcon,
                    eventType = open.eventType,
                    mode = open.captureMode,
                    model = model,
                    channelLabel = "Line / store",
                    variant = "standard",
                    onDismiss = { qa.requestDismiss { sheet = null } },
                    onSubmit = { draft ->
                        submitDraft(draft.toManufacturing()) { sheet = null }
                    },
                    onDecide = onDecide,
                    onCreateMaster = if ("UPDATE" in allowed) createMaster else null,
                    onDirtyChange = { qa.dirty = it },
                    onValidationFailed = { qa.overlay = OperatingQaState.Validation },
                )
            }
        }
        if (approvalOpen) {
            OperatingSheetScrim(
                onDismiss = { approvalOpen = false },
                accent = MfgBrand,
                surface = MfgSurface,
                border = ManufacturingAmber.chipStroke,
                expandFully = true,
            ) {
                OperatingCaptureSheet(
                    title = "Approval / Reimbursement",
                    icon = R.drawable.qa_shield,
                    eventType = "APPROVAL",
                    mode = "APPROVAL",
                    model = model,
                    variant = "standard",
                    onDismiss = { approvalOpen = false },
                    onSubmit = { draft ->
                        submitDraft(draft.toManufacturing()) { approvalOpen = false }
                    },
                    onDecide = onDecide,
                )
            }
        }
        qa.overlay?.let { state ->
            OperatingQaOverlay(
                state = state,
                onSecondary = { qa.onSecondary() },
                onPrimary = {
                    qa.onPrimary {
                        sheet = null
                        approvalOpen = false
                    }
                },
            )
        }
    }
}

private enum class ManufacturingSheet(
    val title: String,
    val eventType: String,
) {
    SALE("Record Sale", "SALE"),
    PURCHASE("Record Purchase", "PURCHASE"),
    SPEND("Record Expense", "SPEND"),
    PAYMENT("Record Payment", "PAYMENT"),
    COLLECTION("Record Collection", "COLLECTION"),
    BUDGET("Budget / Target Revision", "BUDGET"),
    PRODUCTION("Record Production", "PRODUCTION"),
    UPDATE("Post Update / Issue", "UPDATE"),
    ISSUE("Post Update / Issue", "ISSUE"),
    STOCK("Stock Update", "STOCK"),
    ORDER("Order", "CUSTOMER_ORDER"),
    DELIVERY("Delivery", "DELIVERY"),
    RETURN("Return / Credit Note", "RETURN"),
    HOLD("Hold work order", "HOLD"),
    TRANSFER("Transfer stock / WIP", "TRANSFER"),
    REPRINT("Reprint invoice / job card", "REPRINT"),
    REWORK("Rework / scrap / job work", "STOCK"),
    APPROVAL("Approval / Reimbursement", "APPROVAL"),
}

private val ManufacturingSheet.hubIcon: Int
    get() = when (this) {
        ManufacturingSheet.SALE, ManufacturingSheet.SPEND -> R.drawable.qa_receipt
        ManufacturingSheet.PURCHASE -> R.drawable.qa_wallet
        ManufacturingSheet.PAYMENT -> R.drawable.qa_credit_card
        ManufacturingSheet.COLLECTION, ManufacturingSheet.RETURN -> R.drawable.qa_arrow_left_right
        ManufacturingSheet.BUDGET -> R.drawable.qa_budget
        ManufacturingSheet.PRODUCTION -> R.drawable.qa_clipboard
        ManufacturingSheet.UPDATE -> R.drawable.qa_message
        ManufacturingSheet.ISSUE -> R.drawable.qa_alert
        ManufacturingSheet.STOCK -> R.drawable.qa_package
        ManufacturingSheet.ORDER, ManufacturingSheet.HOLD -> R.drawable.qa_clipboard
        ManufacturingSheet.DELIVERY -> R.drawable.qa_shipment
        ManufacturingSheet.TRANSFER, ManufacturingSheet.REWORK -> R.drawable.qa_package
        ManufacturingSheet.REPRINT -> R.drawable.qa_receipt
        ManufacturingSheet.APPROVAL -> R.drawable.qa_shield
    }

private val ManufacturingSheet.captureMode: String
    get() = when (this) {
        ManufacturingSheet.SALE -> "SALE"
        ManufacturingSheet.PURCHASE -> "PURCHASE"
        ManufacturingSheet.SPEND -> "SPEND"
        ManufacturingSheet.PAYMENT -> "PAYMENT"
        ManufacturingSheet.COLLECTION -> "COLLECTION"
        ManufacturingSheet.BUDGET -> "BUDGET"
        ManufacturingSheet.PRODUCTION -> "PRODUCTION"
        ManufacturingSheet.UPDATE -> "UPDATE"
        ManufacturingSheet.ISSUE -> "ISSUE"
        ManufacturingSheet.STOCK -> "STOCK"
        ManufacturingSheet.ORDER -> "ORDER"
        ManufacturingSheet.DELIVERY -> "DELIVERY"
        ManufacturingSheet.RETURN -> "RETURN"
        ManufacturingSheet.HOLD -> "HOLD"
        ManufacturingSheet.TRANSFER -> "TRANSFER"
        ManufacturingSheet.REPRINT -> "REPRINT"
        ManufacturingSheet.REWORK -> "REWORK"
        ManufacturingSheet.APPROVAL -> "APPROVAL"
    }

private fun OperatingCaptureDraft.toManufacturing() = ManufacturingEventDraft(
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
    rejectedQuantity = rejectedQuantity,
    idempotencyKey = idempotencyKey,
)

/**
 * P1 board strip: open quotes (MTO), low stock, shortages, warehouses from `projection.manufacturing`.
 * Each chip opens its View-all (M04 quotes, L04 operations, M03 warehouses). Absent data shows nothing.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ManufacturingP1BoardStrip(model: OperatingProjectionDto, onViewAll: (String) -> Unit) {
    val chips = ManufacturingP1.boardChips(model.manufacturing, ManufacturingCapture.isMto(model.subtype))
    if (chips.isEmpty()) return
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        chips.forEach { chip ->
            val target = when {
                chip.startsWith("Open quotes") || chip.startsWith("Expired") -> "M04"
                chip.startsWith("Warehouses") -> "M03"
                else -> "L04"
            }
            val alert = chip.startsWith("Low stock") || chip.startsWith("Shortages") || chip.startsWith("Expired")
            Text(
                chip,
                color = if (alert) ManufacturingAmber.warning else ManufacturingAmber.textPrimary,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 12.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(ManufacturingAmber.chip)
                    .clickable { onViewAll(target) }
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            )
        }
    }
}
