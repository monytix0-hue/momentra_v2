package com.example.momentra.ui.shell

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.momentra.data.api.ApiResultException
import com.example.momentra.data.api.ProjectionUpdatedEvent
import com.example.momentra.data.api.RedeemGroupInviteResultDto
import com.example.momentra.data.local.AppPreferences
import com.example.momentra.data.local.OfflineOutbox
import com.example.momentra.data.realtime.SseClient
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.data.repository.GroupSliceRepository
import com.example.momentra.data.repository.MeGateway
import com.example.momentra.domain.AppContext
import com.example.momentra.domain.BottomDestination
import com.example.momentra.domain.CompanySummary
import com.example.momentra.domain.MomentExperienceKind
import com.example.momentra.domain.MomentSummary
import com.example.momentra.domain.ShellBootstrap
import com.example.momentra.domain.ShellContentState
import com.example.momentra.domain.ShellIdentity
import com.example.momentra.domain.activeMomentCount
import com.example.momentra.domain.isActiveStatus
import com.example.momentra.domain.isCompletedStatus
import com.example.momentra.domain.resolveMomentExperience
import com.example.momentra.ui.shell.policy.ShellInvariantInput
import com.example.momentra.ui.shell.policy.ShellStateInvariants
import com.example.momentra.ui.shell.policy.ShellVisibilityPolicy
import com.example.momentra.ui.shell.policy.resolveRestoredBusinessMoment
import com.example.momentra.ui.shell.perf.ShellPerf
import com.example.momentra.ui.shell.personal.shared.PersonalTabDataCache
import com.example.momentra.ui.shell.personal.shared.loadPersonalPulseTab
import com.example.momentra.ui.shell.personal.shared.resolvePreferredPersonalMoment
import com.example.momentra.ui.shell.business.appstate.BusinessSetupActivatedToast
import com.example.momentra.ui.shell.business.appstate.BusinessSetupActivateToastCopy
import com.example.momentra.ui.shell.business.shared.BusinessTabDataCache
import com.example.momentra.ui.shell.business.shared.OperatingMomentCatalog
import com.example.momentra.ui.shell.business.shared.businessRefreshPrefetchesPulse
import com.example.momentra.ui.shell.business.shared.invalidateBusinessPulseLoad
import com.example.momentra.ui.shell.business.shared.prefetchBusinessTabs
import com.example.momentra.ui.shell.group.shared.GroupTabDataCache
import com.example.momentra.ui.shell.group.shared.prefetchGroupTabs
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.debounce
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.FlowPreview
import kotlinx.coroutines.withContext

data class AppShellUiState(
    val identity: ShellIdentity? = null,
    val bootstrapStatus: BootstrapStatus = BootstrapStatus.IDLE,
    val supportedContexts: List<AppContext> = listOf(AppContext.PERSONAL),
    val selectedContext: AppContext = AppContext.PERSONAL,
    val selectedCompany: CompanySummary? = null,
    val companies: List<CompanySummary> = emptyList(),
    val selectedMomentId: String? = null,
    val selectedMomentTitle: String? = null,
    val selectedMomentTypeCode: String? = null,
    val selectedMomentByContext: Map<AppContext, String?> = emptyMap(),
    val showMomentSwitcher: Boolean = false,
    val bottomDestination: BottomDestination = BottomDestination.PULSE,
    val lastNonCreateDestination: BottomDestination = BottomDestination.MOMENTS,
    /** Per-context tab memory — no global selectedTab. */
    val tabByContext: Map<AppContext, BottomDestination> = emptyMap(),
    val contextContent: ShellContentState = ShellContentState.Idle,
    val momentExperience: MomentExperienceKind = MomentExperienceKind.LOADING,
    val moments: List<MomentSummary> = emptyList(),
    val capabilities: List<String> = emptyList(),
    val life360Open: Boolean = false,
    val profileOpen: Boolean = false,
    val generation: Long = 0L,
    val personalTabRefreshToken: Long = 0L,
    val groupTabRefreshToken: Long = 0L,
    val businessTabRefreshToken: Long = 0L,
    /**
     * Group inventory has no ACTIVE/DRAFT moment, but the user still belongs to a COMPLETED group.
     */
    val groupHasCompletedHistory: Boolean = false,
    /**
     * Group home is the Ongoing/Completed moment picker.
     * True only for Group, no active moments, completed history, and not on Create.
     */
    val groupMomentDirectoryHome: Boolean = false,
    /** Elapsed ms from bindIdentity to first cached shell paint; null if no cache. */
    val ttcsMs: Long? = null,
    /** Shown while the shell is on cached data or quick adds are waiting to sync. */
    val offlineNotice: String? = null,
    /** Business activate Operating toaster (Figma animated ✓ → Pulse). */
    val businessSuccessToast: BusinessSetupActivatedToast? = null,
)

enum class BootstrapStatus { IDLE, CACHED, REFRESHING, READY, ERROR }

/**
 * Authenticated shell controller.
 * Inventory from GET /v1/me bootstrap (SWR); tab datasets load separately.
 */
