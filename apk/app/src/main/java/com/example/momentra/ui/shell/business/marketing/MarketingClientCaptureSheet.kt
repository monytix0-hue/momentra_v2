package com.example.momentra.ui.shell.business.marketing

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.ui.shell.business.shared.OperatingBrowserItem
import com.example.momentra.ui.shell.business.shared.OperatingLovKind
import com.example.momentra.ui.shell.business.shared.OperatingLovOption
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.shell.business.shared.buildMarketingClientLovOptions
import com.example.momentra.ui.theme.PlusJakartaSans
import java.math.BigDecimal
import java.time.LocalDate

/** Opening values for a QA sheet — dates default to today, revision reads the live plan. */
object MarketingClientFormDefaults {
    fun initial(mode: String, model: OperatingProjectionDto?, today: LocalDate = LocalDate.now(), suppliedDate: String? = null): MarketingClientFormValues {
        val d = today.toString()
        val channel = model?.life?.channels?.firstOrNull().orEmpty()
        val base = MarketingClientFormValues(mode = mode, channel = channel)
        return when (mode) {
            MarketingClientModes.ACTIVITY -> base.copy(plannedStart = d)
            MarketingClientModes.PROGRESS -> base.copy(occurredOn = d)
            MarketingClientModes.SPEND -> base.copy(occurredOn = d)
            MarketingClientModes.PAYMENT, MarketingClientModes.COLLECTION -> base.copy(occurredOn = d, conflictingDate = suppliedDate)
            MarketingClientModes.INVOICE -> base.copy(invoiceDate = d, client = model?.partyName.orEmpty())
            MarketingClientModes.REVISION -> base.copy(
                effectiveFrom = d,
                currentValue = model?.budget?.amount?.takeIf { model.budget?.configured == true },
                conflictingDate = suppliedDate,
            )
            MarketingClientModes.RESULT -> base.copy(asOf = d, periodEnd = d, periodStart = today.withDayOfMonth(1).toString())
            else -> base
        }
    }

    /** Current value shown on the v1 → v2 diff for a revision kind. */
    fun currentFor(kind: String, model: OperatingProjectionDto?): String? = when (kind.uppercase()) {
        "TARGET" -> model?.target?.value?.takeIf { model.target?.configured == true }
        "BUDGET", "MONTHLY_PLAN" -> model?.budget?.amount?.takeIf { model.budget?.configured == true }
        else -> null
    }

    /** Pulse Edit → prefill capture; keeps stable row id on [MarketingClientFormValues.revisesEventId]. */
    fun fromActivity(row: OperatingActivityDto, model: OperatingProjectionDto?): MarketingClientFormValues {
        val mode = MarketingClientModes.forCode(row.eventType) ?: MarketingClientModes.ACTIVITY
        val openActs = model?.openActivities?.ifEmpty { null } ?: model?.activity.orEmpty()
        val parent = row.parentEventId?.let { id -> openActs.find { it.id == id } }
        val day = row.occurredAt.take(10).ifBlank { LocalDate.now().toString() }
        var v = initial(mode, model).copy(
            mode = mode,
            title = row.title,
            note = row.note.orEmpty(),
            channel = row.channelName.orEmpty(),
            revisesEventId = row.id.takeIf { it.isNotBlank() },
            expectedVersion = row.version,
        )
        return when (mode) {
            MarketingClientModes.ACTIVITY -> v.copy(
                parentEventId = row.parentEventId,
                parentLabel = parent?.title.orEmpty(),
                dependsOn = parent?.title.orEmpty(),
                plannedStart = day,
                ownerName = row.ownerName.orEmpty(),
                lifecycleStage = row.lifecycleStage?.takeIf { it.isNotBlank() }?.let { MarketingTaxonomy.stageLabel(it) }
                    ?: v.lifecycleStage,
                activityScope = when {
                    !row.activityScope.isNullOrBlank() &&
                        MarketingTaxonomy.scopeCode(row.activityScope) == "CHANNEL" -> "Channel"
                    !row.channelName.isNullOrBlank() -> "Channel"
                    else -> "Campaign"
                },
                channelFamily = row.channelFamily?.takeIf { it.isNotBlank() }?.let { MarketingTaxonomy.familyLabel(it) }
                    ?: v.channelFamily,
                activityType = row.activityType?.takeIf { it.isNotBlank() }?.lowercase()?.replaceFirstChar { c -> c.titlecase() }
                    ?: v.activityType,
                suggestionName = row.title,
            )
            MarketingClientModes.PROGRESS -> {
                // Progress parent is the ACTIVITY being progressed — never the dependency chain.
                if (row.eventType.equals("ACTIVITY", true)) {
                    v.copy(
                        parentEventId = row.id,
                        parentLabel = row.title,
                        priorPercent = row.quantity,
                        occurredOn = day,
                        percentComplete = row.quantity.orEmpty(),
                    )
                } else {
                    v.copy(
                        parentEventId = row.parentEventId,
                        parentLabel = parent?.title.orEmpty(),
                        priorPercent = parent?.quantity,
                        occurredOn = day,
                        percentComplete = row.quantity.orEmpty(),
                    )
                }
            }
            MarketingClientModes.SPEND, MarketingClientModes.PAYMENT, MarketingClientModes.COLLECTION -> v.copy(
                parentEventId = row.parentEventId,
                parentLabel = parent?.title.orEmpty(),
                amount = row.amount.orEmpty(),
                occurredOn = day,
                vendor = row.counterpartyName.orEmpty(),
            )
            MarketingClientModes.RESULT -> {
                val metric = MarketingClientQuickAddCopy.RESULT_METRICS
                    .firstOrNull { it.second.equals(row.unit, ignoreCase = true) || row.title.contains(it.first, ignoreCase = true) }
                    ?.second
                    ?: "LEADS"
                v.copy(
                    parentEventId = row.parentEventId,
                    parentLabel = parent?.title.orEmpty(),
                    asOf = day,
                    periodEnd = day,
                    metricRows = listOf(MarketingMetricRow(metricCode = metric, value = row.quantity.orEmpty())),
                )
            }
            MarketingClientModes.UPDATE -> v.copy(
                parentEventId = row.parentEventId,
                parentLabel = parent?.title.orEmpty(),
                updateLabel = row.subtitle?.ifBlank { null } ?: v.updateLabel,
            )
            else -> v.copy(
                parentEventId = row.parentEventId,
                parentLabel = parent?.title.orEmpty(),
            )
        }
    }
}

/**
 * QA-01…QA-10 capture for MKT Client (CLIENT_CAMPAIGN). Owns form state only — the host
 * validates/posts via [onSave] and passes server `fieldErrors` back through [serverErrors].
 */
