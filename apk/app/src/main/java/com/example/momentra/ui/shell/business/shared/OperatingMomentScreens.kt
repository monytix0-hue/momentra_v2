package com.example.momentra.ui.shell.business.shared

/**
 * Callers: AppShellScreen.kt ShellDestinationContent (Business Ready tabs).
 * Prior industry Active* composables were removed; only an unusable sync-conflict copy remained.
 * Consumes GET /operating + /widgets + /widgets/:id/sources; posts Quick Adds via
 * recordOperatingEvent — no client-side finance totaling.
 * Reads: OperatingProjectionDto, WidgetsProjectionDto, WidgetSourcesDto. Writes: none locally.
 * User: "Wire Pulse, Moments, Life and Memory to real backend projections." +
 * "Ensure every widget can navigate to its eligible source records."
 */

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingBoardSectionDto
import com.example.momentra.data.api.OperatingMasterBody
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.OperatingPulseMetricGroupDto
import com.example.momentra.data.api.OperatingWidgetDto
import com.example.momentra.data.api.WidgetSourcesDto
import com.example.momentra.data.api.WidgetsProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.domain.BottomDestination
import com.example.momentra.ui.shell.business.appstate.AppStateErrorCodePill
import com.example.momentra.ui.shell.business.appstate.AppStateEyebrow
import com.example.momentra.ui.shell.business.appstate.AppStateGlassCard
import com.example.momentra.ui.shell.business.appstate.AppStateSecondaryButton
import com.example.momentra.ui.shell.business.appstate.BusinessAppStateAccent
import com.example.momentra.ui.shell.business.appstate.BusinessAppStateTokens
import com.example.momentra.ui.shell.business.distribution.DistributionActive
import com.example.momentra.ui.shell.business.distribution.DistributionEventDraft
import com.example.momentra.ui.shell.business.manufacturing.ManufacturingActive
import com.example.momentra.ui.shell.business.manufacturing.ManufacturingEventDraft
import com.example.momentra.ui.shell.business.mto.MadeToOrderActive
import com.example.momentra.ui.shell.business.mto.MadeToOrderEventDraft
import com.example.momentra.ui.shell.business.restaurant.RestaurantFoodActive
import com.example.momentra.ui.shell.business.restaurant.RestaurantFoodEventDraft
import com.example.momentra.ui.shell.business.retail.RetailStoreActive
import com.example.momentra.ui.shell.business.retail.RetailStoreEventDraft
import com.example.momentra.ui.shell.business.service.ConsumerServiceActive
import com.example.momentra.ui.shell.business.service.ConsumerServiceEventDraft
import com.example.momentra.ui.shell.business.trading.TradingActive
import com.example.momentra.ui.shell.business.trading.TradingEventDraft
import com.example.momentra.ui.shell.business.marketing.ClientMarketingQuickAddHost
import com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAllSheet
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlinx.coroutines.launch

enum class OperatingTab { PULSE, MOMENTS, LIFE, MEMORY, QUICK_ADD }

object OperatingProjectionCache {
    private val stored = java.util.concurrent.ConcurrentHashMap<String, OperatingProjectionDto>()

    fun peek(momentId: String): OperatingProjectionDto? = stored[momentId]

    fun put(momentId: String, payload: OperatingProjectionDto) {
        stored[momentId] = payload
    }

    fun invalidate(momentId: String) {
        stored.remove(momentId)
    }
}

fun operatingTabFor(destination: BottomDestination): OperatingTab = when (destination) {
    BottomDestination.MOMENTS -> OperatingTab.MOMENTS
    BottomDestination.LIFE -> OperatingTab.LIFE
    BottomDestination.MEMORY -> OperatingTab.MEMORY
    BottomDestination.CREATE -> OperatingTab.QUICK_ADD
    else -> OperatingTab.PULSE
}

/** HubPalette-aligned trading gate — exact wholesale subtype or trading family (not dealership). */
fun isTradingWholesaleHub(typeCode: String?, familyCode: String?): Boolean {
    val code = typeCode?.trim()?.uppercase()
    if (code == "TRADING_WHOLESALE") return true
    if (DistributionDealershipHub.isDistribution(code)) return false
    return familyCode?.trim()?.uppercase() == "TRADING_DISTRIBUTION"
}

private fun screenCode(tab: OperatingTab): String? = when (tab) {
    OperatingTab.PULSE -> "PULSE"
    OperatingTab.MOMENTS -> "MOMENTS"
    OperatingTab.LIFE -> "LIFE"
    OperatingTab.MEMORY -> "MEMORY"
    OperatingTab.QUICK_ADD -> null
}

