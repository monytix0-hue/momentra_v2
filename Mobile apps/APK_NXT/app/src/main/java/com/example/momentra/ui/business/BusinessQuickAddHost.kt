package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizApprovalRequestDto
import com.example.momentra.data.api.BizCategoryDto
import com.example.momentra.data.api.BizUomDto
import com.example.momentra.data.repository.BusinessApiError
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.launch
import java.util.UUID

private sealed class BizActivePicker {
    data class Party(val roleFilter: String?) : BizActivePicker()
    data class LineProduct(val lineIndex: Int?) : BizActivePicker() // null = append new line
    data class LineUom(val lineIndex: Int) : BizActivePicker()
    data object SingleProduct : BizActivePicker()
    data object SingleUom : BizActivePicker()
    data class Account(val cashBankOnly: Boolean, val bankOnly: Boolean = false) : BizActivePicker()
    data class Location(val forDestination: Boolean = false) : BizActivePicker()
    data object DestinationMoment : BizActivePicker()
    data class Obligation(val kind: String) : BizActivePicker()
}

/**
 * NXT-B04.1 — Full itemized Trading Quick Add hub & progressive-disclosure forms.
 * - Full multi-line basket for RecordSale, RecordPurchase, CreateCustomerOrder, CreateSupplierOrder.
 * - Conditional GST ONLY for sale/purchase/orders (NEVER on Collect/Pay/Expense/stock/return/plan).
 * - Sticky summary shows non-authoritative preview pre-save and server-confirmed totals post-save.
 * - Retains idempotency key and preserves draft on failure/retry.
 * - Honest gated chrome for Change a plan & Share an update; live approval queue for Review requests.
 */
