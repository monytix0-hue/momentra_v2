package com.example.momentra.ui.shell.business.marketing

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.WidgetSourceRowDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.shared.OperatingBadgeChip
import com.example.momentra.ui.shell.business.shared.OperatingChromeState
import com.example.momentra.ui.shell.business.shared.OperatingSheetChrome
import com.example.momentra.ui.shell.business.shared.OperatingSheetFrame
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.shell.business.shared.formatOperatingAmount
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.generated.BusinessTokens

/** MKT Client sheet chrome — indigo/violet on the campaign canvas (CLIENT_CAMPAIGN only). */
object ClientMarketingSheetTheme {
    fun sheet(): OperatingSheetTheme = OperatingSheetTheme(
        accent = BusinessTokens.Colors.MARKETINGAccent,
        accentSoft = BusinessTokens.Colors.MARKETINGAccentSoft,
        canvas = BusinessTokens.Colors.MARKETINGCanvas,
        surface = BusinessTokens.Colors.MARKETINGSurface,
        inset = BusinessTokens.Colors.MARKETINGInset,
        border = BusinessTokens.Colors.MARKETINGAccent.copy(alpha = 0.28f),
        ink = Color.White,
        body = BusinessTokens.Colors.MARKETINGHint,
        warning = Color(0xFFF59E0B),
        negative = Color(0xFFF87171),
    )
}

/** One Client view-all sheet (Figma `5:34152`…`5:35605`). */
data class ClientViewAllSpec(
    val widgetId: String,
    val title: String,
    val figmaNodeId: String,
    /** Code the shared [OperatingSheetFrame] keys status chips / footer on. */
    val sheetCode: String,
    val footerCta: String,
    /** QUICK_ADD · ATTENTION · PAYMENT · MEMORY */
    val footerAction: String,
)

object ClientMarketingViewAll {
    private const val QUICK_ADD = "Open Quick Add"

