import SwiftUI

/// Trading & Distribution Pulse surface (V5 authority inventory).
/// Widgets: Target & budget, Needs attention, Payment readiness, Finance,
/// Distribution overview (capability-gated), Recent activity, GST position (tax-gated).
struct TradingPulseSurface: View {
    let snapshot: TradingProjectionSnapshot
    let onOpenDetail: (TradingWidgetDetail) -> Void
    let onQuickAdd: (BizQuickAddAction?) -> Void
    let onMasterData: () -> Void

    private func money(_ raw: String?) -> String {
        TradingCapabilityResolver.formatMoney(raw, currencyCode: snapshot.currencyCode)
    }

    private var targetRatio: Double? {
        guard let tb = snapshot.targetBudgetProjection, tb.targetConfigured,
              let progress = Decimal(string: tb.targetProgress ?? ""),
              let total = Decimal(string: tb.targetAmount ?? ""),
              total > 0 else { return nil }
        return min(max(NSDecimalNumber(decimal: progress / total).doubleValue, 0), 1)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                TradingHeading("Business Pulse", size: 27)
                TradingMuted("See what’s moving. Know what’s next.")
            }

            targetAndBudgetCard
            needsAttentionSection
            financeAndPaymentReadinessSection
            if snapshot.hasDistributionCapability {
                distributionOverviewCard
            }
            recentActivityCard
            if snapshot.hasTaxCapability {
                gstPositionCard
            }
        }
    }

    private var targetAndBudgetCard: some View {
        let finance = snapshot.financeProjection
        let tb = snapshot.targetBudgetProjection
        return TradingCard(accent: MomentraTokens.business) {
            onOpenDetail(TradingWidgetDetail(
                title: "Target & budget",
                badge: tb != nil ? "LIVE" : "PROJECTION UNAVAILABLE",
                summary: tb != nil
                    ? "Authoritative period sales target and spend budget from server projections."
                    : "Sales target and spend budget projections are not yet mounted under /v1/biz/. No revenue or budget numbers are invented client-side.",
                lines: [
                    ("Recognised sales", finance?.recognisedSales.map(money) ?? "Not recorded"),
                    ("Monthly sales target", (tb?.targetConfigured == true) ? money(tb?.targetAmount) : "Not recorded"),
                    ("Spend budget", (tb?.budgetConfigured == true) ? "\(money(tb?.budgetSpent)) / \(money(tb?.budgetAmount))" : "Not recorded"),
                ],
                primaryActionLabel: "Sell something",
                primaryQuickAdd: .recordSale
            ))
        } content: {
            HStack {
                TradingEyebrow("Target & budget", color: MomentraTokens.business)
                Spacer()
                TradingStatusPill(tb != nil ? "Projected" : "Insufficient data", accent: tb != nil ? MomentraTokens.business : MomentraTokens.warning)
            }
            TradingMuted("Your sales journey")
            Text(finance?.recognisedSales.map(money) ?? "Not recorded")
                .font(.jakarta(26, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            let targetLine: String = {
                if let ratio = targetRatio { return "Monthly sales target · \(Int((ratio * 100).rounded()))%" }
                if tb?.targetConfigured == true { return "Monthly sales target · \(money(tb?.targetAmount))" }
                return "Monthly sales target · Not recorded"
            }()
            TradingMuted(targetLine)
            TradingProgressBar(ratio: targetRatio, fill: MomentraTokens.business)
            TradingMetricRow(
                "Spend budget",
                (tb?.budgetConfigured == true) ? "\(money(tb?.budgetSpent)) / \(money(tb?.budgetAmount))" : "Not recorded"
            )
        }
    }

    private var needsAttentionSection: some View {
        let count = snapshot.pendingApprovals.count
        let subtitle: String = {
            switch snapshot.approvalsAvailability {
            case .live: return "\(count) pending approval\(count == 1 ? "" : "s") to review"
            case .restricted: return "Approval queue requires approver role · dispatch & receipt feeds awaiting projection"
            case .insufficientData: return "No pending approvals · dispatch & receipt attention awaiting server projection"
            case .projectionUnavailable: return "Nothing flagged yet · server attention projection pending"
            }
        }()
        let approvalRight: String = {
            switch snapshot.approvalsAvailability {
            case .live: return "\(count) pending"
            case .restricted: return "Role-gated"
            case .insufficientData: return "0 pending"
            case .projectionUnavailable: return "Unavailable"
            }
        }()
        return VStack(alignment: .leading, spacing: 8) {
            TradingSectionTitle("Needs attention")
            TradingMuted(subtitle)
            TradingCard {
                onOpenDetail(TradingWidgetDetail(
                    title: "Needs attention",
                    badge: snapshot.approvalsAvailability == .live ? "LIVE APPROVALS" : "PROJECTION PENDING",
                    summary: "Combines live approval queue items (/v1/biz/companies/:id/approval-queue) with operational dispatch and receipt queues once order fulfilment projections ship.",
                    lines: [
                        ("Approvals & reimbursements", approvalRight),
                        ("Waiting to be dispatched", snapshot.ordersProjection?.pendingDispatchLabel ?? "Projection unavailable"),
                        ("Waiting to be received", snapshot.ordersProjection?.pendingReceiveLabel ?? "Projection unavailable"),
                    ],
                    primaryActionLabel: "Open Quick Add",
                    primaryQuickAdd: nil
                ))
            } content: {
                TradingMetricRow("Approvals & reimbursements", approvalRight, rightColor: count > 0 ? MomentraTokens.warning : UnifiedObsidian.textPrimary)
                TradingMetricRow("Waiting to be dispatched", snapshot.ordersProjection?.pendingDispatchLabel ?? "Projection unavailable", rightColor: UnifiedObsidian.textSecondary)
                TradingMetricRow("Waiting to be received", snapshot.ordersProjection?.pendingReceiveLabel ?? "Projection unavailable", rightColor: UnifiedObsidian.textSecondary)
            }
        }
    }

    private var financeAndPaymentReadinessSection: some View {
        let finance = snapshot.financeProjection
        return VStack(alignment: .leading, spacing: 10) {
            TradingSectionTitle("Finance & Payment readiness")
            TradingMuted("Money in motion · open obligations live from /v1/biz, cash-flow awaiting projection")
            HStack(spacing: 10) {
                pulseMoneyTile(
                    eyebrow: "PAYMENT READINESS",
                    label: "Receivables",
                    value: tradingObligationValueLabel(snapshot.receivables, currencyCode: snapshot.currencyCode),
                    hint: tradingObligationHint(snapshot.receivables, defaultHint: "Money to receive"),
                    accent: MomentraTokens.info
                ) {
                    onOpenDetail(TradingWidgetDetail(
                        title: "Payment readiness · Receivables",
                        badge: snapshot.receivables.availability.rawValue,
                        summary: "Live open receivables from /v1/biz/companies/:id/obligations.",
                        lines: [
                            ("Open receivables", tradingObligationValueLabel(snapshot.receivables, currencyCode: snapshot.currencyCode)),
                            ("Open items", "\(snapshot.receivables.openCount)"),
                            ("Due dates", snapshot.receivables.hasDueDates ? "Recorded" : "No due dates recorded"),
                        ],
                        primaryActionLabel: "Collect money",
                        primaryQuickAdd: .collectMoney
                    ))
                }
                pulseMoneyTile(
                    eyebrow: "PAYMENT READINESS",
                    label: "Payables",
                    value: tradingObligationValueLabel(snapshot.payables, currencyCode: snapshot.currencyCode),
                    hint: tradingObligationHint(snapshot.payables, defaultHint: "Money to pay"),
                    accent: MomentraTokens.warning
                ) {
                    onOpenDetail(TradingWidgetDetail(
                        title: "Payment readiness · Payables",
                        badge: snapshot.payables.availability.rawValue,
                        summary: "Live open payables from /v1/biz/companies/:id/obligations.",
                        lines: [
                            ("Open payables", tradingObligationValueLabel(snapshot.payables, currencyCode: snapshot.currencyCode)),
                            ("Open items", "\(snapshot.payables.openCount)"),
                            ("Due dates", snapshot.payables.hasDueDates ? "Recorded" : "No due dates recorded"),
                        ],
                        primaryActionLabel: "Pay someone",
                        primaryQuickAdd: .paySomeone
                    ))
                }
            }
            HStack(spacing: 10) {
                pulseMoneyTile(
                    eyebrow: "FINANCE",
                    label: "Collected",
                    value: finance?.collectedCash.map(money) ?? "Not recorded",
                    hint: finance?.collectedCash != nil ? "Cash received" : "Projection unavailable",
                    accent: MomentraTokens.business
                ) {
                    onOpenDetail(TradingWidgetDetail(
                        title: "Finance · Cash collected",
                        badge: finance?.collectedCash != nil ? "LIVE" : "PROJECTION UNAVAILABLE",
                        summary: "Settled cash collections require the server finance cash-flow projection. Record collections via Quick Add.",
                        lines: [("Cash received", finance?.collectedCash.map(money) ?? "Not recorded")],
                        primaryActionLabel: "Collect money",
                        primaryQuickAdd: .collectMoney
                    ))
                }
                pulseMoneyTile(
                    eyebrow: "FINANCE",
                    label: "Paid",
                    value: finance?.paidCash.map(money) ?? "Not recorded",
                    hint: finance?.paidCash != nil ? "Cash paid out" : "Projection unavailable",
                    accent: MomentraTokens.group
                ) {
                    onOpenDetail(TradingWidgetDetail(
                        title: "Finance · Cash paid",
                        badge: finance?.paidCash != nil ? "LIVE" : "PROJECTION UNAVAILABLE",
                        summary: "Disbursements require the server finance cash-flow projection. Record expenses or payments via Quick Add.",
                        lines: [("Cash paid out", finance?.paidCash.map(money) ?? "Not recorded")],
                        primaryActionLabel: "Add expense",
                        primaryQuickAdd: .recordExpense
                    ))
                }
            }
        }
    }

    private func pulseMoneyTile(
        eyebrow: String,
        label: String,
        value: String,
        hint: String,
        accent: Color,
        onTap: @escaping () -> Void
    ) -> some View {
        TradingCard(accent: accent, onTap: onTap) {
            TradingEyebrow(eyebrow, color: accent)
            Text(label)
                .font(.jakarta(14, weight: .semibold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            Text(value)
                .font(.jakarta(19, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            TradingMuted(hint, size: 11)
        }
    }

    private var distributionOverviewCard: some View {
        let pct = snapshot.ordersProjection?.customerDeliveredPct
        return TradingCard(accent: MomentraTokens.info) {
            onOpenDetail(TradingWidgetDetail(
                title: "Distribution overview",
                badge: "CAPABILITY-GATED",
                summary: "Enabled because Distribute or Dealership capability is active for this Moment.",
                lines: [
                    ("Active dealers", snapshot.dealers.isEmpty ? "0 recorded" : "\(snapshot.dealers.count)"),
                    ("Active warehouses", snapshot.locations.isEmpty ? "0 recorded" : "\(snapshot.locations.count)"),
                    ("Order fulfilment", pct.map { "\($0)%" } ?? "Projection unavailable"),
                ],
                primaryActionLabel: "Manage business essentials",
                openMasterData: true
            ))
        } content: {
            HStack {
                TradingCardTitle("Distribution overview")
                Spacer()
                TradingStatusPill("Distribution", accent: MomentraTokens.info)
            }
            HStack(spacing: 16) {
                TradingRingGauge(
                    ratio: pct.map { Double($0) / 100.0 },
                    centerLabel: pct.map { "\($0)%" } ?? "—",
                    subLabel: "Fulfilled",
                    accent: MomentraTokens.business
                )
                VStack(alignment: .leading, spacing: 6) {
                    Text(snapshot.dealers.isEmpty ? "Not recorded" : "\(snapshot.dealers.count)")
                        .font(.jakarta(22, weight: .bold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    TradingMuted("Active dealers")
                    TradingMuted(snapshot.locations.isEmpty ? "Warehouses not recorded" : "\(snapshot.locations.count) warehouses / locations")
                }
            }
        }
    }

    private var recentActivityCard: some View {
        TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "Recent activity",
                badge: snapshot.activityProjection != nil ? "LIVE" : "PROJECTION UNAVAILABLE",
                summary: "Authoritative activity feed projection for /v1/biz/ moments is pending server rollout. New Quick Add commands post immediately to /v1/biz/commands.",
                primaryActionLabel: "Sell something",
                primaryQuickAdd: .recordSale
            ))
        } content: {
            HStack {
                TradingCardTitle("Recent activity")
                Spacer()
                TradingMuted("View details →")
            }
            if let rows = snapshot.activityProjection, !rows.isEmpty {
                ForEach(rows.prefix(3)) { row in
                    TradingMetricRow(row.title, row.amount.map(money) ?? (row.occurredLabel ?? ""))
                }
            } else {
                TradingMuted(snapshot.activityProjection == nil
                    ? "Activity feed projection unavailable — nothing fabricated locally."
                    : "Nothing recorded yet")
            }
        }
    }

    private var gstPositionCard: some View {
        let gst = snapshot.gstProjection
        let delta = Decimal(string: gst?.netDifference ?? "")
        let absDelta: String? = delta.map { NSDecimalNumber(decimal: $0 < 0 ? -$0 : $0).stringValue }
        return TradingCard(accent: MomentraTokens.group) {
            onOpenDetail(TradingWidgetDetail(
                title: "GST position",
                badge: "TAX-GATED",
                summary: "Shown because tax/GST configuration is enabled on this Moment. Indicative only — not a filed statutory return.",
                lines: [
                    ("Output GST", gst?.outputGst.map(money) ?? "Not recorded"),
                    ("Input GST", gst?.inputGst.map(money) ?? "Not recorded"),
                    ("Indicative net", absDelta.map(money) ?? "Projection unavailable"),
                ],
                primaryActionLabel: "Sell something",
                primaryQuickAdd: .recordSale
            ))
        } content: {
            HStack {
                TradingCardTitle("GST position", accent: MomentraTokens.group)
                Spacer()
                TradingStatusPill("Tax-gated", accent: MomentraTokens.group)
            }
            TradingMuted(delta.map { $0 < 0 ? "Indicative net credit" : "Indicative net payable" } ?? "GST position projection unavailable")
            Text(absDelta.map(money) ?? "Not recorded")
                .font(.jakarta(24, weight: .bold))
                .foregroundStyle(MomentraTokens.group)
            TradingMetricRow("Output GST", gst?.outputGst.map(money) ?? "Not recorded")
            TradingMetricRow("Input GST", gst?.inputGst.map(money) ?? "Not recorded")
            TradingMuted("Indicative only · not a filed return", size: 11)
        }
    }
}