@Composable
fun BusinessQuickAddHost(
    companyId: String,
    momentId: String,
    momentType: String?,
    companyName: String?,
    repo: BusinessRepository = remember { BusinessRepository() },
    initialAction: BizQuickAddAction? = null,
    preferredSalePurchaseMode: BizSalePurchaseMode? = null,
    onBack: () -> Unit,
    onOpenMasterData: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    val actions = remember(momentType) { BusinessCommandEligibility.quickAddsFor(momentType) }
    val isTrading = momentType.equals("TRADING_DISTRIBUTION", ignoreCase = true)
    val isRetail = momentType.equals("RETAIL_STORE", ignoreCase = true)

    var selected by remember(initialAction, momentType) {
        mutableStateOf(
            initialAction?.takeIf { BusinessCommandEligibility.isEligible(momentType, it) },
        )
    }
    var selectedUtility by remember(momentType) { mutableStateOf<BizTradingHubUtilityAction?>(null) }
    var hubQuery by remember { mutableStateOf("") }

    var draft by remember(companyId, momentId) { mutableStateOf(BizQuickAddFormDraft()) }
    var activePicker by remember { mutableStateOf<BizActivePicker?>(null) }
    var selectedProductCategoryId by remember { mutableStateOf<String?>(null) }
    var categories by remember { mutableStateOf<List<BizCategoryDto>>(emptyList()) }
    var uoms by remember { mutableStateOf<List<BizUomDto>>(emptyList()) }
    var showMore by remember { mutableStateOf(false) }
    var expandedDiscountLineIds by remember { mutableStateOf<Set<String>>(emptySet()) }

    var saving by remember { mutableStateOf(false) }
    var serverConfirmed by remember { mutableStateOf<BizServerConfirmedSummary?>(null) }
    var banner by remember { mutableStateOf<String?>(null) }
    var idem by remember { mutableStateOf(UUID.randomUUID().toString()) }

    // Session-only server-confirmed reference helpers (never invented)
    var recentOrderLineIds by remember(companyId, momentId) { mutableStateOf<List<String>>(emptyList()) }
    var recentMovementIds by remember(companyId, momentId) { mutableStateOf<List<String>>(emptyList()) }

    // Live approval queue state for "Review requests"
    var approvalsLoading by remember { mutableStateOf(false) }
    var approvalsError by remember { mutableStateOf<String?>(null) }
    var approvalsRestricted by remember { mutableStateOf(false) }
    var approvalQueue by remember { mutableStateOf<List<BizApprovalRequestDto>>(emptyList()) }
    var approvalDecisionNote by remember { mutableStateOf("") }
    var approvalActionId by remember { mutableStateOf<String?>(null) }
    var approvalBanner by remember { mutableStateOf<String?>(null) }
    var approvalIdem by remember { mutableStateOf(UUID.randomUUID().toString()) }

    // Preload company UOMs + moment categories once for fast product/unit resolution
    LaunchedEffect(companyId, momentId) {
        repo.listUoms(companyId).onSuccess { uoms = it }
        repo.searchCategories(companyId, momentId).onSuccess { categories = it }
    }

    fun uomLabelFor(uomId: String?): String {
        if (uomId.isNullOrBlank()) return ""
        val match = uoms.firstOrNull { it.uomId == uomId }
        return match?.code?.ifBlank { match.displayName } ?: match?.displayName ?: "unit"
    }

    fun resetFormForAction(action: BizQuickAddAction) {
        selected = action
        selectedUtility = null
        val mode = when {
            preferredSalePurchaseMode != null &&
                (action == BizQuickAddAction.RECORD_SALE || action == BizQuickAddAction.RECORD_PURCHASE) ->
                preferredSalePurchaseMode
            isRetail && action == BizQuickAddAction.RECORD_SALE -> BizSalePurchaseMode.QUICK_AMOUNT
            else -> BizSalePurchaseMode.ITEMIZED
        }
        draft = BizQuickAddFormDraft(
            currencyCode = "INR",
            salePurchaseMode = mode,
            destinationMomentId = momentId,
            destinationMomentLabel = "Current Moment",
        )
        showMore = false
        expandedDiscountLineIds = emptySet()
        serverConfirmed = null
        banner = null
        idem = UUID.randomUUID().toString()
    }

    // Apply preferred Quick Sale / Itemized mode when opened from Retail Pulse.
    LaunchedEffect(initialAction, preferredSalePurchaseMode, isRetail) {
        val action = initialAction?.takeIf { BusinessCommandEligibility.isEligible(momentType, it) }
            ?: return@LaunchedEffect
        resetFormForAction(action)
    }

    fun loadApprovalQueue() {
        scope.launch {
            approvalsLoading = true
            approvalsError = null
            approvalsRestricted = false
            val res = repo.listApprovalQueue(companyId = companyId, momentId = momentId, status = "PENDING")
            approvalsLoading = false
            res.onSuccess { list ->
                approvalQueue = list
            }.onFailure { e ->
                if (e is BusinessApiError.Unauthorized) {
                    approvalsRestricted = true
                } else {
                    approvalsError = e.message ?: "Failed to load approval queue."
                }
            }
        }
    }

    fun decideApproval(req: BizApprovalRequestDto, approve: Boolean) {
        val ver = req.version
        if (ver == null) {
            approvalBanner = "Cannot decide: server did not return request version."
            return
        }
        scope.launch {
            approvalActionId = req.approvalRequestId
            approvalBanner = null
            val payload = buildMap<String, Any?> {
                put("approvalRequestId", req.approvalRequestId)
                put("expectedVersion", ver)
                if (approvalDecisionNote.isNotBlank()) put("decisionNote", approvalDecisionNote.trim())
            }
            val result = repo.postCommand(
                commandType = if (approve) "ApproveRequest" else "RejectRequest",
                companyId = companyId,
                momentId = momentId,
                payload = payload,
                idempotencyKey = approvalIdem,
                clientCommandId = approvalIdem,
            )
            approvalActionId = null
            result.onSuccess {
                approvalDecisionNote = ""
                approvalIdem = UUID.randomUUID().toString()
                approvalBanner = if (approve) "Request approved (server confirmed)." else "Request rejected (server confirmed)."
                loadApprovalQueue()
            }.onFailure { e ->
                // Retain approvalIdem for safe retry
                approvalBanner = e.message ?: "Decision failed."
            }
        }
    }

    val topTitle = when {
        selectedUtility != null -> selectedUtility!!.title
        selected != null -> selected!!.title
        else -> "Quick Add"
    }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .imePadding(),
    ) {
        BizSetupTopBar(
            title = topTitle,
            onBack = {
                when {
                    activePicker != null -> {
                        activePicker = null
                        selectedProductCategoryId = null
                    }
                    selectedUtility != null -> {
                        selectedUtility = null
                        approvalBanner = null
                    }
                    selected != null -> {
                        selected = null
                        serverConfirmed = null
                        banner = null
                    }
                    else -> onBack()
                }
            },
            onClose = onBack,
        )

        // ─── Nested Searchable Picker (company-scoped, optional category browse) ──
        if (activePicker != null) {
            val picker = activePicker!!
            val isProductPicker = picker is BizActivePicker.LineProduct || picker is BizActivePicker.SingleProduct
            val categoryChips = remember(categories, isProductPicker) {
                if (!isProductPicker || categories.isEmpty()) {
                    emptyList()
                } else {
                    listOf(BizPickerCategoryChip(null, "All")) +
                        categories.map { BizPickerCategoryChip(it.categoryId, it.displayName ?: "Category") }
                }
            }
            val pickerTitle = when (picker) {
                is BizActivePicker.Party -> when (picker.roleFilter) {
                    "CUSTOMER" -> "Choose customer or buyer"
                    "SUPPLIER" -> "Choose supplier"
                    else -> "Choose party"
                }
                is BizActivePicker.LineProduct, BizActivePicker.SingleProduct -> "Choose product"
                is BizActivePicker.LineUom, BizActivePicker.SingleUom -> "Choose unit (UOM)"
                is BizActivePicker.Account -> if (picker.bankOnly) "Choose bank account" else "Choose cash / bank account"
                is BizActivePicker.Location -> if (picker.forDestination) "Choose destination location" else "Choose location"
                BizActivePicker.DestinationMoment -> "Choose destination Moment"
                is BizActivePicker.Obligation -> if (picker.kind == "RECEIVABLE") "Choose open receivable" else "Choose open payable"
            }

            BusinessSearchablePickerSheet(
                title = pickerTitle,
                companyId = companyId,
                categories = categoryChips,
                selectedCategoryId = if (isProductPicker) selectedProductCategoryId else null,
                onSelectCategory = if (isProductPicker) { id -> selectedProductCategoryId = id } else null,
                search = { q ->
                    when (picker) {
                        is BizActivePicker.Party -> repo.searchParties(
                            companyId = companyId,
                            momentId = momentId,
                            q = q.ifBlank { null },
                            role = picker.roleFilter,
                        ).getOrElse { emptyList() }.map { p ->
                            BizPickerItem(
                                id = p.partyId,
                                title = p.displayName ?: "Party",
                                subtitle = listOfNotNull(
                                    p.partyKind,
                                    p.roles?.takeIf { it.isNotEmpty() }?.joinToString(", "),
                                ).distinct().joinToString(" · "),
                                companyId = p.companyId ?: companyId,
                            )
                        }

                        is BizActivePicker.LineProduct, BizActivePicker.SingleProduct -> repo.searchProducts(
                            companyId = companyId,
                            momentId = momentId,
                            q = q.ifBlank { null },
                            categoryId = selectedProductCategoryId,
                        ).getOrElse { emptyList() }.map { prod ->
                            val defaultPrice = prod.attributes?.get("defaultPrice")?.toString().orEmpty()
                            val uomText = uomLabelFor(prod.baseUomId)
                            val sub = listOfNotNull(
                                prod.skuCode?.takeIf { it.isNotBlank() },
                                uomText.takeIf { it.isNotBlank() },
                                defaultPrice.takeIf { it.isNotBlank() }?.let { "Default ₹$it" },
                            ).joinToString(" · ")
                            BizPickerItem(
                                id = prod.productId,
                                title = prod.displayName ?: "Product",
                                subtitle = sub,
                                companyId = prod.companyId ?: companyId,
                                meta = buildMap {
                                    prod.baseUomId?.let { put("baseUomId", it) }
                                    prod.skuCode?.let { put("skuCode", it) }
                                    if (defaultPrice.isNotBlank()) put("defaultPrice", defaultPrice)
                                    if (uomText.isNotBlank()) put("uomLabel", uomText)
                                },
                            )
                        }

                        is BizActivePicker.LineUom, BizActivePicker.SingleUom -> repo.listUoms(companyId)
                            .getOrElse { emptyList() }
                            .filter {
                                q.isBlank() ||
                                    it.code.orEmpty().contains(q, true) ||
                                    it.displayName.orEmpty().contains(q, true)
                            }
                            .map { u ->
                                BizPickerItem(
                                    id = u.uomId,
                                    title = u.code?.ifBlank { u.displayName } ?: u.displayName ?: "Unit",
                                    subtitle = u.displayName.orEmpty(),
                                    companyId = u.companyId ?: companyId,
                                )
                            }

                        is BizActivePicker.Account -> repo.listAccounts(companyId)
                            .getOrElse { emptyList() }
                            .filter { acct ->
                                val code = acct.accountCode.orEmpty().uppercase()
                                val classOk = when {
                                    picker.bankOnly -> code == "BANK"
                                    picker.cashBankOnly -> code == "CASH" || code == "BANK"
                                    else -> true
                                }
                                val matchQ = q.isBlank() ||
                                    acct.displayName.orEmpty().contains(q, true) ||
                                    code.contains(q, true)
                                classOk && matchQ
                            }
                            .map { a ->
                                BizPickerItem(
                                    id = a.companyAccountId,
                                    title = a.displayName ?: a.accountCode ?: "Account",
                                    subtitle = listOfNotNull(a.accountCode, a.accountClass).joinToString(" · "),
                                    companyId = companyId,
                                    meta = mapOf("accountCode" to (a.accountCode ?: "CASH")),
                                )
                            }

                        is BizActivePicker.Location -> repo.searchLocations(
                            companyId = companyId,
                            momentId = momentId,
                            q = q.ifBlank { null },
                        ).getOrElse { emptyList() }.map { loc ->
                            BizPickerItem(
                                id = loc.locationId,
                                title = loc.displayName ?: "Location",
                                subtitle = loc.locationKind.orEmpty(),
                                companyId = loc.companyId ?: companyId,
                            )
                        }

                        BizActivePicker.DestinationMoment -> repo.listMoments(companyId)
                            .getOrElse { emptyList() }
                            .filter {
                                it.lifecycleStatus.equals("ACTIVE", true) &&
                                    (q.isBlank() || it.displayName.orEmpty().contains(q, true))
                            }
                            .map { m ->
                                BizPickerItem(
                                    id = m.momentId,
                                    title = m.displayName ?: "Moment",
                                    subtitle = m.momentType.orEmpty(),
                                    companyId = m.companyId ?: companyId,
                                )
                            }

                        is BizActivePicker.Obligation -> repo.listObligations(
                            companyId = companyId,
                            momentId = momentId,
                            obligationKind = picker.kind,
                        ).getOrElse { emptyList() }
                            .filter { obl ->
                                val st = obl.status.orEmpty().uppercase()
                                val open = st == "OPEN" || st == "PARTIAL" || st == "PARTIALLY_SETTLED"
                                val matchParty = draft.partyId.isNullOrBlank() || obl.partyId == draft.partyId
                                val matchQ = q.isBlank() ||
                                    obl.obligationId.contains(q, true) ||
                                    obl.outstandingAmount.orEmpty().contains(q, true)
                                open && matchParty && matchQ
                            }
                            .map { obl ->
                                val out = obl.outstandingAmount ?: obl.originalAmount ?: "0"
                                val cur = obl.currencyCode ?: draft.currencyCode
                                val elig = if (obl.settlementEligible == false) "Not eligible" else "Eligible"
                                BizPickerItem(
                                    id = obl.obligationId,
                                    title = "$cur $out outstanding",
                                    subtitle = listOfNotNull(
                                        obl.status,
                                        obl.dueOn?.let { "Due $it" },
                                        elig,
                                        "ID ${obl.obligationId.take(8)}…",
                                    ).joinToString(" · "),
                                    companyId = obl.companyId ?: companyId,
                                    meta = mapOf(
                                        "outstanding" to out,
                                        "partyId" to obl.partyId.orEmpty(),
                                    ),
                                )
                            }
                    }
                },
                onSelect = { item ->
                    when (picker) {
                        is BizActivePicker.Party -> {
                            draft = draft.copy(partyId = item.id, partyLabel = item.title)
                        }
                        is BizActivePicker.LineProduct -> {
                            val baseUomId = item.meta["baseUomId"].orEmpty()
                            val uomLabel = item.meta["uomLabel"].orEmpty().ifBlank { uomLabelFor(baseUomId) }
                            val defaultPrice = item.meta["defaultPrice"].orEmpty()
                            val sku = item.meta["skuCode"].orEmpty()
                            val idx = picker.lineIndex
                            if (idx == null || idx !in draft.lines.indices) {
                                val newLine = BizQuickAddLineDraft(
                                    productId = item.id,
                                    productLabel = item.title,
                                    skuCode = sku,
                                    uomId = baseUomId,
                                    uomLabel = uomLabel,
                                    quantity = "1",
                                    unitPrice = defaultPrice,
                                )
                                draft = draft.copy(lines = draft.lines + newLine)
                            } else {
                                val updated = draft.lines.toMutableList()
                                val cur = updated[idx]
                                updated[idx] = cur.copy(
                                    productId = item.id,
                                    productLabel = item.title,
                                    skuCode = sku,
                                    uomId = baseUomId.ifBlank { cur.uomId },
                                    uomLabel = uomLabel.ifBlank { cur.uomLabel },
                                    unitPrice = cur.unitPrice.ifBlank { defaultPrice },
                                )
                                draft = draft.copy(lines = updated)
                            }
                        }
                        is BizActivePicker.LineUom -> {
                            if (picker.lineIndex in draft.lines.indices) {
                                val updated = draft.lines.toMutableList()
                                updated[picker.lineIndex] = updated[picker.lineIndex].copy(
                                    uomId = item.id,
                                    uomLabel = item.title,
                                )
                                draft = draft.copy(lines = updated)
                            }
                        }
                        BizActivePicker.SingleProduct -> {
                            val baseUomId = item.meta["baseUomId"].orEmpty()
                            val uomLabel = item.meta["uomLabel"].orEmpty().ifBlank { uomLabelFor(baseUomId) }
                            draft = draft.copy(
                                singleProductId = item.id,
                                singleProductLabel = item.title,
                                singleUomId = baseUomId.ifBlank { draft.singleUomId },
                                singleUomLabel = uomLabel.ifBlank { draft.singleUomLabel },
                            )
                        }
                        BizActivePicker.SingleUom -> {
                            draft = draft.copy(singleUomId = item.id, singleUomLabel = item.title)
                        }
                        is BizActivePicker.Account -> {
                            draft = draft.copy(
                                accountId = item.id,
                                accountLabel = item.title,
                                accountCode = item.meta["accountCode"] ?: draft.accountCode,
                            )
                        }
                        is BizActivePicker.Location -> {
                            draft = if (picker.forDestination) {
                                draft.copy(destinationLocationId = item.id, destinationLocationLabel = item.title)
                            } else {
                                draft.copy(locationId = item.id, locationLabel = item.title)
                            }
                        }
                        BizActivePicker.DestinationMoment -> {
                            draft = draft.copy(destinationMomentId = item.id, destinationMomentLabel = item.title)
                        }
                        is BizActivePicker.Obligation -> {
                            val out = item.meta["outstanding"].orEmpty()
                            if (draft.obligations.none { it.obligationId == item.id }) {
                                val next = draft.obligations + BizObligationAllocationDraft(
                                    obligationId = item.id,
                                    label = item.title,
                                    outstandingAmount = out,
                                    allocatedAmount = out,
                                )
                                val autoTotal = if (draft.quickAmount.isBlank() && next.size == 1) out else draft.quickAmount
                                draft = draft.copy(obligations = next, quickAmount = autoTotal)
                            }
                        }
                    }
                    activePicker = null
                    selectedProductCategoryId = null
                },
                onInlineAdd = if (picker is BizActivePicker.Obligation || picker is BizActivePicker.DestinationMoment) {
                    null
                } else {
                    onOpenMasterData
                },
                onBack = {
                    activePicker = null
                    selectedProductCategoryId = null
                },
                onClose = {
                    activePicker = null
                    selectedProductCategoryId = null
                },
            )
            return
        }

        // ─── Hub Utility: Change a plan / Share an update / Review requests (B08.3 live) ──
        if (selectedUtility != null) {
            val util = selectedUtility!!
            when (util) {
                BizTradingHubUtilityAction.REVIEW_REQUESTS -> {
                    LaunchedEffect(companyId, momentId) { loadApprovalQueue() }
                    ApprovalQueueReviewPanel(
                        companyName = companyName,
                        loading = approvalsLoading,
                        restricted = approvalsRestricted,
                        error = approvalsError,
                        requests = approvalQueue,
                        decisionNote = approvalDecisionNote,
                        onDecisionNote = { approvalDecisionNote = it },
                        actingId = approvalActionId,
                        banner = approvalBanner,
                        onRefresh = { loadApprovalQueue() },
                        onApprove = { decideApproval(it, approve = true) },
                        onReject = { decideApproval(it, approve = false) },
                        modifier = Modifier.weight(1f),
                    )
                }
                BizTradingHubUtilityAction.CHANGE_PLAN -> {
                    ChangePlanPanel(
                        companyId = companyId,
                        momentId = momentId,
                        companyName = companyName,
                        momentType = momentType,
                        repo = repo,
                        onBack = { selectedUtility = null },
                        onSaved = { idem = UUID.randomUUID().toString() },
                        modifier = Modifier.weight(1f),
                    )
                }
                BizTradingHubUtilityAction.SHARE_UPDATE -> {
                    ShareUpdatePanel(
                        companyId = companyId,
                        momentId = momentId,
                        companyName = companyName,
                        repo = repo,
                        onBack = { selectedUtility = null },
                        onSaved = { idem = UUID.randomUUID().toString() },
                        modifier = Modifier.weight(1f),
                    )
                }
            }
            return
        }

        // ─── Trading / Business Quick Add Chooser Hub ────────────────────────────
        if (selected == null) {
            Column(
                Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text(companyName ?: "Company", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                Text("Make a move.", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 24.sp)
                Text("What happened in your business today?", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)

                BizSetupField(
                    label = "Filter actions",
                    value = hubQuery,
                    onValueChange = { hubQuery = it },
                    placeholder = "What would you like to record?",
                )

                fun matchesQuery(title: String, subtitle: String): Boolean {
                    val q = hubQuery.trim()
                    if (q.isEmpty()) return true
                    return title.contains(q, ignoreCase = true) || subtitle.contains(q, ignoreCase = true)
                }

                if (actions.isEmpty()) {
                    Text(
                        "No Quick Adds for this Moment type yet, or Moment is not active.",
                        color = UnifiedObsidian.TextSecondary,
                    )
                } else if (isTrading) {
                    val filtered = actions.filter { matchesQuery(it.title, it.subtitle) }
                    val heroActions = filtered.filter {
                        it == BizQuickAddAction.RECORD_SALE || it == BizQuickAddAction.RECORD_PURCHASE
                    }
                    val moneyActions = filtered.filter {
                        it == BizQuickAddAction.COLLECT_MONEY ||
                            it == BizQuickAddAction.PAY_SOMEONE ||
                            it == BizQuickAddAction.RECORD_EXPENSE
                    }
                    val opsActions = filtered.filterNot { it in heroActions || it in moneyActions }
                    val movingActions = BizTradingHubUtilityAction.entries.filter {
                        matchesQuery(it.title, it.subtitle)
                    }

                    if (heroActions.isNotEmpty()) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            heroActions.forEach { action ->
                                val tint = if (action == BizQuickAddAction.RECORD_SALE) {
                                    MomentraTokens.Business
                                } else {
                                    MomentraTokens.Signal.Warning
                                }
                                Column(
                                    Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(tint.copy(alpha = 0.14f))
                                        .border(1.dp, tint.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
                                        .clickable { resetFormForAction(action) }
                                        .padding(14.dp),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Text(action.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                    Text(action.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                                }
                            }
                        }
                    }

                    if (moneyActions.isNotEmpty()) {
                        Text("Manage your money", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        moneyActions.forEach { action ->
                            HubActionTile(action.title, action.subtitle) { resetFormForAction(action) }
                        }
                    }

                    if (opsActions.isNotEmpty()) {
                        Text("Orders & products", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        opsActions.forEach { action ->
                            HubActionTile(action.title, action.subtitle) { resetFormForAction(action) }
                        }
                    }

                    if (movingActions.isNotEmpty()) {
                        Text("Keep business moving", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        movingActions.forEach { util ->
                            HubActionTile(
                                title = util.title,
                                subtitle = util.subtitle,
                                badge = if (util.hasLiveBackend) "Live queue" else "Unavailable",
                                badgeAccent = if (util.hasLiveBackend) MomentraTokens.Business else MomentraTokens.Signal.Warning,
                            ) {
                                selectedUtility = util
                                approvalBanner = null
                            }
                        }
                    }
                } else {
                    actions.filter { matchesQuery(it.title, it.subtitle) }.forEach { action ->
                        HubActionTile(action.title, action.subtitle) { resetFormForAction(action) }
                    }
                }

                Text("Your business essentials", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                MomentraSecondaryButton(label = "Manage master data", onClick = onOpenMasterData)
            }
            return
        }

        // ─── Active Typed Quick Add Form + Sticky Footer ─────────────────────────
        val action = selected!!
        val preview = remember(action, draft) { TradingQuickAddEngine.computeDraftPreview(action, draft) }
        val isSaved = serverConfirmed != null

        fun submit() {
            val validationError = TradingQuickAddEngine.validateDraft(momentType, action, draft)
            if (validationError != null) {
                banner = validationError
                return
            }
            scope.launch {
                saving = true
                banner = null
                val payload = TradingQuickAddEngine.buildCommandPayload(
                    action = action,
                    momentId = momentId,
                    draft = draft,
                )
                val result = repo.postCommand(
                    commandType = action.commandType,
                    companyId = companyId,
                    momentId = momentId,
                    payload = payload,
                    idempotencyKey = idem,
                    clientCommandId = idem,
                )
                saving = false
                result.onSuccess { json ->
                    val confirmed = TradingQuickAddEngine.parseServerConfirmed(
                        commandType = action.commandType,
                        response = json,
                        fallbackCurrency = draft.currencyCode,
                    )
                    serverConfirmed = confirmed
                    if (confirmed.createdOrderLineIds.isNotEmpty()) {
                        recentOrderLineIds = (confirmed.createdOrderLineIds + recentOrderLineIds).distinct().take(10)
                    }
                    confirmed.createdMovementId?.let { mid ->
                        recentMovementIds = (listOf(mid) + recentMovementIds).distinct().take(10)
                    }
                    banner = "Saved — authoritative server confirmation."
                }.onFailure { e ->
                    // Preserve full draft + exact same idempotency key for safe retry.
                    banner = e.message ?: "Save failed. Draft and submission ID preserved."
                }
            }
        }

        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text(
                listOfNotNull(companyName, action.commandType).joinToString(" · "),
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
            Text(action.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)

            when (action) {
                BizQuickAddAction.RECORD_SALE -> SaleFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                    expandedDiscountLineIds = expandedDiscountLineIds,
                    onToggleDiscount = { id ->
                        expandedDiscountLineIds = if (id in expandedDiscountLineIds) {
                            expandedDiscountLineIds - id
                        } else {
                            expandedDiscountLineIds + id
                        }
                    },
                    onPickCustomer = { activePicker = BizActivePicker.Party("CUSTOMER") },
                    onAddProductLine = { activePicker = BizActivePicker.LineProduct(null) },
                    onPickLineProduct = { idx -> activePicker = BizActivePicker.LineProduct(idx) },
                    onPickLineUom = { idx -> activePicker = BizActivePicker.LineUom(idx) },
                    onPickAccount = { activePicker = BizActivePicker.Account(cashBankOnly = true) },
                )

                BizQuickAddAction.RECORD_PURCHASE -> PurchaseFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                    expandedDiscountLineIds = expandedDiscountLineIds,
                    onToggleDiscount = { id ->
                        expandedDiscountLineIds = if (id in expandedDiscountLineIds) {
                            expandedDiscountLineIds - id
                        } else {
                            expandedDiscountLineIds + id
                        }
                    },
                    onPickSupplier = { activePicker = BizActivePicker.Party("SUPPLIER") },
                    onAddProductLine = { activePicker = BizActivePicker.LineProduct(null) },
                    onPickLineProduct = { idx -> activePicker = BizActivePicker.LineProduct(idx) },
                    onPickLineUom = { idx -> activePicker = BizActivePicker.LineUom(idx) },
                    onPickSingleProduct = { activePicker = BizActivePicker.SingleProduct },
                    onPickSingleUom = { activePicker = BizActivePicker.SingleUom },
                    onPickLocation = { activePicker = BizActivePicker.Location(forDestination = false) },
                )

                BizQuickAddAction.COLLECT_MONEY,
                BizQuickAddAction.PAY_SOMEONE,
                -> SettlementFormSection(
                    action = action,
                    draft = draft,
                    onDraft = { draft = it },
                    onPickParty = {
                        val role = if (action == BizQuickAddAction.COLLECT_MONEY) "CUSTOMER" else "SUPPLIER"
                        activePicker = BizActivePicker.Party(role)
                    },
                    onPickObligation = {
                        val kind = if (action == BizQuickAddAction.COLLECT_MONEY) "RECEIVABLE" else "PAYABLE"
                        activePicker = BizActivePicker.Obligation(kind)
                    },
                    onPickBankAccount = { activePicker = BizActivePicker.Account(cashBankOnly = true, bankOnly = true) },
                )

                BizQuickAddAction.RECORD_EXPENSE -> ExpenseFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                    onPickAccount = { activePicker = BizActivePicker.Account(cashBankOnly = true) },
                    onPickParty = { activePicker = BizActivePicker.Party(null) },
                )

                BizQuickAddAction.CUSTOMER_ORDER,
                BizQuickAddAction.SUPPLIER_ORDER,
                -> OrderFormSection(
                    action = action,
                    draft = draft,
                    onDraft = { draft = it },
                    onPickParty = {
                        val role = if (action == BizQuickAddAction.CUSTOMER_ORDER) "CUSTOMER" else "SUPPLIER"
                        activePicker = BizActivePicker.Party(role)
                    },
                    onAddProductLine = { activePicker = BizActivePicker.LineProduct(null) },
                    onPickLineProduct = { idx -> activePicker = BizActivePicker.LineProduct(idx) },
                    onPickLineUom = { idx -> activePicker = BizActivePicker.LineUom(idx) },
                )

                BizQuickAddAction.RECEIVE_GOODS -> ReceiveGoodsFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                    recentOrderLineIds = recentOrderLineIds,
                    onPickLocation = { activePicker = BizActivePicker.Location(forDestination = false) },
                )

                BizQuickAddAction.ISSUE_STOCK -> DispatchGoodsFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                    recentOrderLineIds = recentOrderLineIds,
                    onPickLocation = { activePicker = BizActivePicker.Location(forDestination = false) },
                )

                BizQuickAddAction.ADJUST_STOCK -> AdjustStockFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                    onPickProduct = { activePicker = BizActivePicker.SingleProduct },
                    onPickUom = { activePicker = BizActivePicker.SingleUom },
                    onPickLocation = { activePicker = BizActivePicker.Location(forDestination = false) },
                )

                BizQuickAddAction.TRANSFER_STOCK -> TransferStockFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                    onPickProduct = { activePicker = BizActivePicker.SingleProduct },
                    onPickUom = { activePicker = BizActivePicker.SingleUom },
                    onPickSourceLocation = { activePicker = BizActivePicker.Location(forDestination = false) },
                    onPickDestLocation = { activePicker = BizActivePicker.Location(forDestination = true) },
                    onPickDestMoment = { activePicker = BizActivePicker.DestinationMoment },
                )

                BizQuickAddAction.RETURN_GOODS -> ReturnGoodsFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                    recentMovementIds = recentMovementIds,
                    onPickLocation = { activePicker = BizActivePicker.Location(forDestination = false) },
                )

                BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION,
                BizQuickAddAction.RECORD_PRODUCTION_OUTPUT,
                -> ManufacturingProductionFormSection(
                    action = action,
                    draft = draft,
                    onDraft = { draft = it },
                    onPickProduct = { activePicker = BizActivePicker.SingleProduct },
                    onPickUom = { activePicker = BizActivePicker.SingleUom },
                    onPickLocation = { activePicker = BizActivePicker.Location(forDestination = false) },
                )

                BizQuickAddAction.DISPATCH_CUSTODY,
                BizQuickAddAction.RECEIVE_CUSTODY,
                -> ManufacturingCustodyFormSection(
                    action = action,
                    draft = draft,
                    onDraft = { draft = it },
                    onPickParty = { activePicker = BizActivePicker.Party(null) },
                    onPickProduct = { activePicker = BizActivePicker.SingleProduct },
                    onPickUom = { activePicker = BizActivePicker.SingleUom },
                    onPickLocation = { activePicker = BizActivePicker.Location(forDestination = false) },
                )

                BizQuickAddAction.ALLOCATE_PRODUCTION_COST -> ManufacturingCostFormSection(
                    draft = draft,
                    onDraft = { draft = it },
                )
            }

            // Date selector for commands that accept businessEffectiveOn
            if (action in setOf(
                    BizQuickAddAction.RECORD_SALE,
                    BizQuickAddAction.RECORD_PURCHASE,
                    BizQuickAddAction.COLLECT_MONEY,
                    BizQuickAddAction.PAY_SOMEONE,
                    BizQuickAddAction.RECORD_EXPENSE,
                    BizQuickAddAction.CUSTOMER_ORDER,
                    BizQuickAddAction.SUPPLIER_ORDER,
                    BizQuickAddAction.RECEIVE_GOODS,
                    BizQuickAddAction.ISSUE_STOCK,
                )
            ) {
                EffectiveDateSection(draft = draft, onDraft = { draft = it })
            }

            // Progressive disclosure: More details / Notes
            if (showMore) {
                SectionCard("More details") {
                    if (action == BizQuickAddAction.RECORD_EXPENSE) {
                        BizSetupField(
                            label = "Subcategory code (optional)",
                            value = draft.expenseSubcategoryCode,
                            onValueChange = { draft = draft.copy(expenseSubcategoryCode = it) },
                            placeholder = "e.g. FUEL, COURIER",
                        )
                    }
                    if (action == BizQuickAddAction.RECEIVE_GOODS) {
                        BizSetupField(
                            label = "Pending recognition UUID (optional — IBR receipt)",
                            value = draft.pendingRecognitionId,
                            onValueChange = { draft = draft.copy(pendingRecognitionId = it) },
                            placeholder = "UUID from Pending receipt purchase",
                        )
                    }
                    if (action == BizQuickAddAction.ISSUE_STOCK) {
                        BizSetupField(
                            label = "Reservation UUID (optional)",
                            value = draft.reservationId,
                            onValueChange = { draft = draft.copy(reservationId = it) },
                            placeholder = "Reservation UUID",
                        )
                    }
                    if (action in setOf(
                            BizQuickAddAction.RECORD_SALE,
                            BizQuickAddAction.RECORD_PURCHASE,
                            BizQuickAddAction.COLLECT_MONEY,
                            BizQuickAddAction.PAY_SOMEONE,
                            BizQuickAddAction.RECORD_EXPENSE,
                            BizQuickAddAction.CUSTOMER_ORDER,
                            BizQuickAddAction.SUPPLIER_ORDER,
                        )
                    ) {
                        BizSetupField(
                            label = if (action == BizQuickAddAction.COLLECT_MONEY || action == BizQuickAddAction.PAY_SOMEONE) {
                                "Reference / memo"
                            } else {
                                "Notes & reference"
                            },
                            value = draft.notes,
                            onValueChange = { draft = draft.copy(notes = it) },
                            placeholder = "Invoice ref, delivery instructions, or memo",
                            singleLine = false,
                        )
                    }
                }
            } else {
                MomentraSecondaryButton(label = "More details (notes & references)", onClick = { showMore = true })
            }

            Spacer(Modifier.height(12.dp))
        }

        // ─── Sticky Summary & Authoritative Save Footer ──────────────────────────
        HorizontalDivider(color = UnifiedObsidian.Border)
        Column(
            Modifier
                .fillMaxWidth()
                .background(UnifiedObsidian.TopBar)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (serverConfirmed != null) {
                val conf = serverConfirmed!!
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    TradingStatusPill("SERVER CONFIRMED", MomentraTokens.Business)
                    conf.headlineAmount?.let {
                        Text(
                            it,
                            color = MomentraTokens.Business,
                            fontWeight = FontWeight.Bold,
                            fontSize = 18.sp,
                            fontFamily = PlusJakartaSans,
                        )
                    }
                }
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(UnifiedObsidian.Raised)
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    conf.rows.take(6).forEach { (k, v) ->
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(k, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                            Text(v, color = UnifiedObsidian.TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(Modifier.weight(1f)) {
                        MomentraSecondaryButton(
                            label = "Record another",
                            onClick = { resetFormForAction(action) },
                        )
                    }
                    Box(Modifier.weight(1f)) {
                        MomentraPrimaryButton(label = "Done", onClick = onBack)
                    }
                }
            } else {
                // Non-authoritative draft preview
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text(
                            "DRAFT PREVIEW · NON-AUTHORITATIVE",
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        if (preview.productSubtotal != null && BusinessCommandEligibility.showGstFields(action)) {
                            val taxText = preview.taxPreview?.let { " · Tax ${draft.currencyCode} $it" }.orEmpty()
                            Text(
                                "Lines ${draft.currencyCode} ${preview.productSubtotal}$taxText",
                                color = UnifiedObsidian.TextSecondary,
                                fontSize = 11.sp,
                            )
                        } else {
                            Text(
                                "Authoritative totals confirmed by server on save",
                                color = UnifiedObsidian.TextSecondary,
                                fontSize = 11.sp,
                            )
                        }
                    }
                    Text(
                        preview.estimatedTotal?.let { "${draft.currencyCode} $it" } ?: "—",
                        color = UnifiedObsidian.TextPrimary,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        fontFamily = PlusJakartaSans,
                    )
                }

                banner?.let {
                    Text(
                        it,
                        color = MomentraTokens.Signal.Error,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }

                MomentraPrimaryButton(
                    label = if (saving) "Saving…" else "Save ${action.title.lowercase()}",
                    enabled = !saving && !isSaved,
                    loading = saving,
                    onClick = { submit() },
                )

                if (banner != null) {
                    MomentraSecondaryButton(
                        label = "Retry with same submission ID",
                        enabled = !saving,
                        onClick = { submit() },
                    )
                }
            }
        }
    }
}