    val SPECS: List<ClientViewAllSpec> = listOf(
        ClientViewAllSpec("P01", "Target & Budget", "5:34152", "TARGET_BUDGET", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("P02", "Finance", "5:34417", "FINANCE", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("P03", "Payment Readiness", "5:34337", "PAYMENT_READINESS", "Record payment", "PAYMENT"),
        ClientViewAllSpec("P04", "Needs Attention", "5:34250", "ATTENTION", "Resolve all", "ATTENTION"),
        ClientViewAllSpec("P05", "Activity", "5:34510", "ACTIVITY", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("M01", "Campaign / Moment", "5:34603", "M1", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("M02", "People", "5:34702", "M2", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("M03", "Channels & Network", "5:34796", "M3", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("M04", "Open Commitments", "5:34884", "M4", "Resolve commitments", "ATTENTION"),
        ClientViewAllSpec("L01", "Current Campaign", "5:34971", "L1", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("L02", "Channel Activity", "5:35053", "L2", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("L03", "Money Moving", "5:35160", "L3", "Record payment", "PAYMENT"),
        ClientViewAllSpec("L04", "People Today", "5:35253", "L4", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("ME01", "Monthly Memory", "5:35340", "ME1", "Open Memory", "MEMORY"),
        ClientViewAllSpec("ME02", "Money Memory", "5:35433", "ME2", "Open Memory", "MEMORY"),
        ClientViewAllSpec("ME03", "People & Activity", "5:35525", "ME3", "Open Memory", "MEMORY"),
        ClientViewAllSpec("ME04", "Patterns & Decisions", "5:35605", "ME4", "Open Memory", "MEMORY"),
    )

    fun spec(widgetId: String?): ClientViewAllSpec? =
        SPECS.firstOrNull { it.widgetId.equals(widgetId?.trim(), ignoreCase = true) }

    /**
     * Own Business view-all ×17 (Figma `5:39609`–`5:41413`). Same widget ids / chips as Client;
     * Own reads spend-led sources: orders target, eligible spend, AP only, observational
     * attributed sales (MKT-ATTRIBUTION), never SALE / INVOICE / COLLECTION, no collection alerts.
     */
    val OWN_SPECS: List<ClientViewAllSpec> = listOf(
        ClientViewAllSpec("P01", "Target & Budget", "5:39609", "TARGET_BUDGET", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("P02", "Finance", "5:39874", "FINANCE", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("P03", "Payment Readiness", "5:39794", "PAYMENT_READINESS", "Record payment", "PAYMENT"),
        ClientViewAllSpec("P04", "Needs Attention", "5:39707", "ATTENTION", "Resolve all", "ATTENTION"),
        ClientViewAllSpec("P05", "Activity", "5:39967", "ACTIVITY", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("M01", "Campaign / Moment", "5:40411", "M1", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("M02", "People", "5:40510", "M2", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("M03", "Channels & Network", "5:40604", "M3", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("M04", "Open Commitments", "5:40692", "M4", "Resolve commitments", "ATTENTION"),
        ClientViewAllSpec("L01", "Current Campaign", "5:40779", "L1", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("L02", "Channel Activity", "5:40861", "L2", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("L03", "Money Moving", "5:40968", "L3", "Record payment", "PAYMENT"),
        ClientViewAllSpec("L04", "People Today", "5:41061", "L4", QUICK_ADD, "QUICK_ADD"),
        ClientViewAllSpec("ME01", "Monthly Memory", "5:41148", "ME1", "Open Memory", "MEMORY"),
        ClientViewAllSpec("ME02", "Money Memory", "5:41241", "ME2", "Open Memory", "MEMORY"),
        ClientViewAllSpec("ME03", "People & Activity", "5:41333", "ME3", "Open Memory", "MEMORY"),
        ClientViewAllSpec("ME04", "Patterns & Decisions", "5:41413", "ME4", "Open Memory", "MEMORY"),
    )

    fun specs(variant: MarketingVariant): List<ClientViewAllSpec> = if (variant.isOwn) OWN_SPECS else SPECS

    fun spec(widgetId: String?, variant: MarketingVariant): ClientViewAllSpec? =
        specs(variant).firstOrNull { it.widgetId.equals(widgetId?.trim(), ignoreCase = true) }

    /** Board section code (M1 / L1 / L4 / L5 / ME1 …) → view-all widget id. */
    fun widgetForSection(code: String?): String? {
        val c = code?.trim()?.uppercase() ?: return null
        return when {
            c == "L5" -> "L04"
            Regex("^(M|L|ME)([1-4])$").matches(c) -> {
                val m = Regex("^(M|L|ME)([1-4])$").find(c)!!
                "${m.groupValues[1]}0${m.groupValues[2]}"
            }
            Regex("^(M|L|ME)0[1-4]$").matches(c) -> c
            else -> null
        }
    }

    /** Event types Own drill-downs never show (client billing). Mirrors server `MARKETING_OWN_HIDDEN_SOURCE_TYPES`. */
    val OWN_HIDDEN_SOURCE_TYPES: Set<String> = setOf("SALE", "INVOICE", "COLLECTION")

    /**
     * Rows a variant shows. Own drops client billing rows and any collection alert even if an
     * older server still sends them; Client is untouched.
     */
    fun visibleRows(rows: List<WidgetSourceRowDto>, variant: MarketingVariant): List<WidgetSourceRowDto> =
        if (!variant.isOwn) rows else rows.filterNot { it.eventType.uppercase() in OWN_HIDDEN_SOURCE_TYPES }

    /** Own MKT-ATTRIBUTION row label: observed outcome, never booked revenue. */
    fun ownRowCaption(row: WidgetSourceRowDto): String? =
        if (row.observational == true) "Attributed sales (observed) · not booked revenue" else null

    /** Pulse group code → widget id so every Pulse card gets its own View all. */
    fun widgetForPulseGroup(code: String): String? = when (code.uppercase()) {
        "TARGET_BUDGET" -> "P01"
        "FINANCE" -> "P02"
        "PAYMENT_READINESS" -> "P03"
        "ATTENTION" -> "P04"
        "ACTIVITY" -> "P05"
        else -> null
    }

    /** Status chips — same list the shared frame renders for [ClientViewAllSpec.sheetCode]. */
    fun statusChips(widgetId: String): List<String> =
        spec(widgetId)?.let { OperatingSheetChrome.statusFilters(it.sheetCode) } ?: listOf("All", "Open", "Done")

    /** Chip label → `/widgets/:id/sources?status=`. */
    fun statusQuery(chip: String?): String? = when (chip?.trim()?.lowercase()) {
        null, "" -> null
        "all" -> "all"
        "open" -> "open"
        "done" -> "done"
        "overdue" -> "overdue"
        "settled" -> "settled"
        else -> null
    }

    /** Chip label → `period=` (null keeps the historic unscoped load). */
    fun periodQuery(label: String?): String? = when (label?.trim()) {
        "This month" -> "this_month"
        "Last month" -> "last_month"
        "Custom range ›", "Custom range", "Custom" -> "custom"
        else -> null
    }
}

/**
 * Client view-all sheet: shared [OperatingSheetFrame] (period This month / Last month /
 * Custom + status chips) with rows from `GET /widgets/:widgetId/sources` filtered server-side.
 */
@Composable
fun ClientMarketingViewAllSheet(
    widgetId: String,
    momentId: String,
    model: OperatingProjectionDto,
    onDismiss: () -> Unit,
    onFooterAction: (String) -> Unit,
    repo: BusinessSliceRepository = remember { BusinessSliceRepository() },
    /** OWN = `OWN_BUSINESS_CAMPAIGN` view-all ×17 (magenta, Own node ids, spend-led rows). */
    variant: MarketingVariant = MarketingVariant.CLIENT,
) {
    val spec = ClientMarketingViewAll.spec(widgetId, variant) ?: return
    val theme = remember(variant) { MarketingVariantRules.sheetTheme(variant) }
    var rows by remember(widgetId) { mutableStateOf<List<WidgetSourceRowDto>>(emptyList()) }
    var formula by remember(widgetId) { mutableStateOf<String?>(null) }
    var error by remember(widgetId) { mutableStateOf<String?>(null) }
    var loading by remember(widgetId) { mutableStateOf(true) }
    var statusChip by remember(widgetId) { mutableStateOf<String?>(null) }
    var selectedRows by remember { mutableStateOf<Set<String>>(emptySet()) }
    val period = OperatingChromeState.periodFilter
    val from = OperatingChromeState.periodFrom
    val to = OperatingChromeState.periodTo

    LaunchedEffect(widgetId, momentId, statusChip, period, from, to) {
        loading = true
        repo.getWidgetSources(
            momentId = momentId,
            widgetId = widgetId,
            period = period,
            status = ClientMarketingViewAll.statusQuery(statusChip),
            from = if (period == "custom") from else null,
            to = if (period == "custom") to else null,
        ).fold(
            onSuccess = {
                rows = ClientMarketingViewAll.visibleRows(it.sources, variant)
                formula = it.formula.takeIf { f -> f.isNotBlank() }
                error = null
            },
            onFailure = { error = it.message ?: "Couldn't load this list." },
        )
        loading = false
    }

    OperatingSheetFrame(
        title = spec.title,
        eyebrow = "${if (variant.isOwn) OwnMarketingHubCodes.displayCode(widgetId) else ClientMarketingHubCodes.displayCode(widgetId)} · VIEW ALL",
        model = model,
        theme = theme,
        onDismiss = onDismiss,
        sheetCode = spec.sheetCode,
        visibleCount = { rows.size },
        totalCount = rows.size,
        onFooterAction = { action ->
            if (selectedRows.size > 1) {
                // Bulk action mode - open bulk sheet
                onFooterAction("BULK_$widgetId")
            } else {
                onFooterAction(action)
            }
        },
    ) { selected ->
        if (statusChip != selected) {
            LaunchedEffect(selected) { statusChip = selected }
        }
        formula?.let {
            Text(it, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        when {
            loading && rows.isEmpty() -> Text("Loading…", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            error != null && rows.isEmpty() -> Text(error.orEmpty(), color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            rows.isEmpty() -> Text(
                "Nothing here for this period yet.",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
            else -> {
                if (rows.size > 1) {
                    val allSelected = selectedRows.size == rows.size
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Checkbox(
                            checked = allSelected,
                            onCheckedChange = {
                                selectedRows = if (it) rows.map { row -> row.sourceEventId }.toSet() else emptySet()
                            },
                            colors = CheckboxDefaults.colors(
                                checkedColor = theme.accent,
                                uncheckedColor = theme.border,
                                checkmarkColor = Color.White,
                            ),
                        )
                        Text(
                            if (selectedRows.isEmpty()) "Select all" else if (allSelected) "Deselect all" else "${selectedRows.size} selected",
                            color = theme.accent,
                            fontFamily = PlusJakartaSans,
                            fontSize = 14.sp,
                            modifier = Modifier.clickable {
                                selectedRows = if (allSelected) emptySet() else rows.map { it.sourceEventId }.toSet()
                            },
                        )
                    }
                }
                rows.forEach { row ->
                    ClientViewAllRow(
                        row = row,
                        model = model,
                        theme = theme,
                        variant = variant,
                        isSelected = selectedRows.contains(row.sourceEventId),
                        onSelectionChange = { checked ->
                            selectedRows = if (checked) selectedRows + row.sourceEventId else selectedRows - row.sourceEventId
                        },
                    )
                }
            }
        }
    }
}

/** AN-* display codes without depending on the shared hub file (kept in sync with ClientMarketingHub). */
object ClientMarketingHubCodes {
    fun displayCode(widgetId: String): String = when (widgetId.uppercase()) {
        "P04" -> "AN-P01"
        "P01" -> "AN-P02"
        "P03" -> "AN-P03"
        "P02" -> "AN-P04"
        "P05" -> "AN-P05"
        else -> "AN-${widgetId.uppercase()}"
    }
}

/** Own AN-* codes — Own hub keeps Client's AN ordering (`OwnMarketingHub.anCodes`). */
object OwnMarketingHubCodes {
    fun displayCode(widgetId: String): String =
        com.example.momentra.ui.shell.business.shared.OwnMarketingHub.displayCode(widgetId.uppercase(), null)
            ?: ClientMarketingHubCodes.displayCode(widgetId)
}

@Composable
private fun ClientViewAllRow(
    row: WidgetSourceRowDto,
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
    variant: MarketingVariant = MarketingVariant.CLIENT,
    isSelected: Boolean = false,
    onSelectionChange: (Boolean) -> Unit = {},
) {
    Column(
        Modifier
            .fillMaxWidth()
            .then(
                if (isSelected) Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(theme.accent.copy(alpha = 0.1f))
                    .border(1.dp, theme.accent.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
                else Modifier,
            )
            .clickable {
                if (isSelected) {
                    onSelectionChange(false)
                } else {
                    // Navigate to capture sheet pre-filled
                    model.activity.firstOrNull { it.id == row.sourceEventId }?.let { OperatingChromeState.editing = it }
                }
            }
            .padding(vertical = 8.dp, horizontal = 4.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Checkbox(
                checked = isSelected,
                onCheckedChange = onSelectionChange,
                colors = CheckboxDefaults.colors(
                    checkedColor = theme.accent,
                    uncheckedColor = theme.border,
                    checkmarkColor = Color.White,
                ),
            )
            Spacer(Modifier.width(4.dp))
            Text(
                row.title.ifBlank { row.eventType.lowercase().replaceFirstChar { it.uppercase() } },
                color = if (isSelected) theme.accent else theme.ink,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
                fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                modifier = Modifier.weight(1f),
            )
            OperatingBadgeChip(
                row.ledgerStatus?.lowercase()?.replaceFirstChar { it.uppercase() }
                    ?: row.eventType.lowercase().replaceFirstChar { it.uppercase() },
                theme,
            )
        }
        val sub = listOfNotNull(
            (if (variant.isOwn) ClientMarketingViewAll.ownRowCaption(row) else null)
                ?: row.eventType.replace('_', ' ').lowercase().replaceFirstChar { it.uppercase() },
            row.occurredAt.take(10).takeIf { it.isNotBlank() },
        ).joinToString(" · ")
        Text(sub, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.padding(start = 40.dp))
        if (model.financeVisible && !row.amount.isNullOrBlank()) {
            Text(
                formatOperatingAmount(model.currency, row.amount, true),
                color = theme.accent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 13.sp,
                modifier = Modifier.padding(start = 40.dp),
            )
        }
    }
}