@Composable
fun OperatingMomentPage(
    momentId: String?,
    momentTypeCode: String?,
    momentTitle: String?,
    tab: OperatingTab,
    refreshToken: Long,
    onCreateMoment: () -> Unit,
    onOpenQuickAdd: () -> Unit = {},
    onViewAllAttention: () -> Unit = {},
    companyId: String? = null,
    onSwitchMoment: () -> Unit = {},
    onQuickAddCode: (String) -> Unit = {},
    onGenerateStory: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    if (momentId.isNullOrBlank()) {
        RetiredOrMissingMoment(momentTitle, onCreateMoment, modifier)
        return
    }

    var projection by remember(momentId) { mutableStateOf(OperatingProjectionCache.peek(momentId)) }
    var widgets by remember(momentId) { mutableStateOf<WidgetsProjectionDto?>(null) }
    var sources by remember { mutableStateOf<WidgetSourcesDto?>(null) }
    var drillWidgetId by remember { mutableStateOf<String?>(null) }
    var error by remember(momentId) { mutableStateOf<String?>(null) }
    var confirm by remember { mutableStateOf<String?>(null) }
    var tick by remember(momentId) { mutableIntStateOf(0) }
    var loading by remember(momentId) { mutableStateOf(projection == null) }
    val repo = remember { BusinessSliceRepository() }
    val scope = rememberCoroutineScope()

    LaunchedEffect(momentId, refreshToken, tick, OperatingChromeState.refresh) {
        loading = projection == null
        repo.getOperating(momentId).fold(
            onSuccess = {
                OperatingProjectionCache.put(momentId, it)
                projection = it
                error = null
            },
            onFailure = {
                if (projection == null) error = it.message ?: "Could not load this moment"
            },
        )
        repo.getWidgets(momentId).fold(
            onSuccess = { widgets = it },
            onFailure = { },
        )
        loading = false
        val openId = drillWidgetId
        if (openId != null) {
            repo.getWidgetSources(momentId, openId).fold(
                onSuccess = { sources = it },
                onFailure = { sources = null },
            )
        }
    }

    val model = projection
    if (model?.retired == true) {
        RetiredOrMissingMoment(model.title ?: momentTitle, onCreateMoment, modifier, momentTypeCode)
        return
    }

    val palette = hubPaletteFor(momentTypeCode ?: model?.subtype, model?.familyCode)
    val typeCode = (momentTypeCode ?: model?.subtype)?.uppercase()
    val isDistribution = DistributionDealershipHub.isDistribution(typeCode)
    val isOwnMarketing = OwnMarketingHub.isOwn(typeCode)
    val isClientMarketing = ClientMarketingHub.isClient(typeCode)
    val isTradingWholesale = isTradingWholesaleHub(typeCode, model?.familyCode)
    val isStandardProduction = typeCode == "STANDARD_PRODUCTION"
    val isMadeToOrder = typeCode == "MADE_TO_ORDER"
    val isConsumerService = typeCode == "CONSUMER_SERVICE"
    val isRetailStore = typeCode == "RETAIL_STORE"
    val isRestaurantFood = typeCode == "RESTAURANT_FOOD"
    OperatingChromeState.distributionChrome = isDistribution && !isTradingWholesale
    // MKT Client chrome (masters tabs / story "campaign") — CLIENT_CAMPAIGN only.
    OperatingChromeState.marketingChrome = isClientMarketing
    // MKT Own chrome (magenta masters / view-all, indigo story) — OWN_BUSINESS_CAMPAIGN only.
    OperatingChromeState.ownMarketingChrome = isOwnMarketing && !isClientMarketing
    OperatingChromeState.manufacturingStandardChrome = isStandardProduction
    OperatingChromeState.manufacturingMtoChrome = isMadeToOrder
    if (isClientMarketing || isOwnMarketing) OperatingChromeState.momentId = momentId

    // Figma Trading / Distribution / MFG / MTO / Service / Retail / Restaurant V12 — never fall through to generic WidgetBlocks.
    if (isTradingWholesale || isDistribution || isStandardProduction || isMadeToOrder || isConsumerService || isRetailStore || isRestaurantFood) {
        when {
            model != null && isTradingWholesale -> {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.distributionChrome = false
                OperatingChromeState.retailChrome = false
                OperatingChromeState.restaurantChrome = false
                OperatingChromeState.consumerChrome = false
                TradingActive(
                    model = model,
                    tab = tab,
                    onOpenQuickAdd = onOpenQuickAdd,
                    onRecord = { draft ->
                        recordTradingDraft(repo, momentId, draft).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            // Rethrow so the hub shows Validation / Permission instead of a false Saved toast.
                            onFailure = {
                                error = it.message
                                throw it
                            },
                        )
                    },
                    onDecide = { eventId, decision ->
                        repo.decideOperatingEvent(momentId, eventId, decision).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            onFailure = { error = it.message },
                        )
                    },
                    companyId = companyId,
                    momentId = momentId,
                    modifier = modifier,
                )
                return
            }
            model != null && isDistribution -> {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.distributionChrome = true
                OperatingChromeState.retailChrome = false
                DistributionActive(
                    model = model,
                    tab = tab,
                    onOpenQuickAdd = onOpenQuickAdd,
                    onRecord = { draft ->
                        recordDistributionDraft(repo, momentId, draft).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            // Rethrow so the hub shows Validation / Permission instead of a false Saved toast.
                            onFailure = {
                                error = it.message
                                throw it
                            },
                        )
                    },
                    onDecide = { eventId, decision ->
                        repo.decideOperatingEvent(momentId, eventId, decision).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            onFailure = { error = it.message },
                        )
                    },
                    companyId = companyId,
                    momentId = momentId,
                    modifier = modifier,
                )
                return
            }
            model != null && isStandardProduction -> {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.distributionChrome = false
                ManufacturingActive(
                    model = model,
                    tab = tab,
                    onOpenQuickAdd = onOpenQuickAdd,
                    onRecord = { draft: ManufacturingEventDraft ->
                        recordTradingDraft(repo, momentId, draft).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            // Rethrow so the hub shows Validation / Permission instead of a false Saved toast.
                            onFailure = {
                                error = it.message
                                throw it
                            },
                        )
                    },
                    onDecide = { eventId, decision ->
                        repo.decideOperatingEvent(momentId, eventId, decision).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            onFailure = { error = it.message },
                        )
                    },
                    companyId = companyId,
                    momentId = momentId,
                    modifier = modifier,
                )
                return
            }
            model != null && isMadeToOrder -> {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.distributionChrome = false
                MadeToOrderActive(
                    model = model,
                    tab = tab,
                    onOpenQuickAdd = onOpenQuickAdd,
                    onRecord = { draft: MadeToOrderEventDraft ->
                        recordTradingDraft(repo, momentId, draft).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            // Rethrow so the hub shows Validation / Permission instead of a false Saved toast.
                            onFailure = {
                                error = it.message
                                throw it
                            },
                        )
                    },
                    onDecide = { eventId, decision ->
                        repo.decideOperatingEvent(momentId, eventId, decision).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            onFailure = { error = it.message },
                        )
                    },
                    companyId = companyId,
                    momentId = momentId,
                    modifier = modifier,
                )
                return
            }
            model != null && isConsumerService -> {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.distributionChrome = false
                OperatingChromeState.retailChrome = false
                OperatingChromeState.restaurantChrome = false
                OperatingChromeState.consumerChrome = true
                ConsumerServiceActive(
                    model = model,
                    tab = tab,
                    onOpenQuickAdd = onOpenQuickAdd,
                    onRecord = { draft: ConsumerServiceEventDraft ->
                        recordTradingDraft(repo, momentId, draft).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            // Rethrow so ConsumerServiceQuickAddHub.submitDraft never shows a false Saved toast.
                            onFailure = {
                                error = it.message
                                throw it
                            },
                        )
                    },
                    onDecide = { eventId, decision ->
                        repo.decideOperatingEvent(momentId, eventId, decision).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            onFailure = { error = it.message },
                        )
                    },
                    companyId = companyId,
                    momentId = momentId,
                    modifier = modifier,
                )
                return
            }
            model != null && isRetailStore -> {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.distributionChrome = false
                OperatingChromeState.retailChrome = true
                OperatingChromeState.consumerChrome = false
                RetailStoreActive(
                    model = model,
                    tab = tab,
                    onOpenQuickAdd = onOpenQuickAdd,
                    onRecord = { draft: RetailStoreEventDraft ->
                        recordTradingDraft(repo, momentId, draft).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            // Rethrow so RetailStoreActive.submitDraft never shows a false Saved toast.
                            onFailure = {
                                error = it.message
                                throw it
                            },
                        )
                    },
                    onDecide = { eventId, decision ->
                        repo.decideOperatingEvent(momentId, eventId, decision).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            onFailure = { error = it.message },
                        )
                    },
                    companyId = companyId,
                    momentId = momentId,
                    modifier = modifier,
                )
                return
            }
            model != null && isRestaurantFood -> {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.distributionChrome = false
                OperatingChromeState.retailChrome = false
                OperatingChromeState.restaurantChrome = true
                OperatingChromeState.consumerChrome = false
                RestaurantFoodActive(
                    model = model,
                    tab = tab,
                    onOpenQuickAdd = onOpenQuickAdd,
                    onRecord = { draft: RestaurantFoodEventDraft ->
                        recordTradingDraft(repo, momentId, draft).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            // Rethrow so submitDraft never shows a false Saved toast.
                            onFailure = {
                                error = it.message
                                throw it
                            },
                        )
                    },
                    onDecide = { eventId, decision ->
                        repo.decideOperatingEvent(momentId, eventId, decision).fold(
                            onSuccess = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            onFailure = { error = it.message },
                        )
                    },
                    companyId = companyId,
                    momentId = momentId,
                    modifier = modifier,
                )
                return
            }
            loading -> {
                Box(modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = palette.accent)
                }
                return
            }
            error != null -> {
                Column(
                    modifier
                        .fillMaxSize()
                        .background(palette.bg)
                        .padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    AppStateGlassCard(strokeAlpha = 0.40f) {
                        AppStateEyebrow("COULDN'T LOAD THIS MOMENT", BusinessAppStateTokens.ErrorRing)
                        Text(
                            error ?: "",
                            color = Color.White.copy(alpha = 0.70f),
                            fontSize = 13.sp,
                            fontFamily = PlusJakartaSans,
                        )
                        AppStateErrorCodePill(code = "MOMENT_DETAIL_FAILED", accent = BusinessAppStateTokens.ErrorRing)
                        AppStateSecondaryButton(label = "Retry", onClick = { tick += 1 })
                    }
                }
                return
            }
            else -> {
                Box(modifier.fillMaxSize().background(palette.bg), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = palette.accent)
                }
                return
            }
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(
                when {
                    isOwnMarketing -> OwnMarketingHub.ownCanvasBrush()
                    isClientMarketing -> ClientMarketingHub.clientCanvasBrush()
                    else -> Brush.verticalGradient(listOf(palette.bg, palette.bg))
                },
            )
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        when {
            isOwnMarketing && tab == OperatingTab.PULSE ->
                OwnMarketingHeroHeader(model, momentTitle, palette)
            isOwnMarketing && tab != OperatingTab.QUICK_ADD ->
                OwnMarketingTabHeader(tab, model, momentTitle)
            isClientMarketing && tab == OperatingTab.PULSE ->
                ClientMarketingHeroHeader(model, momentTitle, palette)
            isClientMarketing && tab != OperatingTab.QUICK_ADD ->
                ClientMarketingTabHeader(tab, model, momentTitle)
            isDistribution && model != null ->
                DistributionHeroHeader(model, momentTitle, palette, companyId ?: model.companyId)
            !isOwnMarketing && !isClientMarketing -> {
                Text(
                    familyKicker(model?.familyCode),
                    color = palette.accent,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    fontFamily = PlusJakartaSans,
                )
                Text(
                    model?.title?.takeIf { it.isNotBlank() } ?: momentTitle ?: model?.subtypeLabel ?: "Business moment",
                    color = palette.text,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 22.sp,
                    fontFamily = PlusJakartaSans,
                )
                model?.partyName?.takeIf { it.isNotBlank() }?.let {
                    Text(it, color = palette.muted, fontSize = 13.sp, fontFamily = PlusJakartaSans)
                }
                if (!model?.role.isNullOrBlank()) {
                    Text(
                        model!!.role!!.replace('_', ' '),
                        color = palette.accent,
                        fontSize = 12.sp,
                        fontFamily = PlusJakartaSans,
                    )
                }
            }
        }

        if (tab != OperatingTab.QUICK_ADD && (isDistribution || isTradingWholesale)) {
            DistributionQuickActionStrip(palette) { code ->
                momentId?.let { BusinessMomentFamilyConfig.setPendingQuickAdd(it, code) }
                onQuickAddCode(code)
            }
        }

        when (tab) {
            OperatingTab.MOMENTS -> {
                if (isDistribution) DistributionMomentsHero(model, palette)
                if (isOwnMarketing) OwnMarketingMomentsStrip(model, palette)
            }
            OperatingTab.LIFE -> {
                if (isDistribution) {
                    DistributionLifeHeader(palette)
                    DistributionPaymentChips(model, palette)
                }
                if (isOwnMarketing) OwnMarketingLifeStrip(model, palette)
            }
            OperatingTab.MEMORY -> {
                if (isDistribution) DistributionMemoryHero(model, palette)
                if (isOwnMarketing) OwnMarketingMemoryStrip(model, palette)
            }
            else -> Unit
        }

        if (loading && model == null) {
            Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = palette.accent)
            }
        }

        if (error != null && model == null) {
            AppStateGlassCard(strokeAlpha = 0.40f) {
                AppStateEyebrow("COULDN'T LOAD THIS MOMENT", BusinessAppStateTokens.ErrorRing)
                Text(error ?: "", color = Color.White.copy(alpha = 0.70f), fontSize = 13.sp, fontFamily = PlusJakartaSans)
                AppStateErrorCodePill(code = "MOMENT_DETAIL_FAILED", accent = BusinessAppStateTokens.ErrorRing)
                AppStateSecondaryButton(label = "Retry", onClick = { tick += 1 })
            }
        }

        if (!isOwnMarketing && !isClientMarketing) {
            confirm?.let { InfoCard("Saved", it, palette) }
        }
        // Client and Own saves use the top Saved toast (OperatingToastHost, 4.2s, View → Pulse).

        when (tab) {
            OperatingTab.PULSE,
            OperatingTab.MOMENTS,
            OperatingTab.LIFE,
            OperatingTab.MEMORY,
            -> {
                val screen = screenCode(tab)!!
                val screenWidgets = widgets?.widgets.orEmpty().filter { it.screen.equals(screen, ignoreCase = true) }
                val tabWidgets = when {
                    isClientMarketing ->
                        ClientMarketingHub.presentWidgets(screen, screenWidgets)
                    isOwnMarketing ->
                        OwnMarketingHub.presentWidgets(screen, screenWidgets)
                    isDistribution ->
                        DistributionDealershipHub.presentWidgets(screen, screenWidgets)
                    else -> screenWidgets
                }
                // Prefer rich Pulse / board tiles when they already cover a widget code.
                val visibleWidgets = OperatingHubWidgetDedup.withoutRichTileDuplicates(
                    widgets = tabWidgets,
                    typeCode = typeCode,
                    pulseGroups = if (tab == OperatingTab.PULSE) model?.pulseMetrics.orEmpty() else emptyList(),
                    boardSections = if (tab == OperatingTab.PULSE) {
                        emptyList()
                    } else when (tab) {
                        OperatingTab.MOMENTS -> model?.boards?.moments.orEmpty()
                        OperatingTab.LIFE -> model?.boards?.life.orEmpty()
                        else -> model?.boards?.memory.orEmpty()
                    },
                )
                val openSources: (String) -> Unit = { id ->
                    drillWidgetId = id
                    scope.launch {
                        repo.getWidgetSources(momentId, id).fold(
                            onSuccess = { sources = it },
                            onFailure = { sources = null },
                        )
                    }
                }
                when {
                    isOwnMarketing ->
                        OwnMarketingWidgetCards(
                            widgets = visibleWidgets,
                            financeVisible = model?.financeVisible == true,
                            palette = palette,
                            onOpenSources = openSources,
                            onViewAll = onViewAllAttention,
                            onViewAllWidget = { id -> OperatingChromeState.marketingViewAll = id },
                        )
                    isClientMarketing ->
                        ClientMarketingWidgetCards(
                            widgets = visibleWidgets,
                            financeVisible = model?.financeVisible == true,
                            palette = palette,
                            onOpenSources = openSources,
                            onViewAll = onViewAllAttention,
                            onViewAllWidget = { id -> OperatingChromeState.marketingViewAll = id },
                        )
                    else ->
                        WidgetBlocks(
                            widgets = visibleWidgets,
                            financeVisible = model?.financeVisible == true,
                            palette = palette,
                            onOpenSources = openSources,
                        )
                }
                if (tab == OperatingTab.PULSE) {
                    when {
                        isOwnMarketing ->
                            OwnMarketingPulseGroups(
                                groups = model?.pulseMetrics.orEmpty(),
                                palette = palette,
                                onViewAllAttention = onViewAllAttention,
                                onViewAllWidget = { id -> OperatingChromeState.marketingViewAll = id },
                            )
                        isClientMarketing ->
                            ClientMarketingPulseGroups(
                                groups = model?.pulseMetrics.orEmpty(),
                                palette = palette,
                                onViewAllAttention = onViewAllAttention,
                                onViewAllWidget = { id -> OperatingChromeState.marketingViewAll = id },
                                projection = model,
                            )
                        isDistribution ->
                            DistributionPulseMetricCards(
                                groups = model?.pulseMetrics.orEmpty(),
                                palette = palette,
                                onViewAllAttention = onViewAllAttention,
                            )
                        else -> PulseFallback(model, palette, onViewAllAttention)
                    }
                } else if (isOwnMarketing) {
                    val sections = when (tab) {
                        OperatingTab.MOMENTS -> model?.boards?.moments.orEmpty()
                        OperatingTab.LIFE -> model?.boards?.life.orEmpty()
                        else -> model?.boards?.memory.orEmpty()
                    }
                    OwnMarketingBoardSections(
                        sections = sections,
                        heading = OwnMarketingHub.tabHeading(tab),
                        palette = palette,
                        onViewAllWidget = { id -> OperatingChromeState.marketingViewAll = id },
                    )
                } else if (isClientMarketing) {
                    val sections = when (tab) {
                        OperatingTab.MOMENTS -> model?.boards?.moments.orEmpty()
                        OperatingTab.LIFE -> model?.boards?.life.orEmpty()
                        else -> model?.boards?.memory.orEmpty()
                    }
                    ClientMarketingBoardSections(
                        sections = sections,
                        heading = ClientMarketingHub.tabHeading(tab),
                        palette = palette,
                        tab = tab,
                        projection = model,
                        onViewAllWidget = { id -> OperatingChromeState.marketingViewAll = id },
                    )
                } else {
                    val sections = when (tab) {
                        OperatingTab.MOMENTS -> model?.boards?.moments
                        OperatingTab.LIFE -> model?.boards?.life
                        else -> model?.boards?.memory
                    }
                    BoardSections(sections, momentsHeading(model?.familyCode, tab, typeCode), palette)
                }
            }
            OperatingTab.QUICK_ADD -> {
                val pending = BusinessMomentFamilyConfig.consumePendingQuickAdd(momentId)
                when {
                    isClientMarketing && model != null -> {
                        // MKT Client QA-01…10 + Hold / Transfer / Reprint, Saved toast on success.
                        ClientMarketingQuickAddHost(
                            model = model,
                            momentId = momentId,
                            palette = palette,
                            initialCode = pending,
                            repo = repo,
                            onSaved = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                            momentTitle = momentTitle,
                        )
                    }
                    isDistribution -> {
                        DistributionQuickAddHub(
                            adds = model?.quickAdds.orEmpty(),
                            palette = palette,
                            initialCode = pending,
                            onSubmit = { eventType, title, amount ->
                                repo.recordOperatingEvent(
                                    momentId = momentId,
                                    eventType = eventType,
                                    title = title,
                                    amount = amount,
                                    note = null,
                                ).fold(
                                    onSuccess = {
                                        confirm = "Saved $title"
                                        OperatingProjectionCache.invalidate(momentId)
                                        tick += 1
                                    },
                                    onFailure = { error = it.message },
                                )
                            },
                        )
                    }
                    isOwnMarketing && model != null -> {
                        // MKT Own QA-01…10 + Hold / Transfer (real writes), masters, Saved toast.
                        // The pending code opens the native sheet in place — never re-navigates (no loop).
                        com.example.momentra.ui.shell.business.marketing.MarketingQuickAddHost(
                            variant = com.example.momentra.ui.shell.business.marketing.MarketingVariant.OWN,
                            model = model,
                            momentId = momentId,
                            palette = palette,
                            initialCode = pending,
                            repo = repo,
                            onSaved = {
                                OperatingProjectionCache.invalidate(momentId)
                                tick += 1
                            },
                        )
                    }
                    else -> {
                        TypedOperatingQuickAddForm(
                            model = model,
                            palette = palette,
                            initialCode = pending,
                            onSubmit = { eventType, title, amount ->
                                repo.recordOperatingEvent(
                                    momentId = momentId,
                                    eventType = eventType,
                                    title = title,
                                    amount = amount,
                                    note = null,
                                ).fold(
                                    onSuccess = {
                                        confirm = "Saved $title"
                                        OperatingProjectionCache.invalidate(momentId)
                                        tick += 1
                                    },
                                    onFailure = { error = it.message },
                                )
                            },
                        )
                    }
                }
            }
        }

        if (tab == OperatingTab.MEMORY && isDistribution) {
            DistributionGenerateStoryButton(palette, onGenerateStory)
        }
        if (tab == OperatingTab.MEMORY && isOwnMarketing) {
            // Own Memory → `OperatingStoryConfigSheet` (Own flavor, indigo, noun "campaign").
            OwnGenerateBusinessStoryButton(palette) {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.storyConfigOpen = true
            }
        }
        if (tab == OperatingTab.MEMORY && isClientMarketing) {
            // Client Memory → `OperatingStoryConfigSheet` (TradingStoryV3Flow, noun "campaign"); Figma 5:30454 chrome.
            ClientMarketingStoryButton {
                OperatingChromeState.momentId = momentId
                OperatingChromeState.storyConfigOpen = true
            }
        }

        sources?.let { src ->
            val cov = WidgetCoveragePresentation.fromServer(src.coverage)
            InfoCard(
                "Sources · ${src.widgetId}",
                buildString {
                    append(cov.label)
                    if (cov.showValue && src.reconciledTotal != null) {
                        append(" · server total ")
                        append(src.reconciledTotal)
                    }
                    append(" · ")
                    append(src.formula)
                },
                palette,
            )
            src.sources.forEach { row ->
                InfoCard(
                    row.eventType.replace('_', ' '),
                    listOfNotNull(row.title, row.amount, row.occurredAt).joinToString(" · "),
                    palette,
                )
            }
            if (src.sources.isEmpty()) {
                InfoCard("Sources", "No eligible source records for this widget.", palette)
            }
            AppStateSecondaryButton(label = "Close sources", onClick = {
                drillWidgetId = null
                sources = null
            })
        }

        if (tab != OperatingTab.QUICK_ADD && !isClientMarketing) {
            AppStateSecondaryButton(label = "Quick Adds", onClick = onOpenQuickAdd)
        }

        if ((isClientMarketing || isOwnMarketing) && model != null) {
            OperatingChromeSheets(model, companyId ?: model.companyId)
            OperatingChromeState.marketingViewAll?.let { widgetId ->
                ClientMarketingViewAllSheet(
                    variant = if (isClientMarketing) {
                        com.example.momentra.ui.shell.business.marketing.MarketingVariant.CLIENT
                    } else {
                        com.example.momentra.ui.shell.business.marketing.MarketingVariant.OWN
                    },
                    widgetId = widgetId,
                    momentId = momentId,
                    model = model,
                    onDismiss = { OperatingChromeState.marketingViewAll = null },
                    onFooterAction = { action ->
                        OperatingChromeState.marketingViewAll = null
                        when (action) {
                            "MEMORY" -> {
                                OperatingChromeState.momentId = momentId
                                OperatingChromeState.storyConfigOpen = true
                            }
                            "PAYMENT" -> onQuickAddCode("PAYMENT")
                            else -> onOpenQuickAdd()
                        }
                    },
                    repo = repo,
                )
            }
        }
    }
}

