package com.example.momentra.ui.shell.business.retail

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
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
import com.example.momentra.ui.shell.business.shared.OperatingCaptureSheet
import com.example.momentra.ui.shell.business.shared.OperatingChromeState
import com.example.momentra.ui.shell.business.shared.OperatingQaController
import com.example.momentra.ui.shell.business.shared.OperatingQaOverlay
import com.example.momentra.ui.shell.business.shared.OperatingQaState
import com.example.momentra.ui.shell.business.shared.OperatingQaStates
import com.example.momentra.ui.shell.business.shared.OperatingSheetScrim
import com.example.momentra.ui.shell.business.shared.OperatingTab
import com.example.momentra.ui.shell.business.shared.OperatingToastOverlay
import com.example.momentra.ui.shell.business.shared.OperatingV12HubScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12LifeScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12MemoryScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12MomentsScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12PulseScreen
import com.example.momentra.ui.shell.business.shared.OperatingV12Theme
import com.example.momentra.ui.shell.business.shared.hasUsefulPulseChrome
import com.example.momentra.ui.shell.business.trading.TradingEventDraft
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.RetailRose

typealias RetailStoreEventDraft = TradingEventDraft

/** Figma RTL-SHEET · View all — rose on maroon/slate (parity with Harbor Mart). */
internal val RetailSheetTheme = com.example.momentra.ui.shell.business.shared.OperatingSheetTheme(
    accent = RetailRose.rose,
    accentSoft = RetailRose.roseSoft,
    canvas = RetailRose.screenMid,
    surface = RetailRose.cardSlate,
    inset = RetailRose.surfaceRow,
    border = RetailRose.cardStrokeStrong,
    ink = RetailRose.textPrimary,
    body = RetailRose.textMuted,
    warning = RetailRose.warning,
    negative = RetailRose.negative,
)

