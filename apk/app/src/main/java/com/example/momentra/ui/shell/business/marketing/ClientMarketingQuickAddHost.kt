package com.example.momentra.ui.shell.business.marketing

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.shared.ClientMarketingQuickAddHub
import com.example.momentra.ui.shell.business.shared.HubPalette
import com.example.momentra.ui.shell.business.shared.OperatingBrowserItem
import com.example.momentra.ui.shell.business.shared.OperatingBrowserKind
import com.example.momentra.ui.shell.business.shared.OperatingChromeState
import com.example.momentra.ui.shell.business.shared.OperatingPartsBrowserSheet
import com.example.momentra.ui.shell.business.shared.OperatingQaController
import com.example.momentra.ui.shell.business.shared.OperatingQaCopy
import com.example.momentra.ui.shell.business.shared.OperatingQaOverlay
import com.example.momentra.ui.shell.business.shared.OperatingQaState
import com.example.momentra.ui.shell.business.shared.OperatingQaStates
import com.example.momentra.ui.shell.business.shared.OperatingSheetScrim
import com.example.momentra.ui.shell.business.shared.OwnMarketingQuickAddHub
import kotlinx.coroutines.async
import kotlinx.coroutines.launch

/** What a Marketing hub (Client or Own) opens for a tapped code. */
sealed class ClientHubTarget {
    data class Capture(val mode: String) : ClientHubTarget()
    data class Utility(val code: String) : ClientHubTarget()
    data class Masters(val tab: String) : ClientHubTarget()
    data class Unavailable(val code: String) : ClientHubTarget()

    companion object {
        /**
         * HOLD/TRANSFER(/REPRINT on Client) open real utility sheets before any `mapsTo` fallback.
         * Own never resolves INVOICE / COLLECTION / SALE / REPRINT (v5.1 AT-11) → [Unavailable].
         */
        fun forCode(code: String, variant: MarketingVariant = MarketingVariant.CLIENT): ClientHubTarget {
            val c = code.trim().uppercase()
            if (variant.isOwn && MarketingVariantRules.isClientOnly(c)) return Unavailable(c)
            if (MarketingVariantRules.isUtility(variant, c)) return Utility(c)
            MarketingVariantRules.masterTabForTile(variant, c)?.let { return Masters(it) }
            MarketingVariantRules.captureMode(variant, c)?.let { return Capture(it) }
            return Unavailable(c)
        }
    }
}

/** MKT Client Quick Add host — kept for existing callers; same as [MarketingQuickAddHost] with CLIENT. */
@Composable
fun ClientMarketingQuickAddHost(
    model: OperatingProjectionDto,
    momentId: String,
    palette: HubPalette,
    initialCode: String?,
    repo: BusinessSliceRepository,
    onSaved: () -> Unit,
    momentTitle: String? = null,
) = MarketingQuickAddHost(MarketingVariant.CLIENT, model, momentId, palette, initialCode, repo, onSaved, momentTitle)

/**
 * Marketing Quick Add host for [MarketingVariant.CLIENT] (`CLIENT_CAMPAIGN`) and
 * [MarketingVariant.OWN] (`OWN_BUSINESS_CAMPAIGN`): hub → QA sheet / utility sheet with the
 * shared QA overlays (marketing copy), draft-scoped idempotency, and the top Saved toast
 * (4.2s, "View" → Pulse). A failed save keeps the sheet open on Validation/Permission; an Own
 * 403 `CLIENT_ONLY` lands inline as a Validation banner. Own: no Invoice / Collection / Reprint.
 */
