package com.example.momentra.ui.shell.business.shared

/**
 * Figma Own Business Campaign hub (MKT-OWN-PULSE-v12 · Moments · Life · Memory · QA hub).
 * Presentation only — binds to GET /operating + /widgets; no client finance math.
 * Keep in lockstep with `OwnMarketingHub.swift` on iOS.
 */

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingBoardSectionDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.OperatingPulseMetricGroupDto
import com.example.momentra.data.api.OperatingQuickAddHubTileDto
import com.example.momentra.data.api.OperatingWidgetDto
import com.example.momentra.ui.shell.business.marketing.MarketingClientModes
import com.example.momentra.ui.shell.business.marketing.MarketingTaxonomy
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.generated.BusinessTokens
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

object OwnMarketingHub {
    const val TYPE_CODE: String = "OWN_BUSINESS_CAMPAIGN"
    const val TAGLINE: String = "Plan. Launch. Measure."

    /** Pulse Figma order: Needs Attention → Target → Payment → Finance → Activity. */
    private val pulseOrder = listOf("P04", "P01", "P03", "P02", "P05")
    private val momentsOrder = listOf("M01", "M02", "M03", "M04", "MKT-RESULTS", "MKT-ATTRIBUTION")
    private val lifeOrder = listOf("L01", "L02", "L03", "L04")
    private val memoryOrder = listOf("ME01", "ME02", "ME03", "ME04")

    private val titles: Map<String, String> = mapOf(
        "P04" to "Needs Attention",
        "P01" to "Target & Budget",
        "P03" to "Payment Readiness",
        "P02" to "Finance",
        "P05" to "Activity",
        "M01" to "Campaign / Business Moment",
        "M02" to "People",
        "M03" to "Channels & Network",
        "M04" to "Open Commitments",
        "MKT-RESULTS" to "Campaign Results",
        "MKT-ATTRIBUTION" to "Attribution",
        "L01" to "Current Campaign",
        "L02" to "Channel Activity",
        "L03" to "Money Moving",
        "L04" to "People Today",
        "ME01" to "Monthly Memory",
        "ME02" to "Money Memory",
        "ME03" to "People & Activity",
        "ME04" to "Patterns & Decisions",
    )

    private val anCodes: Map<String, String> = mapOf(
        "P04" to "AN-P01",
        "P01" to "AN-P02",
        "P03" to "AN-P03",
        "P02" to "AN-P04",
        "P05" to "AN-P05",
        "M01" to "AN-M01",
        "M02" to "AN-M02",
        "M03" to "AN-M03",
        "M04" to "AN-M04",
        "L01" to "AN-L01",
        "L02" to "AN-L02",
        "L03" to "AN-L03",
        "L04" to "AN-L04",
        "ME01" to "AN-ME01",
        "ME02" to "AN-ME02",
        "ME03" to "AN-ME03",
        "ME04" to "AN-ME04",
    )

    private val pulseGroupAn: Map<String, String> = mapOf(
        "ATTENTION" to "AN-P01",
        "TARGET_BUDGET" to "AN-P02",
        "PAYMENT_READINESS" to "AN-P03",
        "FINANCE" to "AN-P04",
        "ACTIVITY" to "AN-P05",
    )

    fun isOwn(typeCode: String?): Boolean =
        typeCode?.trim()?.uppercase() == TYPE_CODE

    fun orderForScreen(screen: String): List<String>? = when (screen.uppercase()) {
        "PULSE" -> pulseOrder
        "MOMENTS" -> momentsOrder
        "LIFE" -> lifeOrder
        "MEMORY" -> memoryOrder
        else -> null
    }

    fun displayTitle(widgetId: String, serverTitle: String): String =
        titles[widgetId] ?: serverTitle.ifBlank { widgetId }

    fun displayCode(widgetId: String, serverDisplayCode: String?): String? {
        val server = serverDisplayCode?.trim()?.takeIf { it.isNotEmpty() }
        if (server != null) return server
        return anCodes[widgetId]
    }

    fun pulseGroupDisplayCode(code: String, server: String?): String? {
        val trimmed = server?.trim()?.takeIf { it.isNotEmpty() }
        if (trimmed != null) return trimmed
        return pulseGroupAn[code.uppercase()]
    }

