package com.example.momentra.ui.shell.business.restaurant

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
import com.example.momentra.ui.shell.business.shared.OperatingSheetNegative
import com.example.momentra.ui.shell.business.shared.OperatingSheetScrim
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.shell.business.shared.OperatingSheetWarning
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
import com.example.momentra.ui.theme.RestaurantEmber

typealias RestaurantFoodEventDraft = TradingEventDraft

/** RST-SHEET ember chrome — Spice Route View-all (`5:91345`…). */
internal val RestaurantSheetTheme = OperatingSheetTheme(
    accent = RestaurantEmber.ember,
    accentSoft = RestaurantEmber.gold,
    canvas = RestaurantEmber.screenMid,
    surface = RestaurantEmber.sheet,
    inset = RestaurantEmber.chip,
    border = Color.White.copy(alpha = 0.08f),
    ink = RestaurantEmber.textPrimary,
    body = RestaurantEmber.textBody,
    warning = OperatingSheetWarning,
    negative = OperatingSheetNegative,
)

@Composable
fun RestaurantFoodActive(
    model: OperatingProjectionDto,
    tab: OperatingTab,
    onOpenQuickAdd: () -> Unit,
    onRecord: suspend (RestaurantFoodEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    companyId: String? = null,
    momentId: String? = null,
    modifier: Modifier = Modifier,
) {
    var viewAll by remember { mutableStateOf<String?>(null) }
    val theme = remember { OperatingV12Theme.restaurantFood() }
    val resolvedMomentId = momentId ?: OperatingChromeState.momentId
    val openCapture: (String) -> Unit = { code ->
        resolvedMomentId?.let { BusinessMomentFamilyConfig.setPendingQuickAdd(it, code) }
        OperatingChromeState.quickAddHint = code.uppercase()
        onOpenQuickAdd()
    }
    val openViewAll: (String) -> Unit = { code -> viewAll = code }

    // Ember story chrome for Memory GENERATE → Restaurant Story (mode = restaurant).
    DisposableEffect(Unit) {
        OperatingChromeState.restaurantChrome = true
        OperatingChromeState.retailChrome = false
        OperatingChromeState.distributionChrome = false
        OperatingChromeState.storyAccent = RestaurantEmber.ember
        OperatingChromeState.storyAccentSoft = RestaurantEmber.gold
        OperatingChromeState.storySurface = RestaurantEmber.sheet
        OperatingChromeState.storyBorder = Color.White.copy(alpha = 0.08f)
        OperatingChromeState.storyInk = RestaurantEmber.textPrimary
        OperatingChromeState.storyBody = RestaurantEmber.textBody
        OperatingChromeState.storyInset = RestaurantEmber.chip
        onDispose {
            OperatingChromeState.restaurantChrome = false
        }
    }

    Box(modifier.fillMaxSize().background(theme.canvas)) {
        if (tab == OperatingTab.QUICK_ADD) {
            RestaurantFoodQuickAddHub(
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
                RestaurantViewAllSheet(
                    widgetId = code,
                    momentId = mid,
                    model = model,
                    onDismiss = { viewAll = null },
                )
            }
        }
        com.example.momentra.ui.shell.business.shared.OperatingChromeSheets(model, companyId)
        OperatingToastOverlay(
            Modifier
                .align(Alignment.TopCenter)
                .padding(top = 8.dp),
        )
    }
}

@Composable
fun RestaurantFoodQuickAddHub(
    model: OperatingProjectionDto,
    onRecord: suspend (RestaurantFoodEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    momentId: String? = null,
) {
    val allowed = model.quickAdds.map { it.code }.toSet()
    var sheet by remember { mutableStateOf<RstSheet?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var approvalOpen by remember { mutableStateOf(false) }
    val qa = remember { OperatingQaController() }
    val theme = remember { OperatingV12Theme.restaurantFood() }

    fun resolveSheet(code: String): RstSheet? {
        val hint = code.uppercase()
        return RstSheet.entries.firstOrNull { it.captureMode == hint || it.name == hint }
            ?: when (hint) {
                "CUSTOMER_ORDER", "SALE_ORDER", "SALES_ORDER" -> RstSheet.ORDER
                "PURCHASE_ORDER" -> RstSheet.PURCHASE_ORDER
                "KOT_SEND" -> RstSheet.KOT_SEND
                "KOT_FIRE" -> RstSheet.KOT_FIRE
                "KOT_REPRINT" -> RstSheet.KOT_REPRINT
                "SPEND", "EXPENSE" -> RstSheet.SPEND
                "BUDGET", "TARGET" -> RstSheet.BUDGET
                "UPDATE", "ISSUE" -> RstSheet.UPDATE
                "STATUS" -> RstSheet.STATUS
                "APPROVAL", "REIMBURSE" -> null
                else -> null
            }
    }

    fun openFromCode(code: String) {
        val hint = code.uppercase()
        when (hint) {
            "APPROVAL", "REIMBURSE" -> approvalOpen = true
            "HOLD", "TRANSFER", "REPRINT" -> Unit
            else -> {
                sheet = resolveSheet(hint) ?: RstSheet.SALE
            }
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
                Text(it, color = Color(0xFFF87171), fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            Text(
                "Review approvals",
                color = RestaurantEmber.ember,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .clickable { approvalOpen = true }
                    .padding(vertical = 4.dp),
            )
        }

        val createMaster: suspend (String, String, String?, String?) -> Unit = { kind, name, unit, conversion ->
            onRecord(
                RestaurantFoodEventDraft(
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

        suspend fun submitDraft(draft: RestaurantFoodEventDraft, dismiss: () -> Unit) {
            qa.overlay = OperatingQaState.Saving
            qa.backgrounded = false
            runCatching { onRecord(draft) }
                .onSuccess {
                    val stillOpen = !qa.backgrounded
                    qa.reset()
                    OperatingQaStates.showSaved(RestaurantEmber.ember)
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
                accent = RestaurantEmber.ember,
                surface = RestaurantEmber.sheet,
                border = Color.White.copy(alpha = 0.08f),
                expandFully = true,
                topCorner = RestaurantEmber.sheetTopCorner,
            ) {
                OperatingCaptureSheet(
                    title = open.title,
                    icon = open.hubIcon,
                    eventType = open.eventType,
                    mode = open.captureMode,
                    model = model,
                    channelLabel = "Channel / station",
                    variant = "restaurant",
                    onDismiss = { qa.requestDismiss { sheet = null } },
                    onSubmit = { draft ->
                        submitDraft(draft.toRestaurant()) { sheet = null }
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
                accent = RestaurantEmber.ember,
                surface = RestaurantEmber.sheet,
                border = Color.White.copy(alpha = 0.08f),
                expandFully = true,
                topCorner = RestaurantEmber.sheetTopCorner,
            ) {
                OperatingCaptureSheet(
                    title = "Approval / Reimbursement",
                    icon = R.drawable.qa_shield,
                    eventType = "APPROVAL",
                    mode = "APPROVAL",
                    model = model,
                    variant = "restaurant",
                    onDismiss = { qa.requestDismiss { approvalOpen = false } },
                    onSubmit = { draft ->
                        submitDraft(draft.toRestaurant()) { approvalOpen = false }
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

private enum class RstSheet(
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
    STATUS("Status / Assignment", "UPDATE"),
    UPDATE("Post Update / Issue", "UPDATE"),
    ISSUE("Post Update / Issue", "ISSUE"),
    STOCK("Stock Update", "STOCK"),
    KOT_SEND("KOT Send", "ORDER"),
    KOT_FIRE("KOT Fire", "UPDATE"),
    KOT_REPRINT("KOT Reprint", "KOT_REPRINT"),
}

private val RstSheet.hubIcon: Int
    get() = when (this) {
        RstSheet.SALE, RstSheet.SPEND, RstSheet.KOT_REPRINT -> R.drawable.qa_receipt
        RstSheet.PURCHASE -> R.drawable.qa_wallet
        RstSheet.PAYMENT -> R.drawable.qa_credit_card
        RstSheet.COLLECTION -> R.drawable.qa_arrow_left_right
        RstSheet.BUDGET -> R.drawable.qa_budget
        RstSheet.ORDER, RstSheet.PURCHASE_ORDER, RstSheet.STATUS, RstSheet.KOT_SEND, RstSheet.KOT_FIRE -> R.drawable.qa_clipboard
        RstSheet.ISSUE -> R.drawable.qa_alert
        RstSheet.UPDATE -> R.drawable.qa_message
        RstSheet.STOCK -> R.drawable.qa_package
    }

private val RstSheet.captureMode: String
    get() = when (this) {
        RstSheet.SALE -> "SALE"
        RstSheet.PURCHASE -> "PURCHASE"
        RstSheet.SPEND -> "SPEND"
        RstSheet.PAYMENT -> "PAYMENT"
        RstSheet.COLLECTION -> "COLLECTION"
        RstSheet.BUDGET -> "BUDGET"
        RstSheet.ORDER -> "ORDER"
        RstSheet.PURCHASE_ORDER -> "PURCHASE_ORDER"
        RstSheet.STATUS -> "STATUS"
        RstSheet.UPDATE -> "UPDATE"
        RstSheet.ISSUE -> "ISSUE"
        RstSheet.STOCK -> "STOCK"
        RstSheet.KOT_SEND -> "KOT_SEND"
        RstSheet.KOT_FIRE -> "KOT_FIRE"
        RstSheet.KOT_REPRINT -> "KOT_REPRINT"
    }
