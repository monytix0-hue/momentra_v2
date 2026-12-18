package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

/**
 * Trading & Distribution Memory surface (V5 authority inventory).
 * Widgets: Reporting period selector, Story entry (data contract only; full Story in B09),
 * Monthly history, Money history, Fulfilment history, People history,
 * Distribution patterns (capability-gated), Business journal.
 */
@Composable
fun TradingMemorySurface(
    snapshot: TradingProjectionSnapshot,
    period: TradingReportingPeriod,
    onSelectPeriod: (TradingReportingPeriod) -> Unit,
    onOpenDetail: (TradingWidgetDetail) -> Unit,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
) {
    fun money(raw: String?) = TradingCapabilityResolver.formatMoney(raw, snapshot.currencyCode)
    val finance = snapshot.financeProjection
    val targetBudget = snapshot.targetBudgetProjection
    val orders = snapshot.ordersProjection
    val dist = snapshot.distributionPatterns
    val story = snapshot.storyContract(period)

    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        // Editorial header
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            TradingHeading("Business Memory", size = 27)
            TradingMuted("Look how far you have come.")
        }

        // 1. Reporting period selector
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            TradingEyebrow("Reporting period")
            Row(
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                TradingReportingPeriod.entries.forEach { option ->
                    val selected = option == period
                    Text(
                        option.label,
                        color = if (selected) MomentraTokens.InkOnAccent else UnifiedObsidian.TextPrimary,
                        fontSize = 12.sp,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        fontFamily = PlusJakartaSans,
                        modifier = Modifier
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (selected) MomentraTokens.Business else UnifiedObsidian.Raised)
                            .border(
                                1.dp,
                                if (selected) MomentraTokens.Business else UnifiedObsidian.Border,
                                RoundedCornerShape(14.dp),
                            )
                            .clickable { onSelectPeriod(option) }
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                    )
                }
            }
            TradingMuted("${period.label} · ${period.subtitle}", size = 11)
        }

        // 2. Story entry (data contract only; full Story in B09)
        TradingCard(
            accent = MomentraTokens.Context.Group,
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = story.title,
                        badge = "B09 DATA CONTRACT",
                        summary = story.unavailableReason,
                        lines = listOf(
                            "Period" to story.period.label,
                            "Pages planned" to "${story.pageCount} pages · saved snapshots",
                            "Moment" to snapshot.momentName,
                            "Status" to if (story.available) "Ready" else "Deferred to NXT-B09",
                        ),
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingEyebrow(story.eyebrow, MomentraTokens.Context.Group)
                TradingStatusPill("B09", MomentraTokens.Context.Group)
            }
            Text(
                "${story.title} →",
                color = UnifiedObsidian.TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            TradingMuted("${story.subtitle} · ${story.period.label}")
        }

        // 3. Monthly history
        TradingCard(
            accent = MomentraTokens.Context.Group,
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Monthly history",
                        badge = if (finance?.recognisedSales != null) "LIVE" else "INSUFFICIENT DATA",
                        summary = "Period-scoped recognised sales and target attainment for ${period.label}. " +
                            "No historical totals are invented client-side.",
                        lines = listOf(
                            "Reporting period" to period.label,
                            "Recognised sales" to (finance?.recognisedSales?.let(::money) ?: "Not recorded"),
                            "Target" to (
                                if (targetBudget?.targetConfigured == true) money(targetBudget.targetAmount)
                                else "Not recorded"
                                ),
                        ),
                        primaryActionLabel = "Sell something",
                        primaryQuickAdd = BizQuickAddAction.RECORD_SALE,
                    ),
                )
            },
        ) {
            TradingEyebrow("Monthly history", MomentraTokens.Context.Group)
            TradingMuted("Your month in motion · ${period.label}")
            Text(
                finance?.recognisedSales?.let(::money) ?: "Not recorded",
                color = UnifiedObsidian.TextPrimary,
                fontSize = 26.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            TradingMuted("Recognised sales (${period.label})")
            TradingProgressBar(null, MomentraTokens.Context.Group)
            TradingMetricRow(
                "Target",
                if (targetBudget?.targetConfigured == true) money(targetBudget.targetAmount) else "Not recorded",
            )
        }

        // 4. Money history
        TradingSectionTitle("Money history")
        TradingMuted("Your money journey · ${period.label}")
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MemoryMoneyTile(
                label = "Collections",
                value = finance?.collectedCash?.let(::money) ?: "Not recorded",
                sub = "Cash received",
                accent = MomentraTokens.Business,
                modifier = Modifier.weight(1f),
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Money history · Collections",
                            badge = "PROJECTION PENDING",
                            summary = "Period collection history requires server settlement history projection.",
                            lines = listOf("Collections (${period.label})" to (finance?.collectedCash?.let(::money) ?: "Not recorded")),
                            primaryActionLabel = "Collect money",
                            primaryQuickAdd = BizQuickAddAction.COLLECT_MONEY,
                        ),
                    )
                },
            )
            MemoryMoneyTile(
                label = "Payments",
                value = finance?.paidCash?.let(::money) ?: "Not recorded",
                sub = "Cash paid",
                accent = MomentraTokens.Signal.Warning,
                modifier = Modifier.weight(1f),
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Money history · Payments",
                            badge = "PROJECTION PENDING",
                            summary = "Period disbursement history requires server settlement history projection.",
                            lines = listOf("Payments (${period.label})" to (finance?.paidCash?.let(::money) ?: "Not recorded")),
                            primaryActionLabel = "Pay someone",
                            primaryQuickAdd = BizQuickAddAction.PAY_SOMEONE,
                        ),
                    )
                },
            )
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MemoryMoneyTile(
                label = "Receivables",
                value = obligationValueLabel(snapshot.receivables, snapshot.currencyCode),
                sub = "Still to receive",
                accent = MomentraTokens.Signal.Info,
                modifier = Modifier.weight(1f),
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Money history · Receivables",
                            badge = snapshot.receivables.availability.name,
                            summary = "Open receivable obligations from /v1/biz/companies/:id/obligations.",
                            lines = listOf(
                                "Open receivables" to obligationValueLabel(snapshot.receivables, snapshot.currencyCode),
                                "Count" to snapshot.receivables.openCount.toString(),
                            ),
                            primaryActionLabel = "Collect money",
                            primaryQuickAdd = BizQuickAddAction.COLLECT_MONEY,
                        ),
                    )
                },
            )
            MemoryMoneyTile(
                label = "Payables",
                value = obligationValueLabel(snapshot.payables, snapshot.currencyCode),
                sub = "Still to pay",
                accent = MomentraTokens.Context.Group,
                modifier = Modifier.weight(1f),
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Money history · Payables",
                            badge = snapshot.payables.availability.name,
                            summary = "Open payable obligations from /v1/biz/companies/:id/obligations.",
                            lines = listOf(
                                "Open payables" to obligationValueLabel(snapshot.payables, snapshot.currencyCode),
                                "Count" to snapshot.payables.openCount.toString(),
                            ),
                            primaryActionLabel = "Pay someone",
                            primaryQuickAdd = BizQuickAddAction.PAY_SOMEONE,
                        ),
                    )
                },
            )
        }
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Net cash movement",
                        badge = "PROJECTION PENDING",
                        summary = "Cash-basis inflow minus outflow for ${period.label}.",
                        lines = listOf(
                            "Net cash movement" to (finance?.netCashMovement?.let(::money) ?: "Not recorded"),
                            "Cash in" to (finance?.collectedCash?.let(::money) ?: "Not recorded"),
                            "Cash out" to (finance?.paidCash?.let(::money) ?: "Not recorded"),
                        ),
                    ),
                )
            },
        ) {
            TradingMuted("Net cash movement")
            Text(
                finance?.netCashMovement?.let(::money) ?: "Not recorded",
                color = UnifiedObsidian.TextPrimary,
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            TradingMetricRow("Cash in", finance?.collectedCash?.let(::money) ?: "Not recorded")
            TradingMetricRow("Cash out", finance?.paidCash?.let(::money) ?: "Not recorded")
        }

        // 5. Fulfilment history
        TradingSectionTitle("Promises kept")
        TradingCard(
            accent = MomentraTokens.Business,
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Fulfilment history",
                        badge = "PROJECTION PENDING",
                        summary = "Historical dispatch and supplier receipt fulfilment ratios for ${period.label}.",
                        lines = listOf(
                            "Customer dispatch" to (orders?.customerDeliveredPct?.let { "$it%" } ?: "Not recorded"),
                            "Supplier receipt" to (orders?.supplierReceivedPct?.let { "$it%" } ?: "Not recorded"),
                        ),
                        primaryActionLabel = "Receive goods",
                        primaryQuickAdd = BizQuickAddAction.RECEIVE_GOODS,
                    ),
                )
            },
        ) {
            TradingCardTitle("Fulfilment history")
            TradingMetricRow("Customer dispatch", orders?.customerDeliveredPct?.let { "$it%" } ?: "Not recorded")
            TradingProgressBar(orders?.customerDeliveredPct?.div(100f), MomentraTokens.Business)
            TradingMetricRow("Supplier receipt", orders?.supplierReceivedPct?.let { "$it%" } ?: "Not recorded")
            TradingProgressBar(orders?.supplierReceivedPct?.div(100f), MomentraTokens.Signal.Info)
        }

        // 6. People history
        TradingSectionTitle("People who shaped your month")
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "People history",
                        badge = "${snapshot.parties.size} COUNTERPARTIES",
                        summary = "Identified counterparties in this Moment. Period repeat-order patterns await history projection.",
                        lines = snapshot.parties.take(5).map {
                            (it.displayName ?: "Party") to (it.roles?.joinToString(", ")?.ifBlank { null } ?: "Party")
                        },
                    ),
                )
            },
        ) {
            TradingCardTitle("People history · People & patterns")
            Text(
                if (snapshot.parties.isEmpty()) "Not recorded" else snapshot.parties.size.toString(),
                color = UnifiedObsidian.TextPrimary,
                fontSize = 24.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            TradingMuted("Identified counterparties")
            if (snapshot.parties.isNotEmpty()) {
                TradingMuted(snapshot.parties.take(4).mapNotNull { it.displayName }.joinToString(" · "))
            }
        }

        // 7. Distribution patterns (capability-gated: Distribute / Dealership)
        if (snapshot.hasDistributionCapability) {
            TradingSectionTitle("Patterns worth remembering")
            TradingCard(
                accent = MomentraTokens.Signal.Info,
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Distribution patterns",
                            badge = "CAPABILITY-GATED",
                            summary = "Visible because Distribute or Dealership capability is enabled. " +
                                "Fulfilment cycle time, on-time %, and dealer reorder cadence await server history projections.",
                            lines = listOf(
                                "Avg fulfilment cycle" to (dist?.avgFulfilmentDays?.let { "$it days" } ?: "Not recorded"),
                                "On-time rate" to (dist?.onTimePct?.let { "$it%" } ?: "—"),
                                "Dealer reorder cadence" to (
                                    if (dist?.reorderDone != null && dist.reorderTotal != null) {
                                        "${dist.reorderDone} of ${dist.reorderTotal} dealers"
                                    } else {
                                        "Insufficient data"
                                    }
                                    ),
                            ),
                        ),
                    )
                },
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    TradingCardTitle("Distribution patterns")
                    TradingStatusPill("Distribution", MomentraTokens.Signal.Info)
                }
                TradingMetricRow("Avg fulfilment", dist?.avgFulfilmentDays?.let { "$it days" } ?: "Not recorded")
                TradingMetricRow("On-time delivery", dist?.onTimePct?.let { "$it%" } ?: "—")
                TradingProgressBar(dist?.onTimePct?.div(100f), MomentraTokens.Signal.Info)
                TradingMuted(
                    if (dist?.reorderDone != null && dist.reorderTotal != null) {
                        "${dist.reorderDone} of ${dist.reorderTotal} dealers reorder"
                    } else {
                        "Reorder pattern unavailable · insufficient historical data"
                    },
                    size = 11,
                )
            }
        }

        // 8. Business journal
        TradingSectionTitle("Moments to remember")
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Business journal",
                        badge = if (snapshot.activityProjection != null) "LIVE" else "PROJECTION UNAVAILABLE",
                        summary = "Chronological journal of posted commercial and physical events for ${period.label}.",
                        primaryActionLabel = "Open Quick Add",
                        primaryQuickAdd = null,
                    ),
                )
            },
        ) {
            TradingCardTitle("Your business journal")
            val entries = snapshot.activityProjection
            if (entries.isNullOrEmpty()) {
                TradingMuted(
                    if (entries == null) "Journal projection unavailable for ${period.label} — nothing invented locally."
                    else "Nothing in the journal yet",
                )
            } else {
                entries.take(4).forEach { entry ->
                    TradingMetricRow(
                        entry.title,
                        entry.amount?.let(::money) ?: entry.counterparty.orEmpty(),
                    )
                }
            }
            TradingMuted("Revisit all activity →", size = 12)
        }
    }
}

@Composable
private fun MemoryMoneyTile(
    label: String,
    value: String,
    sub: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    TradingCard(modifier = modifier, accent = accent, onClick = onClick) {
        TradingEyebrow(label, accent)
        Text(value, color = UnifiedObsidian.TextPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        TradingMuted(sub, size = 11)
    }
}
