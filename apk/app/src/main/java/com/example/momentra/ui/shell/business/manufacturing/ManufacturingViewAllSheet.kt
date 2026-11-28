package com.example.momentra.ui.shell.business.manufacturing

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.ManufacturingWidgetDetailDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.WidgetSourceRowDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.shared.OperatingChromeState
import com.example.momentra.ui.shell.business.shared.OperatingSheetFrame
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.shell.business.shared.formatOperatingAmount
import com.example.momentra.ui.theme.MadeToOrderAmber
import com.example.momentra.ui.theme.ManufacturingAmber
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * Plant / job View-all for the 18 manufacturing widgets. Rows come from
 * `GET /widgets/:id/sources` — never fabricated zeros.
 */
@Composable
fun ManufacturingViewAllSheet(
    widgetId: String,
    momentId: String,
    model: OperatingProjectionDto,
    onDismiss: () -> Unit,
    repo: BusinessSliceRepository = remember { BusinessSliceRepository() },
) {
    val subtype = model.subtype
    val canonical = ManufacturingWidgets.canonicalId(widgetId)
    val title = ManufacturingWidgets.title(canonical, subtype)
    val gstOff = ManufacturingWidgets.isHiddenGst(canonical, model.gstTracking)
    val mto = ManufacturingCapture.isMto(subtype)
    val accent = if (mto) MadeToOrderAmber.accent else ManufacturingAmber.accent
    // Amber-on-Zinc moment palette tokens — no hardcoded hex.
    val theme = OperatingSheetTheme(
        accent = accent,
        accentSoft = ManufacturingAmber.accentSoft,
        canvas = ManufacturingAmber.canvasDeep,
        surface = ManufacturingAmber.surface,
        inset = ManufacturingAmber.inset,
        border = ManufacturingAmber.chipStroke,
        ink = ManufacturingAmber.textPrimary,
        body = ManufacturingAmber.textBody,
        warning = ManufacturingAmber.warning,
        negative = ManufacturingAmber.negative,
    )
    var rows by remember(canonical) { mutableStateOf<List<WidgetSourceRowDto>>(emptyList()) }
    var detail by remember(canonical) { mutableStateOf<ManufacturingWidgetDetailDto?>(null) }
    var formula by remember(canonical) { mutableStateOf<String?>(null) }
    var error by remember(canonical) { mutableStateOf<String?>(null) }
    var loading by remember(canonical) { mutableStateOf(!gstOff) }
    var statusChip by remember(canonical) { mutableStateOf<String?>(null) }
    val period = OperatingChromeState.periodFilter
    val from = OperatingChromeState.periodFrom
    val to = OperatingChromeState.periodTo
    val eyebrow = if (mto) "$canonical · JOB VIEW ALL" else "$canonical · PLANT VIEW ALL"

    LaunchedEffect(canonical, momentId, period, from, to, gstOff, statusChip) {
        if (gstOff) {
            rows = emptyList()
            formula = null
            error = null
            loading = false
            return@LaunchedEffect
        }
        loading = true
        repo.getWidgetSources(
            momentId = momentId,
            widgetId = canonical,
            period = period,
            status = statusChip?.takeIf { it.isNotBlank() && !it.equals("All", true) },
            from = if (period == "custom") from else null,
            to = if (period == "custom") to else null,
        ).fold(
            onSuccess = {
                rows = it.sources
                formula = it.formula.takeIf { f -> f.isNotBlank() }
                detail = it.manufacturing
                error = null
            },
            onFailure = {
                rows = emptyList()
                error = it.message
            },
        )
        loading = false
    }

    OperatingSheetFrame(
        title = title,
        eyebrow = eyebrow,
        model = model,
        theme = theme,
        onDismiss = onDismiss,
        sheetCode = canonical,
        visibleCount = { rows.size },
        totalCount = rows.size,
    ) { selected ->
        if (statusChip != selected) {
            LaunchedEffect(selected) { statusChip = selected }
        }
        // P1 drill-down: widget `manufacturing` from sources, else the projection block.
        val sections = ManufacturingP1.detailSections(
            detail ?: ManufacturingP1.detailFromProjection(canonical, model.manufacturing),
            model.currency,
        )
        if (!gstOff) sections.forEach { ManufacturingDetailSection(it, theme) }
        when {
            gstOff -> Text(
                "GST Position is hidden while GST tracking is off.",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
            loading && rows.isEmpty() -> Text("Loading…", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            error != null && rows.isEmpty() -> Text(error ?: "", color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            rows.isEmpty() && sections.isEmpty() -> Text(
                ManufacturingWidgets.emptyMessage(canonical, subtype),
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
            rows.isEmpty() -> Unit
            else -> {
                formula?.let {
                    Text(it, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
                rows.forEach { row ->
                    ManufacturingSourceRow(row, model.currency, theme)
                }
            }
        }
    }
}

@Composable
private fun ManufacturingSourceRow(
    row: WidgetSourceRowDto,
    currency: String?,
    theme: OperatingSheetTheme,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(theme.inset)
            .border(1.dp, theme.border, RoundedCornerShape(12.dp))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(
            row.title.ifBlank { row.eventType },
            color = theme.ink,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 14.sp,
        )
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            row.eventType.takeIf { it.isNotBlank() }?.let {
                Text(it, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
            row.ledgerStatus?.takeIf { it.isNotBlank() }?.let {
                Text(it, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
            row.occurredAt.take(10).takeIf { it.isNotBlank() }?.let {
                Text(it, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
            row.amount?.takeIf { it.isNotBlank() }?.let {
                Text(
                    formatOperatingAmount(currency, it),
                    color = theme.ink,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                )
            }
        }
    }
}

/** One P1 detail block (low stock, shortages, warehouses, costing, batches, job P&L, quotes). */
@Composable
private fun ManufacturingDetailSection(section: ManufacturingP1.DetailSection, theme: OperatingSheetTheme) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(theme.inset)
            .border(1.dp, theme.border, RoundedCornerShape(12.dp))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(section.title, color = theme.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
        section.rows.forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(row.label, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.weight(1f))
                Text(row.value, color = if (row.warning) theme.warning else theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.weight(1.4f))
            }
        }
    }
}