@Composable
fun MarketingClientCaptureSheet(
    mode: String,
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
    serverErrors: Map<String, String>,
    onDirtyChange: (Boolean) -> Unit,
    onValidationFailed: (Map<String, String>) -> Unit,
    onSave: (MarketingClientFormValues) -> Unit,
    onClose: () -> Unit,
    onOpenMasters: (String) -> Unit,
    onBrowseServices: () -> Unit,
    browsedService: OperatingBrowserItem? = null,
    onBrowsedServiceConsumed: () -> Unit = {},
    suppliedDate: String? = null,
    /** Pulse Edit seed — stable row id flows to PATCH as `revisesEventId`. */
    seedActivity: OperatingActivityDto? = null,
    /** CLIENT (default, unchanged) or OWN (`OWN_BUSINESS_CAMPAIGN` QA-01…04 / 07…10, magenta theme). */
    variant: MarketingVariant = MarketingVariant.CLIENT,
) {
    // Own never opens QA-05 Invoice / QA-06 Collection (v5.1 AT-11) — the host filters them; this is a guard.
    if (variant.isOwn && MarketingVariantRules.isClientOnly(mode)) {
        Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            MkSheetHeader(title = MarketingClientQuickAddCopy.title(mode), context = MarketingOwnQuickAddCopy.OWN_PREFIX, theme = theme, onClose = onClose)
            MkInfoCard("Client only", MarketingVariantRules.OWN_CLIENT_ONLY_MESSAGE, theme, MkUi.Danger)
        }
        return
    }
    val initial = remember(mode, seedActivity?.id) {
        seedActivity?.let { MarketingClientFormDefaults.fromActivity(it, model) }
            ?: MarketingClientFormDefaults.initial(mode, model, suppliedDate = suppliedDate)
    }
    var v by remember(mode, seedActivity?.id) { mutableStateOf(initial) }
    var localErrors by remember(mode) { mutableStateOf<Map<String, String>>(emptyMap()) }
    var server by remember(serverErrors) { mutableStateOf(serverErrors) }
    var moreOpen by remember(mode) { mutableStateOf(false) }

    fun update(next: MarketingClientFormValues) {
        v = next
        if (localErrors.isNotEmpty()) {
            val live = MarketingClientValidation.validate(next, variant)
            localErrors = localErrors.keys.filter { it in live }.associateWith { live.getValue(it) }
        }
        if (server.isNotEmpty()) server = emptyMap()
    }

    LaunchedEffect(v) { onDirtyChange(v != initial) }
    LaunchedEffect(browsedService) {
        val item = browsedService ?: return@LaunchedEffect
        v = v.copy(
            invoiceLines = v.invoiceLines + MarketingInvoiceLine(
                name = item.name,
                amount = item.unitPrice.orEmpty(),
                masterId = item.id.takeIf { it.isNotBlank() && !it.startsWith("event:") },
                sac = item.code,
            ),
        )
        onBrowsedServiceConsumed()
    }

    val errors: Map<String, String> = buildMap {
        putAll(localErrors)
        server.forEach { (k, msg) -> put(MarketingClientValidation.rowFor(mode, k), msg) }
    }
    fun err(key: String) = errors[key]
    fun lov(kind: String) = buildMarketingClientLovOptions(kind, model)
    val catalogKey = MarketingClientQuickAddCopy.catalogMode(mode, mode)
    val brand = model.partyName ?: model.title

    val openPayables = remember(model) { lov(OperatingLovKind.OPEN_PAYABLES) }
    val openInvoices = remember(model) { lov(OperatingLovKind.OPEN_INVOICES) }
    val emptyAllocation = (mode == MarketingClientModes.PAYMENT && openPayables.isEmpty()) ||
        (mode == MarketingClientModes.COLLECTION && openInvoices.isEmpty())

    val ownContext: String? = if (!variant.isOwn) null else when {
        mode == MarketingClientModes.PAYMENT && openPayables.isEmpty() -> MarketingOwnQuickAddCopy.PAYMENT_EMPTY
        mode == MarketingClientModes.PAYMENT -> {
            val ap = openPayables.sumOf { it.detailAmount?.toBigDecimalOrNull() ?: BigDecimal.ZERO }
            "${MarketingOwnQuickAddCopy.OWN_PREFIX} · Approved open payable ${MarketingClientDrafts.formatInr(ap)}"
        }
        mode == MarketingClientModes.SPEND && model.budget?.configured == true -> {
            val amt = model.budget?.amount?.toBigDecimalOrNull()
            val spent = model.budget?.spent?.toBigDecimalOrNull()
            val used = if (amt != null && spent != null && amt.signum() > 0) {
                " · used ${spent.multiply(BigDecimal(100)).divide(amt, 2, java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()}%"
            } else ""
            "${MarketingOwnQuickAddCopy.OWN_PREFIX} · Budget ${MarketingClientDrafts.formatInr(model.budget?.amount)}$used"
        }
        mode == MarketingClientModes.RESULT -> "${MarketingOwnQuickAddCopy.OWN_PREFIX} · Record a measured outcome"
        else -> MarketingOwnQuickAddCopy.context(catalogKey, model.title)
    }
    val context = when {
        ownContext != null -> ownContext
        mode == MarketingClientModes.PAYMENT && openPayables.isEmpty() -> MarketingClientQuickAddCopy.PAYMENT_EMPTY
        mode == MarketingClientModes.COLLECTION && openInvoices.isEmpty() -> MarketingClientQuickAddCopy.COLLECTION_EMPTY
        mode == MarketingClientModes.SPEND && model.budget?.configured == true -> {
            val amt = model.budget?.amount?.toBigDecimalOrNull()
            val spent = model.budget?.spent?.toBigDecimalOrNull()
            val used = if (amt != null && spent != null && amt.signum() > 0) {
                " · used ${spent.multiply(BigDecimal(100)).divide(amt, 1, java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()}%"
            } else ""
            "${brand ?: "Campaign"} · Budget ${MarketingClientDrafts.formatInr(model.budget?.amount)}$used"
        }
        mode == MarketingClientModes.PAYMENT -> "Settle an open payable · AP ${MarketingClientDrafts.formatInr(openPayables.sumOf { it.detailAmount?.toBigDecimalOrNull() ?: BigDecimal.ZERO })}"
        mode == MarketingClientModes.COLLECTION -> "Against an open invoice · AR ${MarketingClientDrafts.formatInr(openInvoices.sumOf { it.detailAmount?.toBigDecimalOrNull() ?: BigDecimal.ZERO })}"
        mode == MarketingClientModes.APPROVAL -> {
            val n = lov(OperatingLovKind.APPROVAL_ITEM).size
            "Pending · $n item${if (n == 1) "" else "s"}"
        }
        else -> MarketingClientQuickAddCopy.context(catalogKey, brand)
    }

    Column(
        Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        MkSheetHeader(
            title = MarketingVariantRules.title(variant, catalogKey),
            context = context,
            theme = theme,
            onClose = onClose,
            chip = if (mode == MarketingClientModes.INVOICE || mode == MarketingClientModes.COLLECTION) MarketingClientQuickAddCopy.CLIENT_ONLY_CHIP else null,
        )
        // Server errors that name no visible row (e.g. hold) surface as a banner.
        val known = setOf(
            "title", "amount", "parentEventId", "vendor", "client", "dueDate", "invoiceDate", "invoiceNumber",
            "occurredOn", "budgetCategory", "activityType", "percentComplete", "evidenceUrl", "activityStatus",
            "tdsAmount", "revisionKind", "reason", "effectiveFrom", "channel", "channelMoves", "delegateTo",
            "severity", "metricRows", "period", "asOf", "attributionModel", "dateConflict", "paymentStatus",
        )
        errors.filterKeys { it !in known }.values.firstOrNull()?.let { MkInfoCard("Can't save yet", it, theme, MkUi.Danger) }

        when (mode) {
            MarketingClientModes.ACTIVITY -> ActivityFields(v, theme, ::err, ::lov) { update(it) }
            MarketingClientModes.PROGRESS -> ProgressFields(v, model, theme, ::err, ::lov) { update(it) }
            MarketingClientModes.SPEND -> SpendFields(v, model, theme, ::err, ::lov, onOpenMasters, variant) { update(it) }
            MarketingClientModes.PAYMENT -> {
                if (variant.isOwn && openPayables.isEmpty()) {
                    // MKT-OWN-QA-04 empty state (`57:15992`): nothing to settle, CTA disabled below.
                    MkInfoCard(MarketingOwnQuickAddCopy.PAYMENT_EMPTY_TITLE, MarketingOwnQuickAddCopy.PAYMENT_EMPTY_BODY, theme)
                }
                SettleFields(v, model, theme, ::err, openPayables, receivable = false) { update(it) }
            }
            MarketingClientModes.COLLECTION -> SettleFields(v, model, theme, ::err, openInvoices, receivable = true) { update(it) }
            MarketingClientModes.INVOICE -> InvoiceFields(v, theme, ::err, ::lov, onOpenMasters, onBrowseServices) { update(it) }
            MarketingClientModes.REVISION -> RevisionFields(v, model, theme, ::err, ::lov) { update(it) }
            MarketingClientModes.APPROVAL -> ApprovalFields(v, theme, ::err, ::lov) { update(it) }
            MarketingClientModes.UPDATE -> UpdateFields(v, theme, ::err, ::lov) { update(it) }
            MarketingClientModes.RESULT -> {
                if (variant.isOwn) OwnResultSnapshot(model, theme)
                ResultFields(v, theme, ::err, ::lov) { update(it) }
            }
        }

        MarketingClientValidation.dateConflict(v)?.let { conflict ->
            MkConflictCard(conflict, theme) { update(v.copy(conflictConfirmed = true)) }
        }

        MkLink(if (moreOpen) "Hide details" else MarketingVariantRules.moreDetails(variant), theme) { moreOpen = !moreOpen }
        if (moreOpen) {
            MkField("Notes", v.note, "Add context for the team", theme) { update(v.copy(note = it)) }
        }
        MkWhy(MarketingVariantRules.why(variant, catalogKey), theme)

        val cta = when {
            emptyAllocation -> MarketingClientQuickAddCopy.NOTHING_TO_ALLOCATE
            mode == MarketingClientModes.UPDATE -> MarketingClientQuickAddCopy.updateCta(v.updateLabel)
            mode == MarketingClientModes.REVISION -> MarketingVariantRules.cta(variant, "BUDGET", v.currentVersion + 1)
            mode == MarketingClientModes.APPROVAL -> MarketingClientQuickAddCopy.decisionCta(
                MarketingClientQuickAddCopy.DECISION_ACTIONS.firstOrNull { it.second == v.decisionAction }?.first.orEmpty(),
            )
            else -> MarketingVariantRules.cta(variant, catalogKey)
        }
        MkCta(cta, theme, enabled = !emptyAllocation, sticky = MarketingVariantRules.stickyMeta(variant)) {
            val found = MarketingClientValidation.validate(v, variant)
            if (found.isNotEmpty()) {
                localErrors = found
                onValidationFailed(found)
            } else {
                onSave(v)
            }
        }
        Spacer(Modifier.height(12.dp))
    }
}