// ─── Sale (RecordSale) Full Itemized + Quick Amount Form ─────────────────────────

@Composable
private fun SaleFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    expandedDiscountLineIds: Set<String>,
    onToggleDiscount: (String) -> Unit,
    onPickCustomer: () -> Unit,
    onAddProductLine: () -> Unit,
    onPickLineProduct: (Int) -> Unit,
    onPickLineUom: (Int) -> Unit,
    onPickAccount: () -> Unit,
) {
    ModeToggleBar(
        selected = draft.salePurchaseMode,
        onSelect = { onDraft(draft.copy(salePurchaseMode = it)) },
    )

    // Party picker (Customer)
    PickerRow(
        label = "Customer or buyer *",
        value = draft.partyLabel ?: "Choose customer or buyer",
        placeholder = draft.partyLabel == null,
        onClick = onPickCustomer,
    )

    // Optional Source Order — honestly gated because /v1/biz has no GET orders projection yet
    GatedSourceLinkCard(
        title = "Open customer orders (optional)",
        detail = "Source order selection is unavailable — /v1/biz does not expose an open orders list projection yet. Add products manually below.",
    )

    if (draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED) {
        ItemizedBasketSection(
            title = "Build your basket",
            lines = draft.lines,
            currencyCode = draft.currencyCode,
            allowDiscount = true,
            expandedDiscountLineIds = expandedDiscountLineIds,
            onToggleDiscount = onToggleDiscount,
            onAddLine = onAddProductLine,
            onPickProduct = onPickLineProduct,
            onPickUom = onPickLineUom,
            onUpdateLine = { idx, line ->
                val list = draft.lines.toMutableList()
                list[idx] = line
                onDraft(draft.copy(lines = list))
            },
            onRemoveLine = { idx ->
                val list = draft.lines.toMutableList()
                list.removeAt(idx)
                onDraft(draft.copy(lines = list))
            },
        )
    } else {
        BizSetupField(
            label = "Sale value (${draft.currencyCode}) *",
            value = draft.quickAmount,
            onValueChange = { onDraft(draft.copy(quickAmount = sanitizeDecimal(it))) },
            placeholder = "0.00",
        )
    }

    // Conditional GST (Sale IS GST-eligible; never invent rate %)
    GstSection(
        taxTreatment = draft.taxTreatment,
        taxAmount = draft.taxAmount,
        currencyCode = draft.currencyCode,
        purchaseFailClosedNotice = false,
        onTreatment = { onDraft(draft.copy(taxTreatment = it)) },
        onTaxAmount = { onDraft(draft.copy(taxAmount = sanitizeDecimal(it))) },
    )

    // Immediate receipt / settlement (amountReceivedNow + settlementCompanyAccountId)
    SectionCard("Did you receive money now?") {
        BizChipRow(
            options = BizSaleReceiptMode.entries.map { it.name to it.label },
            selected = setOf(draft.saleReceiptMode.name),
            onToggle = { code ->
                val next = BizSaleReceiptMode.valueOf(code)
                onDraft(draft.copy(saleReceiptMode = next))
            },
            multi = false,
        )
        if (draft.saleReceiptMode == BizSaleReceiptMode.PARTLY) {
            BizSetupField(
                label = "Amount received now (${draft.currencyCode}) *",
                value = draft.amountReceivedNow,
                onValueChange = { onDraft(draft.copy(amountReceivedNow = sanitizeDecimal(it))) },
                placeholder = "0.00",
            )
        }
        if (draft.saleReceiptMode != BizSaleReceiptMode.NOT_YET) {
            PickerRow(
                label = "Settlement account (Cash or Bank) *",
                value = draft.accountLabel ?: "Select Cash or Bank account",
                placeholder = draft.accountLabel == null,
                onClick = onPickAccount,
            )
        }
    }

    InfoNoticeCard(
        "Physical separation: RecordSale posts AR accrual (JT_SALE_ACCRUAL) only. " +
            "Stock is dispatched separately via Dispatch goods.",
    )
}