@Composable
fun RetailStoreActive(
    model: OperatingProjectionDto,
    tab: OperatingTab,
    onOpenQuickAdd: () -> Unit,
    onRecord: suspend (RetailStoreEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    companyId: String? = null,
    momentId: String? = null,
    modifier: Modifier = Modifier,
) {
    var viewAll by remember { mutableStateOf<String?>(null) }
    val theme = remember { OperatingV12Theme.retailStore() }
    val resolvedMomentId = momentId ?: OperatingChromeState.momentId
    val openCapture: (String) -> Unit = { code ->
        resolvedMomentId?.let { BusinessMomentFamilyConfig.setPendingQuickAdd(it, code) }
        OperatingChromeState.quickAddHint = code.uppercase()
        onOpenQuickAdd()
    }
    val openViewAll: (String) -> Unit = { code -> viewAll = code }

    DisposableEffect(Unit) {
        OperatingChromeState.retailChrome = true
        OperatingChromeState.distributionChrome = false
        OperatingChromeState.storyAccent = RetailRose.rose
        OperatingChromeState.storyAccentSoft = RetailRose.roseSoft
        OperatingChromeState.storySurface = Color(0xFF0B0A1F)
        OperatingChromeState.storyBorder = RetailRose.cardStrokeStrong
        OperatingChromeState.storyInk = RetailRose.textPrimary
        OperatingChromeState.storyBody = RetailRose.textMuted
        OperatingChromeState.storyInset = RetailRose.surfaceRow
        onDispose {
            OperatingChromeState.retailChrome = false
        }
    }

    Box(modifier.fillMaxSize().background(theme.canvas)) {
        if (tab == OperatingTab.QUICK_ADD) {
            RetailStoreQuickAddHub(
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
                accent = BusinessAppStateAccent.Rose,
                onPrimary = { openCapture("SALE") },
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
            resolvedMomentId?.let { mid ->
                RetailViewAllSheet(
                    widgetId = code,
                    momentId = mid,
                    model = model,
                    onDismiss = { viewAll = null },
                )
            }
        }
        com.example.momentra.ui.shell.business.shared.OperatingChromeSheets(model, companyId)
        Box(
            Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter)
                .padding(top = 8.dp),
        ) {
            OperatingToastOverlay()
        }
    }
}

@Composable
fun RetailStoreQuickAddHub(
    model: OperatingProjectionDto,
    onRecord: suspend (RetailStoreEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    momentId: String? = null,
) {
    val allowed = model.quickAdds.map { it.code }.toSet()
    var sheet by remember { mutableStateOf<RtlSheet?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var approvalOpen by remember { mutableStateOf(false) }
    val qa = remember { OperatingQaController() }
    val theme = remember { OperatingV12Theme.retailStore() }

    fun resolveSheet(code: String): RtlSheet? {
        val hint = code.uppercase()
        return RtlSheet.entries.firstOrNull { it.captureMode == hint || it.name == hint }
            ?: when (hint) {
                "CUSTOMER_ORDER", "SALE_ORDER", "SALES_ORDER" -> RtlSheet.ORDER
                "PURCHASE_ORDER" -> RtlSheet.PURCHASE_ORDER
                "SPEND", "EXPENSE" -> RtlSheet.SPEND
                "BUDGET", "TARGET" -> RtlSheet.BUDGET
                "UPDATE" -> RtlSheet.UPDATE
                "ISSUE" -> RtlSheet.ISSUE
                "STATUS" -> RtlSheet.STATUS
                "HOLD" -> RtlSheet.HOLD
                "TRANSFER" -> RtlSheet.TRANSFER
                "REPRINT" -> RtlSheet.REPRINT
                "APPROVAL", "REIMBURSE" -> null
                else -> null
            }
    }

    fun openFromCode(code: String) {
        val hint = code.uppercase()
        when (hint) {
            "APPROVAL", "REIMBURSE" -> approvalOpen = true
            else -> sheet = resolveSheet(hint) ?: RtlSheet.SALE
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
                onOpenMasters = { tabName ->
                    // RTL-SHEET · Item browser (75:16791) for Catalogue; else masters.
                    if (tabName.contains("Catalogue", ignoreCase = true) ||
                        tabName.contains("SKU", ignoreCase = true) ||
                        tabName.contains("Product", ignoreCase = true)
                    ) {
                        OperatingChromeState.partsBrowserOpen = "parts"
                    } else {
                        OperatingChromeState.mastersOpen = tabName
                    }
                },
            )
            error?.let {
                Text(it, color = Color(0xFFF87171), fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            Text(
                "Review approvals",
                color = RetailRose.rose,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .clickable { approvalOpen = true }
                    .padding(vertical = 4.dp),
            )
        }

        val createMaster: suspend (String, String, String?, String?) -> Unit = { kind, name, unit, conversion ->
            onRecord(
                RetailStoreEventDraft(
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

        suspend fun submitDraft(draft: RetailStoreEventDraft, dismiss: () -> Unit) {
            qa.overlay = OperatingQaState.Saving
            qa.backgrounded = false
            runCatching { onRecord(draft) }
                .onSuccess {
                    val stillOpen = !qa.backgrounded
                    qa.reset()
                    OperatingQaStates.showSaved(RetailRose.rose)
                    if (stillOpen) dismiss()
                }
                .onFailure {
                    if (qa.backgrounded) {
                        qa.reset()
                        error = it.message
                    } else {
                        qa.overlay = OperatingQaStates.stateForFailure(it.message)
                    }
                }
        }

        sheet?.let { open ->
            OperatingSheetScrim(
                onDismiss = { qa.requestDismiss { sheet = null } },
                accent = RetailRose.rose,
                surface = RetailRose.cardSlate,
                border = Color.White.copy(alpha = 0.08f),
                expandFully = true,
            ) {
                OperatingCaptureSheet(
                    title = open.title,
                    icon = open.hubIcon,
                    eventType = open.eventType,
                    mode = open.captureMode,
                    model = model,
                    channelLabel = "Channel / counter",
                    variant = "retail",
                    onDismiss = { qa.requestDismiss { sheet = null } },
                    onSubmit = { draft ->
                        submitDraft(draft.toRetail()) { sheet = null }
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
                onDismiss = { qa.requestDismiss { approvalOpen = false } },
                accent = RetailRose.rose,
                surface = RetailRose.cardSlate,
                border = Color.White.copy(alpha = 0.08f),
                expandFully = true,
            ) {
                OperatingCaptureSheet(
                    title = "Approval / Reimbursement",
                    icon = R.drawable.qa_shield,
                    eventType = "APPROVAL",
                    mode = "APPROVAL",
                    model = model,
                    variant = "retail",
                    onDismiss = { qa.requestDismiss { approvalOpen = false } },
                    onSubmit = { draft ->
                        submitDraft(draft.toRetail()) { approvalOpen = false }
                    },
                    onDecide = onDecide,
                    onDirtyChange = { qa.dirty = it },
                    onValidationFailed = { qa.overlay = OperatingQaState.Validation },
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

        Box(
            Modifier
                .fillMaxWidth()
                .align(Alignment.TopCenter)
                .padding(top = 8.dp),
        ) {
            OperatingToastOverlay()
        }
    }
}

private enum class RtlSheet(
    val title: String,
    val eventType: String,
) {
    SALE("POS Sale", "SALE"),
    PURCHASE("Record Purchase", "PURCHASE"),
    SPEND("Record Expense", "SPEND"),
    PAYMENT("Record Payment", "PAYMENT"),
    COLLECTION("Record Collection", "COLLECTION"),
    BUDGET("Budget / Target Revision", "BUDGET"),
    ORDER("Sales Order", "ORDER"),
    PURCHASE_ORDER("Purchase Order", "ORDER"),
    STATUS("Status / Fulfil", "UPDATE"),
    UPDATE("Post Update / Issue", "UPDATE"),
    ISSUE("Post Update / Issue", "ISSUE"),
    STOCK("Stock Update", "STOCK"),
    HOLD("Park bill", "HOLD"),
    TRANSFER("Transfer stock", "TRANSFER"),
    REPRINT("Reprint receipt", "SALE"),
}

private val RtlSheet.hubIcon: Int
    get() = when (this) {
        RtlSheet.SALE, RtlSheet.SPEND, RtlSheet.REPRINT -> R.drawable.qa_receipt
        RtlSheet.PURCHASE -> R.drawable.qa_wallet
        RtlSheet.PAYMENT -> R.drawable.qa_credit_card
        RtlSheet.COLLECTION -> R.drawable.qa_arrow_left_right
        RtlSheet.BUDGET -> R.drawable.qa_budget
        RtlSheet.ORDER, RtlSheet.PURCHASE_ORDER, RtlSheet.HOLD, RtlSheet.STATUS -> R.drawable.qa_clipboard
        RtlSheet.ISSUE -> R.drawable.qa_alert
        RtlSheet.UPDATE -> R.drawable.qa_message
        RtlSheet.STOCK, RtlSheet.TRANSFER -> R.drawable.qa_package
    }

private val RtlSheet.captureMode: String
    get() = when (this) {
        RtlSheet.SALE -> "SALE"
        RtlSheet.PURCHASE -> "PURCHASE"
        RtlSheet.SPEND -> "SPEND"
        RtlSheet.PAYMENT -> "PAYMENT"
        RtlSheet.COLLECTION -> "COLLECTION"
        RtlSheet.BUDGET -> "BUDGET"
        RtlSheet.ORDER -> "ORDER"
        RtlSheet.PURCHASE_ORDER -> "PURCHASE_ORDER"
        RtlSheet.STATUS -> "STATUS"
        RtlSheet.UPDATE -> "UPDATE"
        RtlSheet.ISSUE -> "ISSUE"
        RtlSheet.STOCK -> "STOCK"
        RtlSheet.HOLD -> "HOLD"
        RtlSheet.TRANSFER -> "TRANSFER"
        RtlSheet.REPRINT -> "REPRINT"
    }