private fun options(labels: List<String>, kind: String = "PRESET") = labels.map { OperatingLovOption(id = it, name = it, kind = kind) }

@Composable
private fun DateField(label: String, value: String, theme: OperatingSheetTheme, error: String?, onValue: (String) -> Unit) {
    MkField(label, value, "YYYY-MM-DD", theme, error = error) { onValue(it.trim()) }
}

@Composable
private fun ActivityFields(
    v: MarketingClientFormValues,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    lov: (String) -> List<OperatingLovOption>,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    fun refreshSuggestion(next: MarketingClientFormValues): MarketingClientFormValues {
        val hit = MarketingTaxonomy.suggestion(
            next.lifecycleStage,
            next.activityScope,
            next.channelFamily.ifBlank { null },
        )
        val names = MarketingTaxonomy.suggestionNames(
            next.lifecycleStage,
            next.activityScope,
            next.channelFamily.ifBlank { null },
        )
        val title = if (next.title.isBlank() || names.contains(next.title)) hit.first else next.title
        return next.copy(suggestionName = hit.first, title = title, activityType = hit.second)
    }

    MkSection(MarketingClientQuickAddCopy.ACTIVITY_STAGE_HEADER, theme)
    MkLabel("Lifecycle stage (M)", theme, err("lifecycleStage") != null)
    MkChips(MarketingTaxonomy.LIFECYCLE_STAGES, v.lifecycleStage, theme) {
        onChange(refreshSuggestion(v.copy(lifecycleStage = it)))
    }
    MkError(err("lifecycleStage"))

    MkSection(MarketingClientQuickAddCopy.ACTIVITY_SCOPE_HEADER, theme)
    MkLabel("Scope (M)", theme, err("activityScope") != null)
    MkChips(MarketingTaxonomy.ACTIVITY_SCOPES, v.activityScope, theme) {
        val scoped = if (MarketingTaxonomy.scopeCode(it) == "CAMPAIGN") {
            v.copy(activityScope = it, channel = "", channelFamily = "")
        } else {
            v.copy(activityScope = it)
        }
        onChange(refreshSuggestion(scoped))
    }
    MkError(err("activityScope"))

    if (MarketingTaxonomy.scopeCode(v.activityScope) == "CHANNEL") {
        MkSection(MarketingClientQuickAddCopy.ACTIVITY_FAMILY_HEADER, theme)
        MkLabel("Channel family (M)", theme, err("channelFamily") != null)
        MkChips(MarketingTaxonomy.CHANNEL_FAMILIES, v.channelFamily, theme) {
            onChange(refreshSuggestion(v.copy(channelFamily = it)))
        }
        MkError(err("channelFamily"))
        MkSelect(
            "Channel (M · configured)",
            v.channel,
            "Pick a configured channel",
            lov(OperatingLovKind.CHANNEL),
            theme,
            err("channel"),
        ) { onChange(v.copy(channel = it.name)) }
    }

    MkSection(MarketingClientQuickAddCopy.ACTIVITY_DETAILS_HEADER, theme)
    val suggestions = MarketingTaxonomy.suggestionNames(
        v.lifecycleStage,
        v.activityScope,
        v.channelFamily.ifBlank { null },
    )
    val selectedSuggestion = v.suggestionName.ifBlank { suggestions.first() }
    MkLabel("Suggested work", theme, false)
    MkChips(suggestions, selectedSuggestion, theme) { name ->
        if (name == "Custom") {
            onChange(v.copy(suggestionName = name))
        } else {
            val hit = MarketingTaxonomy.suggestion(
                v.lifecycleStage,
                v.activityScope,
                v.channelFamily.ifBlank { null },
            )
            onChange(v.copy(suggestionName = name, title = hit.first, activityType = hit.second))
        }
    }
    MkField("Activity name", v.title, "Paid social burst · W4", theme, err("title")) { onChange(v.copy(title = it)) }
    MkLabel("Operational action (M)", theme, err("activityType") != null)
    MkChips(MarketingTaxonomy.OPERATIONAL_ACTIONS, v.activityType, theme) { onChange(v.copy(activityType = it)) }
    MkError(err("activityType"))
    MkRow {
        MkField("Milestone (O)", v.milestone, "Creative lock", theme, modifier = Modifier.weight(1f)) { onChange(v.copy(milestone = it)) }
        Column(Modifier.weight(1f)) { DateField("Due date (M)", v.dueDate, theme, err("dueDate")) { onChange(v.copy(dueDate = it)) } }
    }
    MkSection(MarketingClientQuickAddCopy.ACTIVITY_OWNERSHIP_HEADER, theme)
    MkSelect("Owner (C · assigned work)", v.ownerName, "Pick a team member", lov(OperatingLovKind.TEAM_MEMBER), theme) { onChange(v.copy(ownerName = it.name)) }
    DateField("Planned start (O)", v.plannedStart, theme, null) { onChange(v.copy(plannedStart = it)) }
    MkSelect(
        "Dependency / blocked by (O)",
        v.dependsOn,
        "None",
        lov(OperatingLovKind.OPEN_ACTIVITIES),
        theme,
        emptyText = "No eligible open activity in this campaign yet — add one first.",
    ) {
        onChange(v.copy(dependsOn = it.name, parentEventId = it.id, parentLabel = it.name))
    }
    MkField("Creative version (C · approval required)", v.creativeVersion, "v1", theme) { onChange(v.copy(creativeVersion = it, proofRequired = it.isNotBlank())) }
}