// ─── Purchase (RecordPurchase) Full Itemized + Quick Amount Form ─────────────────

@Composable
private fun PurchaseFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    expandedDiscountLineIds: Set<String>,
    onToggleDiscount: (String) -> Unit,
    onPickSupplier: () -> Unit,
    onAddProductLine: () -> Unit,
    onPickLineProduct: (Int) -> Unit,
    onPickLineUom: (Int) -> Unit,
    onPickSingleProduct: () -> Unit,
    onPickSingleUom: () -> Unit,
    onPickLocation: () -> Unit,
) {
    ModeToggleBar(
        selected = draft.salePurchaseMode,
        onSelect = { onDraft(draft.copy(salePurchaseMode = it)) },
    )

    // Acquisition mode selector (backend requires mode)
    SectionCard("Have the goods arrived? (Acquisition mode)") {
        BizChipRow(
            options = BizPurchaseMode.entries.map { it.apiCode to it.label },
            selected = setOf(draft.purchaseMode.apiCode),
            onToggle = { code ->
                val mode = BizPurchaseMode.entries.first { it.apiCode == code }
                onDraft(draft.copy(purchaseMode = mode))
            },
            multi = false,
            accent = MomentraTokens.Signal.Warning,
        )
        Text(draft.purchaseMode.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
    }

    PickerRow(
        label = "Supplier *",
        value = draft.partyLabel ?: "Choose supplier",
        placeholder = draft.partyLabel == null,
        onClick = onPickSupplier,
    )

    GatedSourceLinkCard(
        title = "Open supplier orders (optional)",
        detail = "Source order selection is unavailable — /v1/biz does not expose an open supplier orders list projection yet. Add products manually below.",
    )

    if (draft.purchaseMode == BizPurchaseMode.MATCH_GRNI) {
        SectionCard("GRNI match references (explicit source-line link)") {
            Text(
                "GRNI recognition list API is not yet exposed; enter the server UUIDs to match an existing GRNI receipt.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 11.sp,
            )
            BizSetupField(
                label = "Recognition UUID *",
                value = draft.recognitionId,
                onValueChange = { onDraft(draft.copy(recognitionId = it)) },
                placeholder = "GRNI recognition UUID",
            )
            BizSetupField(
                label = "Invoice document UUID *",
                value = draft.invoiceDocumentId,
                onValueChange = { onDraft(draft.copy(invoiceDocumentId = it)) },
                placeholder = "Supplier invoice document UUID",
            )
            BizSetupField(
                label = "Invoice line UUID *",
                value = draft.invoiceLineId,
                onValueChange = { onDraft(draft.copy(invoiceLineId = it)) },
                placeholder = "Supplier invoice line UUID",
            )
        }
    }

    if (draft.salePurchaseMode == BizSalePurchaseMode.ITEMIZED) {
        ItemizedBasketSection(
            title = "Build your basket",
            lines = draft.lines,
            currencyCode = draft.currencyCode,
            allowDiscount = true,
            expandedDiscountLineIds = expandedDiscountLineIds,
            onToggleDiscount = onToggleDiscount,
            onAddLine = onAddProductLine,
            onPickProduct = onPickLineProduct,
            onPickUom = onPickLineUom,
            onUpdateLine = { idx, line ->
                val list = draft.lines.toMutableList()
                list[idx] = line
                onDraft(draft.copy(lines = list))
            },
            onRemoveLine = { idx ->
                val list = draft.lines.toMutableList()
                list.removeAt(idx)
                onDraft(draft.copy(lines = list))
            },
        )
    } else {
        BizSetupField(
            label = "Purchase value (${draft.currencyCode}) *",
            value = draft.quickAmount,
            onValueChange = { onDraft(draft.copy(quickAmount = sanitizeDecimal(it))) },
            placeholder = "0.00",
        )
        if (draft.purchaseMode != BizPurchaseMode.MATCH_GRNI) {
            PickerRow(
                label = "Product *",
                value = draft.singleProductLabel ?: "Choose product",
                placeholder = draft.singleProductLabel == null,
                onClick = onPickSingleProduct,
            )
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Box(Modifier.weight(1f)) {
                    BizSetupField(
                        label = "Quantity *",
                        value = draft.physicalQuantity,
                        onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
                        placeholder = "1",
                    )
                }
                Box(Modifier.weight(1f)) {
                    PickerRow(
                        label = "Unit (UOM) *",
                        value = draft.singleUomLabel ?: "Select unit",
                        placeholder = draft.singleUomLabel == null,
                        onClick = onPickSingleUom,
                    )
                }
            }
        } else {
            BizSetupField(
                label = "Matched quantity *",
                value = draft.physicalQuantity,
                onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
                placeholder = "1",
            )
        }
    }

    if (draft.purchaseMode == BizPurchaseMode.DIRECT_ACQUIRE) {
        PickerRow(
            label = "Receiving warehouse / location *",
            value = draft.locationLabel ?: "Choose receiving location",
            placeholder = draft.locationLabel == null,
            onClick = onPickLocation,
        )
    }

    GstSection(
        taxTreatment = draft.taxTreatment,
        taxAmount = draft.taxAmount,
        currencyCode = draft.currencyCode,
        purchaseFailClosedNotice = true,
        onTreatment = { onDraft(draft.copy(taxTreatment = it)) },
        onTaxAmount = { onDraft(draft.copy(taxAmount = sanitizeDecimal(it))) },
    )

    InfoNoticeCard(
        "RecordPurchase posts a supplier payable (AP). To record cash/bank payment against this purchase, use Pay someone.",
    )
}