@Composable
private fun RetiredOrMissingMoment(
    title: String?,
    onCreateMoment: () -> Unit,
    modifier: Modifier = Modifier,
    momentTypeCode: String? = null,
) {
    val palette = hubPaletteFor(momentTypeCode, null)
    Column(
        modifier = modifier.fillMaxSize().background(palette.bg).padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(title ?: "Business moment", color = palette.text, fontWeight = FontWeight.SemiBold, fontSize = 22.sp, fontFamily = PlusJakartaSans)
        Text(
            "Select or create a Marketing, Trading, Retail, Distribution, or Manufacturing moment.",
            color = palette.muted,
            fontSize = 14.sp,
            fontFamily = PlusJakartaSans,
        )
        Text(
            "Create a moment",
            color = palette.onAccent,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier
                .clip(RoundedCornerShape(12.dp))
                .background(palette.accent)
                .clickable(onClick = onCreateMoment)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            fontFamily = PlusJakartaSans,
        )
    }
}

private fun familyKicker(family: String?): String = when (family) {
    "TRADING_DISTRIBUTION" -> "TRADING & DISTRIBUTION"
    "MARKETING_CAMPAIGNS" -> "MARKETING & CAMPAIGNS"
    "MANUFACTURING_PRODUCTION" -> "MANUFACTURING & PRODUCTION"
    else -> "RETAIL & CONSUMER"
}

