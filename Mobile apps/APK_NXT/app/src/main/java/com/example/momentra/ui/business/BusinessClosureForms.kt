package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.UnifiedObsidian
import com.google.gson.JsonObject
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.util.UUID

/** Approved DefineBusinessTarget metric codes (V141 / B08.2). */
val BizTargetMetricOptions = listOf(
    "SALES_REVENUE" to "Sales revenue",
    "GROSS_MARGIN" to "Gross margin",
    "EXPENSE_CAP" to "Expense cap",
    "PRODUCTION_OUTPUT_QTY" to "Production output qty",
    "CAMPAIGN_SPEND_CAP" to "Campaign spend cap",
    "CAMPAIGN_OBSERVED_RESULT" to "Campaign observed result",
)

private fun todayIso(): String = LocalDate.now().toString()

private fun jsonItems(obj: JsonObject?): List<JsonObject> {
    if (obj == null) return emptyList()
    val arr = obj.getAsJsonArray("items") ?: return emptyList()
    return arr.mapNotNull { el -> el.takeIf { it.isJsonObject }?.asJsonObject }
}

private fun jsonStr(obj: JsonObject?, key: String): String? =
    obj?.get(key)?.takeIf { !it.isJsonNull }?.asString

private fun jsonInt(obj: JsonObject?, key: String): Int? =
    obj?.get(key)?.takeIf { !it.isJsonNull }?.asInt

/**
 * Change-a-plan: list eligible plans/targets, create plan, define target, revise with OCC.
 */
