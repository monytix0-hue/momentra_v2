package com.example.momentra.ui.business

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import java.math.BigDecimal
import kotlin.math.roundToInt

/**
 * Trading & Distribution Pulse surface (V5 authority inventory).
 * Widgets: Target & budget, Needs attention, Payment readiness, Finance,
 * Distribution overview (capability-gated), Recent activity, GST position (tax-gated).
 * Uses Unified Obsidian tokens (#101012 canvas, #00DCA0 business accent).
 */
@Composable
fun TradingPulseSurface(
    snapshot: TradingProjectionSnapshot,
    onOpenDetail: (TradingWidgetDetail) -> Unit,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
    onMasterData: () -> Unit,
) {
    fun money(raw: String?) = TradingCapabilityResolver.formatMoney(raw, snapshot.currencyCode)

    val finance = snapshot.financeProjection
    val targetBudget = snapshot.targetBudgetProjection
    val targetRatio = run {
        val progress = targetBudget?.targetProgress?.toBigDecimalOrNull()
        val total = targetBudget?.targetAmount?.toBigDecimalOrNull()
        if (targetBudget?.targetConfigured == true && progress != null && total != null && total > BigDecimal.ZERO) {
            progress.divide(total, 4, java.math.RoundingMode.HALF_UP).toFloat().coerceIn(0f, 1f)
        } else {
            null
        }
    }

    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        // Editorial header
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            TradingHeading("Business Pulse", size = 27)
            TradingMuted("See what’s moving. Know what’s next.")
        }

        // 1. Target & budget ("Your sales journey")
        TradingCard(
            accent = MomentraTokens.Business,
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Target & budget",
                        badge = if (targetBudget != null) "LIVE" else "PROJECTION UNAVAILABLE",
                        summary = if (targetBudget != null) {
                            "Authoritative period sales target and spend budget from server projections."
                        } else {
                            "Sales target and spend budget projections are not yet mounted under /v1/biz/. " +
                                "No revenue or budget numbers are invented client-side."
                        },
                        lines = listOf(
                            "Recognised sales" to (finance?.recognisedSales?.let(::money) ?: "Not recorded"),
                            "Monthly sales target" to (
                                if (targetBudget?.targetConfigured == true) money(targetBudget.targetAmount) else "Not recorded"
                                ),
                            "Spend budget" to (
                                if (targetBudget?.budgetConfigured == true) {
                                    "${money(targetBudget.budgetSpent)} / ${money(targetBudget.budgetAmount)}"
                                } else {
                                    "Not recorded"
                                }
                                ),
                        ),
                        primaryActionLabel = "Sell something",
                        primaryQuickAdd = BizQuickAddAction.RECORD_SALE,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingEyebrow("Target & budget", MomentraTokens.Business)
                TradingStatusPill(
                    label = if (targetBudget != null) "Projected" else "Insufficient data",
                    accent = if (targetBudget != null) MomentraTokens.Business else MomentraTokens.Signal.Warning,
                )
            }
            TradingMuted("Your sales journey")
            Text(
                finance?.recognisedSales?.let(::money) ?: "Not recorded",
                color = UnifiedObsidian.TextPrimary,
                fontSize = 26.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            val targetLabel = when {
                targetRatio != null -> "Monthly sales target · ${(targetRatio * 100).roundToInt()}%"
                targetBudget?.targetConfigured == true -> "Monthly sales target · ${money(targetBudget.targetAmount)}"
                else -> "Monthly sales target · Not recorded"
            }
            TradingMuted(targetLabel)
            TradingProgressBar(targetRatio, MomentraTokens.Business)
            TradingMetricRow(
                "Spend budget",
                if (targetBudget?.budgetConfigured == true) {
                    "${money(targetBudget.budgetSpent)} / ${money(targetBudget.budgetAmount)}"
                } else {
                    "Not recorded"
                },
            )
        }

        // 2. Needs attention
        val approvalCount = snapshot.pendingApprovals.size
        val attentionSubtitle = when (snapshot.approvalsAvailability) {
            ProjectionAvailability.LIVE -> "$approvalCount pending approval${if (approvalCount == 1) "" else "s"} to review"
            ProjectionAvailability.RESTRICTED -> "Approval queue requires approver role · dispatch & receipt feeds awaiting projection"
            ProjectionAvailability.INSUFFICIENT_DATA -> "No pending approvals · dispatch & receipt attention awaiting server projection"
            ProjectionAvailability.PROJECTION_UNAVAILABLE -> "Nothing flagged yet · server attention projection pending"
        }
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            TradingSectionTitle("Needs attention")
            TradingMuted(attentionSubtitle)
        }
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Needs attention",
                        badge = when (snapshot.approvalsAvailability) {
                            ProjectionAvailability.LIVE -> "LIVE APPROVALS"
                            ProjectionAvailability.RESTRICTED -> "ROLE-GATED"
                            else -> "PROJECTION PENDING"
                        },
                        summary = "Combines live approval queue items (/v1/biz/companies/:id/approval-queue) " +
                            "with operational dispatch and receipt queues once order fulfilment projections ship.",
                        lines = listOf(
                            "Approvals & reimbursements" to when (snapshot.approvalsAvailability) {
                                ProjectionAvailability.LIVE -> "$approvalCount pending"
                                ProjectionAvailability.RESTRICTED -> "Approver permission required"
                                ProjectionAvailability.INSUFFICIENT_DATA -> "0 pending"
                                ProjectionAvailability.PROJECTION_UNAVAILABLE -> "Unavailable"
                            },
                            "Waiting to be dispatched" to (snapshot.ordersProjection?.pendingDispatchLabel ?: "Projection unavailable"),
                            "Waiting to be received" to (snapshot.ordersProjection?.pendingReceiveLabel ?: "Projection unavailable"),
                        ),
                        primaryActionLabel = "Open Quick Add",
                        primaryQuickAdd = null,
                    ),
                )
            },
        ) {
            TradingMetricRow(
                "Approvals & reimbursements",
                when (snapshot.approvalsAvailability) {
                    ProjectionAvailability.LIVE -> "$approvalCount pending"
                    ProjectionAvailability.RESTRICTED -> "Role-gated"
                    ProjectionAvailability.INSUFFICIENT_DATA -> "0 pending"
                    ProjectionAvailability.PROJECTION_UNAVAILABLE -> "Unavailable"
                },
                rightColor = if (approvalCount > 0) MomentraTokens.Signal.Warning else UnifiedObsidian.TextPrimary,
            )
            TradingMetricRow(
                "Waiting to be dispatched",
                snapshot.ordersProjection?.pendingDispatchLabel ?: "Projection unavailable",
                rightColor = UnifiedObsidian.TextSecondary,
            )
            TradingMetricRow(
                "Waiting to be received",
                snapshot.ordersProjection?.pendingReceiveLabel ?: "Projection unavailable",
                rightColor = UnifiedObsidian.TextSecondary,
            )
        }

        // 3 & 4. Payment readiness + Finance ("Money in motion")
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            TradingSectionTitle("Finance & Payment readiness")
            TradingMuted("Money in motion · open obligations live from /v1/biz, cash-flow awaiting projection")
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            PulseMoneyCard(
                eyebrow = "PAYMENT READINESS",
                label = "Receivables",
                value = obligationValueLabel(snapshot.receivables, snapshot.currencyCode),
                hint = obligationHint(snapshot.receivables, "Money to receive"),
                accent = MomentraTokens.Signal.Info,
                modifier = Modifier.weight(1f),
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Payment readiness · Receivables",
                            badge = snapshot.receivables.availability.name,
                            summary = "Live open receivables from /v1/biz/companies/:id/obligations.",
                            lines = listOf(
                                "Open receivables" to obligationValueLabel(snapshot.receivables, snapshot.currencyCode),
                                "Open items" to snapshot.receivables.openCount.toString(),
                                "Due dates" to if (snapshot.receivables.hasDueDates) "Recorded" else "No due dates recorded",
                            ),
                            primaryActionLabel = "Collect money",
                            primaryQuickAdd = BizQuickAddAction.COLLECT_MONEY,
                        ),
                    )
                },
            )
            PulseMoneyCard(
                eyebrow = "PAYMENT READINESS",
                label = "Payables",
                value = obligationValueLabel(snapshot.payables, snapshot.currencyCode),
                hint = obligationHint(snapshot.payables, "Money to pay"),
                accent = MomentraTokens.Signal.Warning,
                modifier = Modifier.weight(1f),
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Payment readiness · Payables",
                            badge = snapshot.payables.availability.name,
                            summary = "Live open payables from /v1/biz/companies/:id/obligations.",
                            lines = listOf(
                                "Open payables" to obligationValueLabel(snapshot.payables, snapshot.currencyCode),
                                "Open items" to snapshot.payables.openCount.toString(),
                                "Due dates" to if (snapshot.payables.hasDueDates) "Recorded" else "No due dates recorded",
                            ),
                            primaryActionLabel = "Pay someone",
                            primaryQuickAdd = BizQuickAddAction.PAY_SOMEONE,
                        ),
                    )
                },
            )
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            PulseMoneyCard(
                eyebrow = "FINANCE",
                label = "Collected",
                value = finance?.collectedCash?.let(::money) ?: "Not recorded",
                hint = if (finance?.collectedCash != null) "Cash received" else "Projection unavailable",
                accent = MomentraTokens.Business,
                modifier = Modifier.weight(1f),
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Finance · Cash collected",
                            badge = if (finance?.collectedCash != null) "LIVE" else "PROJECTION UNAVAILABLE",
                            summary = "Settled cash collections require the server finance cash-flow projection. " +
                                "Record collections via Quick Add to post authoritative settlement commands.",
                            lines = listOf("Cash received" to (finance?.collectedCash?.let(::money) ?: "Not recorded")),
                            primaryActionLabel = "Collect money",
                            primaryQuickAdd = BizQuickAddAction.COLLECT_MONEY,
                        ),
                    )
                },
            )
            PulseMoneyCard(
                eyebrow = "FINANCE",
                label = "Paid",
                value = finance?.paidCash?.let(::money) ?: "Not recorded",
                hint = if (finance?.paidCash != null) "Cash paid out" else "Projection unavailable",
                accent = MomentraTokens.Context.Group,
                modifier = Modifier.weight(1f),
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Finance · Cash paid",
                            badge = if (finance?.paidCash != null) "LIVE" else "PROJECTION UNAVAILABLE",
                            summary = "Disbursements require the server finance cash-flow projection. " +
                                "Record expenses or payments via Quick Add.",
                            lines = listOf("Cash paid out" to (finance?.paidCash?.let(::money) ?: "Not recorded")),
                            primaryActionLabel = "Add expense",
                            primaryQuickAdd = BizQuickAddAction.RECORD_EXPENSE,
                        ),
                    )
                },
            )
        }

        // 5. Distribution overview (capability-gated: Distribute / Dealership)
        if (snapshot.hasDistributionCapability) {
            val pct = snapshot.ordersProjection?.customerDeliveredPct
            TradingCard(
                accent = MomentraTokens.Signal.Info,
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Distribution overview",
                            badge = "CAPABILITY-GATED",
                            summary = "Enabled because Distribute or Dealership capability is active for this Moment.",
                            lines = listOf(
                                "Active dealers" to if (snapshot.dealers.isEmpty()) "0 recorded" else snapshot.dealers.size.toString(),
                                "Active warehouses" to if (snapshot.locations.isEmpty()) "0 recorded" else snapshot.locations.size.toString(),
                                "Order fulfilment" to (pct?.let { "$it%" } ?: "Projection unavailable"),
                            ),
                            primaryActionLabel = "Manage business essentials",
                            openMasterData = true,
                        ),
                    )
                },
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    TradingCardTitle("Distribution overview")
                    TradingStatusPill("Distribution", MomentraTokens.Signal.Info)
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                    TradingRingGauge(
                        ratio = pct?.div(100f),
                        centerLabel = pct?.let { "$it%" } ?: "—",
                        subLabel = "Fulfilled",
                        accent = MomentraTokens.Business,
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            if (snapshot.dealers.isNotEmpty()) snapshot.dealers.size.toString() else "Not recorded",
                            color = UnifiedObsidian.TextPrimary,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = PlusJakartaSans,
                        )
                        TradingMuted("Active dealers")
                        TradingMuted(
                            if (snapshot.locations.isNotEmpty()) "${snapshot.locations.size} warehouses / locations"
                            else "Warehouses not recorded",
                        )
                    }
                }
            }
        }

        // 6. Recent activity
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Recent activity",
                        badge = if (snapshot.activityProjection != null) "LIVE" else "PROJECTION UNAVAILABLE",
                        summary = "Authoritative activity feed projection for /v1/biz/ moments is pending server rollout. " +
                            "New Quick Add commands post immediately to /v1/biz/commands.",
                        primaryActionLabel = "Sell something",
                        primaryQuickAdd = BizQuickAddAction.RECORD_SALE,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("Recent activity")
                TradingMuted("View details →")
            }
            val rows = snapshot.activityProjection
            if (rows.isNullOrEmpty()) {
                TradingMuted(
                    if (rows == null) "Activity feed projection unavailable — nothing fabricated locally."
                    else "Nothing recorded yet",
                )
            } else {
                rows.take(3).forEach { row ->
                    TradingMetricRow(
                        row.title,
                        row.amount?.let(::money) ?: row.occurredLabel.orEmpty(),
                    )
                }
            }
        }

        // 7. GST position (tax-gated)
        if (snapshot.hasTaxCapability) {
            val gst = snapshot.gstProjection
            val delta = gst?.netDifference?.toBigDecimalOrNull()
            TradingCard(
                accent = MomentraTokens.Context.Group,
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "GST position",
                            badge = "TAX-GATED",
                            summary = "Shown because tax/GST configuration is enabled on this Moment. " +
                                "Indicative only — not a filed statutory return.",
                            lines = listOf(
                                "Output GST" to (gst?.outputGst?.let(::money) ?: "Not recorded"),
                                "Input GST" to (gst?.inputGst?.let(::money) ?: "Not recorded"),
                                "Indicative net" to (delta?.abs()?.toPlainString()?.let(::money) ?: "Projection unavailable"),
                            ),
                            primaryActionLabel = "Sell something",
                            primaryQuickAdd = BizQuickAddAction.RECORD_SALE,
                        ),
                    )
                },
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    TradingCardTitle("GST position", accent = MomentraTokens.Context.Group)
                    TradingStatusPill("Tax-gated", MomentraTokens.Context.Group)
                }
                TradingMuted(
                    when {
                        delta != null && delta.signum() < 0 -> "Indicative net credit"
                        delta != null -> "Indicative net payable"
                        else -> "GST position projection unavailable"
                    },
                )
                Text(
                    delta?.abs()?.toPlainString()?.let(::money) ?: "Not recorded",
                    color = MomentraTokens.Context.Group,
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = PlusJakartaSans,
                )
                TradingMetricRow("Output GST", gst?.outputGst?.let(::money) ?: "Not recorded")
                TradingMetricRow("Input GST", gst?.inputGst?.let(::money) ?: "Not recorded")
                TradingMuted("Indicative only · not a filed return", size = 11)
            }
        }
    }
}

