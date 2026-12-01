package com.example.momentra.ui.shell.business.shared

/**
 * Figma Client Campaign hub (MKT-PULSE/MOMENTS/LIFE/MEMORY-v12 · MKT-HUB-v5).
 * Presentation only — binds to GET /operating + /widgets; no invented finance math.
 * Keep in lockstep with `ClientMarketingHub.swift` on iOS.
 */

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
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
import com.example.momentra.ui.shell.business.marketing.ClientHubTarget
import com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll
import com.example.momentra.ui.shell.business.marketing.MarketingClientModes
import com.example.momentra.ui.shell.business.marketing.MarketingClientUtilities
import com.example.momentra.ui.shell.business.marketing.MarketingMasterCopy
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.generated.BusinessTokens

object ClientMarketingHub {
    const val TYPE_CODE: String = ClientCampaignHubWidgets.TYPE_CODE
    const val TAGLINE: String = "Plan. Launch. Measure."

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

    fun isClient(typeCode: String?): Boolean =
        ClientCampaignHubWidgets.isClientCampaign(typeCode)

    fun displayTitle(widgetId: String, serverTitle: String): String =
        ClientCampaignHubWidgets.displayTitle(widgetId, serverTitle)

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

    fun presentWidgets(screen: String, widgets: List<OperatingWidgetDto>): List<OperatingWidgetDto> =
        ClientCampaignHubWidgets.presentForClient(screen, widgets).map { w ->
            w.copy(
                title = displayTitle(w.widgetId, w.title),
                displayCode = displayCode(w.widgetId, w.displayCode),
            )
        }

    fun tabHeading(tab: OperatingTab): String = when (tab) {
        OperatingTab.MOMENTS -> "Plan, people, and channels"
        OperatingTab.LIFE -> "How this campaign connects"
        OperatingTab.MEMORY -> "What stays on record"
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
        model.finance?.outstanding?.takeIf { it.isNotBlank() && it != "0" && it != "0.0000" }
            ?.let { parts += "AR ₹$it open" }
        model.marketing?.pacing?.takeIf { it.isNotBlank() }?.let { parts += it }
        return parts.joinToString(" · ")
    }

    /**
     * Client hub tile → target. HOLD / TRANSFER / REPRINT open their real utility sheets
     * (`5:32661` / `5:32839` / `5:32929`) before any `mapsTo` fallback; support tiles open the
     * Marketing masters tabs; WRITE tiles and NAV tiles with `mapsTo` open the QA sheet.
     */
    fun routeTile(tile: OperatingQuickAddHubTileDto): ClientHubTarget {
        val code = tile.code.trim().uppercase()
        if (MarketingClientUtilities.isUtility(code)) return ClientHubTarget.Utility(code)
        MarketingMasterCopy.tabForTile(code)?.let { return ClientHubTarget.Masters(it) }
        if (tile.kind.equals("WRITE", true)) {
            MarketingClientModes.forCode(code)?.let { return ClientHubTarget.Capture(it) }
        }
        tile.mapsTo?.takeIf { it.isNotBlank() }?.let { maps ->
            MarketingClientModes.forCode(maps)?.let { return ClientHubTarget.Capture(it) }
        }
        if (tile.chromeOnly) return ClientHubTarget.Unavailable(code)
        return MarketingClientModes.forCode(code)?.let { ClientHubTarget.Capture(it) } ?: ClientHubTarget.Unavailable(code)
    }

    /** Every Client widget card gets View all (Figma view-all ×17). */
    fun hasViewAll(widgetId: String): Boolean = ClientMarketingViewAll.spec(widgetId) != null

    fun clientCanvasBrush(): Brush = Brush.verticalGradient(
        listOf(
            BusinessTokens.Colors.MARKETINGCanvasTop,
            BusinessTokens.Colors.MARKETINGCanvas,
            BusinessTokens.Colors.MARKETINGCanvasDeep,
        ),
    )
}