@Composable
private fun ProgressFields(
    v: MarketingClientFormValues,
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    lov: (String) -> List<OperatingLovOption>,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    MkChips(MarketingClientQuickAddCopy.PROGRESS_MODES, if (v.reportingMode == "CUMULATIVE") "Cumulative" else "Incremental", theme) {
        onChange(v.copy(reportingMode = it.uppercase()))
    }
    MkSelect("Activity (M)", v.parentLabel, "Pick an open activity in this Moment", lov(OperatingLovKind.OPEN_ACTIVITIES), theme, err("parentEventId"), emptyText = "No eligible open activity in this campaign yet — add one first.") {
        val act = model.activity.find { a -> a.id == it.id }
        onChange(v.copy(parentEventId = it.id, parentLabel = it.name, priorPercent = act?.quantity))
    }
    MkChips(MarketingClientQuickAddCopy.PROGRESS_STATUSES, v.activityStatus, theme) { onChange(v.copy(activityStatus = it)) }
    MkError(err("activityStatus"))
    val after = MarketingClientDrafts.progressAfter(v.reportingMode, v.priorPercent, v.percentComplete)
    val prior = v.priorPercent ?: "0"
    MkField(
        "Percent complete (O)",
        v.percentComplete,
        if (v.reportingMode == "CUMULATIVE") "72" else "+8",
        theme,
        err("percentComplete"),
        numeric = true,
        helper = if (v.reportingMode == "CUMULATIVE") "Cumulative is the new total · never exceeds 100%"
        else "Incremental adds to $prior% → ${after?.stripTrailingZeros()?.toPlainString() ?: prior}% · never exceeds 100%",
    ) { onChange(v.copy(percentComplete = it)) }
    after?.let { MkInfoCard(null, "After update · ${it.stripTrailingZeros().toPlainString()}%", theme) }
    MkSection("Add context", theme)
    MkField(
        "Proof / publishing link (C · proof required)",
        v.evidenceUrl,
        MarketingClientQuickAddCopy.PROGRESS_PROOF_HINT,
        theme,
        err("evidenceUrl"),
    ) { onChange(v.copy(evidenceUrl = it)) }
    DateField("Updated on (M)", v.occurredOn, theme, err("occurredOn")) { onChange(v.copy(occurredOn = it)) }
}