// ─── CollectMoney / PaySomeone (NO GST) ──────────────────────────────────────────

@Composable
private fun SettlementFormSection(
    action: BizQuickAddAction,
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    onPickParty: () -> Unit,
    onPickObligation: () -> Unit,
    onPickBankAccount: () -> Unit,
) {
    val isCollection = action == BizQuickAddAction.COLLECT_MONEY
    PickerRow(
        label = if (isCollection) "Filter by customer (optional)" else "Filter by supplier (optional)",
        value = draft.partyLabel ?: if (isCollection) "All customers" else "All suppliers",
        placeholder = draft.partyLabel == null,
        onClick = onPickParty,
    )

    SectionCard(if (isCollection) "Receivable obligations *" else "Payable obligations *") {
        Text(
            "Explicit obligation allocation is required (no automatic oldest-first allocation).",
            color = UnifiedObsidian.TextSecondary,
            fontSize = 11.sp,
        )
        if (draft.obligations.isEmpty()) {
            Text(
                if (isCollection) "No receivable selected yet." else "No payable selected yet.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
        } else {
            draft.obligations.forEachIndexed { idx, alloc ->
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(UnifiedObsidian.Control)
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(alloc.label, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                        Text(
                            "Remove",
                            color = MomentraTokens.Signal.Error,
                            fontSize = 12.sp,
                            modifier = Modifier.clickable {
                                val next = draft.obligations.toMutableList()
                                next.removeAt(idx)
                                onDraft(draft.copy(obligations = next))
                            },
                        )
                    }
                    Text("ID ${alloc.obligationId.take(12)}…", color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                    if (draft.obligations.size > 1) {
                        BizSetupField(
                            label = "Allocated amount (${draft.currencyCode})",
                            value = alloc.allocatedAmount,
                            onValueChange = { v ->
                                val next = draft.obligations.toMutableList()
                                next[idx] = alloc.copy(allocatedAmount = sanitizeDecimal(v))
                                onDraft(draft.copy(obligations = next))
                            },
                            placeholder = alloc.outstandingAmount,
                        )
                    }
                }
            }
        }
        MomentraSecondaryButton(
            label = if (isCollection) "+ Select open receivable" else "+ Select open payable",
            onClick = onPickObligation,
        )
    }

    BizSetupField(
        label = "Settlement amount (${draft.currencyCode}) *",
        value = draft.quickAmount,
        onValueChange = { onDraft(draft.copy(quickAmount = sanitizeDecimal(it))) },
        placeholder = "0.00",
    )

    SectionCard("Payment method") {
        BizChipRow(
            options = listOf("CASH" to "Cash", "BANK" to "Bank"),
            selected = setOf(draft.paymentMethod),
            onToggle = { onDraft(draft.copy(paymentMethod = it)) },
            multi = false,
        )
        if (draft.paymentMethod == "BANK") {
            PickerRow(
                label = "Bank account *",
                value = draft.accountLabel ?: "Select Bank account",
                placeholder = draft.accountLabel == null,
                onClick = onPickBankAccount,
            )
        }
    }

    ToggleRow(
        title = "Record excess as advance",
        subtitle = "Explicitly confirm converting overpayment into a party advance (DEC-FIN-OVERPAY-01).",
        checked = draft.confirmExcessToAdvance,
        onToggle = { onDraft(draft.copy(confirmExcessToAdvance = !draft.confirmExcessToAdvance)) },
    )
}

// ─── RecordExpense (NO GST) ──────────────────────────────────────────────────────

@Composable
private fun ExpenseFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    onPickAccount: () -> Unit,
    onPickParty: () -> Unit,
) {
    BizSetupField(
        label = "Expense amount (${draft.currencyCode}) *",
        value = draft.quickAmount,
        onValueChange = { onDraft(draft.copy(quickAmount = sanitizeDecimal(it))) },
        placeholder = "0.00",
    )

    SectionCard("What was it for?") {
        BizChipRow(
            options = listOf(
                "TRANSPORT" to "Transport",
                "RENT" to "Rent",
                "UTILITIES" to "Utilities",
                "SUPPLIES" to "Supplies",
                "FOOD" to "Food",
                "SALARY" to "Salary",
                "OTHER" to "Other",
            ),
            selected = setOf(draft.expenseCategoryCode),
            onToggle = { onDraft(draft.copy(expenseCategoryCode = it)) },
            multi = false,
        )
        BizSetupField(
            label = "Description",
            value = draft.expenseDescription,
            onValueChange = { onDraft(draft.copy(expenseDescription = it)) },
            placeholder = "e.g. Freight delivery to warehouse",
        )
    }

    SectionCard("How was it paid?") {
        BizChipRow(
            options = BizExpensePaymentMode.entries.map { it.name to it.label },
            selected = setOf(draft.expensePaymentMode.name),
            onToggle = { onDraft(draft.copy(expensePaymentMode = BizExpensePaymentMode.valueOf(it))) },
            multi = false,
        )
        if (draft.expensePaymentMode == BizExpensePaymentMode.PAID_NOW) {
            PickerRow(
                label = "Cash / Bank account *",
                value = draft.accountLabel ?: "Select Cash or Bank account",
                placeholder = draft.accountLabel == null,
                onClick = onPickAccount,
            )
            PickerRow(
                label = "Payee / vendor (optional)",
                value = draft.partyLabel ?: "Choose payee (optional)",
                placeholder = draft.partyLabel == null,
                onClick = onPickParty,
            )
        } else {
            PickerRow(
                label = "Payee / supplier (opens AP payable) *",
                value = draft.partyLabel ?: "Choose supplier or payee",
                placeholder = draft.partyLabel == null,
                onClick = onPickParty,
            )
        }
    }
}