// region Headers

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ClientMarketingHeroHeader(
    projection: OperatingProjectionDto?,
    momentTitle: String?,
    palette: HubPalette,
) {
    val title = projection?.title?.takeIf { it.isNotBlank() }
        ?: momentTitle?.takeIf { it.isNotBlank() }
        ?: projection?.subtypeLabel?.takeIf { it.isNotBlank() }
        ?: "Client Campaign"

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
        val subtitle = listOfNotNull(owner?.let { "Owner: $it" }, party).joinToString(" · ")
        if (subtitle.isNotEmpty()) {
            Text(
                subtitle,
                color = BusinessTokens.Colors.MARKETINGAccentSoft,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                fontFamily = PlusJakartaSans,
            )
        }

        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            ClientChip(label = "Client Campaign", selected = true)
            val campaign = projection?.title?.takeIf { it.isNotBlank() && it != title }
            if (campaign != null) ClientChip(label = campaign)
            val periodParts = listOfNotNull(
                projection?.startDate?.take(7)?.takeIf { it.isNotBlank() },
                projection?.endDate?.take(7)?.takeIf { it.isNotBlank() },
            ).distinct().sorted()
            val periodText = periodParts.joinToString("–")
            val currency = projection?.currency?.trim()?.takeIf { it.isNotEmpty() }
            val meta = listOfNotNull(periodText.takeIf { it.isNotEmpty() }, currency).joinToString(" · ")
            if (meta.isNotEmpty()) ClientChip(label = meta)
        }

        val tagline = projection?.tagline?.takeIf { it.isNotBlank() } ?: ClientMarketingHub.TAGLINE
        val heroStats = ClientMarketingHub.buildHeroStats(projection)
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(
                    Brush.linearGradient(
                        colors = listOf(
                            BusinessTokens.Colors.MARKETINGHeroStart,
                            BusinessTokens.Colors.MARKETINGHeroEnd,
                        ),
                        start = Offset(0f, 0f),
                        end = Offset(900f, 400f),
                    ),
                )
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                "${title.uppercase()} · CLIENT CAMPAIGN",
                color = BusinessTokens.Colors.MARKETINGLabel,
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
                    color = BusinessTokens.Colors.MARKETINGLabel,
                    fontSize = 12.sp,
                    fontFamily = PlusJakartaSans,
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ClientMarketingTabHeader(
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
            color = BusinessTokens.Colors.MARKETINGLabel,
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        Text(
            ClientMarketingHub.tabHeading(tab),
            color = BusinessTokens.Colors.MARKETINGAccentSoft,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            fontFamily = PlusJakartaSans,
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            ClientChip(label = "Client Campaign", selected = true)
            val name = (projection?.title ?: momentTitle)?.trim()?.takeIf { it.isNotEmpty() }
            if (name != null) ClientChip(label = name)
        }
    }
}

@Composable
private fun ClientChip(label: String, selected: Boolean = false) {
    Text(
        label,
        color = if (selected) Color.White else BusinessTokens.Colors.MARKETINGHint,
        fontSize = 12.sp,
        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
        fontFamily = PlusJakartaSans,
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(if (selected) BusinessTokens.Colors.MARKETINGAccent else BusinessTokens.Colors.MARKETINGInset)
            .border(
                1.dp,
                if (selected) BusinessTokens.Colors.MARKETINGAccentSoft else BusinessTokens.Colors.MARKETINGAccent.copy(alpha = 0.25f),
                RoundedCornerShape(50),
            )
            .padding(horizontal = 12.dp, vertical = 8.dp),
    )
}

// endregion

// region Section cards