@Composable
private fun SpendFields(
    v: MarketingClientFormValues,
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    lov: (String) -> List<OperatingLovOption>,
    onOpenMasters: (String) -> Unit,
    variant: MarketingVariant,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    val own = variant.isOwn
    val activitySelect: @Composable () -> Unit = {
        MkSelect(
            if (own) MarketingOwnQuickAddCopy.SPEND_ACTIVITY_LABEL else "Activity (M)",
            v.parentLabel, "Pick an activity", lov(OperatingLovKind.OPEN_ACTIVITIES), theme, err("parentEventId"),
        ) {
            val act = model.activity.find { a -> a.id == it.id }
            onChange(
                v.copy(
                    parentEventId = it.id,
                    parentLabel = it.name,
                    channel = v.channel.ifBlank { act?.channelName.orEmpty() },
                ),
            )
        }
    }
    // Client: Activity first (mandatory). Own (`5:39127`): amount → category → vendor → activity (optional).
    if (!own) activitySelect()
    MkField(
        "Spend amount (M)", v.amount, "42,000", theme, err("amount"), numeric = true, prefix = "INR",
        helper = if (own) MarketingOwnQuickAddCopy.SPEND_AMOUNT_HELPER else "Spend ≠ payment · incurred, counts toward budget use",
    ) {
        onChange(v.copy(amount = it))
    }
    MkLabel("Payment state (M)", theme, err("paymentStatus") != null)
    MkChips(MarketingClientQuickAddCopy.SPEND_STATUSES, v.spendStatus, theme) { label ->
        val next = when (label) {
            "Paid" -> v.copy(spendStatus = label, paidAmount = v.amount)
            "Unpaid" -> v.copy(spendStatus = label, paidAmount = "")
            else -> v.copy(spendStatus = label)
        }
        onChange(next)
    }
    MkError(err("paymentStatus"))
    if (v.spendStatus == "Part paid") {
        MkField("Paid amount (₹)", v.paidAmount, "Amount paid now", theme, err("receivedAmount"), numeric = true, prefix = "INR") {
            onChange(v.copy(paidAmount = it))
        }
    } else if (v.spendStatus == "Paid") {
        val paid = v.amount.ifBlank { "0" }
        MkInfoCard(null, "Paid · ${MarketingClientDrafts.formatInr(paid)} (full spend total)", theme)
    }
    val total = v.amount.toBigDecimalOrNull()
    val paidNow = when (v.spendStatus) {
        "Paid" -> total
        "Part paid" -> v.paidAmount.toBigDecimalOrNull()
        else -> BigDecimal.ZERO
    }
    if (total != null && paidNow != null && v.spendStatus != "Unpaid") {
        val remaining = total - paidNow
        MkInfoCard(
            "Spend · ${MarketingClientDrafts.formatInr(v.amount)}",
            "Paid ${MarketingClientDrafts.formatInr(paidNow.toPlainString())} · Remaining ${MarketingClientDrafts.formatInr(remaining.max(BigDecimal.ZERO).toPlainString())}",
            theme,
        )
    }
    MkLabel("Spend category (M)", theme, err("budgetCategory") != null)
    MkChips(MarketingClientQuickAddCopy.SPEND_CATEGORIES, v.spendCategory, theme) { onChange(v.copy(spendCategory = it)) }
    MkError(err("budgetCategory"))
    val vendorTab = if (own) MarketingMasterCopy.OWN_TAB_VENDORS else MarketingMasterCopy.TAB_CLIENTS_VENDORS
    val vendorCreate = if (own) MarketingOwnQuickAddCopy.VENDOR_CREATE else MarketingClientQuickAddCopy.VENDOR_CREATE
    val vendorLabel = when {
        !own -> "Vendor (M)"
        MarketingVariantRules.spendNeedsVendor(variant, v.spendCategory) -> MarketingOwnQuickAddCopy.SPEND_VENDOR_LABEL
        else -> MarketingOwnQuickAddCopy.SPEND_VENDOR_OPTIONAL_LABEL
    }
    MkSelect(
        vendorLabel, v.vendor, "Pick a saved vendor", lov(OperatingLovKind.VENDOR), theme, err("vendor"),
        helper = MarketingClientQuickAddCopy.VENDOR_SAVED_ONLY,
        footerAction = vendorCreate to { onOpenMasters(vendorTab) },
    ) { onChange(v.copy(vendor = it.name)) }
    MkLink(vendorCreate, theme) { onOpenMasters(vendorTab) }
    if (own) activitySelect()
    if (v.spendStatus == "Paid") {
        DateField("Spend date (M)", v.occurredOn, theme, err("occurredOn")) { onChange(v.copy(occurredOn = it)) }
    } else {
        MkRow {
            Column(Modifier.weight(1f)) { DateField("Spend date (M)", v.occurredOn, theme, err("occurredOn")) { onChange(v.copy(occurredOn = it)) } }
            Column(Modifier.weight(1f)) { DateField("Due date (C · payable)", v.dueDate, theme, err("dueDate")) { onChange(v.copy(dueDate = it)) } }
        }
    }
    MkSelect(
        if (own) MarketingOwnQuickAddCopy.SPEND_CHANNEL_LABEL else "Channel (C)",
        v.channel, "Pick a channel", lov(OperatingLovKind.CHANNEL), theme, err("channel"),
    ) { onChange(v.copy(channel = it.name)) }
}

/** Own QA-10: read-only orders snapshot + observational attributed-sales note (`5:39474`). */
@Composable
private fun OwnResultSnapshot(model: OperatingProjectionDto, theme: OperatingSheetTheme) {
    val target = model.target
    val orders = if (target?.metric.equals("ORDERS", true) && target?.configured == true) {
        "${target?.progress ?: "0"} of ${target?.value ?: "0"} orders"
    } else {
        "Not measured yet"
    }
    MkInfoCard(MarketingOwnQuickAddCopy.RESULT_ORDERS_SNAPSHOT, "$orders\n${MarketingOwnQuickAddCopy.RESULT_ATTRIBUTED_NOTE}", theme)
}