private fun momentsHeading(family: String?, tab: OperatingTab, typeCode: String? = null): String {
    if (OwnMarketingHub.isOwn(typeCode)) {
        return OwnMarketingHub.tabHeading(tab)
    }
    if (ClientCampaignHubWidgets.isClientCampaign(typeCode)) {
        return when (tab) {
            OperatingTab.MOMENTS -> "Plan, people, and channels"
            OperatingTab.LIFE -> "How this campaign connects"
            OperatingTab.MEMORY -> "What stays on record"
            else -> "Campaign structure"
        }
    }
    return when (tab) {
        OperatingTab.LIFE -> "How this moment connects"
        OperatingTab.MEMORY -> "What stays"
        else -> when (family) {
            "TRADING_DISTRIBUTION" -> "Sales, purchases, and movement"
            "MARKETING_CAMPAIGNS" -> "Spend, results, and delivery"
            "MANUFACTURING_PRODUCTION" -> "Production, orders, and delivery"
            else -> "Sales, stock, and service"
        }
    }
}

@Composable
private fun WidgetBlocks(
    widgets: List<OperatingWidgetDto>,
    financeVisible: Boolean,
    palette: HubPalette,
    onOpenSources: (String) -> Unit,
) {
    if (widgets.isEmpty()) return
    Text("Widgets", color = palette.text, fontWeight = FontWeight.Medium, fontFamily = PlusJakartaSans)
    widgets.forEach { w ->
        val cov = WidgetCoveragePresentation.fromServer(w.coverage)
        val metricLine = w.metrics.joinToString(" · ") { m ->
            val mCov = WidgetCoveragePresentation.fromServer(m.coverage)
            val valueText = when {
                !mCov.showValue || m.value == null -> mCov.label
                else -> "${m.value}${m.unit?.let { " $it" }.orEmpty()}"
            }
            "${m.label}: $valueText"
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(palette.card)
                .border(1.dp, palette.border, RoundedCornerShape(16.dp))
                .clickable(enabled = cov.showSources || w.sourceEventIds.isNotEmpty()) {
                    onOpenSources(w.widgetId)
                }
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(w.title.ifBlank { w.widgetId }, color = palette.muted, fontSize = 11.sp, fontFamily = PlusJakartaSans)
                Text(cov.label, color = palette.accent, fontSize = 11.sp, fontFamily = PlusJakartaSans)
            }
            Text(
                if (!financeVisible && w.financeOnly) "Finance redacted for your role" else metricLine.ifBlank { cov.label },
                color = palette.text,
                fontSize = 14.sp,
                fontFamily = PlusJakartaSans,
            )
            w.why?.takeIf { it.isNotBlank() }?.let {
                Text(it, color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            }
        }
    }
}

