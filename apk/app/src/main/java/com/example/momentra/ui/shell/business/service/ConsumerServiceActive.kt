package com.example.momentra.ui.shell.business.service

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
import com.example.momentra.ui.shell.business.shared.OperatingChromeSheets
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
import com.example.momentra.ui.theme.ServicesTeal

typealias ConsumerServiceEventDraft = TradingEventDraft

private val ConsumerTeal = ServicesTeal.teal
private val ConsumerLime = ServicesTeal.lime
private val ConsumerCanvas = ServicesTeal.sheet
private val ConsumerSurface = ServicesTeal.card

@Composable
fun ConsumerServiceActive(
    model: OperatingProjectionDto,
    tab: OperatingTab,
    onOpenQuickAdd: () -> Unit,
    onRecord: suspend (ConsumerServiceEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    companyId: String? = null,
    momentId: String? = null,
    modifier: Modifier = Modifier,
) {
    var viewAll by remember { mutableStateOf<String?>(null) }
    val theme = remember { OperatingV12Theme.consumerService() }
    val resolvedMomentId = momentId ?: OperatingChromeState.momentId
    val openCapture: (String) -> Unit = { code ->
        resolvedMomentId?.let { BusinessMomentFamilyConfig.setPendingQuickAdd(it, code) }
        OperatingChromeState.quickAddHint = code.uppercase()
        onOpenQuickAdd()
    }
    val openViewAll: (String) -> Unit = { code -> viewAll = code }

    DisposableEffect(Unit) {
        OperatingChromeState.consumerChrome = true
        OperatingChromeState.retailChrome = false
        OperatingChromeState.restaurantChrome = false
        OperatingChromeState.distributionChrome = false
        OperatingChromeState.storyAccent = ConsumerTeal
        OperatingChromeState.storyAccentSoft = ConsumerLime
        OperatingChromeState.storySurface = ConsumerSurface
        OperatingChromeState.storyBorder = Color.White.copy(alpha = 0.08f)
        OperatingChromeState.storyInk = ServicesTeal.slateInk
        OperatingChromeState.storyBody = ServicesTeal.slateBody
        OperatingChromeState.storyInset = ServicesTeal.surfaceWell
        onDispose {
            OperatingChromeState.consumerChrome = false
        }
    }

    Box(modifier.fillMaxSize().background(theme.canvas)) {
        if (tab == OperatingTab.QUICK_ADD) {
            ConsumerServiceQuickAddHub(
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
                accent = BusinessAppStateAccent.Emerald,
                onPrimary = { openCapture("SERVICE") },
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
                ConsumerViewAllSheet(
                    widgetId = code,
                    momentId = mid,
                    model = model,
                    onDismiss = { viewAll = null },
                )
            }
        }
        OperatingChromeSheets(model, companyId)
        OperatingToastOverlay(
            Modifier
                .align(Alignment.TopCenter)
                .padding(top = 8.dp),
        )
    }
}

@Composable
fun ConsumerServiceQuickAddHub(
    model: OperatingProjectionDto,
    onRecord: suspend (ConsumerServiceEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    momentId: String? = null,
) {
    val allowed = model.quickAdds.map { it.code }.toSet()
    var sheet by remember { mutableStateOf<SvcSheet?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var approvalOpen by remember { mutableStateOf(false) }
    val qa = remember { OperatingQaController() }
    val theme = remember { OperatingV12Theme.consumerService() }

    fun resolveSheet(code: String): SvcSheet? {
        val hint = code.uppercase()
        return SvcSheet.entries.firstOrNull { it.captureMode == hint || it.name == hint }
            ?: when (hint) {
                "CHARGE", "FINALIZE", "SALE" -> SvcSheet.SERVICE
                "BOOKING" -> SvcSheet.APPOINTMENT
                "SPEND", "EXPENSE" -> SvcSheet.SPEND
                "BUDGET", "TARGET" -> SvcSheet.BUDGET
                "UPDATE", "ISSUE" -> SvcSheet.UPDATE
                "STATUS" -> SvcSheet.STATUS
                "HOLD" -> SvcSheet.HOLD
                "TRANSFER" -> SvcSheet.TRANSFER
                "REPRINT" -> SvcSheet.REPRINT
                "RETURN", "REFUND", "CREDIT_NOTE" -> SvcSheet.REFUND
                "APPROVAL", "REIMBURSE" -> null
                else -> null
            }
    }

    fun openFromCode(code: String) {
        val hint = code.uppercase()
        when (hint) {
            "APPROVAL", "REIMBURSE" -> approvalOpen = true
            else -> sheet = resolveSheet(hint) ?: SvcSheet.SERVICE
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
            error?.let {
                Text(it, color = ServicesTeal.errorSoft, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            Text(
                "Review approvals",
                color = ConsumerTeal,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .clickable { approvalOpen = true }
                    .padding(vertical = 4.dp),
            )
        }

        val createMaster: suspend (String, String, String?, String?) -> Unit = { kind, name, unit, conversion ->
            onRecord(
                ConsumerServiceEventDraft(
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

        suspend fun submitDraft(draft: ConsumerServiceEventDraft, dismiss: () -> Unit) {
            qa.overlay = OperatingQaState.Saving
            qa.backgrounded = false
            runCatching { onRecord(draft) }
                .onSuccess {
                    val stillOpen = !qa.backgrounded
                    qa.reset()
                    OperatingQaStates.showSaved(ConsumerTeal)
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
                accent = ConsumerTeal,
                surface = ConsumerSurface,
                border = Color.White.copy(alpha = 0.08f),
                expandFully = true,
            ) {
                OperatingCaptureSheet(
                    title = open.title,
                    icon = open.hubIcon,
                    eventType = open.eventType,
                    mode = open.captureMode,
                    model = model,
                    channelLabel = "Channel / studio",
                    variant = "service",
                    onDismiss = { qa.requestDismiss { sheet = null } },
                    onSubmit = { draft ->
                        submitDraft(draft.toService()) { sheet = null }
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
                accent = ConsumerTeal,
                surface = ConsumerSurface,
                border = Color.White.copy(alpha = 0.08f),
                expandFully = true,
            ) {
                OperatingCaptureSheet(
                    title = "Approval / Reimbursement",
                    icon = R.drawable.qa_shield,
                    eventType = "APPROVAL",
                    mode = "APPROVAL",
                    model = model,
                    variant = "service",
                    onDismiss = { qa.requestDismiss { approvalOpen = false } },
                    onSubmit = { draft ->
                        submitDraft(draft.toService()) { approvalOpen = false }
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

private enum class SvcSheet(
    val title: String,
    val eventType: String,
) {
    SERVICE("Finalize Charge", "SERVICE"),
    PURCHASE("Record Purchase", "PURCHASE"),
    SPEND("Record Expense", "SPEND"),
    PAYMENT("Record Payment", "PAYMENT"),
    COLLECTION("Record Collection", "COLLECTION"),
    BUDGET("Budget / Target Revision", "BUDGET"),
    APPOINTMENT("Booking", "APPOINTMENT"),
    STATUS("Status / Assignment", "UPDATE"),
    UPDATE("Post Update / Issue", "UPDATE"),
    ISSUE("Post Update / Issue", "ISSUE"),
    STOCK("Stock Update", "STOCK"),
    HOLD("Appointment hold", "HOLD"),
    TRANSFER("Staff / room transfer", "TRANSFER"),
    REPRINT("Reprint invoice", "SERVICE"),
    /** P1 Refund quick action — RETURN as cash refund or customer credit. */
    REFUND("Refund", "RETURN"),
}

private val SvcSheet.hubIcon: Int
    get() = when (this) {
        SvcSheet.SERVICE, SvcSheet.SPEND, SvcSheet.REPRINT, SvcSheet.REFUND -> R.drawable.qa_receipt
        SvcSheet.PURCHASE -> R.drawable.qa_wallet
        SvcSheet.PAYMENT -> R.drawable.qa_credit_card
        SvcSheet.COLLECTION -> R.drawable.qa_arrow_left_right
        SvcSheet.BUDGET -> R.drawable.qa_budget
        SvcSheet.APPOINTMENT, SvcSheet.STATUS, SvcSheet.HOLD -> R.drawable.qa_clipboard
        SvcSheet.ISSUE -> R.drawable.qa_alert
        SvcSheet.UPDATE -> R.drawable.qa_message
        SvcSheet.STOCK, SvcSheet.TRANSFER -> R.drawable.qa_package
    }

private val SvcSheet.captureMode: String
    get() = when (this) {
        SvcSheet.SERVICE -> "SERVICE"
        SvcSheet.PURCHASE -> "PURCHASE"
        SvcSheet.SPEND -> "SPEND"
        SvcSheet.PAYMENT -> "PAYMENT"
        SvcSheet.COLLECTION -> "COLLECTION"
        SvcSheet.BUDGET -> "BUDGET"
        SvcSheet.APPOINTMENT -> "APPOINTMENT"
        SvcSheet.STATUS -> "STATUS"
        SvcSheet.UPDATE -> "UPDATE"
        SvcSheet.ISSUE -> "ISSUE"
        SvcSheet.STOCK -> "STOCK"
        SvcSheet.HOLD -> "HOLD"
        SvcSheet.TRANSFER -> "TRANSFER"
        SvcSheet.REPRINT -> "REPRINT"
        SvcSheet.REFUND -> "RETURN"
    }