@Composable
fun ClientMarketingWidgetCards(
    widgets: List<OperatingWidgetDto>,
    financeVisible: Boolean,
    palette: HubPalette,
    onOpenSources: (String) -> Unit,
    onViewAll: (() -> Unit)? = null,
    /** Opens `ClientMarketingViewAllSheet` for any widget id (P01…ME04). */
    onViewAllWidget: ((String) -> Unit)? = null,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        widgets.forEach { w ->
            val cov = WidgetCoveragePresentation.fromServer(w.coverage)
            val metricLine = w.metrics.joinToString(" · ") { m ->
                val mCov = WidgetCoveragePresentation.fromServer(m.coverage)
                val raw = m.value?.toString()?.takeIf { it.isNotBlank() }
                val valueText = when {
                    !mCov.showValue || raw == null -> mCov.label
                    else -> "$raw${m.unit?.let { " $it" }.orEmpty()}"
                }
                "${m.label.ifBlank { m.key.ifBlank { "metric" } }}: $valueText"
            }
            ClientSectionCard(
                displayCode = ClientMarketingHub.displayCode(w.widgetId, w.displayCode),
                title = ClientMarketingHub.displayTitle(w.widgetId, w.title),
                detail = when {
                    !financeVisible && w.financeOnly -> "Finance redacted for your role"
                    metricLine.isBlank() -> cov.label
                    else -> metricLine
                },
                why = w.why,
                palette = palette,
                onViewAll = when {
                    onViewAllWidget != null && ClientMarketingHub.hasViewAll(w.widgetId) -> {
                        { onViewAllWidget(w.widgetId) }
                    }
                    w.widgetId == "P04" -> onViewAll
                    else -> null
                },
                onClick = { onOpenSources(w.widgetId) },
            )
        }
    }
}

@Composable
fun ClientMarketingPulseGroups(
    groups: List<OperatingPulseMetricGroupDto>,
    palette: HubPalette,
    onViewAllAttention: () -> Unit,
    /** Pulse group → its own view-all (TARGET_BUDGET→P01 … ACTIVITY→P05). */
    onViewAllWidget: ((String) -> Unit)? = null,
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        groups.forEach { group ->
            ClientSectionCard(
                displayCode = ClientMarketingHub.pulseGroupDisplayCode(group.code, group.displayCode),
                title = clientPulseGroupTitle(group.code),
                metrics = group.metrics.map { m ->
                    (m.label.ifBlank { m.key }) to m.value
                },
                why = group.why,
                palette = palette,
                onViewAll = run {
                    val widgetId = ClientMarketingViewAll.widgetForPulseGroup(group.code)
                    when {
                        onViewAllWidget != null && widgetId != null -> {
                            { onViewAllWidget(widgetId) }
                        }
                        group.code.equals("ATTENTION", ignoreCase = true) -> onViewAllAttention
                        else -> null
                    }
                },
            )
        }
    }
}

@Composable
fun ClientMarketingBoardSections(
    sections: List<OperatingBoardSectionDto>,
    heading: String,
    palette: HubPalette,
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
            ClientSectionCard(
                displayCode = null,
                title = "This campaign",
                detail = "Nothing recorded yet.",
                palette = palette,
            )
        } else {
            sections.forEach { section ->
                ClientSectionCard(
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
                )
            }
        }
    }
}

