import SwiftUI

/// Trading & Distribution Memory surface (V5 authority inventory).
/// Widgets: Reporting period selector, Story entry (data contract only; full Story in B09),
/// Monthly history, Money history, Fulfilment history, People history,
/// Distribution patterns (capability-gated), Business journal.
struct TradingMemorySurface: View {
    let snapshot: TradingProjectionSnapshot
    let period: TradingReportingPeriod
    let onSelectPeriod: (TradingReportingPeriod) -> Void
    let onOpenDetail: (TradingWidgetDetail) -> Void
    let onQuickAdd: (BizQuickAddAction?) -> Void

    private func money(_ raw: String?) -> String {
        TradingCapabilityResolver.formatMoney(raw, currencyCode: snapshot.currencyCode)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                TradingHeading("Business Memory", size: 27)
                TradingMuted("Look how far you have come.")
            }

            reportingPeriodSelector
            storyEntryCard
            monthlyHistoryCard
            moneyHistorySection
            fulfilmentHistorySection
            peopleHistorySection
            if snapshot.hasDistributionCapability {
                distributionPatternsSection
            }
            businessJournalSection
        }
    }

    private var reportingPeriodSelector: some View {
        VStack(alignment: .leading, spacing: 6) {
            TradingEyebrow("Reporting period")
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(TradingReportingPeriod.allCases) { option in
                        let selected = option == period
                        Button { onSelectPeriod(option) } label: {
                            Text(option.label)
                                .font(.jakarta(12, weight: selected ? .bold : .medium))
                                .foregroundStyle(selected ? MomentraTokens.inkOnAccent : UnifiedObsidian.textPrimary)
                                .padding(.horizontal, 14)
                                .padding(.vertical, 10)
                                .background(selected ? MomentraTokens.business : UnifiedObsidian.raised)
                                .overlay(
                                    RoundedRectangle(cornerRadius: 14, style: .continuous)
                                        .stroke(selected ? MomentraTokens.business : UnifiedObsidian.border, lineWidth: 1)
                                )
                                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            TradingMuted("\(period.label) · \(period.subtitle)", size: 11)
        }
    }

    private var storyEntryCard: some View {
        let story = snapshot.storyContract(period: period)
        return TradingCard(accent: MomentraTokens.group) {
            onOpenDetail(TradingWidgetDetail(
                title: story.title,
                badge: "B09 DATA CONTRACT",
                summary: story.unavailableReason,
                lines: [
                    ("Period", story.period.label),
                    ("Pages planned", "\(story.pageCount) pages · saved snapshots"),
                    ("Moment", snapshot.momentName),
                    ("Status", story.available ? "Ready" : "Deferred to NXT-B09"),
                ]
            ))
        } content: {
            HStack {
                TradingEyebrow(story.eyebrow, color: MomentraTokens.group)
                Spacer()
                TradingStatusPill("B09", accent: MomentraTokens.group)
            }
            Text("\(story.title) →")
                .font(.jakarta(18, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            TradingMuted("\(story.subtitle) · \(story.period.label)")
        }
    }

    private var monthlyHistoryCard: some View {
        let finance = snapshot.financeProjection
        let tb = snapshot.targetBudgetProjection
        return TradingCard(accent: MomentraTokens.group) {
            onOpenDetail(TradingWidgetDetail(
                title: "Monthly history",
                badge: finance?.recognisedSales != nil ? "LIVE" : "INSUFFICIENT DATA",
                summary: "Period-scoped recognised sales and target attainment for \(period.label). No historical totals are invented client-side.",
                lines: [
                    ("Reporting period", period.label),
                    ("Recognised sales", finance?.recognisedSales.map(money) ?? "Not recorded"),
                    ("Target", (tb?.targetConfigured == true) ? money(tb?.targetAmount) : "Not recorded"),
                ],
                primaryActionLabel: "Sell something",
                primaryQuickAdd: .recordSale
            ))
        } content: {
            TradingEyebrow("Monthly history", color: MomentraTokens.group)
            TradingMuted("Your month in motion · \(period.label)")
            Text(finance?.recognisedSales.map(money) ?? "Not recorded")
                .font(.jakarta(26, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            TradingMuted("Recognised sales (\(period.label))")
            TradingProgressBar(ratio: nil, fill: MomentraTokens.group)
            TradingMetricRow("Target", (tb?.targetConfigured == true) ? money(tb?.targetAmount) : "Not recorded")
        }
    }

    private var moneyHistorySection: some View {
        let finance = snapshot.financeProjection
        return VStack(alignment: .leading, spacing: 10) {
            TradingSectionTitle("Money history")
            TradingMuted("Your money journey · \(period.label)")
            HStack(spacing: 10) {
                memoryTile("Collections", finance?.collectedCash.map(money) ?? "Not recorded", "Cash received", accent: MomentraTokens.business) {
                    onOpenDetail(TradingWidgetDetail(
                        title: "Money history · Collections",
                        badge: "PROJECTION PENDING",
                        summary: "Period collection history requires server settlement history projection.",
                        lines: [("Collections (\(period.label))", finance?.collectedCash.map(money) ?? "Not recorded")],
                        primaryActionLabel: "Collect money",
                        primaryQuickAdd: .collectMoney
                    ))
                }
                memoryTile("Payments", finance?.paidCash.map(money) ?? "Not recorded", "Cash paid", accent: MomentraTokens.warning) {
                    onOpenDetail(TradingWidgetDetail(
                        title: "Money history · Payments",
                        badge: "PROJECTION PENDING",
                        summary: "Period disbursement history requires server settlement history projection.",
                        lines: [("Payments (\(period.label))", finance?.paidCash.map(money) ?? "Not recorded")],
                        primaryActionLabel: "Pay someone",
                        primaryQuickAdd: .paySomeone
                    ))
                }
            }
            HStack(spacing: 10) {
                memoryTile("Receivables", tradingObligationValueLabel(snapshot.receivables, currencyCode: snapshot.currencyCode), "Still to receive", accent: MomentraTokens.info) {
                    onOpenDetail(TradingWidgetDetail(
                        title: "Money history · Receivables",
                        badge: snapshot.receivables.availability.rawValue,
                        summary: "Open receivable obligations from /v1/biz/companies/:id/obligations.",
                        lines: [
                            ("Open receivables", tradingObligationValueLabel(snapshot.receivables, currencyCode: snapshot.currencyCode)),
                            ("Count", "\(snapshot.receivables.openCount)"),
                        ],
                        primaryActionLabel: "Collect money",
                        primaryQuickAdd: .collectMoney
                    ))
                }
                memoryTile("Payables", tradingObligationValueLabel(snapshot.payables, currencyCode: snapshot.currencyCode), "Still to pay", accent: MomentraTokens.group) {
                    onOpenDetail(TradingWidgetDetail(
                        title: "Money history · Payables",
                        badge: snapshot.payables.availability.rawValue,
                        summary: "Open payable obligations from /v1/biz/companies/:id/obligations.",
                        lines: [
                            ("Open payables", tradingObligationValueLabel(snapshot.payables, currencyCode: snapshot.currencyCode)),
                            ("Count", "\(snapshot.payables.openCount)"),
                        ],
                        primaryActionLabel: "Pay someone",
                        primaryQuickAdd: .paySomeone
                    ))
                }
            }
            TradingCard {
                onOpenDetail(TradingWidgetDetail(
                    title: "Net cash movement",
                    badge: "PROJECTION PENDING",
                    summary: "Cash-basis inflow minus outflow for \(period.label).",
                    lines: [
                        ("Net cash movement", finance?.netCashMovement.map(money) ?? "Not recorded"),
                        ("Cash in", finance?.collectedCash.map(money) ?? "Not recorded"),
                        ("Cash out", finance?.paidCash.map(money) ?? "Not recorded"),
                    ]
                ))
            } content: {
                TradingMuted("Net cash movement")
                Text(finance?.netCashMovement.map(money) ?? "Not recorded")
                    .font(.jakarta(22, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                TradingMetricRow("Cash in", finance?.collectedCash.map(money) ?? "Not recorded")
                TradingMetricRow("Cash out", finance?.paidCash.map(money) ?? "Not recorded")
            }
        }
    }

    private func memoryTile(_ label: String, _ value: String, _ sub: String, accent: Color, onTap: @escaping () -> Void) -> some View {
        TradingCard(accent: accent, onTap: onTap) {
            TradingEyebrow(label, color: accent)
            Text(value)
                .font(.jakarta(18, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            TradingMuted(sub, size: 11)
        }
    }

    private var fulfilmentHistorySection: some View {
        let orders = snapshot.ordersProjection
        return VStack(alignment: .leading, spacing: 8) {
            TradingSectionTitle("Promises kept")
            TradingCard(accent: MomentraTokens.business) {
                onOpenDetail(TradingWidgetDetail(
                    title: "Fulfilment history",
                    badge: "PROJECTION PENDING",
                    summary: "Historical dispatch and supplier receipt fulfilment ratios for \(period.label).",
                    lines: [
                        ("Customer dispatch", orders?.customerDeliveredPct.map { "\($0)%" } ?? "Not recorded"),
                        ("Supplier receipt", orders?.supplierReceivedPct.map { "\($0)%" } ?? "Not recorded"),
                    ],
                    primaryActionLabel: "Receive goods",
                    primaryQuickAdd: .receiveGoods
                ))
            } content: {
                TradingCardTitle("Fulfilment history")
                TradingMetricRow("Customer dispatch", orders?.customerDeliveredPct.map { "\($0)%" } ?? "Not recorded")
                TradingProgressBar(ratio: orders?.customerDeliveredPct.map { Double($0) / 100.0 }, fill: MomentraTokens.business)
                TradingMetricRow("Supplier receipt", orders?.supplierReceivedPct.map { "\($0)%" } ?? "Not recorded")
                TradingProgressBar(ratio: orders?.supplierReceivedPct.map { Double($0) / 100.0 }, fill: MomentraTokens.info)
            }
        }
    }

    private var peopleHistorySection: some View {
        VStack(alignment: .leading, spacing: 8) {
            TradingSectionTitle("People who shaped your month")
            TradingCard {
                onOpenDetail(TradingWidgetDetail(
                    title: "People history",
                    badge: "\(snapshot.parties.count) COUNTERPARTIES",
                    summary: "Identified counterparties in this Moment. Period repeat-order patterns await history projection.",
                    lines: snapshot.parties.prefix(5).map { party in
                        (party.displayName, party.roles.isEmpty ? "Party" : party.roles.joined(separator: ", "))
                    }
                ))
            } content: {
                TradingCardTitle("People history · People & patterns")
                Text(snapshot.parties.isEmpty ? "Not recorded" : "\(snapshot.parties.count)")
                    .font(.jakarta(24, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                TradingMuted("Identified counterparties")
                if !snapshot.parties.isEmpty {
                    TradingMuted(snapshot.parties.prefix(4).map(\.displayName).joined(separator: " · "))
                }
            }
        }
    }

    private var distributionPatternsSection: some View {
        let dist = snapshot.distributionPatterns
        return VStack(alignment: .leading, spacing: 8) {
            TradingSectionTitle("Patterns worth remembering")
            TradingCard(accent: MomentraTokens.info) {
                onOpenDetail(TradingWidgetDetail(
                    title: "Distribution patterns",
                    badge: "CAPABILITY-GATED",
                    summary: "Visible because Distribute or Dealership capability is enabled. Fulfilment cycle time, on-time %, and dealer reorder cadence await server history projections.",
                    lines: [
                        ("Avg fulfilment cycle", dist?.avgFulfilmentDays.map { "\($0) days" } ?? "Not recorded"),
                        ("On-time rate", dist?.onTimePct.map { "\($0)%" } ?? "—"),
                        ("Dealer reorder cadence", {
                            if let d = dist?.reorderDone, let t = dist?.reorderTotal { return "\(d) of \(t) dealers" }
                            return "Insufficient data"
                        }()),
                    ]
                ))
            } content: {
                HStack {
                    TradingCardTitle("Distribution patterns")
                    Spacer()
                    TradingStatusPill("Distribution", accent: MomentraTokens.info)
                }
                TradingMetricRow("Avg fulfilment", dist?.avgFulfilmentDays.map { "\($0) days" } ?? "Not recorded")
                TradingMetricRow("On-time delivery", dist?.onTimePct.map { "\($0)%" } ?? "—")
                TradingProgressBar(ratio: dist?.onTimePct.map { Double($0) / 100.0 }, fill: MomentraTokens.info)
                TradingMuted(
                    (dist?.reorderDone != nil && dist?.reorderTotal != nil)
                        ? "\(dist!.reorderDone!) of \(dist!.reorderTotal!) dealers reorder"
                        : "Reorder pattern unavailable · insufficient historical data",
                    size: 11
                )
            }
        }
    }

    private var businessJournalSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            TradingSectionTitle("Moments to remember")
            TradingCard {
                onOpenDetail(TradingWidgetDetail(
                    title: "Business journal",
                    badge: snapshot.activityProjection != nil ? "LIVE" : "PROJECTION UNAVAILABLE",
                    summary: "Chronological journal of posted commercial and physical events for \(period.label).",
                    primaryActionLabel: "Open Quick Add",
                    primaryQuickAdd: nil
                ))
            } content: {
                TradingCardTitle("Your business journal")
                if let entries = snapshot.activityProjection, !entries.isEmpty {
                    ForEach(entries.prefix(4)) { entry in
                        TradingMetricRow(entry.title, entry.amount.map(money) ?? (entry.counterparty ?? ""))
                    }
                } else {
                    TradingMuted(snapshot.activityProjection == nil
                        ? "Journal projection unavailable for \(period.label) — nothing invented locally."
                        : "Nothing in the journal yet")
                }
                TradingMuted("Revisit all activity →", size: 12)
            }
        }
    }
}