@Composable
private fun PulseMoneyCard(
    eyebrow: String,
    label: String,
    value: String,
    hint: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    TradingCard(modifier = modifier, accent = accent, onClick = onClick) {
        TradingEyebrow(eyebrow, accent)
        Text(label, color = UnifiedObsidian.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
        Text(value, color = UnifiedObsidian.TextPrimary, fontSize = 19.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        TradingMuted(hint, size = 11)
    }
}

internal fun obligationValueLabel(bucket: TradingObligationBucket, currencyCode: String): String = when (bucket.availability) {
    ProjectionAvailability.LIVE -> TradingCapabilityResolver.formatMoney(bucket.totalOutstanding, currencyCode)
    ProjectionAvailability.INSUFFICIENT_DATA -> "None open"
    ProjectionAvailability.RESTRICTED -> "Restricted"
    ProjectionAvailability.PROJECTION_UNAVAILABLE -> "Unavailable"
}

internal fun obligationHint(bucket: TradingObligationBucket, defaultHint: String): String = when (bucket.availability) {
    ProjectionAvailability.LIVE -> "${bucket.openCount} open · $defaultHint"
    ProjectionAvailability.INSUFFICIENT_DATA -> "0 open · $defaultHint"
    ProjectionAvailability.RESTRICTED -> "Finance permission required"
    ProjectionAvailability.PROJECTION_UNAVAILABLE -> "Obligations unavailable"
}