@Composable
private fun SettleFields(
    v: MarketingClientFormValues,
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    open: List<OperatingLovOption>,
    receivable: Boolean,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    MkSelect(
        if (receivable) "Open invoice (M)" else "Open payable (M)",
        v.parentLabel,
        if (receivable) "Pick an open invoice" else "Pick an open payable",
        open,
        theme,
        err("parentEventId"),
        emptyText = if (receivable) MarketingClientQuickAddCopy.COLLECTION_EMPTY else MarketingClientQuickAddCopy.PAYMENT_EMPTY,
    ) { opt ->
        val row = model.paymentReadiness.firstOrNull { it.id == opt.id }
        val remaining = opt.detailAmount
        val openBd = remaining?.toBigDecimalOrNull()
        val currentBd = v.amount.toBigDecimalOrNull()
        // Full always takes remaining. Partial proposes remaining when blank/over-balance (MKT-06).
        val prefill = when {
            v.settleMode == "Full" -> remaining.orEmpty()
            currentBd == null || currentBd <= BigDecimal.ZERO -> remaining.orEmpty()
            openBd != null && currentBd > openBd -> remaining.orEmpty()
            else -> v.amount
        }
        onChange(
            v.copy(
                parentEventId = opt.id,
                parentLabel = opt.name,
                parentOpenAmount = remaining,
                parentInvoiceTotal = row?.total,
                amount = prefill,
                parentCounterparty = row?.counterpartyName,
            ),
        )
    }
    if (receivable && v.parentEventId != null) {
        val total = v.parentInvoiceTotal ?: v.parentOpenAmount
        val outstanding = v.parentOpenAmount
        val received = if (total != null && outstanding != null) {
            val t = total.toBigDecimalOrNull()
            val o = outstanding.toBigDecimalOrNull()
            if (t != null && o != null) (t - o).max(BigDecimal.ZERO) else null
        } else null
        val lines = listOfNotNull(
            total?.let { "Invoice total · ${MarketingClientDrafts.formatInr(it)}" },
            received?.let { "Received to date · ${MarketingClientDrafts.formatInr(it.toPlainString())}" },
            outstanding?.let { "Outstanding · ${MarketingClientDrafts.formatInr(it)}" },
        )
        if (lines.isNotEmpty()) MkInfoCard("Invoice balance", lines.joinToString("\n"), theme)
    }
    if (!receivable) {
        MkChips(MarketingClientQuickAddCopy.SETTLE_MODES, v.settleMode, theme) { label ->
            val next = v.copy(settleMode = label)
            onChange(
                if (label == "Full") next.copy(amount = v.parentOpenAmount.orEmpty()) else next,
            )
        }
    } else {
        MkChips(MarketingClientQuickAddCopy.SETTLE_MODES, v.settleMode, theme) { label ->
            val next = v.copy(settleMode = label)
            onChange(
                if (label == "Full") next.copy(amount = v.parentOpenAmount.orEmpty()) else next,
            )
        }
    }
    val openLabel = v.parentOpenAmount?.let { MarketingClientDrafts.formatInr(it) }
    MkField(
        if (receivable) "Collected amount (M)" else "Payment amount (M)",
        v.amount,
        "30,000",
        theme,
        err("amount"),
        numeric = true,
        prefix = "INR",
        helper = openLabel?.let { "≤ open $it on ${v.parentLabel}" },
    ) { onChange(v.copy(amount = it)) }
    if (receivable) {
        MkField("TDS (O)", v.tdsAmount, "₹0", theme, err("tdsAmount"), numeric = true, prefix = "INR") { onChange(v.copy(tdsAmount = it)) }
    }
    MarketingClientDrafts.remainingAfter(v.parentOpenAmount, v.amount, v.tdsAmount)?.let { remaining ->
        val r = MarketingClientDrafts.formatInr(remaining.max(BigDecimal.ZERO))
        val body = if (receivable) {
            "${v.parentLabel}: $openLabel open − ${MarketingClientDrafts.formatInr(v.amount)} collected, with TDS ${MarketingClientDrafts.formatInr(v.tdsAmount.ifBlank { "0" })}. No duplicate revenue."
        } else {
            "Selected payable $openLabel − this payment ${MarketingClientDrafts.formatInr(v.amount)}. No new spend is created."
        }
        MkInfoCard("$r remaining ${if (receivable) "receivable" else "payable"}", body, theme)
    }
    DateField(if (receivable) "Received on (M)" else "Paid on (M)", v.occurredOn, theme, err("occurredOn")) {
        onChange(v.copy(occurredOn = it, conflictConfirmed = false))
    }
    MkLabel("Method (M)", theme)
    MkChips(MarketingClientQuickAddCopy.PAYMENT_METHODS, v.method, theme) { onChange(v.copy(method = it)) }
    MkField("UTR / cheque no.", v.reference, "Reference", theme) { onChange(v.copy(reference = it)) }
}

@Composable
private fun InvoiceFields(
    v: MarketingClientFormValues,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    lov: (String) -> List<OperatingLovOption>,
    onOpenMasters: (String) -> Unit,
    onBrowseServices: () -> Unit,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    MkInfoCard(MarketingClientQuickAddCopy.CLIENT_ONLY_CHIP, "Client campaigns only. Not available in Own Business mode.", theme, MkUi.Rose)
    MkSelect(
        "Client (M)", v.client, "Pick a saved client", lov(OperatingLovKind.CLIENT), theme, err("client"),
        helper = MarketingClientQuickAddCopy.CLIENT_SAVED_ONLY,
        footerAction = MarketingClientQuickAddCopy.CLIENT_CREATE to { onOpenMasters(MarketingMasterCopy.TAB_CLIENTS_VENDORS) },
    ) { onChange(v.copy(client = it.name)) }
    MkLink(MarketingClientQuickAddCopy.CLIENT_CREATE, theme) { onOpenMasters(MarketingMasterCopy.TAB_CLIENTS_VENDORS) }
    MkChips(MarketingClientQuickAddCopy.INVOICE_KINDS, v.invoiceKind, theme) { onChange(v.copy(invoiceKind = it)) }
    MkLabel("GST rate (M)", theme)
    MkChips(
        MarketingClientQuickAddCopy.GST_RATES,
        v.gstRate.let { if (it.isBlank()) "18%" else if (it.endsWith("%")) it else "$it%" },
        theme,
    ) { label ->
        onChange(v.copy(gstRate = label.removeSuffix("%").trim()))
    }
    MkChips(listOf("Exclusive", "Inclusive"), if (v.taxMode.equals("INCLUSIVE", true)) "Inclusive" else "Exclusive", theme) {
        onChange(v.copy(taxMode = it.uppercase()))
    }
    val total = MarketingClientDrafts.invoiceTotal(v.invoiceLines)
    MkField(
        "Invoice amount (M)", v.amount, total?.let { MarketingClientDrafts.formatInr(it) } ?: "2,50,000", theme, err("amount"),
        numeric = true, prefix = "INR", helper = ">0 · adds to AR, not cash",
    ) { onChange(v.copy(amount = it)) }
    run {
        val taxable = (total ?: v.amount.toBigDecimalOrNull()) ?: return@run
        val rate = v.gstRate.toBigDecimalOrNull() ?: BigDecimal(18)
        val (base, gst, invoice) = MarketingClientDrafts.invoiceGstSummary(taxable, rate, v.taxMode != "INCLUSIVE")
        MkInfoCard(
            "GST summary",
            "Taxable ${MarketingClientDrafts.formatInr(base.toPlainString())} · GST ${MarketingClientDrafts.formatInr(gst.toPlainString())} · Total ${MarketingClientDrafts.formatInr(invoice.toPlainString())}",
            theme,
        )
    }
    MkSelect(
        MarketingClientQuickAddCopy.SERVICE_FIND, null, MarketingClientQuickAddCopy.SERVICE_SEARCH_HINT, lov(OperatingLovKind.SERVICE), theme,
        emptyText = "No saved services yet.",
        footerAction = "Browse" to onBrowseServices,
    ) { opt ->
        onChange(v.copy(invoiceLines = v.invoiceLines + MarketingInvoiceLine(opt.name, opt.sellPrice.orEmpty(), masterId = opt.id, sac = opt.hsn, gstRate = opt.gstRate)))
    }
    MkLink("Browse services", theme, onBrowseServices)
    if (v.invoiceLines.isNotEmpty()) {
        MkSection("Invoice lines · ${v.invoiceLines.size} line${if (v.invoiceLines.size == 1) "" else "s"}", theme)
        v.invoiceLines.forEachIndexed { i, line ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    Text(line.name, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp)
                    Text(
                        listOfNotNull(line.sac?.let { "SAC $it" }, line.gstRate?.let { "GST $it%" }, "draft invoice").joinToString(" · "),
                        color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp,
                    )
                }
                Text(MarketingClientDrafts.formatInr(line.amount), color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.padding(4.dp))
                MkLink("Remove", theme) { onChange(v.copy(invoiceLines = v.invoiceLines.filterIndexed { j, _ -> j != i })) }
            }
        }
        MkLink(MarketingClientQuickAddCopy.ADD_ANOTHER_SERVICE, theme, onBrowseServices)
    }
    MkField("Invoice no.", v.invoiceNumber, MarketingClientQuickAddCopy.autoInvoiceLabel(null), theme, err("invoiceNumber"), helper = "Leave blank for Auto") {
        onChange(v.copy(invoiceNumber = it))
    }
    MkRow {
        Column(Modifier.weight(1f)) { DateField("Invoice date (M)", v.invoiceDate, theme, err("invoiceDate")) { onChange(v.copy(invoiceDate = it)) } }
        Column(Modifier.weight(1f)) { DateField("Due date (M)", v.dueDate, theme, err("dueDate")) { onChange(v.copy(dueDate = it)) } }
    }
}