@Composable
fun ChangePlanPanel(
    companyId: String,
    momentId: String,
    companyName: String?,
    momentType: String?,
    repo: BusinessRepository,
    onBack: () -> Unit,
    onSaved: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    var loading by remember { mutableStateOf(true) }
    var banner by remember { mutableStateOf<String?>(null) }
    var plans by remember { mutableStateOf<List<JsonObject>>(emptyList()) }
    var targets by remember { mutableStateOf<List<JsonObject>>(emptyList()) }
    var mode by remember { mutableStateOf("overview") } // overview | createPlan | defineTarget | revisePlan | reviseTarget

    var planTitle by remember { mutableStateOf("") }
    var periodKind by remember { mutableStateOf("MONTH") }
    var periodStart by remember { mutableStateOf(todayIso()) }
    var periodEnd by remember { mutableStateOf("") }
    var changeSummary by remember { mutableStateOf("") }
    var selectedPlanId by remember { mutableStateOf<String?>(null) }
    var selectedPlanVersion by remember { mutableStateOf<Int?>(null) }

    var metricCode by remember { mutableStateOf(defaultMetricForMoment(momentType)) }
    var unitCode by remember { mutableStateOf("INR") }
    var targetValue by remember { mutableStateOf("") }
    var currencyCode by remember { mutableStateOf("INR") }
    var selectedTargetId by remember { mutableStateOf<String?>(null) }
    var selectedTargetVersion by remember { mutableStateOf<Int?>(null) }
    var reviseTargetValue by remember { mutableStateOf("") }

    var saving by remember { mutableStateOf(false) }
    var idem by remember { mutableStateOf(UUID.randomUUID().toString()) }

    fun reload() {
        scope.launch {
            loading = true
            banner = null
            val p = repo.listBusinessPlans(companyId, momentId)
            val t = repo.listBusinessTargets(companyId, momentId, includeSuperseded = true)
            p.onSuccess { plans = jsonItems(it) }.onFailure { banner = it.message }
            t.onSuccess { targets = jsonItems(it) }.onFailure { banner = it.message ?: banner }
            loading = false
        }
    }

    LaunchedEffect(companyId, momentId) { reload() }

    Column(
        modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(companyName ?: "Company", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
        TradingStatusPill("LIVE · PLANS & TARGETS", MomentraTokens.Business)
        Text("Change a plan", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
        Text(
            "Create or revise versioned plans and targets. Historical target versions stay SUPERSEDED — progress is not rewritten.",
            color = UnifiedObsidian.TextSecondary,
            fontSize = 13.sp,
        )
        banner?.let {
            Text(
                it,
                color = if (it.contains("confirmed", true) || it.contains("saved", true)) {
                    MomentraTokens.Business
                } else {
                    MomentraTokens.Signal.Error
                },
                fontSize = 13.sp,
            )
        }

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                "overview" to "Current",
                "createPlan" to "New plan",
                "defineTarget" to "New target",
            ).forEach { (id, label) ->
                val on = mode == id
                Text(
                    label,
                    color = if (on) UnifiedObsidian.Canvas else UnifiedObsidian.TextPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (on) MomentraTokens.Business else UnifiedObsidian.Control)
                        .clickable { mode = id }
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                )
            }
        }

        when {
            loading -> {
                BoxLoading()
            }
            mode == "createPlan" -> {
                SectionCard("Create plan") {
                    BizSetupField("Title", planTitle, { planTitle = it }, "Q1 sales plan")
                    BizSetupField("Period kind", periodKind, { periodKind = it.uppercase() }, "MONTH | QUARTER | YEAR")
                    BizSetupField("Period start (YYYY-MM-DD)", periodStart, { periodStart = it }, todayIso())
                    BizSetupField("Period end (optional)", periodEnd, { periodEnd = it }, "")
                    MomentraPrimaryButton(
                        label = if (saving) "Saving…" else "Save plan",
                        enabled = !saving && planTitle.isNotBlank() && periodStart.isNotBlank(),
                        onClick = {
                            scope.launch {
                                saving = true
                                banner = null
                                val payload = buildMap<String, Any?> {
                                    put("title", planTitle.trim())
                                    put("periodKind", periodKind.trim().ifBlank { "MONTH" })
                                    put("periodStart", periodStart.trim())
                                    if (periodEnd.isNotBlank()) put("periodEnd", periodEnd.trim())
                                }
                                repo.postCommand(
                                    commandType = "CreateBusinessPlan",
                                    companyId = companyId,
                                    momentId = momentId,
                                    payload = payload,
                                    idempotencyKey = idem,
                                ).onSuccess {
                                    banner = "Plan saved (server confirmed)."
                                    idem = UUID.randomUUID().toString()
                                    planTitle = ""
                                    mode = "overview"
                                    onSaved()
                                    reload()
                                }.onFailure { e ->
                                    banner = e.message ?: "Create plan failed."
                                }
                                saving = false
                            }
                        },
                    )
                }
            }
            mode == "defineTarget" -> {
                SectionCard("Define target") {
                    Text("Metric", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                    BizTargetMetricOptions.forEach { (code, label) ->
                        val on = metricCode == code
                        Text(
                            label,
                            color = if (on) MomentraTokens.Business else UnifiedObsidian.TextPrimary,
                            fontSize = 13.sp,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (on) MomentraTokens.Business.copy(alpha = 0.14f) else UnifiedObsidian.Raised)
                                .clickable { metricCode = code }
                                .padding(10.dp),
                        )
                    }
                    BizSetupField("Unit code", unitCode, { unitCode = it }, "INR | QTY | PCT")
                    BizSetupField("Target value", targetValue, { targetValue = it }, "0")
                    BizSetupField("Currency (optional)", currencyCode, { currencyCode = it }, "INR")
                    BizSetupField("Period kind", periodKind, { periodKind = it.uppercase() }, "MONTH")
                    BizSetupField("Period start", periodStart, { periodStart = it }, todayIso())
                    BizSetupField("Period end (optional)", periodEnd, { periodEnd = it }, "")
                    val activePlan = plans.firstOrNull {
                        jsonStr(it, "status").equals("ACTIVE", true)
                    }
                    activePlan?.let {
                        Text(
                            "Linked plan: ${jsonStr(it, "title") ?: jsonStr(it, "plan_id")}",
                            color = UnifiedObsidian.TextSecondary,
                            fontSize = 12.sp,
                        )
                    }
                    MomentraPrimaryButton(
                        label = if (saving) "Saving…" else "Save target",
                        enabled = !saving && targetValue.isNotBlank(),
                        onClick = {
                            scope.launch {
                                saving = true
                                banner = null
                                val payload = buildMap<String, Any?> {
                                    put("metricCode", metricCode)
                                    put("unitCode", unitCode.trim().ifBlank { "INR" })
                                    put("targetValue", targetValue.trim().toDoubleOrNull() ?: 0.0)
                                    put("periodKind", periodKind.trim().ifBlank { "MONTH" })
                                    put("periodStart", periodStart.trim())
                                    if (periodEnd.isNotBlank()) put("periodEnd", periodEnd.trim())
                                    if (currencyCode.isNotBlank()) put("currencyCode", currencyCode.trim())
                                    activePlan?.let { put("planId", jsonStr(it, "plan_id") ?: jsonStr(it, "planId")) }
                                }
                                repo.postCommand(
                                    commandType = "DefineBusinessTarget",
                                    companyId = companyId,
                                    momentId = momentId,
                                    payload = payload,
                                    idempotencyKey = idem,
                                ).onSuccess {
                                    banner = "Target saved (server confirmed)."
                                    idem = UUID.randomUUID().toString()
                                    targetValue = ""
                                    mode = "overview"
                                    onSaved()
                                    reload()
                                }.onFailure { e ->
                                    banner = e.message ?: "Define target failed."
                                }
                                saving = false
                            }
                        },
                    )
                }
            }
            mode == "revisePlan" && selectedPlanId != null -> {
                SectionCard("Revise plan") {
                    BizSetupField("New title", planTitle, { planTitle = it }, "")
                    BizSetupField("Change summary (required)", changeSummary, { changeSummary = it }, "Why this revision")
                    Text(
                        "Expected version v${selectedPlanVersion ?: "?"} — concurrent edits return 409.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 12.sp,
                    )
                    MomentraPrimaryButton(
                        label = if (saving) "Saving…" else "Confirm revision",
                        enabled = !saving && changeSummary.isNotBlank() && selectedPlanVersion != null,
                        onClick = {
                            scope.launch {
                                saving = true
                                banner = null
                                val payload = buildMap<String, Any?> {
                                    put("planId", selectedPlanId)
                                    put("expectedVersion", selectedPlanVersion)
                                    put("changeSummary", changeSummary.trim())
                                    if (planTitle.isNotBlank()) put("title", planTitle.trim())
                                }
                                repo.postCommand(
                                    commandType = "ReviseBusinessPlan",
                                    companyId = companyId,
                                    momentId = momentId,
                                    payload = payload,
                                    idempotencyKey = idem,
                                ).onSuccess {
                                    banner = "Plan revised (server confirmed)."
                                    idem = UUID.randomUUID().toString()
                                    changeSummary = ""
                                    mode = "overview"
                                    onSaved()
                                    reload()
                                }.onFailure { e ->
                                    banner = e.message ?: "Revision failed — original plan preserved."
                                }
                                saving = false
                            }
                        },
                    )
                }
            }
            mode == "reviseTarget" && selectedTargetId != null -> {
                SectionCard("Revise target") {
                    BizSetupField("New target value", reviseTargetValue, { reviseTargetValue = it }, "")
                    Text(
                        "Creates a new ACTIVE row and SUPERSEDES v${selectedTargetVersion}. History is preserved.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 12.sp,
                    )
                    MomentraPrimaryButton(
                        label = if (saving) "Saving…" else "Confirm target revision",
                        enabled = !saving && reviseTargetValue.isNotBlank() && selectedTargetVersion != null,
                        onClick = {
                            scope.launch {
                                saving = true
                                banner = null
                                val payload = buildMap<String, Any?> {
                                    put("targetId", selectedTargetId)
                                    put("expectedVersion", selectedTargetVersion)
                                    put("targetValue", reviseTargetValue.trim().toDoubleOrNull() ?: 0.0)
                                }
                                repo.postCommand(
                                    commandType = "ReviseBusinessTarget",
                                    companyId = companyId,
                                    momentId = momentId,
                                    payload = payload,
                                    idempotencyKey = idem,
                                ).onSuccess {
                                    banner = "Target revised (server confirmed)."
                                    idem = UUID.randomUUID().toString()
                                    reviseTargetValue = ""
                                    mode = "overview"
                                    onSaved()
                                    reload()
                                }.onFailure { e ->
                                    banner = e.message ?: "Target revision failed."
                                }
                                saving = false
                            }
                        },
                    )
                }
            }
            else -> {
                SectionCard("Current plans") {
                    if (plans.isEmpty()) {
                        Text("No plans yet for this Moment.", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
                    } else {
                        plans.forEach { p ->
                            val id = jsonStr(p, "plan_id") ?: jsonStr(p, "planId") ?: return@forEach
                            val ver = jsonInt(p, "version")
                            val status = jsonStr(p, "status") ?: ""
                            Column(
                                Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(UnifiedObsidian.Raised)
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Text(
                                    jsonStr(p, "title") ?: id,
                                    color = UnifiedObsidian.TextPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                )
                                Text(
                                    "$status · v$ver · ${jsonStr(p, "period_kind") ?: jsonStr(p, "periodKind")} ${jsonStr(p, "period_start") ?: jsonStr(p, "periodStart")}",
                                    color = UnifiedObsidian.TextSecondary,
                                    fontSize = 12.sp,
                                )
                                if (status.equals("ACTIVE", true)) {
                                    Text(
                                        "Revise",
                                        color = MomentraTokens.Business,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 13.sp,
                                        modifier = Modifier.clickable {
                                            selectedPlanId = id
                                            selectedPlanVersion = ver
                                            planTitle = jsonStr(p, "title").orEmpty()
                                            changeSummary = ""
                                            mode = "revisePlan"
                                        },
                                    )
                                }
                            }
                        }
                    }
                }
                SectionCard("Targets (incl. history)") {
                    if (targets.isEmpty()) {
                        Text("No targets yet.", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
                    } else {
                        targets.forEach { t ->
                            val id = jsonStr(t, "target_id") ?: jsonStr(t, "targetId") ?: return@forEach
                            val ver = jsonInt(t, "version")
                            val status = jsonStr(t, "status") ?: ""
                            Column(
                                Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(UnifiedObsidian.Raised)
                                    .padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Text(
                                    "${jsonStr(t, "metric_code") ?: jsonStr(t, "metricCode")} · ${jsonStr(t, "target_value") ?: jsonStr(t, "targetValue")} ${jsonStr(t, "unit_code") ?: jsonStr(t, "unitCode")}",
                                    color = UnifiedObsidian.TextPrimary,
                                    fontWeight = FontWeight.SemiBold,
                                )
                                Text(
                                    "$status · v$ver · ${jsonStr(t, "period_start") ?: jsonStr(t, "periodStart")}",
                                    color = UnifiedObsidian.TextSecondary,
                                    fontSize = 12.sp,
                                )
                                jsonStr(t, "supersedes_target_id")?.let {
                                    Text("Supersedes $it", color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                                }
                                if (status.equals("ACTIVE", true)) {
                                    Text(
                                        "Revise value",
                                        color = MomentraTokens.Business,
                                        fontWeight = FontWeight.SemiBold,
                                        fontSize = 13.sp,
                                        modifier = Modifier.clickable {
                                            selectedTargetId = id
                                            selectedTargetVersion = ver
                                            reviseTargetValue = jsonStr(t, "target_value") ?: jsonStr(t, "targetValue").orEmpty()
                                            mode = "reviseTarget"
                                        },
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        MomentraSecondaryButton(label = "Back to Quick Add hub", onClick = onBack)
    }
}

/**
 * Share update: PostBusinessUpdate with visibility + optional source association.
 */
@Composable
fun ShareUpdatePanel(
    companyId: String,
    momentId: String,
    companyName: String?,
    repo: BusinessRepository,
    onBack: () -> Unit,
    onSaved: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    var body by remember { mutableStateOf("") }
    var visibility by remember { mutableStateOf("MOMENT_MEMBERS") }
    var relatedType by remember { mutableStateOf("") }
    var relatedId by remember { mutableStateOf("") }
    var history by remember { mutableStateOf<List<JsonObject>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var saving by remember { mutableStateOf(false) }
    var banner by remember { mutableStateOf<String?>(null) }
    var idem by remember { mutableStateOf(UUID.randomUUID().toString()) }

    fun reload() {
        scope.launch {
            loading = true
            repo.listBusinessUpdates(companyId, momentId)
                .onSuccess { history = jsonItems(it) }
                .onFailure { banner = it.message }
            loading = false
        }
    }

    LaunchedEffect(companyId, momentId) { reload() }

    Column(
        modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(companyName ?: "Company", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
        TradingStatusPill("LIVE · TEAM UPDATE", MomentraTokens.Business)
        Text("Share an update", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp)
        Text(
            "Authorized Moment members only. Not a general-purpose messaging system.",
            color = UnifiedObsidian.TextSecondary,
            fontSize = 13.sp,
        )
        banner?.let {
            Text(
                it,
                color = if (it.contains("confirmed", true)) MomentraTokens.Business else MomentraTokens.Signal.Error,
                fontSize = 13.sp,
            )
        }
        BizSetupField("Update message", body, { body = it }, "What should the team know?", singleLine = false)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("MOMENT_MEMBERS" to "Moment", "COMPANY_MEMBERS" to "Company").forEach { (code, label) ->
                val on = visibility == code
                Text(
                    label,
                    color = if (on) UnifiedObsidian.Canvas else UnifiedObsidian.TextPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (on) MomentraTokens.Business else UnifiedObsidian.Control)
                        .clickable { visibility = code }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                )
            }
        }
        BizSetupField("Related record type (optional)", relatedType, { relatedType = it }, "ORDER | SALE | …")
        BizSetupField("Related record id (optional)", relatedId, { relatedId = it }, "UUID")
        MomentraPrimaryButton(
            label = if (saving) "Posting…" else "Post update",
            enabled = !saving && body.isNotBlank(),
            onClick = {
                scope.launch {
                    saving = true
                    banner = null
                    val payload = buildMap<String, Any?> {
                        put("body", body.trim())
                        put("visibility", visibility)
                        if (relatedType.isNotBlank()) put("relatedRecordType", relatedType.trim())
                        if (relatedId.isNotBlank()) put("relatedRecordId", relatedId.trim())
                    }
                    repo.postCommand(
                        commandType = "PostBusinessUpdate",
                        companyId = companyId,
                        momentId = momentId,
                        payload = payload,
                        idempotencyKey = idem,
                    ).onSuccess {
                        banner = "Update posted (server confirmed)."
                        idem = UUID.randomUUID().toString()
                        body = ""
                        relatedType = ""
                        relatedId = ""
                        onSaved()
                        reload()
                    }.onFailure { e ->
                        banner = e.message ?: "Post failed."
                    }
                    saving = false
                }
            },
        )
        SectionCard("Recent updates") {
            if (loading) {
                BoxLoading()
            } else if (history.isEmpty()) {
                Text("No updates yet.", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
            } else {
                history.take(20).forEach { u ->
                    Text(
                        jsonStr(u, "body") ?: "",
                        color = UnifiedObsidian.TextPrimary,
                        fontSize = 13.sp,
                    )
                    Text(
                        "${jsonStr(u, "visibility")} · ${jsonStr(u, "created_at") ?: jsonStr(u, "createdAt")}",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 11.sp,
                    )
                }
            }
        }
        MomentraSecondaryButton(label = "Back to Quick Add hub", onClick = onBack)
    }
}

/**
 * Marketing execution Quick Adds: creative, calendar, activity, result (zero-posting).
 */
@Composable
fun MarketingExecutionSheets(
    companyId: String,
    momentId: String,
    isClient: Boolean,
    accent: androidx.compose.ui.graphics.Color,
    repo: BusinessRepository,
    onDone: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    var sheet by remember { mutableStateOf<String?>(null) }
    var banner by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    var idem by remember { mutableStateOf(UUID.randomUUID().toString()) }
    var execution by remember { mutableStateOf<JsonObject?>(null) }

    var creativeTitle by remember { mutableStateOf("") }
    var channelCode by remember { mutableStateOf("") }
    var calendarTitle by remember { mutableStateOf("") }
    var entryDate by remember { mutableStateOf(todayIso()) }
    var activityType by remember { mutableStateOf("CONTENT") }
    var activityTitle by remember { mutableStateOf("") }
    var occurredOn by remember { mutableStateOf(todayIso()) }
    var metricCode by remember { mutableStateOf("IMPRESSIONS") }
    var metricUnit by remember { mutableStateOf("COUNT") }
    var observedValue by remember { mutableStateOf("") }
    var periodStart by remember { mutableStateOf(todayIso()) }
    var periodEnd by remember { mutableStateOf(todayIso()) }
    var notes by remember { mutableStateOf("") }

    fun reloadExec() {
        scope.launch {
            repo.getCampaignExecution(companyId, momentId)
                .onSuccess { execution = it }
                .onFailure { banner = it.message }
        }
    }

    LaunchedEffect(companyId, momentId) { reloadExec() }

    Column(modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
            if (isClient) "CLIENT CAMPAIGN EXECUTION" else "OWN BUSINESS CAMPAIGN EXECUTION",
            color = accent,
            fontWeight = FontWeight.Bold,
            fontSize = 11.sp,
        )
        banner?.let {
            Text(
                it,
                color = if (it.contains("confirmed", true)) MomentraTokens.Business else MomentraTokens.Signal.Error,
                fontSize = 12.sp,
            )
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(
                "creative" to "Creative",
                "calendar" to "Calendar",
                "activity" to "Activity",
                "result" to "Result",
            ).forEach { (id, label) ->
                Text(
                    label,
                    color = UnifiedObsidian.TextPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(UnifiedObsidian.Raised)
                        .border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(12.dp))
                        .clickable { sheet = id; banner = null }
                        .padding(10.dp),
                )
            }
        }

        when (sheet) {
            "creative" -> {
                BizSetupField("Creative title", creativeTitle, { creativeTitle = it }, "Hero film / static")
                BizSetupField("Channel code (optional)", channelCode, { channelCode = it }, "IG | YT | …")
                SaveRow(saving, "Save creative", creativeTitle.isNotBlank()) {
                    scope.launch {
                        saving = true
                        val payload = buildMap<String, Any?> {
                            put("title", creativeTitle.trim())
                            if (channelCode.isNotBlank()) put("channelCode", channelCode.trim())
                        }
                        repo.postCommand("RecordCampaignCreative", companyId, momentId, payload, idem)
                            .onSuccess {
                                banner = "Creative saved (server confirmed)."
                                idem = UUID.randomUUID().toString()
                                creativeTitle = ""
                                sheet = null
                                onDone()
                                reloadExec()
                            }
                            .onFailure { banner = it.message }
                        saving = false
                    }
                }
            }
            "calendar" -> {
                BizSetupField("Entry title", calendarTitle, { calendarTitle = it }, "Launch week")
                BizSetupField("Entry date", entryDate, { entryDate = it }, todayIso())
                BizSetupField("Channel code (optional)", channelCode, { channelCode = it }, "")
                SaveRow(saving, "Save calendar entry", calendarTitle.isNotBlank()) {
                    scope.launch {
                        saving = true
                        val payload = buildMap<String, Any?> {
                            put("title", calendarTitle.trim())
                            put("entryDate", entryDate.trim())
                            if (channelCode.isNotBlank()) put("channelCode", channelCode.trim())
                        }
                        repo.postCommand("UpsertCampaignCalendarEntry", companyId, momentId, payload, idem)
                            .onSuccess {
                                banner = "Calendar entry saved (server confirmed)."
                                idem = UUID.randomUUID().toString()
                                calendarTitle = ""
                                sheet = null
                                onDone()
                                reloadExec()
                            }
                            .onFailure { banner = it.message }
                        saving = false
                    }
                }
            }
            "activity" -> {
                BizSetupField("Activity type", activityType, { activityType = it }, "CONTENT | MEDIA | DELIVERABLE")
                BizSetupField("Title", activityTitle, { activityTitle = it }, "")
                BizSetupField("Occurred on", occurredOn, { occurredOn = it }, todayIso())
                BizSetupField("Notes (optional)", notes, { notes = it }, "", singleLine = false)
                SaveRow(saving, "Save activity", activityTitle.isNotBlank()) {
                    scope.launch {
                        saving = true
                        val payload = buildMap<String, Any?> {
                            put("activityType", activityType.trim())
                            put("title", activityTitle.trim())
                            put("occurredOn", occurredOn.trim())
                            if (notes.isNotBlank()) put("notes", notes.trim())
                        }
                        repo.postCommand("RecordCampaignActivity", companyId, momentId, payload, idem)
                            .onSuccess {
                                banner = "Activity saved (server confirmed)."
                                idem = UUID.randomUUID().toString()
                                activityTitle = ""
                                sheet = null
                                onDone()
                                reloadExec()
                            }
                            .onFailure { banner = it.message }
                        saving = false
                    }
                }
            }
            "result" -> {
                Text(
                    "Zero-posting: recording results never posts journals, receivables, payables, cash, or inventory.",
                    color = UnifiedObsidian.TextSecondary,
                    fontSize = 11.sp,
                )
                if (!isClient) {
                    Text(
                        "Own Business Campaign: client invoice / collection / receivable commands remain prohibited.",
                        color = MomentraTokens.Signal.Warning,
                        fontSize = 11.sp,
                    )
                }
                BizSetupField("Metric code", metricCode, { metricCode = it }, "IMPRESSIONS | CLICKS | …")
                BizSetupField("Metric unit", metricUnit, { metricUnit = it }, "COUNT | INR | PCT")
                BizSetupField("Observed value", observedValue, { observedValue = it }, "0")
                BizSetupField("Period start", periodStart, { periodStart = it }, todayIso())
                BizSetupField("Period end", periodEnd, { periodEnd = it }, todayIso())
                BizSetupField("Channel (optional)", channelCode, { channelCode = it }, "")
                SaveRow(saving, "Record result", observedValue.isNotBlank()) {
                    scope.launch {
                        saving = true
                        val payload = buildMap<String, Any?> {
                            put("metricCode", metricCode.trim())
                            put("metricUnit", metricUnit.trim())
                            put("observedValue", observedValue.trim().toDoubleOrNull() ?: 0.0)
                            put("periodStart", periodStart.trim())
                            put("periodEnd", periodEnd.trim())
                            if (channelCode.isNotBlank()) put("channelCode", channelCode.trim())
                        }
                        repo.postCommand("RecordCampaignResult", companyId, momentId, payload, idem)
                            .onSuccess { res ->
                                val inv = res.get("postingInvariant")?.asString
                                banner = "Result recorded (server confirmed). postingInvariant=${inv ?: "ZERO"}"
                                idem = UUID.randomUUID().toString()
                                observedValue = ""
                                sheet = null
                                onDone()
                                reloadExec()
                            }
                            .onFailure { banner = it.message }
                        saving = false
                    }
                }
            }
        }

        execution?.let { ex ->
            SectionCard("Persisted execution") {
                val c = ex.getAsJsonArray("creatives")?.size() ?: 0
                val cal = ex.getAsJsonArray("calendar")?.size() ?: 0
                val a = ex.getAsJsonArray("activities")?.size() ?: 0
                val r = ex.getAsJsonArray("results")?.size() ?: 0
                Text("Creatives $c · Calendar $cal · Activities $a · Results $r", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
            }
        }
    }
}

@Composable
private fun SaveRow(saving: Boolean, label: String, enabled: Boolean, onClick: () -> Unit) {
    MomentraPrimaryButton(label = if (saving) "Saving…" else label, enabled = !saving && enabled, onClick = onClick)
}

@Composable
private fun BoxLoading() {
    Row(Modifier.fillMaxWidth().padding(16.dp), horizontalArrangement = Arrangement.Center) {
        CircularProgressIndicator(color = MomentraTokens.Business)
    }
}

@Composable
private fun SectionCard(title: String, content: @Composable () -> Unit) {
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

private fun defaultMetricForMoment(momentType: String?): String = when (momentType?.uppercase()) {
    "RETAIL_STORE", "TRADING_DISTRIBUTION" -> "SALES_REVENUE"
    "MANUFACTURING_JOB_WORK" -> "PRODUCTION_OUTPUT_QTY"
    "CLIENT_CAMPAIGN", "OWN_BUSINESS_CAMPAIGN" -> "CAMPAIGN_OBSERVED_RESULT"
    else -> "SALES_REVENUE"
}