@Composable
fun MarketingQuickAddHost(
    variant: MarketingVariant,
    model: OperatingProjectionDto,
    momentId: String,
    palette: HubPalette,
    initialCode: String?,
    repo: BusinessSliceRepository,
    onSaved: () -> Unit,
    /** Business moment name for the Client hub hero meta line. */
    momentTitle: String? = null,
) {
    val scope = rememberCoroutineScope()
    val qa = remember { OperatingQaController() }
    val flow = remember { ClientMarketingSaveFlow() }
    val theme = remember(variant) { MarketingVariantRules.sheetTheme(variant) }
    var active by remember { mutableStateOf<ClientHubTarget?>(null) }
    var serverErrors by remember { mutableStateOf<Map<String, String>>(emptyMap()) }
    var browsing by remember { mutableStateOf(false) }
    var browsed by remember { mutableStateOf<OperatingBrowserItem?>(null) }
    var retrySubmission by remember { mutableStateOf<MarketingClientSubmission?>(null) }
    var retryKeyState by remember { mutableStateOf<String?>(null) }

    fun scopeKey(t: ClientHubTarget?): String = when (t) {
        is ClientHubTarget.Capture -> ClientMarketingSaveFlow.scope(t.mode, momentId)
        is ClientHubTarget.Utility -> ClientMarketingSaveFlow.scope(t.code, momentId)
        else -> ClientMarketingSaveFlow.scope("NONE", momentId)
    }

    fun close() {
        flow.discard(scopeKey(active))
        active = null
        serverErrors = emptyMap()
        browsing = false
        OperatingChromeState.captureOpen = false
    }

    fun open(code: String) {
        when (val t = ClientHubTarget.forCode(code, variant)) {
            is ClientHubTarget.Masters -> OperatingChromeState.mastersOpen = t.tab
            is ClientHubTarget.Unavailable -> Unit
            else -> {
                qa.reset()
                serverErrors = emptyMap()
                active = t
                OperatingChromeState.captureOpen = true
            }
        }
    }

    LaunchedEffect(initialCode) {
        val code = initialCode?.takeIf { it.isNotBlank() } ?: return@LaunchedEffect
        open(code)
    }

    /** Shared save: Saving card → success closes + Saved toast; failure keeps the draft. */
    fun save(submission: MarketingClientSubmission) {
        val key = scopeKey(active)
        qa.overlay = OperatingQaState.Saving
        qa.backgrounded = false
        val job = scope.async {
            flow.submit(
                submission,
                record = { draft -> recordMarketingClientDraft(repo, momentId, draft) },
                decide = { d -> repo.decideOperatingEvent(momentId, d.eventId, d.decision, d.reason, d.idempotencyKey) },
            )
        }
        scope.launch {
            val result = job.await()
            result.onSuccess {
                val stillOpen = !qa.backgrounded
                qa.reset()
                flow.onSaved(key)
                serverErrors = emptyMap()
                retrySubmission = null
                retryKeyState = null
                if (stillOpen) {
                    active = null
                    OperatingChromeState.captureOpen = false
                }
                onSaved()
                OperatingQaStates.showSaved(MarketingVariantRules.accent(variant))
            }.onFailure { e ->
                val failure = MarketingClientValidation.failure(e)
                if (qa.backgrounded) {
                    qa.reset()
                } else {
                    serverErrors = failure.fieldErrors.ifEmpty { failure.message?.let { mapOf("server" to it) }.orEmpty() }
                    qa.overlay = failure.state
                    // Store submission for potential retry
                    retrySubmission = submission
                    retryKeyState = key
                }
            }
        }
    }

    /** Retry a failed submission. */
    fun retry() {
        val submission = retrySubmission ?: return
        qa.overlay = OperatingQaState.Saving
        qa.backgrounded = false
        val key = retryKeyState ?: return
        val job = scope.async {
            flow.submit(
                submission,
                record = { draft -> recordMarketingClientDraft(repo, momentId, draft) },
                decide = { d -> repo.decideOperatingEvent(momentId, d.eventId, d.decision, d.reason, d.idempotencyKey) },
            )
        }
        scope.launch {
            val result = job.await()
            result.onSuccess {
                val stillOpen = !qa.backgrounded
                qa.reset()
                flow.onSaved(key)
                serverErrors = emptyMap()
                retrySubmission = null
                retryKeyState = null
                if (stillOpen) {
                    active = null
                    OperatingChromeState.captureOpen = false
                }
                onSaved()
                OperatingQaStates.showSaved(MarketingVariantRules.accent(variant))
            }.onFailure { e ->
                val failure = MarketingClientValidation.failure(e)
                if (qa.backgrounded) {
                    qa.reset()
                } else {
                    serverErrors = failure.fieldErrors.ifEmpty { failure.message?.let { mapOf("server" to it) }.orEmpty() }
                    qa.overlay = failure.state
                }
            }
        }
    }

    when (variant) {
        MarketingVariant.CLIENT -> ClientMarketingQuickAddHub(
            projection = model,
            palette = palette,
            onOpenCapture = { code -> open(code) },
            onOpenMasters = { tab -> OperatingChromeState.mastersOpen = tab },
            onOpenUtility = { code -> open(code) },
            momentTitle = momentTitle,
        )
        MarketingVariant.OWN -> OwnMarketingQuickAddHub(
            projection = model,
            palette = palette,
            onOpenCapture = { code -> open(code) },
            // Own hub sends legacy labels (Principals / Catalogue / Channels / People) → Own tabs.
            onOpenMasters = { label ->
                OperatingChromeState.mastersOpen = MarketingVariantRules.masterTabForTile(variant, label) ?: label
            },
            onChromeOnly = { code -> open(code) },
        )
    }

    val target = active ?: return
    OperatingSheetScrim(
        onDismiss = { qa.requestDismiss { close() } },
        accent = theme.accent,
        surface = theme.canvas,
        border = theme.border,
        expandFully = true,
    ) {
        Box(Modifier.fillMaxWidth()) {
            Column(Modifier.fillMaxWidth()) {
                when (target) {
                    is ClientHubTarget.Capture -> MarketingClientCaptureSheet(
                        mode = target.mode,
                        model = model,
                        theme = theme,
                        serverErrors = serverErrors,
                        onDirtyChange = { qa.dirty = it },
                        onValidationFailed = { qa.overlay = OperatingQaState.Validation },
                        onSave = { values -> save(MarketingClientDrafts.build(values, flow.keyFor(scopeKey(target)))) },
                        onClose = { qa.requestDismiss { close() } },
                        onOpenMasters = { tab -> OperatingChromeState.mastersOpen = tab },
                        onBrowseServices = { if (!variant.isOwn) browsing = true },
                        browsedService = browsed,
                        onBrowsedServiceConsumed = { browsed = null },
                        variant = variant,
                    )
                    is ClientHubTarget.Utility -> when (target.code) {
                        MarketingClientUtilities.HOLD -> MarketingClientHoldSheet(
                            model = model,
                            theme = theme,
                            serverErrors = serverErrors,
                            idempotencyKey = flow.keyFor(scopeKey(target)),
                            onDirtyChange = { qa.dirty = it },
                            onSubmit = { draft -> save(MarketingClientSubmission.Record(listOf(draft))) },
                            onClose = { qa.requestDismiss { close() } },
                            variant = variant,
                        )
                        MarketingClientUtilities.TRANSFER -> MarketingClientTransferSheet(
                            model = model,
                            theme = theme,
                            serverErrors = serverErrors,
                            idempotencyKey = flow.keyFor(scopeKey(target)),
                            onDirtyChange = { qa.dirty = it },
                            onSubmit = { draft -> save(MarketingClientSubmission.Record(listOf(draft))) },
                            onClose = { qa.requestDismiss { close() } },
                            variant = variant,
                        )
                        MarketingClientUtilities.REPRINT -> if (!variant.isOwn) MarketingClientReprintSheet(
                            model = model,
                            momentId = momentId,
                            theme = theme,
                            onClose = { close() },
                            repo = repo,
                        )
                        else -> Unit
                    }
                    else -> Unit
                }
            }
            qa.overlay?.let { state ->
                OperatingQaOverlay(
                    state = state,
                    onSecondary = { qa.onSecondary() },
                    onPrimary = { qa.onPrimary { close() } },
                    modifier = Modifier.matchParentSize(),
                    copyFor = OperatingQaCopy::marketing,
                    onRetry = if (retrySubmission != null) {
                        { retry() }
                    } else null,
                )
            }
        }
    }

    if (browsing && !variant.isOwn) {
        OperatingSheetScrim(onDismiss = { browsing = false }, accent = theme.accent, surface = theme.surface, border = theme.border) {
            OperatingPartsBrowserSheet(
                model = model,
                kind = OperatingBrowserKind.Services,
                theme = theme,
                contextLabel = MarketingClientQuickAddCopy.SERVICE_FIND,
                onAdd = { item ->
                    browsed = item
                    browsing = false
                },
                onCreateNew = {
                    browsing = false
                    OperatingChromeState.mastersOpen = MarketingMasterCopy.TAB_SERVICES
                },
                onDismiss = { browsing = false },
            )
        }
    }
}