@Composable
private fun RevisionFields(
    v: MarketingClientFormValues,
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    lov: (String) -> List<OperatingLovOption>,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    val kindLabel = MarketingClientQuickAddCopy.REVISION_KINDS.firstOrNull { it.second == v.revisionKind }?.first ?: "Budget"
    MkChips(MarketingClientQuickAddCopy.REVISION_KINDS.map { it.first }, kindLabel, theme) { label ->
        val code = MarketingClientQuickAddCopy.REVISION_KINDS.first { it.first == label }.second
        onChange(v.copy(revisionKind = code, currentValue = MarketingClientFormDefaults.currentFor(code, model)))
    }
    MkError(err("revisionKind"))
    if (v.revisionKind == "CHANNEL_ALLOCATION") {
        MkSection("Channel moves · − from, + to", theme)
        val channels = lov(OperatingLovKind.CHANNEL)
        val rows = v.channelMoves.ifEmpty { listOf(MarketingChannelMove("", ""), MarketingChannelMove("", "")) }
        rows.forEachIndexed { i, move ->
            MkRow {
                Column(Modifier.weight(1f)) {
                    MkSelect("Channel", move.channelName, "Pick", channels, theme) { opt ->
                        onChange(v.copy(channelMoves = rows.mapIndexed { j, m -> if (j == i) m.copy(channelName = opt.name) else m }))
                    }
                }
                MkField("Amount (±)", move.amount, if (i == 0) "-60,000" else "60,000", theme, numeric = true, modifier = Modifier.weight(1f)) { a ->
                    onChange(v.copy(channelMoves = rows.mapIndexed { j, m -> if (j == i) m.copy(amount = a) else m }))
                }
            }
        }
        MkLink("+ Add channel", theme) { onChange(v.copy(channelMoves = rows + MarketingChannelMove("", ""))) }
        val net = MarketingClientDrafts.channelMovesNet(rows)
        MkInfoCard(null, "Net ${MarketingClientDrafts.formatInr(net)} · a transfer must net to zero", theme, if (net.signum() == 0) theme.accentSoft else theme.warning)
        MkError(err("channel") ?: err("channelMoves"))
    } else {
        val unit = if (v.revisionKind == "TARGET") null else "INR"
        MkField(
            if (v.revisionKind == "TARGET") "New target (M)" else "New ${kindLabel.lowercase()} (M)",
            v.amount, if (unit == null) "330" else "5,50,000", theme, err("amount"), numeric = true, prefix = unit,
            helper = v.currentValue?.let { cur ->
                val diff = MarketingClientDrafts.revisionDiff(cur, v.amount)
                val fmt: (String?) -> String = { if (unit == null) it ?: "—" else MarketingClientDrafts.formatInr(it) }
                "v${v.currentVersion} ${fmt(cur)} → v${v.currentVersion + 1}" + (diff?.let { " · ${if (it.first.signum() >= 0) "+" else ""}${if (unit == null) it.first.toPlainString() else MarketingClientDrafts.formatInr(it.first)}" } ?: "")
            },
        ) { onChange(v.copy(amount = it)) }
        MarketingClientDrafts.revisionDiff(v.currentValue, v.amount)?.let { (delta, pct) ->
            val word = if (delta.signum() >= 0) "Increase" else "Decrease"
            val amt = if (unit == null) delta.abs().toPlainString() else MarketingClientDrafts.formatInr(delta.abs())
            MkInfoCard(
                "$word $amt${pct?.let { " · ${if (it.signum() >= 0) "+" else ""}${it.stripTrailingZeros().toPlainString()}%" } ?: ""}",
                "$kindLabel v${v.currentVersion} → v${v.currentVersion + 1}. Previous results keep their original budget version.",
                theme,
            )
        }
    }
    DateField("Effective from (M)", v.effectiveFrom, theme, err("effectiveFrom")) { onChange(v.copy(effectiveFrom = it, conflictConfirmed = false)) }
    MkLabel("Reason (M)", theme, err("reason") != null)
    MkChips(MarketingClientQuickAddCopy.REVISION_REASONS, v.reason, theme) { onChange(v.copy(reason = it)) }
    MkError(err("reason"))
    MkSelect("Approver (C · increase)", v.approver, "Pick an approver", lov(OperatingLovKind.TEAM_MEMBER), theme) { onChange(v.copy(approver = it.name)) }
}

