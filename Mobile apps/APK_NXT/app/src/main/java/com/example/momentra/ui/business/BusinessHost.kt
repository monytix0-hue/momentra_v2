package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizCompanySummaryDto
import com.example.momentra.data.api.BizMembershipDto
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.api.BootstrapIdentity
import com.example.momentra.data.repository.BusinessApiError
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.launch

private enum class BusinessOverlay {
    None,
    Switcher,
    CreateCompany,
    JoinCompany,
    Settings,
    Invite,
    CreateMoment,
    GuidedSetup,
    MasterData,
    QuickAdd,
    FastSell,
    Stock,
    SharedModules,
}

@Composable
fun BusinessHost(
    destination: ShellDestination,
    identity: BootstrapIdentity?,
    openInviteFromHeader: Boolean = false,
    onHeaderInviteConsumed: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val repo = remember { BusinessRepository() }
    val scope = rememberCoroutineScope()
    var loading by remember { mutableStateOf(true) }
    var offline by remember { mutableStateOf(false) }
    var runtimeInactive by remember { mutableStateOf(identity?.businessRuntimeActive != true) }
    var error by remember { mutableStateOf<Throwable?>(null) }
    var companies by remember { mutableStateOf<List<BizCompanySummaryDto>>(emptyList()) }
    var moments by remember { mutableStateOf<List<BizMomentDto>>(emptyList()) }
    var memberships by remember { mutableStateOf<List<BizMembershipDto>>(emptyList()) }
    var selectedCompanyId by rememberSaveable { mutableStateOf<String?>(null) }
    var selectedMomentId by rememberSaveable { mutableStateOf<String?>(null) }
    var generation by remember { mutableLongStateOf(0L) }
    var overlay by remember { mutableStateOf(BusinessOverlay.None) }
    var banner by remember { mutableStateOf<String?>(null) }
    var createName by remember { mutableStateOf("") }
    var createCurrency by remember { mutableStateOf("INR") }
    var createCountry by remember { mutableStateOf("IN") }
    var joinCode by remember { mutableStateOf("") }
    var settingsName by remember { mutableStateOf("") }
    var settingsVersion by remember { mutableStateOf(1) }
    var inviteCodeOnce by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    var setupType by remember { mutableStateOf<BizMomentTypeId?>(null) }
    var resumeDraft by remember { mutableStateOf<BizMomentDto?>(null) }
    var showLanding by remember { mutableStateOf(false) }
    var quickAddInitialAction by remember { mutableStateOf<BizQuickAddAction?>(null) }
    var quickAddPreferredMode by remember { mutableStateOf<BizSalePurchaseMode?>(null) }

    fun bumpGeneration() {
        generation += 1
        // Isolate stale company-scoped state on switch.
        moments = emptyList()
        memberships = emptyList()
        selectedMomentId = null
        inviteCodeOnce = null
        banner = null
    }

    fun refresh(selectId: String? = selectedCompanyId) {
        scope.launch {
            val genAtStart = generation
            loading = true
            error = null
            offline = false
            val foundation = repo.foundation()
            foundation.onFailure { e ->
                if (genAtStart != generation) return@launch
                when (e) {
                    is BusinessApiError.RuntimeInactive -> {
                        runtimeInactive = true
                        error = e
                    }
                    else -> error = e
                }
                loading = false
                return@launch
            }
            foundation.onSuccess { f ->
                runtimeInactive = f.runtimeEnabled == false
            }
            if (runtimeInactive) {
                if (genAtStart != generation) return@launch
                loading = false
                return@launch
            }
            val listed = repo.listCompanies()
            listed.onFailure { e ->
                if (genAtStart != generation) return@launch
                error = e
                loading = false
                return@launch
            }
            val items = listed.getOrDefault(emptyList())
            if (genAtStart != generation) return@launch
            companies = items
            val pick = selectId?.takeIf { id -> items.any { it.companyId == id } }
                ?: items.firstOrNull()?.companyId
            selectedCompanyId = pick
            if (pick != null) {
                repo.selectContext(pick)
                val moms = repo.listMoments(pick)
                if (genAtStart != generation) return@launch
                moms.onSuccess { moments = it }.onFailure { error = it }
                val mems = repo.listMemberships(pick)
                if (genAtStart != generation) return@launch
                mems.onSuccess { memberships = it }
                settingsName = items.firstOrNull { it.companyId == pick }?.displayName.orEmpty()
                settingsVersion = items.firstOrNull { it.companyId == pick }?.version ?: 1
            } else {
                moments = emptyList()
                memberships = emptyList()
            }
            loading = false
        }
    }

    LaunchedEffect(identity?.userId) { refresh() }
    LaunchedEffect(openInviteFromHeader) {
        if (openInviteFromHeader) {
            overlay = BusinessOverlay.JoinCompany
            onHeaderInviteConsumed()
        }
    }

    val snapshot = BusinessEntryResolver.resolve(
        loading = loading,
        offline = offline,
        sessionExpired = false,
        runtimeInactive = runtimeInactive,
        error = error,
        companies = companies,
        selectedCompanyId = selectedCompanyId,
        moments = moments,
        generation = generation,
    )

    when (overlay) {
        BusinessOverlay.CreateCompany -> BusinessWorkspaceCreateSheet(
            name = createName,
            onName = { createName = it },
            currency = createCurrency,
            onCurrency = { createCurrency = it },
            country = createCountry,
            onCountry = { createCountry = it },
            saving = saving,
            error = banner,
            onClose = { overlay = BusinessOverlay.None; banner = null },
            onSubmit = {
                scope.launch {
                    saving = true
                    banner = null
                    val result = repo.createCompany(createName, createCurrency, createCountry)
                    saving = false
                    result.onSuccess { created ->
                        overlay = BusinessOverlay.None
                        createName = ""
                        bumpGeneration()
                        refresh(created.companyId)
                    }.onFailure { e ->
                        banner = e.message ?: "Company create failed."
                    }
                }
            },
        )
        BusinessOverlay.JoinCompany -> BusinessWorkspaceJoinSheet(
            code = joinCode,
            onCode = { joinCode = it },
            saving = saving,
            error = banner,
            onClose = { overlay = BusinessOverlay.None; banner = null },
            onSubmit = {
                scope.launch {
                    saving = true
                    banner = null
                    val result = repo.acceptInvite(joinCode)
                    saving = false
                    result.onSuccess { redeemed ->
                        val cid = redeemed.companyId
                        if (cid.isNullOrBlank()) {
                            banner = "Invite accepted but company id missing."
                        } else {
                            overlay = BusinessOverlay.None
                            joinCode = ""
                            bumpGeneration()
                            refresh(cid)
                        }
                    }.onFailure { e ->
                        banner = e.message ?: "Invite redeem failed."
                    }
                }
            },
        )
        BusinessOverlay.Switcher -> BusinessSwitcherSheet(
            companies = companies,
            selectedId = selectedCompanyId,
            onSelect = { id ->
                if (id != selectedCompanyId) {
                    bumpGeneration()
                    selectedCompanyId = id
                    overlay = BusinessOverlay.None
                    refresh(id)
                } else {
                    overlay = BusinessOverlay.None
                }
            },
            onCreate = { overlay = BusinessOverlay.CreateCompany },
            onJoin = { overlay = BusinessOverlay.JoinCompany },
            onSettings = { overlay = BusinessOverlay.Settings },
            onClose = { overlay = BusinessOverlay.None },
        )
        BusinessOverlay.Settings -> BusinessSettingsSheet(
            company = snapshot.selected,
            displayName = settingsName,
            onDisplayName = { settingsName = it },
            memberships = memberships,
            inviteCodeOnce = inviteCodeOnce,
            saving = saving,
            error = banner,
            canAdmin = isOwnerOrAdmin(snapshot.selected?.viewerRoleCode),
            onInvite = {
                val companyId = selectedCompanyId ?: return@BusinessSettingsSheet
                scope.launch {
                    saving = true
                    banner = null
                    val result = repo.inviteMember(companyId)
                    saving = false
                    result.onSuccess {
                        inviteCodeOnce = it.inviteCode
                        banner = if (it.inviteCode.isNullOrBlank()) {
                            "Invite created. Code is only shown once; replay responses redact it."
                        } else {
                            "Invite code (copy now): ${it.inviteCode}"
                        }
                    }.onFailure { e -> banner = e.message }
                }
            },
            onSave = {
                val companyId = selectedCompanyId ?: return@BusinessSettingsSheet
                scope.launch {
                    saving = true
                    banner = null
                    val result = repo.updateDisplayName(companyId, settingsName, settingsVersion)
                    saving = false
                    result.onSuccess {
                        banner = "Settings saved."
                        refresh(companyId)
                    }.onFailure { e -> banner = e.message }
                }
            },
            onClose = { overlay = BusinessOverlay.None; banner = null; inviteCodeOnce = null },
        )
        BusinessOverlay.Invite -> Unit
        BusinessOverlay.CreateMoment -> {
            val cid = selectedCompanyId
            if (cid != null) {
                BusinessCreateMomentHost(
                    companyName = snapshot.selected?.displayName,
                    canCreate = isOwnerOrAdmin(snapshot.selected?.viewerRoleCode),
                    resumeDraftType = resumeDraft?.momentType?.let { BusinessMomentCatalog.byApiCode(it)?.type },
                    resumeDraftName = resumeDraft?.displayName,
                    onBack = { overlay = BusinessOverlay.None },
                    onClose = { overlay = BusinessOverlay.None; setupType = null },
                    onSelectType = { type ->
                        setupType = type
                        resumeDraft = null
                        overlay = BusinessOverlay.GuidedSetup
                    },
                    onResumeDraft = {
                        val d = resumeDraft
                        if (d != null) {
                            setupType = BusinessMomentCatalog.byApiCode(d.momentType.orEmpty())?.type
                                ?: BizMomentTypeId.TRADING_DISTRIBUTION
                            overlay = BusinessOverlay.GuidedSetup
                        }
                    },
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                overlay = BusinessOverlay.None
            }
        }
        BusinessOverlay.GuidedSetup -> {
            val cid = selectedCompanyId
            val type = setupType
            if (cid != null && type != null) {
                BusinessGuidedSetupHost(
                    companyId = cid,
                    companyName = snapshot.selected?.displayName,
                    type = type,
                    existingDraft = resumeDraft?.takeIf {
                        it.momentType.equals(type.apiCode, ignoreCase = true)
                    },
                    repo = repo,
                    onBack = {
                        overlay = BusinessOverlay.CreateMoment
                    },
                    onClose = {
                        overlay = BusinessOverlay.None
                        setupType = null
                        refresh(cid)
                    },
                    onDiscarded = {
                        resumeDraft = null
                        setupType = null
                        overlay = BusinessOverlay.None
                    },
                    onActivated = { activated ->
                        selectedMomentId = activated.momentId
                        showLanding = true
                        setupType = null
                        resumeDraft = null
                        overlay = BusinessOverlay.None
                        refresh(cid)
                    },
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                overlay = BusinessOverlay.CreateMoment
            }
        }
        BusinessOverlay.MasterData -> {
            val cid = selectedCompanyId
            val mid = selectedMomentId
                ?: snapshot.moments.firstOrNull {
                    it.lifecycleStatus.equals("ACTIVE", ignoreCase = true)
                }?.momentId
            if (cid != null && mid != null) {
                BusinessMasterDataHost(
                    companyId = cid,
                    companyName = snapshot.selected?.displayName,
                    momentId = mid,
                    repo = repo,
                    onBack = { overlay = BusinessOverlay.None },
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                overlay = BusinessOverlay.None
                banner = "Select an active Moment before opening master data."
            }
        }
        BusinessOverlay.QuickAdd -> {
            val cid = selectedCompanyId
            val moment = snapshot.moments.firstOrNull { it.momentId == selectedMomentId }
                ?: snapshot.moments.firstOrNull {
                    it.lifecycleStatus.equals("ACTIVE", ignoreCase = true)
                }
            if (cid != null && moment != null) {
                BusinessQuickAddHost(
                    companyId = cid,
                    momentId = moment.momentId,
                    momentType = moment.momentType,
                    companyName = snapshot.selected?.displayName,
                    repo = repo,
                    initialAction = quickAddInitialAction,
                    preferredSalePurchaseMode = quickAddPreferredMode
                        ?: if (
                            moment.momentType.equals("RETAIL_STORE", ignoreCase = true) &&
                            quickAddInitialAction == BizQuickAddAction.RECORD_SALE
                        ) {
                            BizSalePurchaseMode.QUICK_AMOUNT
                        } else {
                            null
                        },
                    onBack = {
                        quickAddInitialAction = null
                        quickAddPreferredMode = null
                        overlay = BusinessOverlay.None
                    },
                    onOpenMasterData = {
                        quickAddInitialAction = null
                        quickAddPreferredMode = null
                        overlay = BusinessOverlay.MasterData
                    },
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                quickAddInitialAction = null
                quickAddPreferredMode = null
                overlay = BusinessOverlay.None
                banner = "Select an active Moment before Quick Add."
            }
        }
        BusinessOverlay.FastSell -> {
            val cid = selectedCompanyId
            val moment = snapshot.moments.firstOrNull { it.momentId == selectedMomentId }
                ?: snapshot.moments.firstOrNull {
                    it.lifecycleStatus.equals("ACTIVE", ignoreCase = true)
                }
            if (cid != null && moment != null) {
                RetailFastSellHost(
                    companyId = cid,
                    momentId = moment.momentId,
                    currencyCode = snapshot.selected?.baseCurrencyCode ?: "INR",
                    repo = repo,
                    onBack = { overlay = BusinessOverlay.None },
                    onOpenMasterData = { overlay = BusinessOverlay.MasterData },
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                overlay = BusinessOverlay.None
                banner = "Select an active Retail Moment before Fast Sell."
            }
        }
        BusinessOverlay.Stock -> {
            RetailStockHost(
                onBack = { overlay = BusinessOverlay.None },
                onAction = { action ->
                    quickAddInitialAction = action
                    quickAddPreferredMode = null
                    overlay = BusinessOverlay.QuickAdd
                },
                modifier = Modifier.fillMaxSize(),
            )
        }
        BusinessOverlay.SharedModules -> {
            val cid = selectedCompanyId
            if (cid != null) {
                BusinessSharedModulesHost(
                    companyId = cid,
                    companyName = snapshot.selected?.displayName,
                    momentId = selectedMomentId,
                    repo = repo,
                    onBack = { overlay = BusinessOverlay.None },
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                overlay = BusinessOverlay.None
            }
        }
        BusinessOverlay.None -> Unit
    }

    if (overlay == BusinessOverlay.CreateMoment ||
        overlay == BusinessOverlay.GuidedSetup ||
        overlay == BusinessOverlay.MasterData ||
        overlay == BusinessOverlay.QuickAdd ||
        overlay == BusinessOverlay.FastSell ||
        overlay == BusinessOverlay.Stock ||
        overlay == BusinessOverlay.SharedModules
    ) {
        return
    }

    Column(modifier.fillMaxSize()) {
        BusinessWorkspaceChrome(
            companyName = snapshot.selected?.displayName,
            role = snapshot.selected?.viewerRoleCode,
            onSwitcher = { overlay = BusinessOverlay.Switcher },
            onSettings = { if (snapshot.selected != null) overlay = BusinessOverlay.Settings },
        )
        when {
            snapshot.kind == BusinessEntryKind.Loading -> {
                Column(
                    Modifier.fillMaxSize(),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    CircularProgressIndicator(color = MomentraTokens.Business)
                    Spacer(Modifier.height(12.dp))
                    Text("Loading company workspace…", color = MomentraTokens.Muted)
                }
            }
            snapshot.kind == BusinessEntryKind.RuntimeUnavailable ||
                snapshot.kind == BusinessEntryKind.RecoverableError ||
                snapshot.kind == BusinessEntryKind.Unauthorized ||
                snapshot.kind == BusinessEntryKind.Offline ||
                snapshot.kind == BusinessEntryKind.SessionExpired ||
                snapshot.kind == BusinessEntryKind.CompanySuspended ||
                snapshot.kind == BusinessEntryKind.CompanyArchivedUnavailable -> {
                BusinessStatusPanel(
                    title = when (snapshot.kind) {
                        BusinessEntryKind.RuntimeUnavailable -> "Business unavailable"
                        BusinessEntryKind.Unauthorized -> "Access denied"
                        BusinessEntryKind.Offline -> "Offline"
                        BusinessEntryKind.SessionExpired -> "Session expired"
                        BusinessEntryKind.CompanySuspended -> "Membership suspended"
                        BusinessEntryKind.CompanyArchivedUnavailable -> "Company unavailable"
                        else -> "Something went wrong"
                    },
                    body = snapshot.message
                        ?: "This is not an empty company state. Fix the cause and retry.",
                    onRetry = { refresh() },
                    onCreate = null,
                    onJoin = null,
                )
            }
            snapshot.kind == BusinessEntryKind.NoCompany ||
                snapshot.kind == BusinessEntryKind.MultiCompanyNoSelection ||
                snapshot.kind == BusinessEntryKind.PendingInvitationHint -> {
                // Pack empty states when no company / need selection — not API failure.
                if (snapshot.kind == BusinessEntryKind.MultiCompanyNoSelection) {
                    BusinessStatusPanel(
                        title = "Choose a company",
                        body = "You belong to more than one company. Select a workspace to continue.",
                        onRetry = { overlay = BusinessOverlay.Switcher },
                        onCreate = { overlay = BusinessOverlay.CreateCompany },
                        onJoin = { overlay = BusinessOverlay.JoinCompany },
                        retryLabel = "Open company switcher",
                    )
                } else {
                    BusinessEmptyHost(
                        destination = destination,
                        identity = identity,
                        modifier = Modifier.fillMaxSize(),
                        onRequestCreateCompany = { overlay = BusinessOverlay.CreateCompany },
                        onRequestJoinCompany = { overlay = BusinessOverlay.JoinCompany },
                    )
                }
            }
            else -> {
                val noMoment = snapshot.kind == BusinessEntryKind.SingleCompanyNoMoments ||
                    snapshot.kind == BusinessEntryKind.MultiCompanySelectedNoMoments
                if (noMoment) {
                    BusinessEmptyHost(
                        destination = destination,
                        identity = identity,
                        modifier = Modifier.fillMaxSize(),
                        forcedScenario = BusinessEmptyScenario.NoActiveMoment,
                        companyReadyId = snapshot.selected?.companyId,
                        onRequestCreateMoment = {
                            resumeDraft = snapshot.moments.firstOrNull {
                                it.lifecycleStatus.equals("DRAFT", ignoreCase = true) ||
                                    it.setupStatus.equals("DRAFT", ignoreCase = true)
                            }
                            overlay = BusinessOverlay.CreateMoment
                        },
                    )
                } else {
                    val active = snapshot.moments.firstOrNull { it.momentId == selectedMomentId }
                        ?: snapshot.moments.firstOrNull {
                            it.lifecycleStatus.equals("ACTIVE", ignoreCase = true)
                        }
                    if (showLanding && active != null) {
                        BusinessMomentLanding(
                            companyId = snapshot.selected?.companyId ?: selectedCompanyId.orEmpty(),
                            companyName = snapshot.selected?.displayName,
                            currencyCode = snapshot.selected?.baseCurrencyCode ?: "INR",
                            moment = active,
                            moments = snapshot.moments,
                            destination = destination,
                            repo = repo,
                            onSwitchMoment = {
                                selectedMomentId = it
                                showLanding = true
                            },
                            onCreateAnother = {
                                showLanding = false
                                resumeDraft = null
                                overlay = BusinessOverlay.CreateMoment
                            },
                            onQuickAdd = {
                                selectedMomentId = active.momentId
                                quickAddInitialAction = null
                                quickAddPreferredMode = null
                                overlay = BusinessOverlay.QuickAdd
                            },
                            onQuickAddAction = { action ->
                                selectedMomentId = active.momentId
                                quickAddInitialAction = action
                                quickAddPreferredMode = null
                                overlay = BusinessOverlay.QuickAdd
                            },
                            onRetailQuickAdd = { action, mode ->
                                selectedMomentId = active.momentId
                                quickAddInitialAction = action
                                quickAddPreferredMode = mode
                                overlay = BusinessOverlay.QuickAdd
                            },
                            onFastSell = {
                                selectedMomentId = active.momentId
                                overlay = BusinessOverlay.FastSell
                            },
                            onStock = {
                                selectedMomentId = active.momentId
                                overlay = BusinessOverlay.Stock
                            },
                            onMasterData = {
                                selectedMomentId = active.momentId
                                overlay = BusinessOverlay.MasterData
                            },
                            onBackToCompany = { showLanding = false },
                            modifier = Modifier.fillMaxSize(),
                        )
                    } else {
                        BusinessCompanyOverview(
                            company = snapshot.selected,
                            moments = snapshot.moments,
                            destination = destination,
                            onOpenMoment = {
                                selectedMomentId = it
                                showLanding = true
                            },
                            onOpenSharedModules = { overlay = BusinessOverlay.SharedModules },
                            selectedMomentId = selectedMomentId,
                            note = banner,
                        )
                    }
                }
            }
        }
    }
}

private fun isOwnerOrAdmin(role: String?): Boolean {
    val r = role?.uppercase().orEmpty()
    return r.contains("OWNER") || r.contains("ADMIN")
}

@Composable
private fun BusinessWorkspaceChrome(
    companyName: String?,
    role: String?,
    onSwitcher: () -> Unit,
    onSettings: () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .background(UnifiedObsidian.TopBar)
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f).clickable(onClick = onSwitcher)) {
            Text("COMPANY WORKSPACE", color = MomentraTokens.Muted, fontSize = 11.sp, fontFamily = PlusJakartaSans)
            Text(
                companyName?.ifBlank { "Select company" } ?: "No company yet",
                color = UnifiedObsidian.TextPrimary,
                fontWeight = FontWeight.SemiBold,
                fontFamily = PlusJakartaSans,
            )
            if (!role.isNullOrBlank()) {
                Text(role, color = MomentraTokens.Business, fontSize = 11.sp)
            }
        }
        Text(
            "Switch",
            color = MomentraTokens.Business,
            modifier = Modifier
                .clip(RoundedCornerShape(12.dp))
                .background(UnifiedObsidian.Control)
                .clickable(onClick = onSwitcher)
                .padding(horizontal = 12.dp, vertical = 8.dp),
        )
        Spacer(Modifier.padding(4.dp))
        Text(
            "Settings",
            color = UnifiedObsidian.TextSecondary,
            modifier = Modifier
                .clip(RoundedCornerShape(12.dp))
                .background(UnifiedObsidian.Control)
                .clickable(onClick = onSettings)
                .padding(horizontal = 12.dp, vertical = 8.dp),
        )
    }
}

@Composable
private fun BusinessStatusPanel(
    title: String,
    body: String,
    onRetry: () -> Unit,
    onCreate: (() -> Unit)?,
    onJoin: (() -> Unit)?,
    retryLabel: String = "Retry",
) {
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
        Text(body, color = UnifiedObsidian.TextSecondary)
        MomentraPrimaryButton(label = retryLabel, onClick = onRetry)
        if (onCreate != null) MomentraSecondaryButton(label = "Create company", onClick = onCreate)
        if (onJoin != null) MomentraSecondaryButton(label = "Join with invite code", onClick = onJoin)
    }
}

@Composable
private fun BusinessCompanyOverview(
    company: BizCompanySummaryDto?,
    moments: List<BizMomentDto>,
    destination: ShellDestination,
    onOpenMoment: (String) -> Unit,
    onOpenSharedModules: () -> Unit,
    selectedMomentId: String?,
    note: String?,
) {
    Column(
        Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text("COMPANY OVERVIEW", color = MomentraTokens.Muted, fontSize = 11.sp)
            Text(
                company?.displayName ?: "Company",
                color = UnifiedObsidian.TextPrimary,
                fontWeight = FontWeight.Bold,
                fontSize = 24.sp,
            )
            Text(
                "Company-level overview stays separate from Moment Pulse. No invented balances.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 13.sp,
            )
        }
        Text(
            "Shared modules",
            color = UnifiedObsidian.Canvas,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier
                .clip(RoundedCornerShape(12.dp))
                .background(MomentraTokens.Business)
                .clickable(onClick = onOpenSharedModules)
                .padding(horizontal = 14.dp, vertical = 10.dp),
        )
        Text(
            "Action Center · Search · Connected · Reports · Documents · Intelligence",
            color = UnifiedObsidian.TextSecondary,
            fontSize = 11.sp,
        )
        Text("Active Moments", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
        if (moments.isEmpty()) {
            Text("No Moments in this company.", color = MomentraTokens.Muted)
        } else {
            moments.forEach { moment ->
                val selected = moment.momentId == selectedMomentId
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (selected) MomentraTokens.Business.copy(alpha = 0.16f) else UnifiedObsidian.Raised)
                        .border(
                            1.dp,
                            if (selected) MomentraTokens.Business else UnifiedObsidian.Border,
                            RoundedCornerShape(14.dp),
                        )
                        .clickable { onOpenMoment(moment.momentId) }
                        .padding(14.dp),
                ) {
                    Text(moment.displayName ?: "Moment", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                    Text(
                        listOfNotNull(moment.momentType, moment.lifecycleStatus).joinToString(" · "),
                        color = MomentraTokens.Muted,
                        fontSize = 12.sp,
                    )
                }
            }
        }
        Text(
            "Shell tab: ${destination.name}. Industry hubs ship from NXT-B02 onward.",
            color = MomentraTokens.Muted,
            fontSize = 12.sp,
        )
        note?.let {
            Text(it, color = MomentraTokens.Business, fontSize = 12.sp)
        }
    }
}