// ─── CreateCustomerOrder / CreateSupplierOrder (Itemized + Conditional GST) ─────

@Composable
private fun OrderFormSection(
    action: BizQuickAddAction,
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    onPickParty: () -> Unit,
    onAddProductLine: () -> Unit,
    onPickLineProduct: (Int) -> Unit,
    onPickLineUom: (Int) -> Unit,
) {
    val isCustomer = action == BizQuickAddAction.CUSTOMER_ORDER
    PickerRow(
        label = if (isCustomer) "Customer *" else "Supplier *",
        value = draft.partyLabel ?: if (isCustomer) "Choose customer" else "Choose supplier",
        placeholder = draft.partyLabel == null,
        onClick = onPickParty,
    )

    ItemizedBasketSection(
        title = "Order lines",
        lines = draft.lines,
        currencyCode = draft.currencyCode,
        allowDiscount = false,
        expandedDiscountLineIds = emptySet(),
        onToggleDiscount = {},
        onAddLine = onAddProductLine,
        onPickProduct = onPickLineProduct,
        onPickUom = onPickLineUom,
        onUpdateLine = { idx, line ->
            val list = draft.lines.toMutableList()
            list[idx] = line
            onDraft(draft.copy(lines = list))
        },
        onRemoveLine = { idx ->
            val list = draft.lines.toMutableList()
            list.removeAt(idx)
            onDraft(draft.copy(lines = list))
        },
    )

    GstSection(
        taxTreatment = draft.taxTreatment,
        taxAmount = draft.taxAmount,
        currencyCode = draft.currencyCode,
        purchaseFailClosedNotice = false,
        onTreatment = { onDraft(draft.copy(taxTreatment = it)) },
        onTaxAmount = { onDraft(draft.copy(taxAmount = sanitizeDecimal(it))) },
    )

    InfoNoticeCard(
        "Commitment only — orders do not post AR, AP, cash, GST, or inventory until fulfilled/invoiced.",
    )
}

// ─── Physical Movements: Receive / Dispatch / Adjust / Transfer / Return (NO GST)

@Composable
private fun ReceiveGoodsFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    recentOrderLineIds: List<String>,
    onPickLocation: () -> Unit,
) {
    InfoNoticeCard(
        "Open supplier order-line lookup is not yet exposed on /v1/biz. Enter the orderLineId UUID (or tap a line created in this session).",
    )
    if (recentOrderLineIds.isNotEmpty()) {
        BizChipRow(
            options = recentOrderLineIds.map { it to "Line ${it.take(8)}…" },
            selected = setOf(draft.orderLineId),
            onToggle = { onDraft(draft.copy(orderLineId = it)) },
            multi = false,
        )
    }
    BizSetupField(
        label = "Supplier order line UUID *",
        value = draft.orderLineId,
        onValueChange = { onDraft(draft.copy(orderLineId = it)) },
        placeholder = "Order line UUID",
    )
    PickerRow(
        label = "Receiving location *",
        value = draft.locationLabel ?: "Choose warehouse or location",
        placeholder = draft.locationLabel == null,
        onClick = onPickLocation,
    )
    BizSetupField(
        label = "Received quantity *",
        value = draft.physicalQuantity,
        onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
        placeholder = "0",
    )
    SectionCard("Cost status on receipt") {
        BizChipRow(
            options = listOf("UNKNOWN" to "Unknown cost", "KNOWN" to "Known cost (GRNI / IBR)"),
            selected = setOf(draft.receiveCostStatus),
            onToggle = { onDraft(draft.copy(receiveCostStatus = it)) },
            multi = false,
        )
        if (draft.receiveCostStatus == "KNOWN") {
            BizSetupField(
                label = "Known receipt amount (${draft.currencyCode}) *",
                value = draft.receiveCostAmount,
                onValueChange = { onDraft(draft.copy(receiveCostAmount = sanitizeDecimal(it))) },
                placeholder = "0.00",
            )
        }
    }
}

@Composable
private fun DispatchGoodsFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    recentOrderLineIds: List<String>,
    onPickLocation: () -> Unit,
) {
    InfoNoticeCard(
        "Open customer order-line lookup is not yet exposed on /v1/biz. Enter the orderLineId UUID (or tap a line created in this session).",
    )
    if (recentOrderLineIds.isNotEmpty()) {
        BizChipRow(
            options = recentOrderLineIds.map { it to "Line ${it.take(8)}…" },
            selected = setOf(draft.orderLineId),
            onToggle = { onDraft(draft.copy(orderLineId = it)) },
            multi = false,
        )
    }
    BizSetupField(
        label = "Customer order line UUID *",
        value = draft.orderLineId,
        onValueChange = { onDraft(draft.copy(orderLineId = it)) },
        placeholder = "Order line UUID",
    )
    PickerRow(
        label = "Dispatch location *",
        value = draft.locationLabel ?: "Choose warehouse or location",
        placeholder = draft.locationLabel == null,
        onClick = onPickLocation,
    )
    BizSetupField(
        label = "Dispatch quantity *",
        value = draft.physicalQuantity,
        onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
        placeholder = "0",
    )
    ToggleRow(
        title = "Acknowledge unknown cost layers",
        subtitle = "Required only if FIFO encounters uncosted stock layers.",
        checked = draft.unknownCostAcknowledged,
        onToggle = { onDraft(draft.copy(unknownCostAcknowledged = !draft.unknownCostAcknowledged)) },
    )
}

@Composable
private fun AdjustStockFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    onPickProduct: () -> Unit,
    onPickUom: () -> Unit,
    onPickLocation: () -> Unit,
) {
    PickerRow(
        label = "Product *",
        value = draft.singleProductLabel ?: "Choose product",
        placeholder = draft.singleProductLabel == null,
        onClick = onPickProduct,
    )
    PickerRow(
        label = "Location *",
        value = draft.locationLabel ?: "Choose warehouse or location",
        placeholder = draft.locationLabel == null,
        onClick = onPickLocation,
    )
    SectionCard("Movement direction") {
        BizChipRow(
            options = listOf("ADD" to "Add (+)", "REDUCE" to "Reduce (−)"),
            selected = setOf(draft.stockAdjustDirection),
            onToggle = { onDraft(draft.copy(stockAdjustDirection = it)) },
            multi = false,
        )
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.weight(1f)) {
                BizSetupField(
                    label = "Quantity *",
                    value = draft.physicalQuantity,
                    onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
                    placeholder = "0",
                )
            }
            Box(Modifier.weight(1f)) {
                PickerRow(
                    label = "Unit (UOM) *",
                    value = draft.singleUomLabel ?: "Select unit",
                    placeholder = draft.singleUomLabel == null,
                    onClick = onPickUom,
                )
            }
        }
    }
    SectionCard("Reason & condition") {
        BizChipRow(
            options = listOf(
                "STOCK_COUNT" to "Stock count",
                "DAMAGE" to "Damage",
                "SHRINKAGE" to "Shrinkage",
                "FOUND" to "Found",
                "OTHER" to "Other",
            ),
            selected = setOf(draft.stockReasonCode),
            onToggle = { onDraft(draft.copy(stockReasonCode = it)) },
            multi = false,
        )
        BizChipRow(
            options = listOf("USABLE" to "Usable", "DAMAGED" to "Damaged", "REJECTED" to "Rejected"),
            selected = setOf(draft.stockConditionCode),
            onToggle = { onDraft(draft.copy(stockConditionCode = it)) },
            multi = false,
        )
    }
    ToggleRow(
        title = "Acknowledge unknown cost",
        subtitle = "Confirm if reducing uncosted stock layers.",
        checked = draft.unknownCostAcknowledged,
        onToggle = { onDraft(draft.copy(unknownCostAcknowledged = !draft.unknownCostAcknowledged)) },
    )
    if (draft.stockAdjustDirection == "REDUCE") {
        ToggleRow(
            title = "Post financial write-off (JT_INV_LOSS)",
            subtitle = "Explicitly recognize inventory loss journal entry.",
            checked = draft.postFinancialWriteOff,
            onToggle = { onDraft(draft.copy(postFinancialWriteOff = !draft.postFinancialWriteOff, postFinancialGain = false)) },
        )
    } else {
        ToggleRow(
            title = "Post financial gain (JT_INV_GAIN)",
            subtitle = "Requires explicit gain amount and evidence.",
            checked = draft.postFinancialGain,
            onToggle = { onDraft(draft.copy(postFinancialGain = !draft.postFinancialGain, postFinancialWriteOff = false)) },
        )
        if (draft.postFinancialGain) {
            BizSetupField(
                label = "Gain amount (${draft.currencyCode}) *",
                value = draft.gainAmount,
                onValueChange = { onDraft(draft.copy(gainAmount = sanitizeDecimal(it))) },
                placeholder = "0.00",
            )
            BizSetupField(
                label = "Gain evidence *",
                value = draft.gainEvidence,
                onValueChange = { onDraft(draft.copy(gainEvidence = it)) },
                placeholder = "Cycle count reference / valuation memo",
            )
        }
    }
}

@Composable
private fun TransferStockFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    onPickProduct: () -> Unit,
    onPickUom: () -> Unit,
    onPickSourceLocation: () -> Unit,
    onPickDestLocation: () -> Unit,
    onPickDestMoment: () -> Unit,
) {
    PickerRow(
        label = "Product *",
        value = draft.singleProductLabel ?: "Choose product",
        placeholder = draft.singleProductLabel == null,
        onClick = onPickProduct,
    )
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Box(Modifier.weight(1f)) {
            BizSetupField(
                label = "Quantity *",
                value = draft.physicalQuantity,
                onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
                placeholder = "0",
            )
        }
        Box(Modifier.weight(1f)) {
            PickerRow(
                label = "Unit (UOM) *",
                value = draft.singleUomLabel ?: "Select unit",
                placeholder = draft.singleUomLabel == null,
                onClick = onPickUom,
            )
        }
    }
    PickerRow(
        label = "From location *",
        value = draft.locationLabel ?: "Choose source location",
        placeholder = draft.locationLabel == null,
        onClick = onPickSourceLocation,
    )
    PickerRow(
        label = "To location *",
        value = draft.destinationLocationLabel ?: "Choose destination location",
        placeholder = draft.destinationLocationLabel == null,
        onClick = onPickDestLocation,
    )
    PickerRow(
        label = "Destination Moment",
        value = draft.destinationMomentLabel ?: "Current Moment",
        placeholder = false,
        onClick = onPickDestMoment,
    )
    InfoNoticeCard(
        "Creates a transfer request (RequestStockTransfer). Approval, dispatch, and receipt are follow-on commands.",
    )
}

