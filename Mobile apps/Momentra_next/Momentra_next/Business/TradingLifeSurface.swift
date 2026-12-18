import SwiftUI

/// Trading & Distribution Life surface (V5 authority inventory).
/// Widgets: Current business, Buyers & channels, Money moving, People & activity,
/// Territory performance (capability-gated), Product & brand performance.
struct TradingLifeSurface: View {
    let snapshot: TradingProjectionSnapshot
    let onOpenDetail: (TradingWidgetDetail) -> Void
    let onQuickAdd: (BizQuickAddAction?) -> Void
    let onMasterData: () -> Void

    private func money(_ raw: String?) -> String {
        TradingCapabilityResolver.formatMoney(raw, currencyCode: snapshot.currencyCode)
    }

    private var booksOpen: Bool {
        let s = snapshot.lifecycleStatus.uppercased()
        return s != "CLOSED" && s != "ARCHIVED"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                TradingEyebrow("TODAY · LIFE", color: MomentraTokens.business)
                TradingHeading("Business Life", size: 27)
                TradingMuted("How your business operates today")
                HStack(spacing: 8) {
                    TradingStatusPill(booksOpen ? "Books open" : "Books closed", accent: booksOpen ? MomentraTokens.business : MomentraTokens.warning)
                    TradingStatusPill(snapshot.operatingModel ?? "TRADING_DISTRIBUTION", accent: MomentraTokens.info)
                }
            }