private fun clientPulseGroupTitle(code: String): String = when (code.uppercase()) {
    "TARGET_BUDGET" -> "Target & Budget"
    "FINANCE" -> "Finance"
    "PAYMENT_READINESS" -> "Payment Readiness"
    "ATTENTION" -> "Needs Attention"
    "ACTIVITY" -> "Activity"
    else -> code.replace('_', ' ')
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ClientSectionCard(
    displayCode: String?,
    title: String,
    detail: String? = null,
    metrics: List<Pair<String, String>> = emptyList(),
    rows: List<Pair<String, String>> = emptyList(),
    why: String? = null,
    palette: HubPalette,
    onViewAll: (() -> Unit)? = null,
    onClick: (() -> Unit)? = null,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(palette.card)
            .border(1.dp, palette.border, RoundedCornerShape(20.dp))
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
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
                        color = BusinessTokens.Colors.MARKETINGAccentSoft,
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
                    color = BusinessTokens.Colors.MARKETINGAccentSoft,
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
                            .background(BusinessTokens.Colors.MARKETINGInset)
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
                    .background(BusinessTokens.Colors.MARKETINGInset)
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
        why?.takeIf { it.isNotBlank() }?.let {
            Text(it, color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
        }
    }
}

// endregion

// region Quick Adds

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ClientMarketingQuickAddHub(
    projection: OperatingProjectionDto?,
    palette: HubPalette,
    onOpenCapture: (String) -> Unit,
    onOpenMasters: (String) -> Unit,
    onChromeOnly: (String) -> Unit = {},
    /** HOLD / TRANSFER / REPRINT utility sheets; null keeps the legacy chrome-only path. */
    onOpenUtility: ((String) -> Unit)? = null,
) {
    val writeAdds = projection?.quickAdds.orEmpty()
    val hub = projection?.quickAddHub
    val groups = hub?.groups.orEmpty()
    var query by remember { mutableStateOf("") }
    val theme = remember { OperatingV12Theme.marketingClient() }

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
        // Header card — eyebrow, title, tagline, meta, search (matches iOS ClientMarketingHub.swift)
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
                color = BusinessTokens.Colors.MARKETINGAccentSoft,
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
                projection?.tagline?.takeIf { it.isNotBlank() } ?: ClientMarketingHub.TAGLINE,
                color = palette.accent,
                fontSize = 14.sp,
                fontWeight = FontWeight.SemiBold,
                fontFamily = PlusJakartaSans,
            )
            val meta = listOfNotNull(
                projection?.partyName?.takeIf { it.isNotBlank() },
                projection?.title?.takeIf { it.isNotBlank() },
                "Client",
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
                    .background(BusinessTokens.Colors.MARKETINGInset)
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
                        val unavailable = tile.chromeOnly && tile.mapsTo.isNullOrBlank() &&
                            MarketingMasterCopy.tabForTile(tile.code) == null
                        OperatingV12GridItem(
                            id = tile.code,
                            title = MarketingHubTiles.title(tile.code, tile.label),
                            subtitle = if (unavailable) "Unavailable" else MarketingHubTiles.subtitle(tile.code, tile.subtitle, own = false),
                            icon = TradingChromeIcons.hubDrawable(tile.code),
                        )
                    },
                    theme = theme,
                    onOpen = { item ->
                        val tile = tiles.first { it.code == item.id }
                        val route = ClientMarketingHub.routeTile(tile)
                        when {
                            onOpenUtility != null && route is ClientHubTarget.Utility -> onOpenUtility(route.code)
                            onOpenUtility != null && route is ClientHubTarget.Masters -> onOpenMasters(route.tab)
                            onOpenUtility != null && route is ClientHubTarget.Capture ->
                                onOpenCapture(if (tile.kind.equals("WRITE", true)) tile.code else tile.mapsTo ?: tile.code)
                            onOpenUtility != null && route is ClientHubTarget.Unavailable -> onChromeOnly(tile.code)
                            tile.kind.equals("WRITE", true) -> onOpenCapture(tile.code)
                            !tile.mapsTo.isNullOrBlank() -> onOpenCapture(tile.mapsTo!!)
                            tile.code in setOf(
                                "CLIENTS_VENDORS", "VENDORS_CREATORS", "SERVICES_RATE_CARD",
                                "VENDOR_RATES", "CHANNELS_TEAMS", "INVITE_QR",
                            ) -> onOpenMasters(
                                when (tile.code) {
                                    "SERVICES_RATE_CARD", "VENDOR_RATES" -> "Catalogue"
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
                            subtitle = MarketingHubTiles.subtitle(add.code, null, own = false),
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
                .background(BusinessTokens.Colors.MARKETINGInset.copy(alpha = 0.55f))
                .border(
                    1.dp,
                    BusinessTokens.Colors.MARKETINGAccentSoft.copy(alpha = 0.35f),
                    RoundedCornerShape(16.dp),
                )
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text(
                "Why these tiles save differently",
                color = BusinessTokens.Colors.MARKETINGAccentSoft,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            Text(
                "• Spend ≠ payment\n• Invoice ≠ collection\n• Client fee invoiced ≠ automatic P&L revenue\n• Attributed sales ≠ ledger revenue\n• Missing denominators stay unavailable — never 0%",
                color = BusinessTokens.Colors.MARKETINGHint,
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
        }
    }
}


// endregion
