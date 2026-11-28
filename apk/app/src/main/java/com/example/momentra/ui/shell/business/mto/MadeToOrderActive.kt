package com.example.momentra.ui.shell.business.mto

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
import androidx.compose.ui.graphics.Color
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
import com.example.momentra.ui.shell.business.shared.hubPaletteFor
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.manufacturing.ManufacturingViewAllSheet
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
import com.example.momentra.ui.theme.MadeToOrderAmber
import com.example.momentra.ui.theme.PlusJakartaSans

typealias MadeToOrderEventDraft = TradingEventDraft

@Composable
fun MadeToOrderActive(
    model: OperatingProjectionDto,
    tab: OperatingTab,
    onOpenQuickAdd: () -> Unit,
    onRecord: suspend (MadeToOrderEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    companyId: String? = null,
    momentId: String? = null,
    modifier: Modifier = Modifier,
) {
    val theme = remember { OperatingV12Theme.madeToOrder() }
    val resolvedMomentId = momentId ?: OperatingChromeState.momentId
    var viewAll by remember { mutableStateOf<String?>(null) }
    val openViewAll: (String) -> Unit = { viewAll = it }
    LaunchedEffect(Unit) {
        OperatingChromeState.storyAccent = Color(0xFFFBBF24)
        OperatingChromeState.storyAccentSoft = Color(0xFFF59E0B)
        OperatingChromeState.storySurface = Color(0xFF090D16)
    }
    val openCapture: (String) -> Unit = { code ->
        resolvedMomentId?.let { BusinessMomentFamilyConfig.setPendingQuickAdd(it, code) }
        OperatingChromeState.quickAddHint = code.uppercase()
        onOpenQuickAdd()
    }

    Box(modifier.fillMaxSize().background(theme.canvas)) {
        if (tab == OperatingTab.QUICK_ADD) {
            MadeToOrderQuickAddHub(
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
                accent = BusinessAppStateAccent.Flame,
                onPrimary = { openCapture("QUOTATION") },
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
                    accent = MadeToOrderAmber.accent,
                    surface = MadeToOrderAmber.surface,
                    border = Color.White.copy(alpha = 0.08f),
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
fun MadeToOrderQuickAddHub(
    model: OperatingProjectionDto,
    onRecord: suspend (MadeToOrderEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    momentId: String? = null,
) {
    val allowed = model.quickAdds.map { it.code }.toSet()
    var sheet by remember { mutableStateOf<MtoSheet?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var approvalOpen by remember { mutableStateOf(false) }
    var chromeNotice by remember { mutableStateOf<String?>(null) }
    val theme = remember { OperatingV12Theme.madeToOrder() }
    val qa = remember { OperatingQaController() }
    val hubScope = rememberCoroutineScope()

    fun resolveSheet(code: String): MtoSheet? {
        val hint = code.uppercase()
        return MtoSheet.entries.firstOrNull { it.captureMode == hint || it.name == hint }
            ?: when (hint) {
                "CUSTOMER_ORDER", "ORDER" -> MtoSheet.QUOTATION
                "SHIPMENT", "DELIVERY" -> MtoSheet.DELIVERY
                "SPEND", "EXPENSE" -> MtoSheet.SPEND
                "BUDGET", "TARGET" -> MtoSheet.BUDGET
                "UPDATE" -> MtoSheet.UPDATE
                "ISSUE" -> MtoSheet.ISSUE
                "REWORK" -> MtoSheet.REWORK
                "ACCEPT_ORDER" -> MtoSheet.CONFIRM
                "APPROVAL", "REIMBURSE" -> MtoSheet.APPROVAL
                "HOLD" -> MtoSheet.HOLD
                "TRANSFER" -> MtoSheet.TRANSFER
                "REPRINT" -> MtoSheet.REPRINT
                else -> null
            }
    }

    fun openFromCode(code: String) {
        val hint = code.uppercase()
        when (hint) {
            "APPROVAL", "REIMBURSE" -> approvalOpen = true
            else -> sheet = resolveSheet(hint) ?: MtoSheet.UPDATE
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
                palette = hubPaletteFor("MADE_TO_ORDER", null),
            )
            chromeNotice?.let {
                Text(it, color = MadeToOrderAmber.accentSoft, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            error?.let {
                Text(it, color = Color(0xFFF87171), fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            Text(
                "Review approvals",
                color = MadeToOrderAmber.accent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .clickable { approvalOpen = true }
                    .padding(vertical = 4.dp),
            )
        }

        val createMaster: suspend (String, String, String?, String?) -> Unit = { kind, name, unit, conversion ->
            onRecord(
                MadeToOrderEventDraft(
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

        suspend fun submitDraft(draft: MadeToOrderEventDraft, dismiss: () -> Unit) {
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
                        OperatingQaStates.showSaved(MadeToOrderAmber.accent)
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
                accent = MadeToOrderAmber.accent,
                surface = MadeToOrderAmber.surface,
                border = Color.White.copy(alpha = 0.08f),
                expandFully = true,
            ) {
                OperatingCaptureSheet(
                    title = open.title,
                    icon = open.hubIcon,
                    eventType = open.eventType,
                    mode = open.captureMode,
                    model = model,
                    channelLabel = "Job / line",
                    variant = "job",
                    onDismiss = { qa.requestDismiss { sheet = null } },
                    onSubmit = { draft ->
                        submitDraft(draft.toMto()) { sheet = null }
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
                accent = MadeToOrderAmber.accent,
                surface = MadeToOrderAmber.surface,
                border = Color.White.copy(alpha = 0.08f),
                expandFully = true,
            ) {
                OperatingCaptureSheet(
                    title = "Approval / Reimbursement",
                    icon = R.drawable.qa_shield,
                    eventType = "APPROVAL",
                    mode = "APPROVAL",
                    model = model,
                    variant = "job",
                    onDismiss = { approvalOpen = false },
                    onSubmit = { draft ->
                        submitDraft(draft.toMto()) { approvalOpen = false }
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

private enum class MtoSheet(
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
    QUOTATION("Create Quotation", "CUSTOMER_ORDER"),
    CONFIRM("Accept / Confirm Order", "CUSTOMER_ORDER"),
    OPEN_JOB("Open Production Job", "UPDATE"),
    QUOTE_REVISE("Quote revise / expire", "CUSTOMER_ORDER"),
    JOB_STATUS("Job status change", "UPDATE"),
    UPDATE("Post Update / Issue", "UPDATE"),
    ISSUE("Post Update / Issue", "ISSUE"),
    STOCK("Stock Update", "STOCK"),
    DELIVERY("Delivery", "DELIVERY"),
    RETURN("Return / Credit Note", "RETURN"),
    HOLD("Hold job", "HOLD"),
    TRANSFER("Transfer WIP / stock", "TRANSFER"),
    REPRINT("Reprint invoice / job card", "REPRINT"),
    REWORK("Rework / scrap / job work", "STOCK"),
    APPROVAL("Approval / Reimbursement", "APPROVAL"),
}

private val MtoSheet.hubIcon: Int
    get() = when (this) {
        MtoSheet.SALE, MtoSheet.SPEND -> R.drawable.qa_receipt
        MtoSheet.PURCHASE -> R.drawable.qa_wallet
        MtoSheet.PAYMENT -> R.drawable.qa_credit_card
        MtoSheet.COLLECTION, MtoSheet.RETURN -> R.drawable.qa_arrow_left_right
        MtoSheet.BUDGET -> R.drawable.qa_budget
        MtoSheet.PRODUCTION, MtoSheet.OPEN_JOB -> R.drawable.qa_clipboard
        MtoSheet.QUOTATION, MtoSheet.CONFIRM, MtoSheet.QUOTE_REVISE -> R.drawable.qa_clipboard
        MtoSheet.JOB_STATUS, MtoSheet.ISSUE -> R.drawable.qa_alert
        MtoSheet.UPDATE -> R.drawable.qa_message
        MtoSheet.STOCK, MtoSheet.TRANSFER, MtoSheet.REWORK -> R.drawable.qa_package
        MtoSheet.DELIVERY -> R.drawable.qa_shipment
        MtoSheet.HOLD -> R.drawable.qa_clipboard
        MtoSheet.REPRINT -> R.drawable.qa_receipt
        MtoSheet.APPROVAL -> R.drawable.qa_shield
    }

private val MtoSheet.captureMode: String
    get() = when (this) {
        MtoSheet.SALE -> "SALE"
        MtoSheet.PURCHASE -> "PURCHASE"
        MtoSheet.SPEND -> "SPEND"
        MtoSheet.PAYMENT -> "PAYMENT"
        MtoSheet.COLLECTION -> "COLLECTION"
        MtoSheet.BUDGET -> "BUDGET"
        MtoSheet.PRODUCTION -> "PRODUCTION"
        MtoSheet.QUOTATION -> "ORDER"
        MtoSheet.CONFIRM -> "CONFIRM"
        MtoSheet.OPEN_JOB -> "OPEN_JOB"
        MtoSheet.QUOTE_REVISE -> "QUOTE_REVISE"
        MtoSheet.JOB_STATUS -> "JOB_STATUS"
        MtoSheet.UPDATE -> "UPDATE"
        MtoSheet.ISSUE -> "ISSUE"
        MtoSheet.STOCK -> "STOCK"
        MtoSheet.DELIVERY -> "DELIVERY"
        MtoSheet.RETURN -> "RETURN"
        MtoSheet.HOLD -> "HOLD"
        MtoSheet.TRANSFER -> "TRANSFER"
        MtoSheet.REPRINT -> "REPRINT"
        MtoSheet.REWORK -> "REWORK"
        MtoSheet.APPROVAL -> "APPROVAL"
    }

private fun OperatingCaptureDraft.toMto() = MadeToOrderEventDraft(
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
