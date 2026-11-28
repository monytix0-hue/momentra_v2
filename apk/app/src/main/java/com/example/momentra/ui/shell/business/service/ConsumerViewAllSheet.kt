package com.example.momentra.ui.shell.business.service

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
import com.example.momentra.data.api.ConsumerWidgetDetailDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.WidgetSourceRowDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.shared.ConsumerP1Cards
import com.example.momentra.ui.shell.business.shared.OperatingChromeState
import com.example.momentra.ui.shell.business.shared.OperatingSheetFrame
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.shell.business.shared.formatOperatingAmount
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * BrightCare View-all for the 18 Consumer Services widgets. Rows come from
 * `GET /widgets/:id/sources` — never fabricated zeros.
 */
@Composable
fun ConsumerViewAllSheet(
    widgetId: String,
    momentId: String,
    model: OperatingProjectionDto,
    onDismiss: () -> Unit,
    repo: BusinessSliceRepository = remember { BusinessSliceRepository() },
) {
    val canonical = ConsumerCapture.canonicalId(widgetId)
    val title = ConsumerCapture.title(canonical)
    val gstOff = ConsumerCapture.isHiddenGst(canonical, model.gstTracking)
    val theme: OperatingSheetTheme = SvcSheetTheme
    var rows by remember(canonical) { mutableStateOf<List<WidgetSourceRowDto>>(emptyList()) }
    var detail by remember(canonical) { mutableStateOf<ConsumerWidgetDetailDto?>(null) }
    var formula by remember(canonical) { mutableStateOf<String?>(null) }
    var error by remember(canonical) { mutableStateOf<String?>(null) }
    var loading by remember(canonical) { mutableStateOf(!gstOff) }
    var statusChip by remember(canonical) { mutableStateOf<String?>(null) }
    val period = OperatingChromeState.periodFilter
    val from = OperatingChromeState.periodFrom
    val to = OperatingChromeState.periodTo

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
                detail = it.consumer
                formula = it.formula.takeIf { f -> f.isNotBlank() }
                error = null
            },
            onFailure = {
                rows = emptyList()
                detail = null
                error = it.message
            },
        )
        loading = false
    }

    OperatingSheetFrame(
        title = title,
        eyebrow = "$canonical · BRIGHTCARE VIEW ALL",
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
        // P1 cards (IST schedule, slots, staff commission, low stock, packages, credit, win-back).
        val p1Cards = if (gstOff) emptyList() else ConsumerP1.viewAllCards(detail, model.currency)
        ConsumerP1Cards(p1Cards, theme)
        when {
            gstOff -> Text(
                "GST Position is hidden while GST tracking is off.",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
            loading && rows.isEmpty() -> Text(
                "Loading…",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
            error != null && rows.isEmpty() -> Text(
                error ?: "",
                color = theme.negative,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
            rows.isEmpty() && p1Cards.isEmpty() -> Text(
                "No recorded activity for this widget yet. Nothing is estimated.",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
            else -> {
                formula?.let {
                    Text(it, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
                rows.forEach { row ->
                    ConsumerSourceRow(row, model.currency, theme)
                }
            }
        }
    }
}

@Composable
private fun ConsumerSourceRow(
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