@Composable
private fun BoardSections(
    sections: List<OperatingBoardSectionDto>?,
    heading: String,
    palette: HubPalette,
) {
    Text(heading, color = palette.text, fontWeight = FontWeight.Medium, fontFamily = PlusJakartaSans)
    val blocks = sections.orEmpty()
    if (blocks.isEmpty()) InfoCard("This moment", "Nothing recorded yet.", palette)
    blocks.forEach { section ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(palette.card)
                .border(1.dp, palette.border, RoundedCornerShape(20.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(section.title, color = palette.text, fontWeight = FontWeight.Bold, fontSize = 16.sp, fontFamily = PlusJakartaSans)
            Text(
                section.detail.ifBlank { "Nothing recorded yet." },
                color = palette.muted,
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
            if (section.metrics.isNotEmpty()) {
                MetricTileRow(section.metrics.map { it.label to it.value }, palette)
            }
            section.rows.forEach { row ->
                val amount = row.amount?.let { " · $it" }.orEmpty()
                AttentionRow(
                    title = row.title + amount,
                    badge = row.badge ?: row.eventType.replace('_', ' '),
                    palette = palette,
                )
            }
        }
    }
}

@Composable
private fun PulseFallback(
    model: OperatingProjectionDto?,
    palette: HubPalette,
    onViewAllAttention: () -> Unit,
) {
    val groups = model?.pulseMetrics.orEmpty()
    if (groups.isNotEmpty()) {
        groups.forEach { group ->
            PulseMetricGroupCard(group, palette, onViewAllAttention)
        }
        return
    }
    if (model?.financeVisible == true) {
        model.budget?.let { budget ->
            val body = if (budget.configured) {
                "${budget.remaining} left of ${budget.amount} ${model.currency.orEmpty()}"
            } else {
                "Not recorded"
            }
            InfoCard("Budget", body, palette)
        }
        model.target?.let { target ->
            val body = if (target.configured) {
                "${target.progress} of ${target.value} (${target.metric})"
            } else {
                "Not recorded"
            }
            InfoCard("Target", body, palette)
        }
        model.paymentReadiness.forEach { item ->
            InfoCard("Payment Readiness", "${item.title} · ${item.amount} · ${item.status}", palette)
        }
    } else {
        InfoCard("Your view", "Finance totals stay with Finance, Approver, and Owner.", palette)
    }
    model?.attention?.forEach { AttentionRow(it.title, it.kind, palette) }
    if (model?.attention.isNullOrEmpty()) {
        InfoCard("Needs Attention", "Nothing is waiting.", palette)
    } else {
        AppStateSecondaryButton(label = "View all", onClick = onViewAllAttention)
    }
    val recent = model?.activity.orEmpty().take(5)
    if (recent.isNotEmpty()) {
        Text("Activity", color = palette.text, fontWeight = FontWeight.Medium, fontFamily = PlusJakartaSans)
        recent.forEach { row ->
            val amount = row.amount?.let { " · $it" }.orEmpty()
            InfoCard(row.eventType, row.title + amount, palette)
        }
    }
}

@Composable
private fun PulseMetricGroupCard(
    group: OperatingPulseMetricGroupDto,
    palette: HubPalette,
    onViewAllAttention: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(palette.card)
            .border(1.dp, palette.border, RoundedCornerShape(20.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            pulseGroupTitle(group.code),
            color = palette.text,
            fontWeight = FontWeight.Bold,
            fontSize = 16.sp,
            fontFamily = PlusJakartaSans,
        )
        MetricTileRow(group.metrics.map { it.label to it.value }, palette)
        group.why?.takeIf { it.isNotBlank() }?.let {
            Text(it, color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
        }
        if (group.code.equals("ATTENTION", ignoreCase = true)) {
            AppStateSecondaryButton(label = "View all", onClick = onViewAllAttention)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun MetricTileRow(tiles: List<Pair<String, String>>, palette: HubPalette) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        tiles.forEach { (label, value) ->
            Column(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(palette.bg)
                    .border(1.dp, palette.border.copy(alpha = 0.6f), RoundedCornerShape(12.dp))
                    .padding(horizontal = 12.dp, vertical = 10.dp),
            ) {
                Text(label, color = palette.muted, fontSize = 11.sp, fontFamily = PlusJakartaSans)
                Text(value.ifBlank { "Not recorded" }, color = palette.text, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, fontFamily = PlusJakartaSans)
            }
        }
    }
}

@Composable
private fun AttentionRow(title: String, badge: String, palette: HubPalette) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(palette.bg)
            .border(1.dp, palette.border, RoundedCornerShape(12.dp))
            .padding(start = 0.dp, end = 10.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Box(
            modifier = Modifier
                .height(36.dp)
                .padding(end = 12.dp)
                .border(width = 3.dp, color = palette.accent, shape = RoundedCornerShape(topStart = 12.dp, bottomStart = 12.dp))
                .padding(start = 14.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            Text(title, color = palette.text, fontSize = 13.sp, fontFamily = PlusJakartaSans)
        }
        Text(badge, color = palette.accent, fontSize = 10.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
    }
}

@Composable
private fun InfoCard(label: String, body: String, palette: HubPalette) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(palette.card)
            .border(1.dp, palette.border, RoundedCornerShape(16.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(label, color = palette.muted, fontSize = 11.sp, fontFamily = PlusJakartaSans)
        Text(body, color = palette.text, fontSize = 14.sp, fontFamily = PlusJakartaSans)
    }
}

/**
 * Figma TRD Quick Adds hub (`5:16417`) — catalog tile grid + compact post form.
 * Posts title/amount only; rich typed capture can layer later without inventing values.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TypedOperatingQuickAddForm(
    model: OperatingProjectionDto?,
    palette: HubPalette,
    initialCode: String? = null,
    onSubmit: suspend (eventType: String, title: String, amount: String?) -> Unit,
) {
    val adds = model?.quickAdds.orEmpty()
    var selected by remember(adds, initialCode) {
        mutableStateOf(
            initialCode?.takeIf { code -> adds.any { it.code.equals(code, ignoreCase = true) } }
                ?: adds.firstOrNull()?.code.orEmpty(),
        )
    }
    var titleText by remember { mutableStateOf("") }
    var amountText by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val selectedAdd = adds.firstOrNull { it.code == selected }

    Text("Quick Adds", color = palette.text, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, fontFamily = PlusJakartaSans)
    Text(
        "Post a real capture — empty tiles stay honest until you add.",
        color = palette.muted,
        fontSize = 12.sp,
        fontFamily = PlusJakartaSans,
    )
    if (adds.isEmpty()) {
        InfoCard("Quick Adds", "Your role cannot add to this moment.", palette)
        return
    }
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        adds.forEach { add ->
            val on = add.code == selected
            Column(
                modifier = Modifier
                    .clip(RoundedCornerShape(16.dp))
                    .background(if (on) palette.accent.copy(alpha = 0.18f) else palette.card)
                    .border(1.dp, if (on) palette.accent else palette.border, RoundedCornerShape(16.dp))
                    .clickable { selected = add.code }
                    .padding(horizontal = 14.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(add.label, color = if (on) palette.accent else palette.text, fontSize = 12.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            }
        }
    }
    TypedOperatingQuickAddFormFields(
        selectedCode = selected,
        adds = adds,
        titleText = titleText,
        amountText = amountText,
        onTitleChange = { titleText = it },
        onAmountChange = { amountText = it },
        palette = palette,
        onSubmit = onSubmit,
    )
}

@Composable
fun TypedOperatingQuickAddFormFields(
    selectedCode: String,
    adds: List<com.example.momentra.data.api.OperatingQuickAddDto>,
    titleText: String,
    amountText: String,
    onTitleChange: (String) -> Unit,
    onAmountChange: (String) -> Unit,
    palette: HubPalette,
    onSubmit: suspend (eventType: String, title: String, amount: String?) -> Unit,
) {
    val scope = rememberCoroutineScope()
    val selectedAdd = adds.firstOrNull { it.code == selectedCode }
    BasicTextField(
        value = titleText,
        onValueChange = onTitleChange,
        textStyle = TextStyle(color = palette.text, fontSize = 14.sp, fontFamily = PlusJakartaSans),
        cursorBrush = SolidColor(palette.accent),
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(palette.card)
            .border(1.dp, palette.border, RoundedCornerShape(12.dp))
            .padding(12.dp),
        decorationBox = { inner ->
            if (titleText.isEmpty()) Text("Title", color = palette.muted, fontSize = 14.sp, fontFamily = PlusJakartaSans)
            inner()
        },
    )
    if (selectedAdd?.needsAmount == true) {
        BasicTextField(
            value = amountText,
            onValueChange = onAmountChange,
            textStyle = TextStyle(color = palette.text, fontSize = 14.sp, fontFamily = PlusJakartaSans),
            cursorBrush = SolidColor(palette.accent),
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(palette.card)
                .border(1.dp, palette.border, RoundedCornerShape(12.dp))
                .padding(12.dp),
            decorationBox = { inner ->
                if (amountText.isEmpty()) Text("Amount", color = palette.muted, fontSize = 14.sp, fontFamily = PlusJakartaSans)
                inner()
            },
        )
    }
    // Guards double-submit: each tap posts a fresh event, so a fast double-tap must not fire twice.
    var saving by remember { mutableStateOf(false) }
    val canSubmit = selectedCode.isNotBlank() && titleText.isNotBlank() && !saving
    Text(
        "Add",
        color = palette.onAccent,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(if (canSubmit) palette.accent else palette.muted.copy(alpha = 0.35f))
            .clickable(enabled = canSubmit) {
                val title = titleText.trim()
                val amount = amountText.trim().ifBlank { null }
                saving = true
                scope.launch {
                    try {
                        onSubmit(selectedCode, title, amount)
                        onTitleChange("")
                        onAmountChange("")
                    } finally {
                        saving = false
                    }
                }
            }
            .padding(horizontal = 16.dp, vertical = 12.dp),
        fontFamily = PlusJakartaSans,
    )
}

private suspend fun recordTradingDraft(
    repo: BusinessSliceRepository,
    momentId: String,
    draft: TradingEventDraft,
): Result<Unit> = repo.recordOperatingEvent(
    momentId = momentId,
    eventType = draft.eventType,
    title = draft.title,
    amount = draft.amount,
    note = draft.note,
    channelName = draft.channelName,
    counterpartyName = draft.counterpartyName,
    paymentStatus = draft.paymentStatus,
    occurredAt = draft.occurredAt,
    quantity = draft.quantity,
    unit = draft.unit,
    parentEventId = draft.parentEventId,
    revisesEventId = draft.revisesEventId,
    dueAt = draft.dueAt,
    contract = draft.contract,
    lines = draft.lines,
    rejectedQuantity = draft.rejectedQuantity,
    idempotencyKey = draft.idempotencyKey,
    expectedVersion = draft.expectedVersion,
    master = draft.masterKind?.let { kind ->
        OperatingMasterBody(
            kind = kind,
            name = draft.title,
            unit = draft.unit,
            conversionToBase = draft.conversionToBase,
            sellPrice = draft.unitPrice,
            purchasePrice = draft.masterPurchasePrice,
            gstApplicable = draft.masterGstApplicable,
            gstClassification = draft.masterGstClassification,
            gstRate = draft.masterGstRate,
            priceIncludesGst = draft.masterPriceIncludesGst,
            salePriceIncludesGst = draft.masterSalePriceIncludesGst,
            purchasePriceIncludesGst = draft.masterPurchasePriceIncludesGst,
            gstEffectiveFrom = draft.masterGstEffectiveFrom,
            hsn = draft.masterHsn,
            gstRegistration = draft.masterGstRegistration,
            businessState = draft.masterBusinessState,
            billingState = draft.masterBillingState,
            deliveryState = draft.masterDeliveryState,
            gstin = draft.masterGstin,
        )
    },
)

private suspend fun recordDistributionDraft(
    repo: BusinessSliceRepository,
    momentId: String,
    draft: DistributionEventDraft,
): Result<Unit> = repo.recordOperatingEvent(
    momentId = momentId,
    eventType = draft.eventType,
    title = draft.title,
    amount = draft.amount,
    note = draft.note,
    channelName = draft.channelName,
    counterpartyName = draft.counterpartyName,
    paymentStatus = draft.paymentStatus,
    occurredAt = draft.occurredAt,
    quantity = draft.quantity,
    unit = draft.unit,
    parentEventId = draft.parentEventId,
    revisesEventId = draft.revisesEventId,
    dueAt = draft.dueAt,
    contract = draft.contract,
    lines = draft.lines,
    idempotencyKey = draft.idempotencyKey,
    master = draft.masterKind?.let { kind ->
        OperatingMasterBody(
            kind = kind,
            name = draft.title,
            unit = draft.unit,
            conversionToBase = draft.conversionToBase,
            sellPrice = draft.unitPrice,
            purchasePrice = draft.masterPurchasePrice,
            gstApplicable = draft.masterGstApplicable,
            gstClassification = draft.masterGstClassification,
            gstRate = draft.masterGstRate,
            priceIncludesGst = draft.masterPriceIncludesGst,
            salePriceIncludesGst = draft.masterSalePriceIncludesGst,
            purchasePriceIncludesGst = draft.masterPurchasePriceIncludesGst,
            gstEffectiveFrom = draft.masterGstEffectiveFrom,
            hsn = draft.masterHsn,
            gstRegistration = draft.masterGstRegistration,
            businessState = draft.masterBusinessState,
            billingState = draft.masterBillingState,
            deliveryState = draft.masterDeliveryState,
            gstin = draft.masterGstin,
        )
    },
)