@Composable
private fun ReturnGoodsFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    recentMovementIds: List<String>,
    onPickLocation: () -> Unit,
) {
    InfoNoticeCard(
        "Stock movement history list is not yet exposed on /v1/biz. Enter the sourceMovementId UUID (or tap a movement created in this session).",
    )
    if (recentMovementIds.isNotEmpty()) {
        BizChipRow(
            options = recentMovementIds.map { it to "Move ${it.take(8)}…" },
            selected = setOf(draft.sourceMovementId),
            onToggle = { onDraft(draft.copy(sourceMovementId = it)) },
            multi = false,
        )
    }
    BizSetupField(
        label = "Source movement UUID *",
        value = draft.sourceMovementId,
        onValueChange = { onDraft(draft.copy(sourceMovementId = it)) },
        placeholder = "Original movement UUID",
    )
    BizSetupField(
        label = "Return quantity *",
        value = draft.physicalQuantity,
        onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
        placeholder = "0",
    )
    PickerRow(
        label = "Return location (optional)",
        value = draft.locationLabel ?: "Use source movement location",
        placeholder = draft.locationLabel == null,
        onClick = onPickLocation,
    )
    SectionCard("Condition") {
        BizChipRow(
            options = listOf("USABLE" to "Usable", "DAMAGED" to "Damaged", "REJECTED" to "Rejected"),
            selected = setOf(draft.stockConditionCode),
            onToggle = { onDraft(draft.copy(stockConditionCode = it)) },
            multi = false,
        )
    }
    ToggleRow(
        title = "Acknowledge unknown cost",
        subtitle = "Confirm if returning uncosted stock layers.",
        checked = draft.unknownCostAcknowledged,
        onToggle = { onDraft(draft.copy(unknownCostAcknowledged = !draft.unknownCostAcknowledged)) },
    )
}

// ─── Shared Itemized Basket, GST, Date, Gated & Approval UI Components ───────────

@Composable
private fun ItemizedBasketSection(
    title: String,
    lines: List<BizQuickAddLineDraft>,
    currencyCode: String,
    allowDiscount: Boolean,
    expandedDiscountLineIds: Set<String>,
    onToggleDiscount: (String) -> Unit,
    onAddLine: () -> Unit,
    onPickProduct: (Int) -> Unit,
    onPickUom: (Int) -> Unit,
    onUpdateLine: (Int, BizQuickAddLineDraft) -> Unit,
    onRemoveLine: (Int) -> Unit,
) {
    SectionCard(title) {
        if (lines.isEmpty()) {
            Text(
                "Add one or more products with quantity, unit, and unit price.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
        } else {
            lines.forEachIndexed { idx, line ->
                val linePreview = TradingQuickAddEngine.computeDraftLineTotal(line)
                val showDiscount = allowDiscount && (line.id in expandedDiscountLineIds || line.discountAmount.isNotBlank())
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(UnifiedObsidian.Control)
                        .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(
                            Modifier
                                .weight(1f)
                                .clickable { onPickProduct(idx) },
                        ) {
                            Text(
                                line.productLabel.ifBlank { "Tap to choose product" },
                                color = UnifiedObsidian.TextPrimary,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 14.sp,
                            )
                            val sub = listOfNotNull(
                                line.skuCode.takeIf { it.isNotBlank() },
                                line.uomLabel.takeIf { it.isNotBlank() }?.let { "Unit: $it" },
                            ).joinToString(" · ")
                            if (sub.isNotBlank()) {
                                Text(sub, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Text(
                                "Edit",
                                color = MomentraTokens.Business,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                modifier = Modifier.clickable { onPickProduct(idx) },
                            )
                            Text(
                                "Remove",
                                color = MomentraTokens.Signal.Error,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                modifier = Modifier.clickable { onRemoveLine(idx) },
                            )
                        }
                    }

                    // Quantity stepper + Unit picker
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.Bottom,
                    ) {
                        Row(
                            Modifier.weight(1.2f),
                            verticalAlignment = Alignment.Bottom,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            StepperButton("−") {
                                onUpdateLine(idx, line.copy(quantity = TradingQuickAddEngine.stepQuantity(line.quantity, -1)))
                            }
                            Box(Modifier.weight(1f)) {
                                BizSetupField(
                                    label = "Qty *",
                                    value = line.quantity,
                                    onValueChange = { onUpdateLine(idx, line.copy(quantity = sanitizeDecimal(it))) },
                                    placeholder = "1",
                                )
                            }
                            StepperButton("+") {
                                onUpdateLine(idx, line.copy(quantity = TradingQuickAddEngine.stepQuantity(line.quantity, 1)))
                            }
                        }
                        Box(Modifier.weight(0.8f)) {
                            PickerRow(
                                label = "Unit",
                                value = line.uomLabel.ifBlank { "Unit" },
                                placeholder = line.uomLabel.isBlank(),
                                onClick = { onPickUom(idx) },
                            )
                        }
                    }

                    // Unit price + line preview
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.Bottom,
                    ) {
                        Box(Modifier.weight(1f)) {
                            BizSetupField(
                                label = "Unit price ($currencyCode) *",
                                value = line.unitPrice,
                                onValueChange = { onUpdateLine(idx, line.copy(unitPrice = sanitizeDecimal(it))) },
                                placeholder = "0.00",
                            )
                        }
                        if (showDiscount) {
                            Box(Modifier.weight(1f)) {
                                BizSetupField(
                                    label = "Discount ($currencyCode)",
                                    value = line.discountAmount,
                                    onValueChange = { onUpdateLine(idx, line.copy(discountAmount = sanitizeDecimal(it))) },
                                    placeholder = "0.00",
                                )
                            }
                        }
                    }

                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (allowDiscount && !showDiscount) {
                            Text(
                                "+ Discount",
                                color = MomentraTokens.Business,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                modifier = Modifier.clickable { onToggleDiscount(line.id) },
                            )
                        } else {
                            Spacer(Modifier.size(1.dp))
                        }
                        Text(
                            linePreview?.let { "Preview: $currencyCode ${TradingQuickAddEngine.formatMoney(it)}" }
                                ?: "Enter qty & unit price",
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                        )
                    }
                }
            }
        }
        MomentraSecondaryButton(
            label = if (lines.isEmpty()) "+ Add product" else "+ Add another product",
            onClick = onAddLine,
        )
    }
}

@Composable
private fun GstSection(
    taxTreatment: BizTaxTreatment,
    taxAmount: String,
    currencyCode: String,
    purchaseFailClosedNotice: Boolean,
    onTreatment: (BizTaxTreatment) -> Unit,
    onTaxAmount: (String) -> Unit,
) {
    SectionCard("GST / tax treatment") {
        BizChipRow(
            options = BizTaxTreatment.entries.map { it.apiCode to it.label },
            selected = setOf(taxTreatment.apiCode),
            onToggle = { code ->
                onTreatment(BizTaxTreatment.entries.first { it.apiCode == code })
            },
            multi = false,
        )
        if (taxTreatment.requiresExplicitTaxAmount) {
            if (purchaseFailClosedNotice) {
                Text(
                    "Note: RecordPurchase tax-bearing paths stay fail-closed on the server while REL-STAT-01 is open. Select Not recorded or Not applicable to post now.",
                    color = MomentraTokens.Signal.Warning,
                    fontSize = 11.sp,
                )
            } else {
                BizSetupField(
                    label = "Explicit tax amount ($currencyCode) *",
                    value = taxAmount,
                    onValueChange = onTaxAmount,
                    placeholder = "0.00",
                )
                Text(
                    "Enter the authoritative tax amount from your invoice — rates are never guessed client-side.",
                    color = UnifiedObsidian.TextSecondary,
                    fontSize = 11.sp,
                )
            }
        } else {
            Text(
                "No GST rate invented. Tax classification remains ${taxTreatment.label}.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 11.sp,
            )
        }
    }
}

@Composable
private fun EffectiveDateSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
) {
    SectionCard("When did it happen?") {
        BizChipRow(
            options = listOf("TODAY" to "Today", "YESTERDAY" to "Yesterday", "CUSTOM" to "Choose date"),
            selected = setOf(draft.effectiveDateChoice),
            onToggle = { onDraft(draft.copy(effectiveDateChoice = it)) },
            multi = false,
        )
        if (draft.effectiveDateChoice == "CUSTOM") {
            BizSetupField(
                label = "Business date (YYYY-MM-DD)",
                value = draft.customDateIso,
                onValueChange = { onDraft(draft.copy(customDateIso = it)) },
                placeholder = "2026-12-18",
            )
        }
    }
}

@Composable
private fun ModeToggleBar(
    selected: BizSalePurchaseMode,
    onSelect: (BizSalePurchaseMode) -> Unit,
) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        BizSalePurchaseMode.entries.forEach { mode ->
            val on = mode == selected
            Column(
                Modifier
                    .weight(1f)
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (on) MomentraTokens.Business.copy(alpha = 0.16f) else UnifiedObsidian.Raised)
                    .border(
                        1.dp,
                        if (on) MomentraTokens.Business else UnifiedObsidian.Border,
                        RoundedCornerShape(14.dp),
                    )
                    .clickable { onSelect(mode) }
                    .padding(12.dp),
            ) {
                Text(
                    mode.label,
                    color = if (on) MomentraTokens.Business else UnifiedObsidian.TextPrimary,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                )
                Text(mode.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
            }
        }
    }
}

// ─── Gated Chrome Panels (Change a plan / Share an update) & Live Approval Queue ─