    fun sortWidgets(screen: String, widgets: List<OperatingWidgetDto>): List<OperatingWidgetDto> {
        val order = orderForScreen(screen) ?: return widgets
        val rank = order.withIndex().associate { (index, id) -> id to index }
        return widgets.sortedWith(
            compareBy<OperatingWidgetDto> { rank[it.widgetId] ?: Int.MAX_VALUE }
                .thenBy { it.widgetId },
        )
    }

    fun presentWidgets(screen: String, widgets: List<OperatingWidgetDto>): List<OperatingWidgetDto> =
        sortWidgets(screen, widgets).map { w ->
            w.copy(title = displayTitle(w.widgetId, w.title))
        }

    fun tabHeading(tab: OperatingTab): String = when (tab) {
        OperatingTab.MOMENTS -> "Campaigns & commitments"
        OperatingTab.LIFE -> "Today · live campaign"
        OperatingTab.MEMORY -> "Memory & patterns"
        else -> "Pulse"
    }

    fun buildHeroStats(model: OperatingProjectionDto?): String {
        if (model == null) return ""
        val parts = mutableListOf<String>()
        val target = model.target
        if (target != null && target.configured) {
            val metric = target.metric.replace('_', ' ').lowercase()
                .replaceFirstChar { if (it.isLowerCase()) it.titlecase() else it.toString() }
            parts += "$metric ${target.progress} / ${target.value}"
        }
        val budget = model.budget
        if (budget != null && budget.configured && budget.amount.isNotBlank()) {
            val amount = budget.amount.toDoubleOrNull()
            val spent = budget.spent.toDoubleOrNull()
            if (amount != null && amount > 0 && spent != null) {
                val pct = ((spent / amount) * 1000).toInt() / 10.0
                parts += "Budget used $pct%"
            } else {
                parts += "Budget ${budget.amount}"
            }
        }
        model.marketing?.roas?.takeIf { it.isNotBlank() }?.let { parts += "ROAS ${it}x observed" }
        model.marketing?.pacing?.takeIf { it.isNotBlank() }?.let { parts += it }
        return parts.joinToString(" · ")
    }

    /** KPI tiles for surface strips — omit blanks; never invent zeros. */
    fun surfaceKpis(model: OperatingProjectionDto?): List<Pair<String, String>> {
        if (model == null) return emptyList()
        val out = mutableListOf<Pair<String, String>>()
        val people = model.participants.size.takeIf { it > 0 }
        if (people != null) out += "People" to people.toString()
        val channels = model.life?.channels?.size?.takeIf { it > 0 }
        if (channels != null) out += "Channels" to channels.toString()
        model.finance?.payable?.takeIf { it.isNotBlank() && it != "0" && it != "0.0000" }
            ?.let { out += "AP open" to "₹$it" }
        model.attention.size.takeIf { it > 0 }?.let { out += "Alerts" to it.toString() }
        return out
    }

    fun todayKpis(model: OperatingProjectionDto?): List<Pair<String, String>> {
        if (model == null) return emptyList()
        val out = mutableListOf<Pair<String, String>>()
        val activity = model.pulseMetrics.orEmpty().firstOrNull { it.code.equals("ACTIVITY", true) }
        activity?.metrics?.forEach { m ->
            val label = m.label.ifBlank { m.key }
            if (label.isNotBlank() && m.value.isNotBlank()) out += label to m.value
        }
        if (out.isEmpty()) {
            val open = model.activity.count {
                val s = (it.status ?: it.badge ?: "").uppercase()
                s.isBlank() || s == "OPEN" || s == "IN_PROGRESS" || s == "PLANNED"
            }.takeIf { model.activity.isNotEmpty() }
            val done = model.activity.count {
                val s = (it.status ?: it.badge ?: "").uppercase()
                s == "DONE" || s == "SETTLED" || s == "COMPLETE"
            }.takeIf { model.activity.isNotEmpty() }
            if (open != null) out += "Open" to open.toString()
            if (done != null) out += "Done" to done.toString()
        }
        model.finance?.eligibleCost?.takeIf { it.isNotBlank() && it != "0" && it != "0.0000" }
            ?.let { out += "Money in motion" to "₹$it" }
            ?: model.finance?.cashPaid?.takeIf { it.isNotBlank() && it != "0" && it != "0.0000" }
                ?.let { out += "Paid" to "₹$it" }
        return out.take(3)
    }