@OptIn(FlowPreview::class)
class AppShellViewModel(
    private val meRepository: MeGateway,
    private val prefs: AppPreferences? = null,
    private val groupRepository: GroupSliceRepository = GroupSliceRepository(),
    private val businessRepository: BusinessSliceRepository = BusinessSliceRepository(),
    private val sseClient: SseClient = SseClient(),
) : ViewModel() {

    private val _state = MutableStateFlow(AppShellUiState())
    val state: StateFlow<AppShellUiState> = _state.asStateFlow()

    private var loadJob: Job? = null
    private var bootstrapRefreshJob: Job? = null
    private var groupPrefetchJob: Job? = null
    private var businessPrefetchJob: Job? = null
    private var sseCollectJob: Job? = null
    private var preferredPersonalMomentId: String? = null
    /** True after the user picks a Business moment or company in this process. */
    private var businessMomentChosenThisProcess: Boolean = false
    /** Honors Personal deep-link selection until user leaves Personal. */
    private var personalDeepLinkHold: Boolean = false
    private var bootstrap: ShellBootstrap? = null
    private var bindStartedAtMs: Long = 0L

    fun isPersonalDeepLinkHold(): Boolean = personalDeepLinkHold

    fun clearPersonalDeepLinkHold() {
        personalDeepLinkHold = false
    }

    fun bindIdentity(identity: ShellIdentity) {
        bindStartedAtMs = System.currentTimeMillis()
        OfflineOutbox.bindUser(identity.userId)
        OfflineOutbox.onChanged = { publishOfflineNotice(networkDown = false) }
        _state.update { it.copy(identity = identity, bootstrapStatus = BootstrapStatus.REFRESHING) }
        meRepository.cachedBootstrap(identity.userId)?.let { cached ->
            bootstrap = cached
            _state.update {
                it.copy(
                    companies = cached.companies,
                    supportedContexts = cached.supportedContexts.ifEmpty { it.supportedContexts },
                )
            }
        }
        restorePersistedSelections(identity.userId)
        if (bootstrap != null) {
            applyBootstrapInventory(bootstrap!!, networkRefresh = false)
            _state.update {
                it.copy(
                    bootstrapStatus = BootstrapStatus.CACHED,
                    ttcsMs = System.currentTimeMillis() - bindStartedAtMs,
                )
            }
            ShellPerf.instant(
                "ttcs_cache_paint",
                mapOf("ttcsMs" to (System.currentTimeMillis() - bindStartedAtMs)),
            )
        }
        if (bootstrap != null && meRepository.isBootstrapCacheFresh(identity.userId)) {
            ensureContextContent()
            _state.update { it.copy(bootstrapStatus = BootstrapStatus.READY) }
            scheduleDeferredBootstrapRefresh()
        } else {
            refreshBootstrap()
        }
        startRealtime()
    }

    /** SWR: avoid hammering /me right after AuthViewModel bootstrap wrote a fresh cache. */
    private fun scheduleDeferredBootstrapRefresh(delayMs: Long = 15_000L) {
        bootstrapRefreshJob?.cancel()
        bootstrapRefreshJob = viewModelScope.launch {
            delay(delayMs)
            refreshBootstrap()
        }
    }

    fun clearForLogout() {
        stopRealtime()
        loadJob?.cancel()
        bootstrapRefreshJob?.cancel()
        groupPrefetchJob?.cancel()
        businessPrefetchJob?.cancel()
        preferredPersonalMomentId = null
        personalDeepLinkHold = false
        PersonalTabDataCache.clear()
        GroupTabDataCache.clear()
        BusinessTabDataCache.clear()
        _state.value.identity?.userId?.let { meRepository.clearBootstrapCache(it) }
        bootstrap = null
        _state.value = AppShellUiState()
    }

    override fun onCleared() {
        stopRealtime()
        super.onCleared()
    }

    private fun startRealtime() {
        stopRealtime()
        sseCollectJob = viewModelScope.launch {
            launch {
                val token = withContext(Dispatchers.IO) {
                    runCatching {
                        FirebaseAuth.getInstance().currentUser?.getIdToken(false)?.await()?.token
                    }.getOrNull()
                }
                if (!token.isNullOrBlank()) {
                    sseClient.connect(token)
                }
            }
            sseClient.projectionUpdates
                .debounce(400)
                .collect { event -> onProjectionUpdated(event) }
        }
    }

    private fun stopRealtime() {
        sseCollectJob?.cancel()
        sseCollectJob = null
        sseClient.disconnect()
    }

    private fun onProjectionUpdated(event: ProjectionUpdatedEvent) {
        ShellPerf.instant(
            "sse_projection_updated",
            mapOf(
                "scopeType" to (event.scopeType ?: ""),
                "scopeId" to (event.scopeId?.take(8) ?: ""),
            ),
        )
        val codes = buildList {
            event.projection?.takeIf { it.isNotBlank() }?.let { add(it.uppercase()) }
            event.projections.orEmpty().forEach { code ->
                if (code.isNotBlank()) add(code.uppercase())
            }
        }
        // Prefer projection codes over USER scopeId (SSE is often USER-scoped).
        if (codes.any { it.startsWith("BUSINESS_") || it == "BUSINESS_PULSE" || it == "BUSINESS_OPERATING" }) {
            if (_state.value.selectedContext == AppContext.BUSINESS) {
                _state.value.selectedMomentId?.let { mid ->
                    com.example.momentra.ui.shell.business.shared.OperatingProjectionCache.invalidate(mid)
                }
                refreshVisibleBusinessTab()
                return
            }
        }
        if (codes.any { it.startsWith("GROUP_") }) {
            if (_state.value.selectedContext == AppContext.GROUP) {
                refreshVisibleGroupTab()
                return
            }
        }
        val scopeId = event.scopeId
        val selectedMomentId = _state.value.selectedMomentId
        if (!scopeId.isNullOrBlank() && scopeId == selectedMomentId) {
            when (_state.value.selectedContext) {
                AppContext.PERSONAL -> refreshVisiblePersonalTab()
                AppContext.GROUP -> refreshVisibleGroupTab()
                AppContext.BUSINESS -> refreshVisibleBusinessTab()
                else -> Unit
            }
            return
        }
        // Off-scope: skip full bootstrap. Company/moment events for non-selected scopes
        // are inventory-only; a deferred soft refresh keeps inventory eventually consistent.
        val scopeType = event.scopeType?.uppercase().orEmpty()
        if (scopeType == "MOMENT" || scopeType == "COMPANY") {
            ShellPerf.instant(
                "sse_off_scope_soft",
                mapOf(
                    "scopeType" to scopeType,
                    "scopeId" to (scopeId?.take(8) ?: ""),
                ),
            )
            scheduleDeferredBootstrapRefresh()
            return
        }
        reloadCurrentContext()
    }

    fun restorePreferredPersonalMomentId(momentId: String?) {
        preferredPersonalMomentId = momentId
    }

    fun selectContext(context: AppContext) {
        val mark = ShellPerf.start("context_switch")
        val supported = _state.value.supportedContexts
        // Until bootstrap arrives, allow optimistic selection; heal enforces after merge.
        if (bootstrap != null && context !in supported) return
        val previous = _state.value.selectedContext
        if (previous == context) {
            when (context) {
                AppContext.PERSONAL -> {
                    if (!personalDeepLinkHold) applyPreferredPersonalLock()
                    refreshVisiblePersonalTab()
                }
                AppContext.GROUP -> refreshVisibleGroupTab()
                AppContext.BUSINESS -> refreshVisibleBusinessTab()
                else -> Unit
            }
            ShellPerf.end(mark, mapOf("sameContext" to true, "context" to context.name))
            return
        }
        if (previous == AppContext.PERSONAL) {
            personalDeepLinkHold = false
        }
        val preservedTab = _state.value.tabByContext[context] ?: BottomDestination.PULSE
        val rememberedMoment = _state.value.selectedMomentByContext[context]
        _state.update {
            it.copy(
                selectedContext = context,
                bottomDestination = preservedTab,
                tabByContext = it.tabByContext + (previous to it.bottomDestination),
                selectedMomentByContext = it.selectedMomentByContext + (previous to it.selectedMomentId),
                selectedMomentId = rememberedMoment,
                selectedMomentTitle = null,
                selectedMomentTypeCode = null,
                showMomentSwitcher = false,
                selectedCompany = if (context == AppContext.BUSINESS) it.selectedCompany else null,
                moments = emptyList(),
                momentExperience = MomentExperienceKind.LOADING,
                generation = it.generation + 1,
                contextContent = ShellContentState.Loading,
            )
        }
        persistContext(context)
        ensureContextContent()
        ShellPerf.end(mark, mapOf("from" to previous.name, "to" to context.name))
    }

    /** Apply Unified Personal preferred-moment lock when not holding a deep link. */
    fun applyPreferredPersonalLock() {
        val st = _state.value
        if (st.selectedContext != AppContext.PERSONAL) return
        if (personalDeepLinkHold) return
        val preferred = resolvePreferredPersonalMoment(st.moments, st.selectedMomentId) ?: return
        if (preferred.momentId == st.selectedMomentId) return
        preferredPersonalMomentId = preferred.momentId
        selectMoment(preferred.momentId)
    }

    fun reloadCurrentContext(preserveMomentId: String? = null) {
        refreshBootstrap(preserveMomentId)
    }

    /** After leaving a Group/Business moment or company, drop selection and reload inventory. */
    fun clearSelectedMomentAfterLeave() {
        _state.update {
            it.copy(
                selectedMomentId = null,
                selectedMomentTitle = null,
                selectedMomentTypeCode = null,
                selectedMomentByContext = it.selectedMomentByContext + (it.selectedContext to null),
                momentExperience = MomentExperienceKind.FIRST_MOMENT,
                contextContent = ShellContentState.Loading,
            )
        }
        refreshBootstrap()
    }

    private fun refreshBootstrap(preserveMomentId: String? = null) {
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            val hadCache = bootstrap != null
            if (!hadCache) {
                _state.update {
                    it.copy(
                        contextContent = ShellContentState.Loading,
                        momentExperience = MomentExperienceKind.LOADING,
                        bootstrapStatus = BootstrapStatus.REFRESHING,
                    )
                }
            } else {
                _state.update { it.copy(bootstrapStatus = BootstrapStatus.REFRESHING) }
            }
            meRepository.getBootstrap().fold(
                onSuccess = { boot ->
                    bootstrap = boot
                    applyBootstrapInventory(boot, networkRefresh = true, preserveMomentId = preserveMomentId)
                    _state.update { it.copy(bootstrapStatus = BootstrapStatus.READY) }
                    publishOfflineNotice(networkDown = false)
                },
                onFailure = { e ->
                    if (bootstrap != null) {
                        ensureContextContent()
                        _state.update { it.copy(bootstrapStatus = BootstrapStatus.CACHED) }
                        publishOfflineNotice(networkDown = e is ApiResultException.Network)
                    } else {
                        applyError(_state.value.generation, e)
                        _state.update { it.copy(bootstrapStatus = BootstrapStatus.ERROR) }
                    }
                },
            )
        }
    }

    private fun applyBootstrapInventory(
        boot: ShellBootstrap,
        networkRefresh: Boolean,
        preserveMomentId: String? = null,
    ) {
        val current = _state.value
        val rawMoments = when (current.selectedContext) {
            AppContext.PERSONAL -> boot.personalMoments
            AppContext.GROUP -> boot.groupMoments
            AppContext.BUSINESS -> boot.businessMoments
            AppContext.CIRCLE -> emptyList()
        }
        val preferredMomentId = when {
            preserveMomentId != null -> preserveMomentId
            current.selectedContext == AppContext.PERSONAL && !personalDeepLinkHold -> {
                resolvePreferredPersonalMoment(
                    rawMoments,
                    current.selectedMomentId
                        ?: current.selectedMomentByContext[AppContext.PERSONAL]
                        ?: preferredPersonalMomentId,
                )?.momentId
                    ?: current.selectedMomentId
                    ?: current.selectedMomentByContext[AppContext.PERSONAL]
                    ?: preferredPersonalMomentId
            }
            current.selectedContext == AppContext.BUSINESS -> {
                val companyId = current.selectedCompany?.companyId
                    ?: current.identity?.userId?.let { prefs?.getShellCompanyId(it) }
                    ?: boot.selectedCompany?.companyId
                resolveRestoredBusinessMoment(
                    companyId = companyId,
                    moments = rawMoments,
                    liveMomentId = current.selectedMomentId,
                    persistedMomentId = persistedBusinessMomentId(companyId),
                    userChoseThisProcess = businessMomentChosenThisProcess,
                )
            }
            else -> current.selectedMomentId
                ?: current.selectedMomentByContext[current.selectedContext]
                ?: if (current.selectedContext == AppContext.PERSONAL) preferredPersonalMomentId else null
        }
        // Keep an optimistic join/create OR completed selection visible until inventory catches up.
        val preservedFromCurrent = preferredMomentId
            ?.takeIf { id -> rawMoments.none { it.momentId == id } }
            ?.let { id -> current.moments.firstOrNull { it.momentId == id } }
        val momentsForHeal = when {
            !preserveMomentId.isNullOrBlank() &&
                rawMoments.none { it.momentId == preserveMomentId } &&
                momentTypeFitsContext(
                    current.selectedContext,
                    current.moments.firstOrNull { it.momentId == preserveMomentId }?.momentTypeCode
                        ?: current.selectedMomentTypeCode,
                ) -> {
                val existing = current.moments.firstOrNull { it.momentId == preserveMomentId }
                rawMoments + MomentSummary(
                    momentId = preserveMomentId,
                    title = existing?.title
                        ?: current.selectedMomentTitle?.takeIf { it.isNotBlank() }
                        ?: "Group",
                    status = existing?.status ?: "ACTIVE",
                    momentTypeCode = existing?.momentTypeCode ?: current.selectedMomentTypeCode,
                    companyId = existing?.companyId,
                    participantCount = existing?.participantCount ?: 0,
                )
            }
            preservedFromCurrent != null &&
                (preservedFromCurrent.isCompletedStatus() || current.selectedContext == AppContext.GROUP) &&
                momentTypeFitsContext(current.selectedContext, preservedFromCurrent.momentTypeCode) -> {
                rawMoments + preservedFromCurrent
            }
            else -> rawMoments
        }
        val healed = ShellStateInvariants.heal(
            ShellInvariantInput(
                supportedContexts = boot.supportedContexts.ifEmpty {
                    listOf(AppContext.PERSONAL, AppContext.GROUP, AppContext.BUSINESS, AppContext.CIRCLE)
                },
                selectedContext = current.selectedContext,
                selectedCompanyId = current.selectedCompany?.companyId
                    ?: current.identity?.userId?.let { prefs?.getShellCompanyId(it) }
                    ?: boot.selectedCompany?.companyId,
                companies = boot.companies,
                moments = momentsForHeal,
                selectedMomentId = preferredMomentId,
                selectedTabByContext = current.tabByContext,
                currentlySelectedContextDefault = boot.currentlySelectedContext,
            ),
        )
        // `heal` deliberately drops the company (business moments share one catalog), so the
        // company is resolved here against a retained pool — never against the healed id alone.
        val companyPool = retainedBusinessCompanies(
            bootCompanies = boot.companies,
            heldCompanies = current.companies,
            selected = current.selectedCompany,
        )
        val company = resolveBusinessCompany(
            pool = companyPool,
            context = healed.selectedContext,
            healedCompanyId = healed.selectedCompanyId,
            current = current.selectedCompany,
            bootDefaultId = boot.selectedCompany?.companyId,
        )
        val previousById = current.moments.associateBy { it.momentId }
        // Preserve known type codes when bootstrap omits them (legacy group inventory).
        val mergedMoments = healed.moments.map { m ->
            if (!m.momentTypeCode.isNullOrBlank()) m
            else previousById[m.momentId]?.momentTypeCode?.let { code -> m.copy(momentTypeCode = code) } ?: m
        }
        val selectedMoment = mergedMoments.firstOrNull { it.momentId == healed.selectedMomentId }
        val experience = when (healed.selectedContext) {
            AppContext.CIRCLE -> MomentExperienceKind.FIRST_MOMENT
            // Personal moments are active by default; never land on the empty shell.
            AppContext.PERSONAL -> MomentExperienceKind.ACTIVE
            else -> resolveMomentExperience(mergedMoments)
        }
        // S6: Circle Coming Soon — Empty (not Deferred); no Circle API fetch.
        val content = when {
            healed.selectedContext == AppContext.CIRCLE -> ShellContentState.Empty
            experience == MomentExperienceKind.ACTIVE -> ShellContentState.Ready(null)
            experience == MomentExperienceKind.LOADING || experience == MomentExperienceKind.ERROR ->
                ShellContentState.Loading
            else -> ShellContentState.Empty
        }
        val tab = healed.selectedTabByContext[healed.selectedContext] ?: current.bottomDestination
        val switcherCount = if (
            healed.selectedContext != AppContext.PERSONAL &&
            experience == MomentExperienceKind.ACTIVE &&
            selectedMoment?.isCompletedStatus() == true
        ) {
            activeMomentCount(mergedMoments).coerceAtLeast(1)
        } else {
            activeMomentCount(mergedMoments)
        }
        val keptCompletedHistory = healed.selectedContext == AppContext.GROUP &&
            current.groupHasCompletedHistory
        val noActiveGroup = healed.selectedContext == AppContext.GROUP &&
            mergedMoments.none { it.isActiveStatus() } &&
            experience != MomentExperienceKind.ACTIVE
        // Don't paint the create-a-group empty until we know whether completed groups exist.
        val awaitingCompletedProbe = noActiveGroup && !keptCompletedHistory
        val paintedExperience = if (awaitingCompletedProbe) MomentExperienceKind.LOADING else experience
        val paintedContent = if (awaitingCompletedProbe) ShellContentState.Loading else content
        _state.update {
            it.copy(
                identity = boot.identity,
                companies = companyPool,
                capabilities = boot.capabilities,
                supportedContexts = healed.selectedContext.let { ctx ->
                    // preserve full supported list
                    boot.supportedContexts.ifEmpty {
                        listOf(AppContext.PERSONAL, AppContext.GROUP, AppContext.BUSINESS, AppContext.CIRCLE)
                    }
                }.let { list -> list.ifEmpty { listOf(AppContext.PERSONAL) } },
                selectedContext = healed.selectedContext,
                selectedCompany = company,
                moments = mergedMoments,
                selectedMomentId = healed.selectedMomentId,
                selectedMomentTitle = selectedMoment?.title,
                selectedMomentTypeCode = selectedMoment?.momentTypeCode
                    ?: current.selectedMomentTypeCode?.takeIf { code ->
                        !code.isNullOrBlank() && current.selectedMomentId == healed.selectedMomentId
                    },
                selectedMomentByContext = it.selectedMomentByContext +
                    (healed.selectedContext to healed.selectedMomentId),
                tabByContext = healed.selectedTabByContext,
                bottomDestination = tab,
                momentExperience = paintedExperience,
                contextContent = paintedContent,
                groupHasCompletedHistory = keptCompletedHistory,
                groupMomentDirectoryHome = groupDirectoryHome(
                    context = healed.selectedContext,
                    hasCompletedHistory = keptCompletedHistory,
                    moments = mergedMoments,
                    experience = paintedExperience,
                    destination = tab,
                ),
                showMomentSwitcher = ShellVisibilityPolicy.showMomentSwitcher(
                    context = healed.selectedContext,
                    content = paintedContent,
                    destination = tab,
                    activeMomentCount = switcherCount,
                    authReady = true,
                ),
            )
        }
        // Only a business context owns a company id; a transient null must not erase the
        // remembered one the way the unconditional write used to.
        if (healed.selectedContext == AppContext.BUSINESS) {
            company?.companyId?.let { persistCompany(it) }
        }
        if (noActiveGroup) {
            probeGroupCompletedHistory()
        }
        if (healed.selectedContext == AppContext.GROUP &&
            content is ShellContentState.Ready &&
            !healed.selectedMomentId.isNullOrBlank()
        ) {
            prefetchGroupTabsFor(healed.selectedMomentId)
        }
        if (healed.selectedContext == AppContext.BUSINESS &&
            content is ShellContentState.Ready &&
            !healed.selectedMomentId.isNullOrBlank()
        ) {
            prefetchBusinessTabsFor(healed.selectedMomentId)
        }
        if (networkRefresh &&
            _state.value.momentExperience == MomentExperienceKind.ACTIVE
        ) {
            val previous = current
            val inventoryChanged = previous.moments.map { it.momentId } != healed.moments.map { it.momentId }
            val selectionChanged = previous.selectedMomentId != selectedMoment?.momentId
            if (inventoryChanged || selectionChanged) {
                when (_state.value.selectedContext) {
                    AppContext.PERSONAL -> refreshVisiblePersonalTab()
                    AppContext.GROUP -> refreshVisibleGroupTab()
                    AppContext.BUSINESS -> refreshVisibleBusinessTab()
                    else -> Unit
                }
            }
        }
    }

    fun selectBottomDestination(destination: BottomDestination) {
        val mark = ShellPerf.start("tab_switch")
        _state.update {
            val remembered = when {
                destination != BottomDestination.CREATE -> destination
                it.bottomDestination != BottomDestination.CREATE -> it.bottomDestination
                else -> it.lastNonCreateDestination
            }.let { d -> if (d == BottomDestination.CREATE) BottomDestination.MOMENTS else d }
            val tabMap = it.tabByContext + (it.selectedContext to destination)
            val content = it.contextContent
            val next = it.copy(
                bottomDestination = destination,
                lastNonCreateDestination = remembered,
                tabByContext = tabMap,
                showMomentSwitcher = ShellVisibilityPolicy.showMomentSwitcher(
                    context = it.selectedContext,
                    content = content,
                    destination = destination,
                    activeMomentCount = activeMomentCount(it.moments),
                    authReady = true,
                ),
            )
            next.copy(groupMomentDirectoryHome = groupDirectoryHome(next))
        }
        if (destination == BottomDestination.CREATE) {
            ShellPerf.instant("quick_add_presentation", mapOf("context" to _state.value.selectedContext.name))
        }
        ShellPerf.end(mark, mapOf("destination" to destination.name))
    }

    fun selectMoment(momentId: String) {
        val mark = ShellPerf.start("moment_switch")
        val moment = _state.value.moments.firstOrNull { it.momentId == momentId } ?: return
        _state.update {
            it.copy(
                selectedMomentId = moment.momentId,
                selectedMomentTitle = moment.title,
                selectedMomentTypeCode = moment.momentTypeCode,
                selectedMomentByContext = it.selectedMomentByContext + (it.selectedContext to moment.momentId),
            )
        }
        when (_state.value.selectedContext) {
            AppContext.PERSONAL -> {
                preferredPersonalMomentId = momentId
                refreshVisiblePersonalTab()
            }
            AppContext.GROUP -> refreshVisibleGroupTab(forcePrefetch = true)
            AppContext.BUSINESS -> {
                businessMomentChosenThisProcess = true
                persistBusinessMoment(_state.value.selectedCompany?.companyId, moment.momentId)
                refreshVisibleBusinessTab(forcePrefetch = true)
            }
            else -> Unit
        }
        ShellPerf.end(mark, mapOf("momentId" to momentId.take(8)))
    }

    private fun probeGroupCompletedHistory() {
        viewModelScope.launch {
            val hasCompleted = meRepository.listGroupMoments(limit = 1, lifecycle = "completed")
                .getOrNull()
                ?.isNotEmpty() == true
            _state.update { st ->
                if (st.selectedContext != AppContext.GROUP) {
                    return@update st.copy(
                        groupHasCompletedHistory = false,
                        groupMomentDirectoryHome = false,
                    )
                }
                // A selected completed moment is already open in the product shell.
                if (st.momentExperience == MomentExperienceKind.ACTIVE ||
                    st.moments.any { it.isActiveStatus() }
                ) {
                    return@update st.copy(
                        groupHasCompletedHistory = hasCompleted || st.groupHasCompletedHistory,
                        groupMomentDirectoryHome = false,
                    )
                }
                if (!hasCompleted) {
                    val resolved = resolveMomentExperience(st.moments)
                    return@update st.copy(
                        groupHasCompletedHistory = false,
                        groupMomentDirectoryHome = false,
                        momentExperience = resolved,
                        contextContent = if (resolved == MomentExperienceKind.ACTIVE) {
                            ShellContentState.Ready(null)
                        } else {
                            ShellContentState.Empty
                        },
                    )
                }
                // Active inventory empty but completed exists — not a true first-moment.
                val experience = if (st.momentExperience == MomentExperienceKind.PAUSED_ONLY) {
                    MomentExperienceKind.PAUSED_ONLY
                } else {
                    MomentExperienceKind.BETWEEN_MOMENTS
                }
                val next = st.copy(
                    groupHasCompletedHistory = true,
                    momentExperience = experience,
                    contextContent = ShellContentState.Empty,
                )
                next.copy(groupMomentDirectoryHome = groupDirectoryHome(next))
            }
        }
    }

    private fun groupDirectoryHome(state: AppShellUiState): Boolean = groupDirectoryHome(
        context = state.selectedContext,
        hasCompletedHistory = state.groupHasCompletedHistory,
        moments = state.moments,
        experience = state.momentExperience,
        destination = state.bottomDestination,
    )

    private fun groupDirectoryHome(
        context: AppContext,
        hasCompletedHistory: Boolean,
        moments: List<MomentSummary>,
        experience: MomentExperienceKind,
        destination: BottomDestination,
    ): Boolean = context == AppContext.GROUP &&
        hasCompletedHistory &&
        moments.none { it.isActiveStatus() } &&
        experience != MomentExperienceKind.ACTIVE &&
        destination != BottomDestination.CREATE

    /**
     * Open a COMPLETED Group moment into the live shell (Pulse/Finance) so members can settle expenses.
     * Bootstrap only lists ACTIVE moments — we merge this summary and preserve it across heal.
     */
    fun selectCompletedGroupMoment(moment: MomentSummary) {
        val status = if (moment.status.isBlank()) "COMPLETED" else moment.status
        val summary = moment.copy(status = status)
        _state.update {
            val baseMoments = if (it.selectedContext == AppContext.GROUP) it.moments else emptyList()
            val hasMoment = baseMoments.any { m -> m.momentId == summary.momentId }
            val moments = if (hasMoment) {
                baseMoments.map { m -> if (m.momentId == summary.momentId) summary else m }
            } else {
                baseMoments + summary
            }
            it.copy(
                selectedContext = AppContext.GROUP,
                moments = moments,
                selectedMomentId = summary.momentId,
                selectedMomentTitle = summary.title,
                selectedMomentTypeCode = summary.momentTypeCode,
                selectedMomentByContext = it.selectedMomentByContext + (AppContext.GROUP to summary.momentId),
                bottomDestination = BottomDestination.PULSE,
                lastNonCreateDestination = BottomDestination.PULSE,
                tabByContext = it.tabByContext + (AppContext.GROUP to BottomDestination.PULSE),
                momentExperience = MomentExperienceKind.ACTIVE,
                contextContent = ShellContentState.Ready(null),
                showMomentSwitcher = true,
                groupMomentDirectoryHome = false,
            )
        }
        persistContext(AppContext.GROUP)
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            meRepository.getBootstrap().onSuccess { boot ->
                bootstrap = boot
                applyBootstrapInventory(boot, networkRefresh = true, preserveMomentId = summary.momentId)
                _state.update { it.copy(bootstrapStatus = BootstrapStatus.READY) }
            }
            refreshVisibleGroupTab(forcePrefetch = true)
        }
    }

    /** Open a COMPLETED Business moment into the live shell. */
    fun selectCompletedBusinessMoment(moment: MomentSummary) {
        val status = if (moment.status.isBlank()) "COMPLETED" else moment.status
        val summary = moment.copy(status = status)
        _state.update {
            val baseMoments = if (it.selectedContext == AppContext.BUSINESS) it.moments else emptyList()
            val hasMoment = baseMoments.any { m -> m.momentId == summary.momentId }
            val moments = if (hasMoment) {
                baseMoments.map { m -> if (m.momentId == summary.momentId) summary else m }
            } else {
                baseMoments + summary
            }
            it.copy(
                selectedContext = AppContext.BUSINESS,
                moments = moments,
                selectedMomentId = summary.momentId,
                selectedMomentTitle = summary.title,
                selectedMomentTypeCode = summary.momentTypeCode,
                selectedMomentByContext = it.selectedMomentByContext + (AppContext.BUSINESS to summary.momentId),
                bottomDestination = BottomDestination.PULSE,
                lastNonCreateDestination = BottomDestination.PULSE,
                tabByContext = it.tabByContext + (AppContext.BUSINESS to BottomDestination.PULSE),
                momentExperience = MomentExperienceKind.ACTIVE,
                contextContent = ShellContentState.Ready(null),
                showMomentSwitcher = true,
                groupMomentDirectoryHome = false,
            )
        }
        persistContext(AppContext.BUSINESS)
        loadJob?.cancel()
        loadJob = viewModelScope.launch {
            meRepository.getBootstrap().onSuccess { boot ->
                bootstrap = boot
                applyBootstrapInventory(boot, networkRefresh = true, preserveMomentId = summary.momentId)
                _state.update { it.copy(bootstrapStatus = BootstrapStatus.READY) }
            }
            refreshVisibleBusinessTab(forcePrefetch = true)
        }
    }

    /**
     * Opens a moment from a push/inbox deep link, switching Personal/Group/Business if needed.
     * Returns false when bootstrap inventory is not ready or the moment is not found yet
     * (caller should keep PendingDeepLink / retry). Kicks off an async completed-inventory lookup
     * so COMPLETED group moments still open after bootstrap-only miss.
     */
    fun openMomentFromDeepLink(momentId: String): Boolean {
        fun markPersonalHoldIfNeeded(ctx: AppContext) {
            if (ctx == AppContext.PERSONAL) personalDeepLinkHold = true
        }
        if (_state.value.moments.any { it.momentId == momentId }) {
            if (_state.value.selectedContext == AppContext.PERSONAL) {
                personalDeepLinkHold = true
            }
            selectMoment(momentId)
            return true
        }
        val boot = bootstrap
        if (boot != null) {
            val candidates = listOf(
                AppContext.GROUP to boot.groupMoments,
                AppContext.BUSINESS to boot.businessMoments,
                AppContext.PERSONAL to boot.personalMoments,
            )
            for ((ctx, list) in candidates) {
                if (list.none { it.momentId == momentId }) continue
                markPersonalHoldIfNeeded(ctx)
                _state.update {
                    it.copy(selectedMomentByContext = it.selectedMomentByContext + (ctx to momentId))
                }
                if (_state.value.selectedContext != ctx) {
                    selectContext(ctx)
                } else {
                    ensureContextContent()
                }
                if (_state.value.moments.any { it.momentId == momentId }) {
                    selectMoment(momentId)
                    return true
                }
                return _state.value.selectedMomentId == momentId
            }
        }
        // Bootstrap active lists miss COMPLETED (and some join races) — resolve async.
        viewModelScope.launch {
            resolveDeepLinkFromCompletedGroup(momentId)
        }
        return false
    }

    private suspend fun resolveDeepLinkFromCompletedGroup(momentId: String): Boolean {
        if (_state.value.moments.any { it.momentId == momentId }) {
            selectMoment(momentId)
            return true
        }
        val hit = meRepository.listGroupMoments(limit = 50, lifecycle = "completed")
            .getOrNull()
            ?.firstOrNull { it.momentId == momentId }
            ?: return false
        selectCompletedGroupMoment(hit)
        return true
    }

    fun onMomentCreated(
        momentId: String,
        title: String,
        momentTypeCode: String? = null,
        status: String = "ACTIVE",
    ) {
        if (momentId == OfflineOutbox.LOCAL_ID) return
        val ctx = _state.value.selectedContext
        if (ctx == AppContext.PERSONAL) {
            preferredPersonalMomentId = momentId
        }
        val resolvedType = (momentTypeCode ?: _state.value.selectedMomentTypeCode)
            ?.trim()
            ?.uppercase()
        val activateToast = if (ctx == AppContext.BUSINESS && status.equals("ACTIVE", ignoreCase = true)) {
            BusinessSetupActivatedToast(
                title = BusinessSetupActivateToastCopy.DEFAULT_TITLE,
                subtitle = BusinessSetupActivateToastCopy.subtitle(title, resolvedType),
            )
        } else {
            null
        }
        _state.update {
            val existingIdx = it.moments.indexOfFirst { m -> m.momentId == momentId }
            val updatedMoments = if (existingIdx >= 0) {
                it.moments.toMutableList().apply {
                    val current = this[existingIdx]
                    this[existingIdx] = current.copy(
                        title = title,
                        status = status,
                        momentTypeCode = momentTypeCode ?: current.momentTypeCode,
                    )
                }
            } else {
                it.moments + MomentSummary(
                    momentId = momentId,
                    title = title,
                    status = status,
                    momentTypeCode = momentTypeCode,
                )
            }
            it.copy(
                selectedMomentId = momentId,
                selectedMomentTitle = title,
                selectedMomentTypeCode = momentTypeCode ?: it.selectedMomentTypeCode,
                bottomDestination = BottomDestination.PULSE,
                lastNonCreateDestination = BottomDestination.PULSE,
                tabByContext = it.tabByContext + (ctx to BottomDestination.PULSE),
                selectedMomentByContext = it.selectedMomentByContext + (ctx to momentId),
                moments = updatedMoments,
                groupMomentDirectoryHome = false,
                businessSuccessToast = activateToast ?: it.businessSuccessToast,
            )
        }
        reloadCurrentContext(preserveMomentId = momentId)
        when (ctx) {
            AppContext.GROUP -> refreshVisibleGroupTab()
            AppContext.BUSINESS -> refreshVisibleBusinessTab()
            else -> Unit
        }
    }

    fun clearBusinessSuccessToast() {
        _state.update { it.copy(businessSuccessToast = null) }
    }

    fun redeemGroupInvite(
        code: String,
        onResult: (Result<RedeemGroupInviteResultDto>) -> Unit = {},
    ) {
        viewModelScope.launch {
            val result = groupRepository.redeemGroupInvite(code.trim())
            result.onSuccess { dto ->
                val momentId = dto.momentId
                if (momentId == OfflineOutbox.LOCAL_ID) return@onSuccess
                if (!momentId.isNullOrBlank()) {
                    _state.update {
                        val hasMoment = it.moments.any { m -> m.momentId == momentId }
                        it.copy(
                            selectedContext = AppContext.GROUP,
                            selectedMomentId = momentId,
                            selectedMomentTitle = it.selectedMomentTitle?.takeIf { t -> hasMoment }
                                ?: it.moments.firstOrNull { m -> m.momentId == momentId }?.title
                                ?: "Group",
                            bottomDestination = BottomDestination.PULSE,
                            lastNonCreateDestination = BottomDestination.PULSE,
                            tabByContext = it.tabByContext + (AppContext.GROUP to BottomDestination.PULSE),
                            selectedMomentByContext = it.selectedMomentByContext + (AppContext.GROUP to momentId),
                            moments = if (hasMoment) {
                                it.moments
                            } else {
                                it.moments + MomentSummary(
                                    momentId = momentId,
                                    title = "Group",
                                    status = "ACTIVE",
                                )
                            },
                            momentExperience = MomentExperienceKind.ACTIVE,
                            contextContent = ShellContentState.Ready(null),
                        )
                    }
                    // Retry inventory until the joined moment appears (heal no longer clears it).
                    var appeared = false
                    repeat(4) { attempt ->
                        meRepository.getBootstrap().onSuccess { boot ->
                            bootstrap = boot
                            if (boot.groupMoments.any { it.momentId == momentId }) {
                                appeared = true
                            }
                            applyBootstrapInventory(
                                boot,
                                networkRefresh = true,
                                preserveMomentId = momentId,
                            )
                            _state.update { it.copy(bootstrapStatus = BootstrapStatus.READY) }
                        }
                        if (appeared) return@repeat
                        delay(350L * (attempt + 1))
                    }
                    refreshVisibleGroupTab()
                }
                // PENDING claim (null momentId): stay put; UI shows honest messaging.
            }
            onResult(result)
        }
    }

    fun redeemCompanyInvite(
        code: String,
        onResult: (Result<com.example.momentra.data.api.RedeemCompanyInviteResultDto>) -> Unit = {},
    ) {
        viewModelScope.launch {
            val result = groupRepository.redeemCompanyInvite(code.trim())
            result.onSuccess { dto ->
                if (dto.companyId == OfflineOutbox.LOCAL_ID) return@onSuccess
                val companies = meRepository.listCompanies().getOrElse { emptyList() }
                val matched = companies.firstOrNull { it.companyId == dto.companyId }
                    ?: CompanySummary(companyId = dto.companyId, displayName = "Company")
                val merged = listOf(matched) + companies.filter { it.companyId != matched.companyId }
                _state.update {
                    it.copy(
                        selectedContext = AppContext.BUSINESS,
                        companies = merged,
                        bottomDestination = BottomDestination.PULSE,
                        selectedMomentByContext = it.selectedMomentByContext,
                    )
                }
                // Membership is live; bootstrap may lag — retry until company moments appear.
                var appeared = false
                for (attempt in 0 until 4) {
                    meRepository.getBootstrap().onSuccess { boot ->
                        bootstrap = boot
                        if (boot.businessMoments.any { it.companyId == dto.companyId }) {
                            appeared = true
                        }
                        applyBootstrapInventory(boot, networkRefresh = true)
                    }
                    if (appeared) break
                    delay(350L * (attempt + 1))
                }
                // Scopes moments to company and picks an active moment when inventory has one.
                selectCompany(matched)
                refreshVisibleBusinessTab(forcePrefetch = true)
            }
            onResult(result)
        }
    }

    /** Replay queued quick adds, then refresh the open tab when any of them sync. */
    fun flushOfflineQueue() {
        if (_state.value.identity?.userId.isNullOrBlank()) return
        viewModelScope.launch {
            val synced = withContext(Dispatchers.IO) { OfflineOutbox.flush() }
            val refreshRoot = OfflineOutbox.takeBootstrapRefresh()
            publishOfflineNotice(networkDown = false)
            if (refreshRoot) refreshBootstrap()
            if (synced > 0) {
                when (_state.value.selectedContext) {
                    AppContext.PERSONAL -> refreshVisiblePersonalTab()
                    AppContext.GROUP -> refreshVisibleGroupTab(forcePrefetch = true)
                    AppContext.BUSINESS -> refreshVisibleBusinessTab(forcePrefetch = true)
                    AppContext.CIRCLE -> Unit
                }
            }
        }
    }

    private fun publishOfflineNotice(networkDown: Boolean) {
        val failed = OfflineOutbox.failedMessage()
        val pending = OfflineOutbox.pendingCount()
        val text = when {
            failed != null -> failed
            pending > 0 -> "Saved on this device. Changes will sync when you reconnect."
            networkDown -> "You're offline. Saved changes will sync when you reconnect."
            else -> null
        }
        _state.update { it.copy(offlineNotice = text) }
    }

    fun refreshVisiblePersonalTab() {
        PersonalTabDataCache.invalidate(_state.value.selectedMomentId)
        _state.update { it.copy(personalTabRefreshToken = it.personalTabRefreshToken + 1) }
        ShellPerf.instant("scoped_refresh_personal", mapOf("token" to _state.value.personalTabRefreshToken))
    }

    fun refreshVisibleGroupTab(forcePrefetch: Boolean = false) {
        val momentId = _state.value.selectedMomentId
        val warm = !momentId.isNullOrBlank() && GroupTabDataCache.peekPulse(momentId) != null
        if (forcePrefetch || !warm) {
            prefetchGroupTabsFor(momentId)
        }
        _state.update { it.copy(groupTabRefreshToken = it.groupTabRefreshToken + 1) }
        ShellPerf.instant(
            "scoped_refresh_group",
            mapOf(
                "token" to _state.value.groupTabRefreshToken,
                "warm" to warm,
                "prefetch" to (forcePrefetch || !warm),
            ),
        )
    }

    /** Warm pulse+finance+activity cache so Moments/Memory/Life paint without spinners. */
    private fun prefetchGroupTabsFor(momentId: String?) {
        if (momentId.isNullOrBlank()) return
        groupPrefetchJob?.cancel()
        groupPrefetchJob = viewModelScope.launch {
            prefetchGroupTabs(groupRepository, momentId)
        }
    }

    fun refreshVisibleBusinessTab(forcePrefetch: Boolean = false) {
        val momentId = _state.value.selectedMomentId
        val typeCode = _state.value.selectedMomentTypeCode
        if (!momentId.isNullOrBlank()) {
            invalidateBusinessPulseLoad(momentId)
        }
        _state.update { it.copy(businessTabRefreshToken = it.businessTabRefreshToken + 1) }
        val prefetch = businessRefreshPrefetchesPulse(forcePrefetch)
        if (prefetch) {
            prefetchBusinessTabsFor(momentId, typeCode)
        }
        ShellPerf.instant(
            "scoped_refresh_business",
            mapOf(
                "token" to _state.value.businessTabRefreshToken,
                "invalidated" to !momentId.isNullOrBlank(),
                "prefetch" to prefetch,
                "force" to forcePrefetch,
            ),
        )
    }

    /** Warm bundled pulse cache so Business tabs paint without spinners. */
    private fun prefetchBusinessTabsFor(momentId: String?, momentTypeCode: String? = _state.value.selectedMomentTypeCode) {
        if (momentId.isNullOrBlank()) return
        businessPrefetchJob?.cancel()
        businessPrefetchJob = viewModelScope.launch {
            prefetchBusinessTabs(businessRepository, momentId, momentTypeCode)
        }
    }

    fun exitCreateDestination() {
        selectBottomDestination(_state.value.lastNonCreateDestination)
    }

    fun openLife360(open: Boolean = true) {
        _state.update { it.copy(life360Open = open, profileOpen = if (open) false else it.profileOpen) }
    }

    fun applyDisplayName(displayName: String) {
        val trimmed = displayName.trim()
        if (trimmed.isEmpty()) return
        _state.update { state ->
            val current = state.identity ?: return@update state
            state.copy(identity = current.copy(displayName = trimmed))
        }
    }

    fun openProfile(open: Boolean = true) {
        _state.update { it.copy(profileOpen = open, life360Open = if (open) false else it.life360Open) }
    }

    fun selectCompany(company: CompanySummary?) {
        val mark = ShellPerf.start("company_switch")
        // Company before Moment — never infer company from moment; never keep prior company's momentId.
        val boot = bootstrap
        val scoped = if (company == null) {
            emptyList()
        } else {
            boot?.businessMoments.orEmpty().filter { m ->
                m.companyId == null || m.companyId == company.companyId
            }
        }
        val rememberedId = persistedBusinessMomentId(company?.companyId)
        val nextMoment = scoped.firstOrNull { it.momentId == rememberedId }
            ?: scoped.firstOrNull { it.isActiveStatus() }
            ?: scoped.firstOrNull()
        businessMomentChosenThisProcess = true
        val experience = when {
            company == null -> MomentExperienceKind.FIRST_MOMENT
            else -> resolveMomentExperience(scoped)
        }
        val content = when {
            company == null -> ShellContentState.Empty
            experience == MomentExperienceKind.ACTIVE -> ShellContentState.Ready(null)
            experience == MomentExperienceKind.LOADING || experience == MomentExperienceKind.ERROR ->
                ShellContentState.Loading
            else -> ShellContentState.Empty
        }
        _state.update {
            val tab = it.tabByContext[AppContext.BUSINESS] ?: it.bottomDestination
            it.copy(
                selectedCompany = company,
                selectedMomentId = nextMoment?.momentId,
                selectedMomentTitle = nextMoment?.title,
                selectedMomentTypeCode = nextMoment?.momentTypeCode,
                selectedMomentByContext = it.selectedMomentByContext +
                    (AppContext.BUSINESS to nextMoment?.momentId),
                showMomentSwitcher = ShellVisibilityPolicy.showMomentSwitcher(
                    context = AppContext.BUSINESS,
                    content = content,
                    destination = tab,
                    activeMomentCount = activeMomentCount(scoped),
                    authReady = true,
                ),
                moments = scoped,
                momentExperience = experience,
                generation = it.generation + 1,
                contextContent = content,
                businessTabRefreshToken = it.businessTabRefreshToken + 1,
            )
        }
        persistCompany(company?.companyId)
        persistBusinessMoment(company?.companyId, nextMoment?.momentId)
        ShellPerf.end(mark, mapOf("companyId" to (company?.companyId?.take(8) ?: "none")))
    }

    fun onCompanyCreated(company: CompanySummary) {
        _state.update {
            val merged = listOf(company) + it.companies.filter { c -> c.companyId != company.companyId }
            it.copy(
                companies = merged,
                selectedCompany = company,
                bottomDestination = BottomDestination.CREATE,
                contextContent = ShellContentState.Empty,
                momentExperience = MomentExperienceKind.FIRST_MOMENT,
            )
        }
        persistCompany(company.companyId)
        viewModelScope.launch { meRepository.getBootstrap().onSuccess { bootstrap = it } }
    }

    private fun ensureContextContent() {
        val boot = bootstrap ?: run {
            _state.update {
                it.copy(contextContent = ShellContentState.Loading, momentExperience = MomentExperienceKind.LOADING)
            }
            return
        }
        applyBootstrapInventory(boot, networkRefresh = false)
    }

    /**
     * Union of boot, held and currently-selected companies, deduped by id in order.
     *
     * Mirrors `retainedBusinessCompanies` in `AppShellModel.swift`: a bootstrap that omits the
     * company the user just picked must not drop it from inventory.
     */
    private fun retainedBusinessCompanies(
        bootCompanies: List<CompanySummary>,
        heldCompanies: List<CompanySummary>,
        selected: CompanySummary?,
    ): List<CompanySummary> {
        val pool = mutableListOf<CompanySummary>()
        val seen = mutableSetOf<String>()
        for (company in bootCompanies + heldCompanies) {
            if (seen.add(company.companyId)) pool += company
        }
        if (selected != null && seen.add(selected.companyId)) pool += selected
        return pool
    }

    /**
     * Company resolution outside `ShellStateInvariants.heal`, which intentionally returns a null
     * company id because business moments share one catalog. The order matches iOS exactly so the
     * two platforms never diverge on which company is selected.
     */
    private fun resolveBusinessCompany(
        pool: List<CompanySummary>,
        context: AppContext,
        healedCompanyId: String?,
        current: CompanySummary?,
        bootDefaultId: String?,
    ): CompanySummary? {
        pool.firstOrNull { it.companyId == healedCompanyId }?.let { return it }
        if (context != AppContext.BUSINESS) return null
        if (current != null && pool.any { it.companyId == current.companyId }) return current
        return pool.firstOrNull { it.companyId == bootDefaultId }
    }

    /** A missing moment stays in this context only when its type belongs here. Blank types stay for optimistic creates. */
    private fun momentTypeFitsContext(context: AppContext, momentTypeCode: String?): Boolean {
        val code = momentTypeCode?.trim()?.uppercase().orEmpty()
        if (code.isEmpty()) return context != AppContext.CIRCLE
        val personal = code == "LIFE_RHYTHM" ||
            code == "LIFE_OPERATIONS" ||
            code == "LIFESTYLE" ||
            code == "FUTURE_GOAL" ||
            code == "FUTURE_BUILDING" ||
            code == "RELATIONSHIP_CONNECTION" ||
            code == "RELATIONSHIPS" ||
            code.startsWith("LIFE_") ||
            code.startsWith("FUTURE_") ||
            code.startsWith("LIFESTYLE") ||
            code.startsWith("RELATIONSHIP")
        val business = OperatingMomentCatalog.kindForTypeCode(code) != null ||
            OperatingMomentCatalog.isRetired(code)
        return when (context) {
            AppContext.PERSONAL -> personal
            AppContext.GROUP -> !personal && !business
            AppContext.BUSINESS -> business
            AppContext.CIRCLE -> false
        }
    }

    private fun applyError(generation: Long, e: Throwable) {
        if (_state.value.generation != generation) return
        val content = when (e) {
            is ApiResultException.Network -> ShellContentState.Offline
            is ApiResultException.Forbidden -> ShellContentState.Forbidden
            is ApiResultException.Unauthenticated -> ShellContentState.Error("UNAUTHORIZED", e.message ?: "Unauthorized")
            is ApiResultException.Conflict -> ShellContentState.Error(e.code, e.message ?: "Conflict")
            is ApiResultException.Validation -> ShellContentState.Error(e.code, e.message ?: "Validation")
            is ApiResultException -> ShellContentState.Error(null, e.message ?: "Error")
            else -> ShellContentState.Error(null, e.message ?: "Error")
        }
        _state.update {
            it.copy(
                contextContent = content,
                momentExperience = MomentExperienceKind.ERROR,
                showMomentSwitcher = false,
                moments = emptyList(),
            )
        }
    }

    private fun restorePersistedSelections(userId: String) {
        val p = prefs ?: return
        p.getShellContext(userId)?.let { raw ->
            val ctx = runCatching { AppContext.valueOf(raw) }.getOrNull() ?: return@let
            // Heal runs immediately after this and drops a context the account cannot use.
            _state.update { it.copy(selectedContext = ctx) }
        }
        p.getShellCompanyId(userId)?.let { cid ->
            _state.update { st ->
                st.copy(selectedCompany = st.companies.firstOrNull { it.companyId == cid } ?: st.selectedCompany)
            }
        }
    }

    private fun persistContext(context: AppContext) {
        val uid = _state.value.identity?.userId ?: return
        prefs?.setShellContext(uid, context.name)
    }

    private fun persistCompany(companyId: String?) {
        val uid = _state.value.identity?.userId ?: return
        prefs?.setShellCompanyId(uid, companyId)
    }

    private fun persistedBusinessMomentId(companyId: String?): String? {
        val uid = _state.value.identity?.userId ?: return null
        if (companyId.isNullOrBlank()) return null
        return prefs?.getShellBusinessMomentId(uid, companyId)
    }

    private fun persistBusinessMoment(companyId: String?, momentId: String?) {
        val uid = _state.value.identity?.userId ?: return
        if (companyId.isNullOrBlank()) return
        prefs?.setShellBusinessMomentId(uid, companyId, momentId)
    }
}