@Composable
private fun ApprovalFields(
    v: MarketingClientFormValues,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    lov: (String) -> List<OperatingLovOption>,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    MkSelect("Item (M)", v.parentLabel, "Pick the item to decide", lov(OperatingLovKind.APPROVAL_ITEM), theme, err("parentEventId"), emptyText = "Nothing is waiting for a decision.") {
        onChange(v.copy(parentEventId = it.id, parentLabel = it.name))
    }
    val label = MarketingClientQuickAddCopy.DECISION_ACTIONS.firstOrNull { it.second == v.decisionAction }?.first ?: "Approve"
    MkChips(MarketingClientQuickAddCopy.DECISION_ACTIONS.map { it.first }, label, theme) { l ->
        onChange(v.copy(decisionAction = MarketingClientQuickAddCopy.DECISION_ACTIONS.first { it.first == l }.second))
    }
    if (v.decisionAction == "DELEGATE") {
        MkSelect("Delegate to (M)", v.delegateTo, "Pick who decides instead", lov(OperatingLovKind.TEAM_MEMBER), theme, err("delegateTo")) {
            onChange(v.copy(delegateTo = it.name))
        }
    }
    val needsReason = v.decisionAction == "REJECT" || v.decisionAction == "CHANGES"
    MkField(if (needsReason) "Reason (M)" else "Add reason", v.reason, "Why this decision", theme, err("reason")) { onChange(v.copy(reason = it)) }
    DateField("Decide by (C)", v.decideBy, theme, null) { onChange(v.copy(decideBy = it)) }
}

@Composable
private fun UpdateFields(
    v: MarketingClientFormValues,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    lov: (String) -> List<OperatingLovOption>,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    MkChips(MarketingClientQuickAddCopy.UPDATE_TYPES.map { it.first }, v.updateLabel, theme) { onChange(v.copy(updateLabel = it)) }
    MkField("Text", v.title, "Venue deposit may slip", theme, err("title")) { onChange(v.copy(title = it)) }
    MkSelect("Activity (C)", v.parentLabel, "Link an activity", lov(OperatingLovKind.OPEN_ACTIVITIES), theme, err("parentEventId")) {
        onChange(v.copy(parentEventId = it.id, parentLabel = it.name))
    }
    val type = MarketingClientDrafts.updateTypeCode(v.updateLabel)
    if (type == "ISSUE" || type == "RISK") {
        MkLabel("Severity (M)", theme, err("severity") != null)
        val sev = MarketingClientQuickAddCopy.SEVERITIES.firstOrNull { it.second == v.severity }?.first
        MkChips(MarketingClientQuickAddCopy.SEVERITIES.map { it.first }, sev, theme) { l ->
            onChange(v.copy(severity = MarketingClientQuickAddCopy.SEVERITIES.first { it.first == l }.second))
        }
        MkError(err("severity"))
    }
    MkRow {
        Column(Modifier.weight(1f)) {
            MkSelect("Assignee (O)", v.assignee, "Pick", lov(OperatingLovKind.TEAM_MEMBER), theme) { onChange(v.copy(assignee = it.name)) }
        }
        Column(Modifier.weight(1f)) { DateField("Due (O)", v.dueDate, theme, null) { onChange(v.copy(dueDate = it)) } }
    }
}

@Composable
private fun ResultFields(
    v: MarketingClientFormValues,
    theme: OperatingSheetTheme,
    err: (String) -> String?,
    lov: (String) -> List<OperatingLovOption>,
    onChange: (MarketingClientFormValues) -> Unit,
) {
    MkSelect(
        "Linked activity (O)",
        v.parentLabel,
        "Optional",
        lov(OperatingLovKind.OPEN_ACTIVITIES),
        theme,
        err("parentEventId"),
        emptyText = "No eligible open activity in this campaign yet — add one first.",
    ) {
        onChange(v.copy(parentEventId = it.id.takeIf { id -> id.isNotBlank() }, parentLabel = it.name))
    }
    val metrics = lov(OperatingLovKind.METRIC)
    MkSection("Metrics · ${MarketingClientQuickAddCopy.COVERAGE_BLANK}", theme)
    v.metricRows.forEachIndexed { i, row ->
        val label = MarketingClientQuickAddCopy.RESULT_METRICS.firstOrNull { it.second == row.metricCode }?.first ?: row.metricCode
        MkRow {
            MkField("Result value", row.value, "Not measured", theme, numeric = true, modifier = Modifier.weight(1f), helper = "Unit: ${label.lowercase()} · ${row.unit}") { value ->
                onChange(v.copy(metricRows = v.metricRows.mapIndexed { j, r -> if (j == i) r.copy(value = value) else r }))
            }
            Column(Modifier.weight(1f)) {
                MkSelect("Metric (M)", label, "Pick", metrics, theme) { opt ->
                    onChange(v.copy(metricRows = v.metricRows.mapIndexed { j, r -> if (j == i) r.copy(metricCode = opt.id) else r }))
                }
            }
        }
        if (v.metricRows.size > 1) {
            MkLink("Remove metric", theme) { onChange(v.copy(metricRows = v.metricRows.filterIndexed { j, _ -> j != i })) }
        }
    }
    MkError(err("metricRows"))
    MkLink("${MarketingClientQuickAddCopy.ADD_METRIC} · Repeatable rows", theme) {
        val used = v.metricRows.map { it.metricCode }.toSet()
        val next = MarketingClientQuickAddCopy.RESULT_METRICS.map { it.second }.firstOrNull { it !in used } ?: "LEADS"
        onChange(v.copy(metricRows = v.metricRows + MarketingMetricRow(next)))
    }
    MkSelect("Channel (O)", v.channel, "Pick a channel", lov(OperatingLovKind.CHANNEL), theme, err("channel")) { onChange(v.copy(channel = it.name)) }
    MkLabel("Measurement basis", theme)
    MkChips(MarketingClientQuickAddCopy.PROGRESS_MODES, if (v.reportingMode == "CUMULATIVE") "Cumulative" else "Incremental", theme) {
        onChange(v.copy(reportingMode = it.uppercase()))
    }
    MkLabel("Source", theme)
    MkChips(MarketingClientQuickAddCopy.RESULT_SOURCES, v.resultSource, theme) { onChange(v.copy(resultSource = it)) }
    MkRow {
        Column(Modifier.weight(1f)) { DateField("Period from (M)", v.periodStart, theme, err("period")) { onChange(v.copy(periodStart = it)) } }
        Column(Modifier.weight(1f)) { DateField("Period to (M)", v.periodEnd, theme, null) { onChange(v.copy(periodEnd = it)) } }
    }
    DateField("As-of date (M)", v.asOf, theme, err("asOf")) { onChange(v.copy(asOf = it)) }
    if (v.metricRows.any { MarketingClientQuickAddCopy.needsAttribution(it.metricCode) }) {
        MkField("Attribution window (C · sales / ROAS)", v.attributionWindow, "01–20 Nov", theme) { onChange(v.copy(attributionWindow = it)) }
        MkSelect("Attribution model (C · sales / ROAS)", v.attributionModel, "Select attribution model", lov(OperatingLovKind.ATTRIBUTION_MODEL), theme, err("attributionModel")) {
            onChange(v.copy(attributionModel = it.name))
        }
    }
}