    fun ownCanvasBrush(): Brush = Brush.verticalGradient(
        listOf(
            BusinessTokens.Colors.MARKETING_OWNCanvasTop,
            BusinessTokens.Colors.MARKETING_OWNCanvas,
            BusinessTokens.Colors.MARKETING_OWNCanvasDeep,
        ),
    )
}

// region Headers

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OwnMarketingHeroHeader(
    projection: OperatingProjectionDto?,
    momentTitle: String?,
    palette: HubPalette,
) {
    val title = projection?.title?.takeIf { it.isNotBlank() }
        ?: momentTitle?.takeIf { it.isNotBlank() }
        ?: projection?.subtypeLabel?.takeIf { it.isNotBlank() }
        ?: "Own Business Campaign"

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(
            "$title Pulse",
            color = palette.text,
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )

        val owner = projection?.role?.replace('_', ' ')?.trim()?.takeIf { it.isNotEmpty() }
        val party = projection?.partyName?.trim()?.takeIf { it.isNotEmpty() }
        val subtitle = listOfNotNull(owner?.let { "Owner $it" }, party).joinToString(" · ")
        if (subtitle.isNotEmpty()) {
            Text(
                subtitle,
                color = BusinessTokens.Colors.MARKETING_OWNAccentSoft,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                fontFamily = PlusJakartaSans,
            )
        }

        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            OwnChip(label = "Own Business Campaign", selected = true)
            val campaign = projection?.title?.takeIf { it.isNotBlank() && it != title }
            if (campaign != null) OwnChip(label = campaign)
            val periodParts = listOfNotNull(
                projection?.startDate?.take(7)?.takeIf { it.isNotBlank() },
                projection?.endDate?.take(7)?.takeIf { it.isNotBlank() },
            ).distinct().sorted()
            val periodText = periodParts.joinToString("–")
            val currency = projection?.currency?.trim()?.takeIf { it.isNotEmpty() }
            val meta = listOfNotNull(periodText.takeIf { it.isNotEmpty() }, currency).joinToString(" · ")
            if (meta.isNotEmpty()) OwnChip(label = meta)
        }

        val tagline = projection?.tagline?.takeIf { it.isNotBlank() } ?: OwnMarketingHub.TAGLINE
        val heroStats = OwnMarketingHub.buildHeroStats(projection)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(
                    Brush.linearGradient(
                        colors = listOf(
                            BusinessTokens.Colors.MARKETING_OWNHeroStart,
                            BusinessTokens.Colors.MARKETING_OWNHeroEnd,
                        ),
                        start = Offset(0f, 0f),
                        end = Offset(900f, 400f),
                    ),
                )
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                "${title.uppercase()} · OWN BUSINESS",
                color = BusinessTokens.Colors.MARKETING_OWNLabel,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            Text(
                tagline,
                color = Color.White,
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            if (heroStats.isNotEmpty()) {
                Text(
                    heroStats,
                    color = BusinessTokens.Colors.MARKETING_OWNLabel,
                    fontSize = 12.sp,
                    fontFamily = PlusJakartaSans,
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OwnMarketingTabHeader(
    tab: OperatingTab,
    projection: OperatingProjectionDto?,
    momentTitle: String?,
) {
    val heading = when (tab) {
        OperatingTab.MOMENTS -> "Moments"
        OperatingTab.LIFE -> "Life"
        OperatingTab.MEMORY -> "Memory"
        else -> "Pulse"
    }
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
            heading,
            color = BusinessTokens.Colors.MARKETING_OWNLabel,
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        // Section title (e.g. "Campaigns & commitments") is drawn once, on the board below.
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            OwnChip(label = "Own Business Campaign", selected = true)
            val name = (projection?.title ?: momentTitle)?.trim()?.takeIf { it.isNotEmpty() }
            if (name != null) OwnChip(label = name)
        }
    }
}

@Composable
private fun OwnChip(label: String, selected: Boolean = false) {
    Text(
        label,
        color = if (selected) Color.White else BusinessTokens.Colors.MARKETING_OWNHint,
        fontSize = 12.sp,
        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
        fontFamily = PlusJakartaSans,
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(if (selected) BusinessTokens.Colors.MARKETING_OWNAccent else BusinessTokens.Colors.MARKETING_OWNInset)
            .border(
                1.dp,
                if (selected) BusinessTokens.Colors.MARKETING_OWNAccentSoft else BusinessTokens.Colors.MARKETING_OWNAccent.copy(alpha = 0.25f),
                RoundedCornerShape(50),
            )
            .padding(horizontal = 12.dp, vertical = 8.dp),
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OwnMarketingMomentsStrip(
    projection: OperatingProjectionDto?,
    palette: HubPalette,
) {
    val title = projection?.title?.takeIf { it.isNotBlank() }
        ?: projection?.partyName?.takeIf { it.isNotBlank() }
        ?: "Own Business Campaign"
    val kpis = OwnMarketingHub.surfaceKpis(projection)
    val status = projection?.marketing?.campaignStatus?.takeIf { it.isNotBlank() }
    OwnSurfaceStripCard(palette = palette) {
        Text(
            "ACTIVE MOMENT",
            color = BusinessTokens.Colors.MARKETING_OWNAccentSoft,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        Text(
            title,
            color = palette.text,
            fontSize = 20.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            OwnChip(label = "Own Growth", selected = true)
            if (status != null) OwnChip(label = status)
            else OwnChip(label = "Campaign live")
        }
        if (kpis.isNotEmpty()) {
            OwnKpiRow(kpis, palette)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OwnMarketingLifeStrip(
    projection: OperatingProjectionDto?,
    palette: HubPalette,
) {
    val title = projection?.title?.takeIf { it.isNotBlank() }
        ?: projection?.partyName?.takeIf { it.isNotBlank() }
        ?: "Own Business Campaign"
    val today = java.time.LocalDate.now().toString()
    val kpis = OwnMarketingHub.todayKpis(projection)
    OwnSurfaceStripCard(palette = palette) {
        Text(
            "$title · today",
            color = palette.text,
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            OwnChip(label = "Today · $today", selected = true)
            OwnChip(label = projection?.marketing?.campaignStatus?.takeIf { it.isNotBlank() } ?: "Campaign live")
        }
        if (kpis.isNotEmpty()) {
            OwnKpiRow(kpis, palette)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OwnMarketingMemoryStrip(
    projection: OperatingProjectionDto?,
    palette: HubPalette,
) {
    val title = projection?.title?.takeIf { it.isNotBlank() }
        ?: projection?.partyName?.takeIf { it.isNotBlank() }
        ?: "Own Business Campaign"
    val period = listOfNotNull(
        projection?.startDate?.take(7)?.takeIf { it.isNotBlank() },
        projection?.endDate?.take(7)?.takeIf { it.isNotBlank() },
    ).distinct().joinToString("–")
    val heroStats = OwnMarketingHub.buildHeroStats(projection)
    OwnSurfaceStripCard(palette = palette) {
        Text(
            "MEMORY · THIS CAMPAIGN",
            color = BusinessTokens.Colors.MARKETING_OWNAccentSoft,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        Text(
            "$title · memory",
            color = palette.text,
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (period.isNotEmpty()) OwnChip(label = period, selected = true)
            projection?.title?.takeIf { it.isNotBlank() }?.let { OwnChip(label = it) }
        }
        if (heroStats.isNotBlank()) {
            Text(
                heroStats,
                color = palette.muted,
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
        }
    }
}

@Composable
private fun OwnSurfaceStripCard(
    palette: HubPalette,
    content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(palette.card)
            .border(1.dp, palette.border, RoundedCornerShape(20.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        content = content,
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun OwnKpiRow(kpis: List<Pair<String, String>>, palette: HubPalette) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        kpis.forEach { (label, value) ->
            Column(
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(BusinessTokens.Colors.MARKETING_OWNInset)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
            ) {
                Text(label, color = palette.muted, fontSize = 11.sp, fontFamily = PlusJakartaSans)
                Text(
                    value,
                    color = palette.text,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    fontFamily = PlusJakartaSans,
                )
            }
        }
    }
}

// endregion

// region Section cards

@Composable
fun OwnMarketingWidgetCards(
    widgets: List<OperatingWidgetDto>,
    financeVisible: Boolean,
    palette: HubPalette,
    onOpenSources: (String) -> Unit,
    onViewAll: (() -> Unit)? = null,
    /** Own view-all ×17 (`ClientMarketingViewAllSheet` variant OWN); null keeps legacy P04-only. */
    onViewAllWidget: ((String) -> Unit)? = null,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        widgets.forEach { w ->
            val cov = WidgetCoveragePresentation.fromServer(w.coverage)
            val metricLine = w.metrics.joinToString(" · ") { m ->
                val mCov = WidgetCoveragePresentation.fromServer(m.coverage)
                val valueText = when {
                    !mCov.showValue || m.value == null -> mCov.label
                    else -> "${m.value}${m.unit?.let { " $it" }.orEmpty()}"
                }
                "${m.label.ifBlank { m.key.ifBlank { "metric" } }}: $valueText"
            }
            OwnSectionCard(
                displayCode = OwnMarketingHub.displayCode(w.widgetId, w.displayCode),
                title = OwnMarketingHub.displayTitle(w.widgetId, w.title),
                detail = when {
                    !financeVisible && w.financeOnly -> "Finance redacted for your role"
                    metricLine.isBlank() -> cov.label
                    else -> metricLine
                },
                why = w.why,
                palette = palette,
                onViewAll = when {
                    onViewAllWidget != null && OWN_VIEW_ALL.spec(w.widgetId, OWN_VARIANT) != null -> {
                        { onViewAllWidget(w.widgetId.uppercase()) }
                    }
                    w.widgetId == "P04" -> onViewAll
                    else -> null
                },
                onClick = if (cov.showSources || w.sourceEventIds.isNotEmpty()) {
                    { onOpenSources(w.widgetId) }
                } else {
                    null
                },
            )
        }
    }
}

@Composable
fun OwnMarketingPulseGroups(
    groups: List<OperatingPulseMetricGroupDto>,
    palette: HubPalette,
    onViewAllAttention: () -> Unit,
    onViewAllWidget: ((String) -> Unit)? = null,
    projection: OperatingProjectionDto? = null,
    onEditActivity: ((String) -> Unit)? = null,
) {
    val activityRows = remember(projection?.activity) {
        projection?.activity
            ?.filter { it.eventType.equals("ACTIVITY", ignoreCase = true) }
            ?.take(5)
            ?.map { row ->
                val stage = row.lifecycleStage?.let { MarketingTaxonomy.stageLabel(it) }
                val family = row.channelFamily?.let { MarketingTaxonomy.familyLabel(it) }
                val scope = row.activityScope?.let {
                    if (MarketingTaxonomy.scopeCode(it) == "CHANNEL") "Channel" else "Campaign"
                }
                val sub = listOfNotNull(stage, scope, family, row.channelName).filter { it.isNotBlank() }.joinToString(" · ")
                val title = if (sub.isBlank()) row.title else "${row.title} · $sub"
                Triple(title, row.badge ?: row.status ?: "Open", row.id)
            }
            .orEmpty()
    }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        groups.forEach { group ->
            val widgetId = OWN_VIEW_ALL.widgetForPulseGroup(group.code)
            val isActivity = group.code.equals("ACTIVITY", ignoreCase = true)
            OwnSectionCard(
                displayCode = OwnMarketingHub.pulseGroupDisplayCode(group.code, group.displayCode),
                title = ownPulseGroupTitle(group.code),
                metrics = group.metrics.map { m ->
                    (m.label.ifBlank { m.key }) to m.value
                },
                editableRows = if (isActivity) activityRows else emptyList(),
                why = group.why,
                palette = palette,
                onViewAll = when {
                    onViewAllWidget != null && widgetId != null -> {
                        { onViewAllWidget(widgetId) }
                    }
                    group.code.equals("ATTENTION", ignoreCase = true) -> onViewAllAttention
                    else -> null
                },
                onEditActivity = onEditActivity,
            )
        }
    }
}

@Composable
fun OwnMarketingBoardSections(
    sections: List<OperatingBoardSectionDto>,
    heading: String,
    palette: HubPalette,
    /** Board section (M1…ME4) → Own view-all widget (M01…ME04). */
    onViewAllWidget: ((String) -> Unit)? = null,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(
            heading,
            color = palette.text,
            fontSize = 15.sp,
            fontWeight = FontWeight.Medium,
            fontFamily = PlusJakartaSans,
        )
        if (sections.isEmpty()) {
            OwnSectionCard(
                displayCode = null,
                title = "This campaign",
                detail = "Nothing recorded yet.",
                palette = palette,
            )
        } else {
            sections.forEach { section ->
                OwnSectionCard(
                    displayCode = section.displayCode,
                    title = section.title,
                    detail = section.detail.ifBlank { "Nothing recorded yet." },
                    metrics = section.metrics.map { m ->
                        (m.label.ifBlank { m.key }) to m.value
                    },
                    rows = section.rows.map { row ->
                        val amount = row.amount?.let { " · $it" }.orEmpty()
                        val badge = row.badge ?: row.eventType.replace('_', ' ')
                        (row.title + amount) to badge
                    },
                    why = section.why,
                    palette = palette,
                    onViewAll = run {
                        val widgetId = OWN_VIEW_ALL.widgetForSection(section.code.ifBlank { section.displayCode.orEmpty() })
                        if (onViewAllWidget != null && widgetId != null) {
                            { onViewAllWidget(widgetId) }
                        } else {
                            null
                        }
                    },
                )
            }
        }
    }
}

private val OWN_VIEW_ALL = com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll
private val OWN_VARIANT = com.example.momentra.ui.shell.business.marketing.MarketingVariant.OWN

private fun ownPulseGroupTitle(code: String): String = when (code.uppercase()) {
    "TARGET_BUDGET" -> "Target & budget"
    "FINANCE" -> "Finance"
    "PAYMENT_READINESS" -> "Payment readiness"
    "ATTENTION" -> "Needs Attention"
    "ACTIVITY" -> "Activity"
    else -> code.replace('_', ' ')
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun OwnSectionCard(
    displayCode: String?,
    title: String,
    detail: String? = null,
    metrics: List<Pair<String, String>> = emptyList(),
    rows: List<Pair<String, String>> = emptyList(),
    editableRows: List<Triple<String, String, String?>> = emptyList(),
    why: String? = null,
    palette: HubPalette,
    onViewAll: (() -> Unit)? = null,
    onClick: (() -> Unit)? = null,
    onEditActivity: ((String) -> Unit)? = null,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(palette.card)
            .border(1.dp, palette.border, RoundedCornerShape(20.dp))
            .then(
                if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier,
            )
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f, fill = false),
            ) {
                displayCode?.trim()?.takeIf { it.isNotEmpty() }?.let { code ->
                    Text(
                        code,
                        color = BusinessTokens.Colors.MARKETING_OWNAccentSoft,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = PlusJakartaSans,
                    )
                }
                Text(
                    title,
                    color = palette.text,
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = PlusJakartaSans,
                )
            }
            if (onViewAll != null) {
                Text(
                    "View all ›",
                    color = BusinessTokens.Colors.MARKETING_OWNAccentSoftLink,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = PlusJakartaSans,
                    modifier = Modifier
                        .clickable(onClick = onViewAll)
                        .padding(start = 8.dp),
                )
            }
        }
        if (metrics.isNotEmpty()) {
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                metrics.forEach { (label, value) ->
                    Column(
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(BusinessTokens.Colors.MARKETING_OWNInset)
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                    ) {
                        Text(label, color = palette.muted, fontSize = 11.sp, fontFamily = PlusJakartaSans)
                        Text(
                            value,
                            color = palette.text,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            fontFamily = PlusJakartaSans,
                        )
                    }
                }
            }
        }
        detail?.takeIf { it.isNotBlank() }?.let {
            Text(it, color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
        }
        rows.forEach { (rowTitle, badge) ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(BusinessTokens.Colors.MARKETING_OWNInset)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    rowTitle,
                    color = palette.text,
                    fontSize = 13.sp,
                    fontFamily = PlusJakartaSans,
                    modifier = Modifier.weight(1f),
                )
                Text(badge, color = palette.accent, fontSize = 11.sp, fontFamily = PlusJakartaSans)
            }
        }
        editableRows.forEach { (rowTitle, badge, activityId) ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(BusinessTokens.Colors.MARKETING_OWNInset)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    rowTitle,
                    color = palette.text,
                    fontSize = 13.sp,
                    fontFamily = PlusJakartaSans,
                    modifier = Modifier.weight(1f),
                )
                Text(badge, color = palette.accent, fontSize = 11.sp, fontFamily = PlusJakartaSans)
                if (activityId != null && onEditActivity != null) {
                    Text(
                        "Edit",
                        color = BusinessTokens.Colors.MARKETING_OWNAccentSoftLink,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        fontFamily = PlusJakartaSans,
                        modifier = Modifier.clickable { onEditActivity(activityId) },
                    )
                }
            }
        }
        why?.takeIf { it.isNotBlank() }?.let {
            Text(it, color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
        }
    }
}

// endregion

// region Quick Adds

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun OwnMarketingQuickAddHub(
    projection: OperatingProjectionDto?,
    palette: HubPalette,
    onOpenCapture: (String) -> Unit,
    onOpenMasters: (String) -> Unit,
    onChromeOnly: (String) -> Unit = {},
) {
    val writeAdds = projection?.quickAdds.orEmpty()
    val hub = projection?.quickAddHub
    val groups = hub?.groups.orEmpty()
    var query by remember { mutableStateOf("") }
    val theme = remember { OperatingV12Theme.marketingOwn() }

    fun matchesQuery(label: String, subtitle: String?, code: String = ""): Boolean {
        val q = query.trim()
        if (q.isEmpty()) return true
        val title = MarketingHubTiles.title(code, label)
        return label.contains(q, ignoreCase = true) ||
            title.contains(q, ignoreCase = true) ||
            code.contains(q, ignoreCase = true) ||
            (subtitle?.contains(q, ignoreCase = true) == true)
    }

    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Header card — eyebrow, title, tagline, meta, search (matches iOS OwnMarketingHub.swift)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(palette.card)
                .border(1.dp, palette.border, RoundedCornerShape(20.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                "QUICK ADDS · v5",
                color = BusinessTokens.Colors.MARKETING_OWNAccentSoft,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            Text(
                "Quick Adds",
                color = palette.text,
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            Text(
                projection?.tagline?.takeIf { it.isNotBlank() } ?: OwnMarketingHub.TAGLINE,
                color = palette.accent,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = PlusJakartaSans,
            )
            val meta = listOfNotNull(
                projection?.partyName?.takeIf { it.isNotBlank() },
                projection?.title?.takeIf { it.isNotBlank() },
                "Own",
                projection?.currency?.takeIf { it.isNotBlank() },
            ).joinToString(" · ")
            if (meta.isNotEmpty()) {
                Text(meta, color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            }
            BasicTextField(
                value = query,
                onValueChange = { query = it },
                singleLine = true,
                textStyle = TextStyle(color = palette.text, fontSize = 13.sp, fontFamily = PlusJakartaSans),
                cursorBrush = SolidColor(palette.accent),
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(BusinessTokens.Colors.MARKETING_OWNInset)
                    .border(1.dp, palette.border, RoundedCornerShape(12.dp))
                    .padding(12.dp),
                decorationBox = { inner ->
                    if (query.isEmpty()) {
                        Text("Search actions…", color = palette.muted, fontSize = 13.sp, fontFamily = PlusJakartaSans)
                    }
                    inner()
                },
            )
        }

        // Empty state when no quick adds available
        val hasAnyTiles = groups.isNotEmpty() || writeAdds.isNotEmpty()
        if (!hasAnyTiles) {
            BusinessEmptyState(
                title = "No quick adds yet",
                body = "This campaign has no Quick Add tiles ready. Check back after setup is complete.",
                accent = palette.accent,
                glyph = "📋",
                compact = true,
            )
        }

        if (groups.isNotEmpty()) {
            var shown = 0
            groups.forEach { group ->
                val tiles = group.tiles.filter { matchesQuery(it.label, it.subtitle, it.code) }
                if (tiles.isEmpty()) return@forEach
                shown += tiles.size
                OperatingV12ActionTileGrid(
                    title = MarketingHubTiles.sectionTitle(group.id, group.title, tiles.size),
                    trailing = MarketingHubTiles.sectionTrailing(group.id),
                    items = tiles.map { tile ->
                        val unavailable = tile.chromeOnly && tile.mapsTo.isNullOrBlank()
                        OperatingV12GridItem(
                            id = tile.code,
                            title = MarketingHubTiles.title(tile.code, tile.label),
                            subtitle = if (unavailable) "Unavailable" else MarketingHubTiles.subtitle(tile.code, tile.subtitle, own = true),
                            icon = TradingChromeIcons.hubDrawable(tile.code),
                        )
                    },
                    theme = theme,
                    onOpen = { item ->
                        val tile = tiles.first { it.code == item.id }
                        when {
                            tile.kind.equals("WRITE", true) -> onOpenCapture(tile.code)
                            !tile.mapsTo.isNullOrBlank() -> onOpenCapture(tile.mapsTo!!)
                            tile.code in setOf(
                                "VENDORS_CREATORS", "VENDOR_RATES",
                                "CHANNELS_TEAMS", "INVITE_QR",
                            ) -> onOpenMasters(
                                when (tile.code) {
                                    "VENDOR_RATES" -> "Catalogue"
                                    "CHANNELS_TEAMS" -> "Channels"
                                    "INVITE_QR" -> "People"
                                    else -> "Principals"
                                },
                            )
                            tile.chromeOnly -> onChromeOnly(tile.code)
                            else -> onOpenCapture(tile.code)
                        }
                    },
                )
            }
            if (shown == 0 && query.isNotBlank()) {
                Text("No actions match.", color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            }
        } else {
            val filteredWriteAdds = writeAdds.filter { add ->
                matchesQuery(add.label, null, add.code)
            }
            if (filteredWriteAdds.isNotEmpty()) {
                OperatingV12ActionTileGrid(
                    title = "Core actions · ${filteredWriteAdds.size}",
                    trailing = "Tap to record",
                    items = filteredWriteAdds.map { add ->
                        OperatingV12GridItem(
                            id = add.code,
                            title = MarketingHubTiles.title(add.code, add.label),
                            subtitle = MarketingHubTiles.subtitle(add.code, null, own = true),
                            icon = TradingChromeIcons.hubDrawable(add.code),
                        )
                    },
                    theme = theme,
                    onOpen = { item -> onOpenCapture(item.id) },
                )
            } else if (query.isNotBlank() && writeAdds.isNotEmpty()) {
                Text("No actions match.", color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(BusinessTokens.Colors.MARKETING_OWNInset.copy(alpha = 0.55f))
                .border(
                    1.dp,
                    BusinessTokens.Colors.MARKETING_OWNAccentSoft.copy(alpha = 0.35f),
                    RoundedCornerShape(16.dp),
                )
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                "Why these tiles save differently",
                color = BusinessTokens.Colors.MARKETING_OWNAccentSoft,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            Text(
                "• Spend ≠ payment · Invoice ≠ collection\n• Attributed sales ≠ ledger revenue\n• Empty ≠ zero · Approval ≠ disbursement\n• Invoice & Collection unavailable in Own Business — server-rejected\n• Results are measured, never booked as income",
                color = BusinessTokens.Colors.MARKETING_OWNHint,
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
        }
    }
}

@Composable
fun OwnGenerateBusinessStoryButton(
    @Suppress("UNUSED_PARAMETER") palette: HubPalette,
    onGenerateStory: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(
                Brush.horizontalGradient(
                    listOf(Color(0xFF4F46E5), Color(0xFF7C3AED)),
                ),
            )
            .clickable(onClick = onGenerateStory)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(
            "Generate Business Story",
            color = Color.White,
            fontSize = 16.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = PlusJakartaSans,
        )
        Text(
            "Eight pages from recorded activity",
            color = Color.White.copy(alpha = 0.85f),
            fontSize = 12.sp,
            fontFamily = PlusJakartaSans,
        )
    }
}

@Deprecated("Own saves use the shared top Saved toast (OperatingQaStates.showSaved) via MarketingQuickAddHost.")
@Composable
fun OwnQuickAddSavedToast(onDismiss: () -> Unit) {
    val pulse = rememberInfiniteTransition(label = "own-saved-pulse")
    val scale by pulse.animateFloat(
        initialValue = 0.92f,
        targetValue = 1.06f,
        animationSpec = infiniteRepeatable(
            animation = tween(700),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "own-saved-scale",
    )
    LaunchedEffect(Unit) {
        delay(2_750)
        onDismiss()
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(Color(0xFF16120E).copy(alpha = 0.95f))
            .border(1.dp, Color(0xFF10B981).copy(alpha = 0.45f), RoundedCornerShape(16.dp))
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            modifier = Modifier
                .size(28.dp)
                .scale(scale)
                .clip(CircleShape)
                .background(Color(0xFF10B981).copy(alpha = 0.22f))
                .border(1.5.dp, Color(0xFF10B981), CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            Text("✓", color = Color(0xFF10B981), fontSize = 14.sp, fontWeight = FontWeight.Bold)
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                "Saved · posted once",
                color = Color.White,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            Text(
                "Pulse · Moments · Life · Memory updated",
                color = Color(0xFF94A3B8),
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
        }
        Text(
            "View",
            color = Color(0xFF10B981),
            fontSize = 13.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = PlusJakartaSans,
            modifier = Modifier.clickable(onClick = onDismiss),
        )
    }
}

// endregion