@Composable
private fun GatedHubUtilityPanel(
    utility: BizTradingHubUtilityAction,
    companyName: String?,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Text(companyName ?: "Company", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
        TradingStatusPill("GATED · UNAVAILABLE", MomentraTokens.Signal.Warning)
        Text(utility.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
        Text(utility.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
        SectionCard("Why Save is disabled") {
            Text(
                utility.gatedReason ?: "This action does not have a live backend command yet.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 13.sp,
            )
            Text(
                "Momentra never simulates success or writes fake local state when a /v1/biz command is missing.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
        }
        MomentraPrimaryButton(
            label = "Save unavailable",
            enabled = false,
            onClick = {},
        )
        MomentraSecondaryButton(label = "Back to Quick Add hub", onClick = onBack)
    }
}

@Composable
private fun ApprovalQueueReviewPanel(
    companyName: String?,
    loading: Boolean,
    restricted: Boolean,
    error: String?,
    requests: List<BizApprovalRequestDto>,
    decisionNote: String,
    onDecisionNote: (String) -> Unit,
    actingId: String?,
    banner: String?,
    onRefresh: () -> Unit,
    onApprove: (BizApprovalRequestDto) -> Unit,
    onReject: (BizApprovalRequestDto) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(companyName ?: "Company", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text("Pending approvals", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 20.sp)
            TradingPillAction("Refresh", MomentraTokens.Business, onClick = onRefresh)
        }
        InfoNoticeCard(
            "Connected to GET /v1/biz/companies/:id/approval-queue. Reimbursements remain gated (no reimbursement command yet).",
        )
        banner?.let {
            Text(
                it,
                color = if (it.contains("confirmed", true)) MomentraTokens.Business else MomentraTokens.Signal.Error,
                fontSize = 13.sp,
            )
        }
        when {
            loading -> {
                Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = MomentraTokens.Business)
                }
            }
            restricted -> {
                SectionCard("Role-gated") {
                    Text(
                        "Your current company role does not include approver permission (PERM-APPR-ACT).",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 13.sp,
                    )
                }
            }
            error != null -> {
                SectionCard("Unable to load queue") {
                    Text(error, color = MomentraTokens.Signal.Error, fontSize = 13.sp)
                    MomentraSecondaryButton(label = "Retry", onClick = onRefresh)
                }
            }
            requests.isEmpty() -> {
                SectionCard("All clear") {
                    Text(
                        "No pending approval requests for this Moment.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 13.sp,
                    )
                }
            }
            else -> {
                BizSetupField(
                    label = "Decision note (optional)",
                    value = decisionNote,
                    onValueChange = onDecisionNote,
                    placeholder = "Optional approval or rejection note",
                )
                requests.forEach { req ->
                    val busy = actingId == req.approvalRequestId
                    SectionCard(req.actionCode ?: "Approval request") {
                        TradingMetricRow("Status", req.status ?: "PENDING")
                        TradingMetricRow("Request ID", "${req.approvalRequestId.take(12)}…")
                        req.version?.let { TradingMetricRow("Version", "v$it") }
                        req.createdAt?.let { TradingMetricRow("Submitted", it.take(16)) }
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Box(Modifier.weight(1f)) {
                                MomentraPrimaryButton(
                                    label = if (busy) "Working…" else "Approve",
                                    enabled = actingId == null && req.version != null,
                                    onClick = { onApprove(req) },
                                )
                            }
                            Box(Modifier.weight(1f)) {
                                MomentraSecondaryButton(
                                    label = "Reject",
                                    enabled = actingId == null && req.version != null,
                                    onClick = { onReject(req) },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

// ─── Small UI Primitives ─────────────────────────────────────────────────────────

@Composable
private fun HubActionTile(
    title: String,
    subtitle: String,
    badge: String? = null,
    badgeAccent: Color = MomentraTokens.Business,
    onClick: () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Raised)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .padding(14.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
            Text(subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
        }
        if (badge != null) {
            TradingStatusPill(badge, badgeAccent)
        }
    }
}

@Composable
private fun SectionCard(
    title: String,
    content: @Composable () -> Unit,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Raised)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
        content()
    }
}

@Composable
private fun GatedSourceLinkCard(title: String, detail: String) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(UnifiedObsidian.Raised.copy(alpha = 0.7f))
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(title, color = UnifiedObsidian.TextSecondary, fontWeight = FontWeight.Medium, fontSize = 13.sp)
            TradingStatusPill("Unavailable", MomentraTokens.Signal.Warning)
        }
        Text(detail, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
    }
}

@Composable
private fun InfoNoticeCard(text: String) {
    Text(
        text,
        color = UnifiedObsidian.TextSecondary,
        fontSize = 12.sp,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(UnifiedObsidian.Raised)
            .padding(12.dp),
    )
}

@Composable
private fun ToggleRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onToggle: () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(if (checked) MomentraTokens.Business.copy(alpha = 0.14f) else UnifiedObsidian.Raised)
            .border(
                1.dp,
                if (checked) MomentraTokens.Business else UnifiedObsidian.Border,
                RoundedCornerShape(14.dp),
            )
            .clickable(onClick = onToggle)
            .padding(12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Medium, fontSize = 13.sp)
            Text(subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
        }
        TradingStatusPill(
            if (checked) "On" else "Off",
            if (checked) MomentraTokens.Business else UnifiedObsidian.TextSecondary,
        )
    }
}

@Composable
private fun StepperButton(symbol: String, onClick: () -> Unit) {
    Box(
        Modifier
            .size(44.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(UnifiedObsidian.Raised)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(12.dp))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Text(symbol, color = UnifiedObsidian.TextPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun PickerRow(
    label: String,
    value: String,
    placeholder: Boolean = false,
    onClick: () -> Unit,
) {
    Column(Modifier.fillMaxWidth()) {
        Text(label, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.height(6.dp))
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(UnifiedObsidian.Control)
                .clickable(onClick = onClick)
                .padding(14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                value,
                color = if (placeholder) UnifiedObsidian.TextSecondary else UnifiedObsidian.TextPrimary,
                fontSize = 15.sp,
                modifier = Modifier.weight(1f),
            )
            Text("›", color = UnifiedObsidian.TextSecondary, fontSize = 18.sp)
        }
    }
}

@Composable
private fun ManufacturingProductionFormSection(
    action: BizQuickAddAction,
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    onPickProduct: () -> Unit,
    onPickUom: () -> Unit,
    onPickLocation: () -> Unit,
) {
    Text(
        if (action == BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION) {
            "Actual material consumption — no finished stock invented."
        } else {
            "Accepted production output — quantity only until costing posts."
        },
        color = UnifiedObsidian.TextSecondary,
        fontSize = 12.sp,
    )
    PickerRow(
        label = "Location *",
        value = draft.locationLabel ?: "Choose location",
        placeholder = draft.locationLabel == null,
        onClick = onPickLocation,
    )
    PickerRow(
        label = if (action == BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION) "Material *" else "Product *",
        value = draft.singleProductLabel ?: "Choose item",
        placeholder = draft.singleProductLabel == null,
        onClick = onPickProduct,
    )
    PickerRow(
        label = "Unit (UOM) *",
        value = draft.singleUomLabel ?: "Select unit",
        placeholder = draft.singleUomLabel == null,
        onClick = onPickUom,
    )
    BizSetupField(
        label = "Quantity *",
        value = draft.physicalQuantity,
        onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
        placeholder = "0",
    )
    if (action == BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION) {
        ToggleRow(
            title = "Acknowledge unknown cost",
            subtitle = "Required when FIFO layers are unknown-cost.",
            checked = draft.unknownCostAcknowledged,
            onToggle = { onDraft(draft.copy(unknownCostAcknowledged = !draft.unknownCostAcknowledged)) },
        )
    }
    BizSetupField(
        label = "Production batch id (optional UUID)",
        value = draft.productionBatchId,
        onValueChange = { onDraft(draft.copy(productionBatchId = it.trim())) },
        placeholder = "Leave blank to create a new batch",
    )
    BizSetupField(
        label = "Notes",
        value = draft.notes,
        onValueChange = { onDraft(draft.copy(notes = it)) },
        placeholder = "Optional",
    )
}

@Composable
private fun ManufacturingCustodyFormSection(
    action: BizQuickAddAction,
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
    onPickParty: () -> Unit,
    onPickProduct: () -> Unit,
    onPickUom: () -> Unit,
    onPickLocation: () -> Unit,
) {
    Text(
        if (action == BizQuickAddAction.DISPATCH_CUSTODY) {
            "Outward custody — not a sale. Ownership preserved per mode."
        } else {
            "Inward custody — customer-owned stock stays customer-owned."
        },
        color = UnifiedObsidian.TextSecondary,
        fontSize = 12.sp,
    )
    PickerRow(
        label = "Party *",
        value = draft.partyLabel ?: "Processor or customer",
        placeholder = draft.partyLabel == null,
        onClick = onPickParty,
    )
    PickerRow(
        label = "Location *",
        value = draft.locationLabel ?: "Choose location",
        placeholder = draft.locationLabel == null,
        onClick = onPickLocation,
    )
    PickerRow(
        label = "Product / material *",
        value = draft.singleProductLabel ?: "Choose item",
        placeholder = draft.singleProductLabel == null,
        onClick = onPickProduct,
    )
    PickerRow(
        label = "Unit (UOM) *",
        value = draft.singleUomLabel ?: "Select unit",
        placeholder = draft.singleUomLabel == null,
        onClick = onPickUom,
    )
    BizSetupField(
        label = "Quantity *",
        value = draft.physicalQuantity,
        onValueChange = { onDraft(draft.copy(physicalQuantity = sanitizeDecimal(it))) },
        placeholder = "0",
    )
    SectionCard("Ownership mode") {
        BizChipRow(
            options = listOf(
                "COMPANY_TO_PROCESSOR" to "To processor",
                "CUSTOMER_OWNED" to "Customer-owned",
            ),
            selected = setOf(draft.custodyOwnershipMode),
            onToggle = { onDraft(draft.copy(custodyOwnershipMode = it)) },
            multi = false,
        )
    }
    ToggleRow(
        title = "Acknowledge unknown cost",
        subtitle = "Required when company stock lacks cost layers.",
        checked = draft.unknownCostAcknowledged,
        onToggle = { onDraft(draft.copy(unknownCostAcknowledged = !draft.unknownCostAcknowledged)) },
    )
}

@Composable
private fun ManufacturingCostFormSection(
    draft: BizQuickAddFormDraft,
    onDraft: (BizQuickAddFormDraft) -> Unit,
) {
    Text(
        "Allocate a posted expense journal into WIP. Does not invent overhead.",
        color = UnifiedObsidian.TextSecondary,
        fontSize = 12.sp,
    )
    BizSetupField(
        label = "Source expense journal entry UUID *",
        value = draft.productionBatchId.ifBlank { draft.recognitionId },
        onValueChange = { onDraft(draft.copy(productionBatchId = it.trim(), recognitionId = it.trim())) },
        placeholder = "UUID of posted expense journal",
    )
    BizSetupField(
        label = "Amount (${draft.currencyCode}) *",
        value = draft.quickAmount,
        onValueChange = { onDraft(draft.copy(quickAmount = sanitizeDecimal(it))) },
        placeholder = "0.00",
    )
}

private fun sanitizeDecimal(raw: String): String {
    var dotSeen = false
    val sb = StringBuilder()
    for (ch in raw) {
        when {
            ch.isDigit() -> sb.append(ch)
            ch == '.' && !dotSeen -> {
                dotSeen = true
                sb.append(ch)
            }
        }
    }
    return sb.toString()
}