            currentBusinessCard
            buyersAndChannelsCard
            moneyMovingCard
            peopleAndActivityCard
            if snapshot.hasDistributionCapability {
                territoryCard
            }
            productAndBrandCard
        }
    }

    private var currentBusinessCard: some View {
        let finance = snapshot.financeProjection
        return TradingCard(accent: MomentraTokens.business) {
            onOpenDetail(TradingWidgetDetail(
                title: "Current business",
                badge: snapshot.lifecycleStatus,
                summary: "Live workspace structure from /v1/biz/. Operational daily volume projections appear once server activity & sales projections ship.",
                lines: [
                    ("Operating model", snapshot.operatingModel ?? "Not recorded"),
                    ("Active products", "\(snapshot.products.count)"),
                    ("Active locations", "\(snapshot.locations.count)"),
                    ("Named parties", "\(snapshot.parties.count)"),
                    ("Enabled capabilities", snapshot.enabledCapabilities.isEmpty ? "Baseline trading" : Array(snapshot.enabledCapabilities).sorted().joined(separator: ", ")),
                ],
                primaryActionLabel: "Sell something",
                primaryQuickAdd: .recordSale
            ))
        } content: {
            HStack {
                TradingCardTitle("Current business")
                Spacer()
                TradingStatusPill("As of today", accent: MomentraTokens.business)
            }
            TradingMetricRow("Operating model", snapshot.operatingModel ?? "Baseline trading")
            TradingMetricRow("Catalog & locations", "\(snapshot.products.count) products · \(snapshot.locations.count) locations")
            TradingMetricRow(
                "Today’s sales volume",
                finance?.recognisedSales.map(money) ?? "Projection unavailable",
                rightColor: UnifiedObsidian.textSecondary
            )
        }
    }

    private var buyersAndChannelsCard: some View {
        TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "Buyers & channels",
                badge: "\(snapshot.channels.count) CHANNELS",
                summary: "Commercial channels load from /v1/biz/moments/:id/channels and buyers from parties. Channel revenue mix awaits server projection.",
                lines: [
                    ("Active channels", "\(snapshot.channels.count)"),
                    ("Customer / buyer parties", "\(snapshot.customers.count)"),
                ] + snapshot.channels.prefix(4).map { ($0.displayName ?? "Channel", $0.channelKind ?? "ACTIVE") },
                primaryActionLabel: "Manage business essentials",
                openMasterData: true
            ))
        } content: {
            HStack {
                TradingCardTitle("Buyers & channels")
                Spacer()
                TradingStatusPill("\(snapshot.channels.count) channels", accent: MomentraTokens.info)
            }
            TradingMuted("Channel & buyer mix · attributed sales projection pending")
            if snapshot.channels.isEmpty {
                TradingMuted("No commercial channels configured yet")
            } else {
                ForEach(snapshot.channels.prefix(3)) { ch in
                    TradingMetricRow(ch.displayName ?? "Channel", ch.channelKind ?? "Active")
                }
            }
            TradingMetricRow("Named buyers", "\(snapshot.customers.count)")
        }
    }

    private var moneyMovingCard: some View {
        let finance = snapshot.financeProjection
        return TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "Money moving",
                badge: finance != nil ? "LIVE" : "CASH PROJECTION PENDING",
                summary: "Cash-basis in/out flow requires server cash-flow projection. Open receivable and payable balances reflect live /v1/biz/companies/:id/obligations.",
                lines: [
                    ("Cash collected", finance?.collectedCash.map(money) ?? "Not recorded"),
                    ("Cash paid", finance?.paidCash.map(money) ?? "Not recorded"),
                    ("Net cash movement", finance?.netCashMovement.map(money) ?? "Not recorded"),
                    ("Open receivables", tradingObligationValueLabel(snapshot.receivables, currencyCode: snapshot.currencyCode)),
                    ("Open payables", tradingObligationValueLabel(snapshot.payables, currencyCode: snapshot.currencyCode)),
                ],
                primaryActionLabel: "Collect money",
                primaryQuickAdd: .collectMoney
            ))
        } content: {
            TradingCardTitle("Money moving")
            TradingMuted("Cash in / out · cash basis")
            Text(finance?.netCashMovement.map(money) ?? "Not recorded")
                .font(.jakarta(22, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            TradingMetricRow("Cash in", finance?.collectedCash.map(money) ?? "Projection unavailable")
            TradingMetricRow("Cash out", finance?.paidCash.map(money) ?? "Projection unavailable")
            TradingMetricRow("Open receivables", tradingObligationValueLabel(snapshot.receivables, currencyCode: snapshot.currencyCode))
            TradingMetricRow("Open payables", tradingObligationValueLabel(snapshot.payables, currencyCode: snapshot.currencyCode))
        }
    }

    private var peopleAndActivityCard: some View {
        let approvalStatus: String = {
            switch snapshot.approvalsAvailability {
            case .live: return "\(snapshot.pendingApprovals.count) pending"
            case .restricted: return "Role-gated"
            case .insufficientData: return "0 pending"
            case .projectionUnavailable: return "Unavailable"
            }
        }()
        return TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "People & activity",
                badge: "\(snapshot.parties.count) PARTIES",
                summary: "Tracks counterparties, pending approvals, and assigned operational follow-ups.",
                lines: [
                    ("Named counterparties", "\(snapshot.parties.count)"),
                    ("Pending approvals", approvalStatus),
                    ("Assigned follow-ups", "Projection unavailable"),
                ],
                primaryActionLabel: "Open Quick Add",
                primaryQuickAdd: nil
            ))
        } content: {
            TradingCardTitle("People & activity")
            TradingMuted("Counterparties, approvals & assigned follow-ups")
            TradingMetricRow("Named counterparties", "\(snapshot.parties.count)")
            TradingMetricRow("Pending approvals", approvalStatus)
            TradingMetricRow("Assigned follow-ups", "Projection unavailable", rightColor: UnifiedObsidian.textSecondary)
        }
    }

    private var territoryCard: some View {
        TradingCard(accent: MomentraTokens.info) {
            onOpenDetail(TradingWidgetDetail(
                title: "Territory performance",
                badge: "CAPABILITY-GATED",
                summary: "Visible because Distribute or Dealership capability is enabled. Territory sales & route coverage projections will populate once server territory analytics ship.",
                lines: [
                    ("Active dealers", "\(snapshot.dealers.count)"),
                    ("Active hubs / locations", "\(snapshot.locations.count)"),
                    ("Territory sales share", "Insufficient data · projection unavailable"),
                ],
                primaryActionLabel: "Manage locations & parties",
                openMasterData: true
            ))
        } content: {
            HStack {
                TradingCardTitle("Territory performance")
                Spacer()
                TradingStatusPill("Distribution", accent: MomentraTokens.info)
            }
            TradingMuted("Territory & route coverage · projection unavailable")
            TradingMetricRow("Active dealers", "\(snapshot.dealers.count)")
            TradingMetricRow("Warehouses / territories", "\(snapshot.locations.count)")
            TradingMetricRow("Territory mix", "Not recorded", rightColor: UnifiedObsidian.textSecondary)
        }
    }

    private var productAndBrandCard: some View {
        TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "Product & brand performance",
                badge: "\(snapshot.products.count) PRODUCTS",
                summary: "Catalog products and categories load live from /v1/biz/. Sales velocity and top-brand rankings require server performance projections.",
                lines: [
                    ("Active products", "\(snapshot.products.count)"),
                    ("Product categories", "\(snapshot.categories.count)"),
                    ("Top movers", "Projection unavailable"),
                ],
                primaryActionLabel: "Manage catalog",
                openMasterData: true
            ))
        } content: {
            HStack {
                TradingCardTitle("Product & brand performance")
                Spacer()
                TradingStatusPill("\(snapshot.categories.count) categories", accent: MomentraTokens.group)
            }
            TradingMetricRow("Catalog products", "\(snapshot.products.count)")
            TradingMetricRow("Categories / brands", "\(snapshot.categories.count)")
            TradingMuted(snapshot.products.isEmpty
                ? "Add products in Business essentials to build your catalog."
                : snapshot.products.prefix(4).map(\.displayName).joined(separator: " · "))
            TradingMuted("Revenue & margin ranking awaiting server projection", size: 11)
        }
    }
}
