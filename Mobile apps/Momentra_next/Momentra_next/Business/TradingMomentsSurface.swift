import SwiftUI

/// Trading & Distribution Moments surface (V5 authority inventory).
/// Widgets: Customer orders, Supplier orders, Open commitments, Stock & products,
/// People & network, Dealer network (capability-gated), Warehouse & logistics.
struct TradingMomentsSurface: View {
    let snapshot: TradingProjectionSnapshot
    let onOpenDetail: (TradingWidgetDetail) -> Void
    let onQuickAdd: (BizQuickAddAction?) -> Void
    let onMasterData: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                TradingHeading("Moments.", size: 28)
                TradingMuted("What’s moving in your business · As of today")
            }

            customerOrdersCard
            supplierOrdersCard
            TradingMuted("Commercial execution and delivery tracked separately", size: 11)
            openCommitmentsCard
            stockAndProductsCard
            peopleAndNetworkCard
            if snapshot.hasDistributionCapability {
                dealerNetworkCard
            }
            warehouseAndLogisticsCard
        }
    }

    private var customerOrdersCard: some View {
        let orders = snapshot.ordersProjection
        return TradingCard(accent: MomentraTokens.info) {
            onOpenDetail(TradingWidgetDetail(
                title: "Customer orders",
                badge: orders?.customerOpenCount != nil ? "LIVE" : "PROJECTION UNAVAILABLE",
                summary: "Commercial commitments from customers. CreateCustomerOrder posts via /v1/biz/commands; order list projections will populate here when mounted.",
                lines: [
                    ("Open customer orders", orders?.customerOpenCount.map(String.init) ?? "Projection unavailable"),
                    ("Delivered progress", orders?.customerDeliveredPct.map { "\($0)%" } ?? "—"),
                ],
                primaryActionLabel: "New customer order",
                primaryQuickAdd: .customerOrder
            ))
        } content: {
            HStack {
                TradingCardTitle("Customer orders ↗", accent: MomentraTokens.info)
                Spacer()
                TradingStatusPill(orders?.customerOpenCount.map { "\($0) open" } ?? "Insufficient data", accent: MomentraTokens.info)
            }
            Text(orders?.customerHeadline ?? "Not recorded")
                .font(.jakarta(24, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            TradingMuted("Commercial progress · Delivery tracked separately")
            TradingProgressBar(ratio: orders?.customerDeliveredPct.map { Double($0) / 100.0 }, fill: MomentraTokens.info)
        }
    }

    private var supplierOrdersCard: some View {
        let orders = snapshot.ordersProjection
        return TradingCard(accent: MomentraTokens.business) {
            onOpenDetail(TradingWidgetDetail(
                title: "Supplier orders",
                badge: orders?.supplierOpenCount != nil ? "LIVE" : "PROJECTION UNAVAILABLE",
                summary: "Purchase commitments to suppliers. CreateSupplierOrder posts via /v1/biz/commands; supplier order projections will populate here when mounted.",
                lines: [
                    ("Open supplier orders", orders?.supplierOpenCount.map(String.init) ?? "Projection unavailable"),
                    ("Received progress", orders?.supplierReceivedPct.map { "\($0)%" } ?? "—"),
                ],
                primaryActionLabel: "New supplier order",
                primaryQuickAdd: .supplierOrder
            ))
        } content: {
            HStack {
                TradingCardTitle("Supplier orders ↗", accent: MomentraTokens.business)
                Spacer()
                TradingStatusPill(orders?.supplierOpenCount.map { "\($0) open" } ?? "Insufficient data", accent: MomentraTokens.business)
            }
            Text(orders?.supplierHeadline ?? "Not recorded")
                .font(.jakarta(24, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            TradingMuted("Purchase execution · Receipt tracked separately")
            TradingProgressBar(ratio: orders?.supplierReceivedPct.map { Double($0) / 100.0 }, fill: MomentraTokens.business)
        }
    }

    private var openCommitmentsCard: some View {
        let orders = snapshot.ordersProjection
        return TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "Open commitments",
                badge: "LIVE OBLIGATIONS",
                summary: "Physical dispatch/receipt actions stay separate from financial settlement.",
                lines: [
                    ("To dispatch", orders?.pendingDispatchLabel ?? "Projection unavailable"),
                    ("To receive", orders?.pendingReceiveLabel ?? "Projection unavailable"),
                    ("Receivables", tradingObligationValueLabel(snapshot.receivables, currencyCode: snapshot.currencyCode)),
                    ("Payables", tradingObligationValueLabel(snapshot.payables, currencyCode: snapshot.currencyCode)),
                ],
                primaryActionLabel: "Open Quick Add",
                primaryQuickAdd: nil
            ))
        } content: {
            TradingCardTitle("Open commitments ↗")
            HStack(spacing: 10) {
                TradingActionChipTile(
                    title: orders?.pendingDispatchLabel ?? "—",
                    subtitle: "To dispatch →",
                    accent: MomentraTokens.warning
                ) { onQuickAdd(.issueStock) }
                TradingActionChipTile(
                    title: orders?.pendingReceiveLabel ?? "—",
                    subtitle: "To receive →",
                    accent: MomentraTokens.info
                ) { onQuickAdd(.receiveGoods) }
            }
            TradingMetricRow("Receivables", tradingObligationValueLabel(snapshot.receivables, currencyCode: snapshot.currencyCode))
            TradingMetricRow("Payables", tradingObligationValueLabel(snapshot.payables, currencyCode: snapshot.currencyCode))
            TradingMuted(
                (snapshot.receivables.hasDueDates || snapshot.payables.hasDueDates)
                    ? "Due dates recorded on active obligations"
                    : "No due dates recorded · not overdue",
                size: 11
            )
        }
    }

    private var stockAndProductsCard: some View {
        let stock = snapshot.stockProjection
        return TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "Stock & products",
                badge: snapshot.products.isEmpty ? "CATALOG EMPTY" : "\(snapshot.products.count) PRODUCTS",
                summary: "Catalog products load live from /v1/biz/moments/:id/products. Quantity movements and on-hand stock projections stay explicit until mounted.",
                lines: [
                    ("Active products", "\(snapshot.products.count)"),
                    ("Received", stock?.receivedUnits ?? "Not recorded"),
                    ("Dispatched", stock?.dispatchedUnits ?? "Not recorded"),
                ],
                primaryActionLabel: "Update stock",
                primaryQuickAdd: .adjustStock
            ))
        } content: {
            HStack {
                TradingCardTitle("Stock & products ↗")
                Spacer()
                TradingStatusPill("\(snapshot.products.count) SKUs", accent: MomentraTokens.business)
            }
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    TradingMuted("Received")
                    Text(stock?.receivedUnits ?? "—")
                        .font(.jakarta(22, weight: .bold))
                        .foregroundStyle(MomentraTokens.business)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    TradingMuted("Dispatched")
                    Text(stock?.dispatchedUnits ?? "—")
                        .font(.jakarta(22, weight: .bold))
                        .foregroundStyle(MomentraTokens.info)
                }
            }
            TradingProgressBar(ratio: nil, fill: MomentraTokens.business)
            TradingMuted(snapshot.products.isEmpty
                ? "No catalog products recorded yet"
                : snapshot.products.prefix(3).map(\.displayName).joined(separator: " · "))
            TradingMuted(stock?.openingStockRecorded == true
                ? "Opening stock recorded"
                : "On hand unavailable · opening stock not recorded", size: 11)
            TradingMuted("Reserved / available / in transit: not recorded", size: 11)
        }
    }

    private var peopleAndNetworkCard: some View {
        TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "People & network",
                badge: "\(snapshot.parties.count) PARTIES",
                summary: "Named customers, suppliers, and dealers loaded from /v1/biz/moments/:id/parties.",
                lines: snapshot.parties.prefix(5).map { party in
                    (party.displayName, party.roles.isEmpty ? "Party" : party.roles.joined(separator: ", "))
                },
                primaryActionLabel: "Manage parties",
                openMasterData: true
            ))
        } content: {
            HStack {
                TradingCardTitle("People & network ↗")
                Spacer()
                TradingStatusPill("\(snapshot.parties.count) active", accent: MomentraTokens.group)
            }
            if snapshot.parties.isEmpty {
                TradingMuted("No named parties recorded")
            } else {
                ForEach(snapshot.parties.prefix(3)) { party in
                    TradingMetricRow(party.displayName, party.roles.isEmpty ? "Party" : party.roles.joined(separator: " · "))
                }
            }
            TradingMuted("\(snapshot.parties.count) named part\(snapshot.parties.count == 1 ? "y" : "ies") in this Moment", size: 11)
        }
    }

    private var dealerNetworkCard: some View {
        TradingCard(accent: MomentraTokens.business) {
            onOpenDetail(TradingWidgetDetail(
                title: "Dealer network",
                badge: "CAPABILITY-GATED",
                summary: "Visible because Distribute or Dealership capability is enabled. Dealer-role parties load from /v1/biz/moments/:id/parties.",
                lines: [
                    ("Active dealers", "\(snapshot.dealers.count)"),
                    ("Credit reviews", "Projection unavailable"),
                ] + snapshot.dealers.prefix(3).map { ($0.displayName, "Active") },
                primaryActionLabel: "Manage dealers",
                openMasterData: true
            ))
        } content: {
            HStack {
                TradingCardTitle("Dealer network ↗")
                Spacer()
                TradingStatusPill("Distribution", accent: MomentraTokens.business)
            }
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    TradingMuted("Active dealers")
                    Text("\(snapshot.dealers.count)")
                        .font(.jakarta(22, weight: .bold))
                        .foregroundStyle(MomentraTokens.business)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    TradingMuted("Credit reviews")
                    Text("—")
                        .font(.jakarta(22, weight: .bold))
                        .foregroundStyle(MomentraTokens.warning)
                }
            }
            if snapshot.dealers.isEmpty {
                TradingMuted("No dealer-role parties recorded yet")
            } else {
                ForEach(snapshot.dealers.prefix(3)) { dealer in
                    TradingMetricRow(dealer.displayName, "—")
                }
            }
            TradingMuted("Outstanding · profiles, orders & credit limits", size: 11)
        }
    }

    private var warehouseAndLogisticsCard: some View {
        TradingCard {
            onOpenDetail(TradingWidgetDetail(
                title: "Warehouse & logistics",
                badge: "\(snapshot.locations.count) LOCATIONS",
                summary: "Locations load live from /v1/biz/moments/:id/locations. Transfer-in-transit and delivery-proof counts await logistics projections.",
                lines: [
                    ("Warehouses & hubs", "\(snapshot.locations.count)"),
                    ("Pending deliveries", "Projection unavailable"),
                    ("Transfers in transit", "Projection unavailable"),
                ] + snapshot.locations.prefix(4).map { ($0.displayName, $0.locationKind ?? "ACTIVE") },
                primaryActionLabel: "Move goods",
                primaryQuickAdd: .transferStock
            ))
        } content: {
            HStack {
                TradingCardTitle("Warehouse & logistics ↗")
                Spacer()
                TradingStatusPill("\(snapshot.locations.count) hubs", accent: MomentraTokens.info)
            }
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    TradingMuted("Warehouses")
                    Text("\(snapshot.locations.count)")
                        .font(.jakarta(22, weight: .bold))
                        .foregroundStyle(MomentraTokens.info)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    TradingMuted("Pending deliveries")
                    Text("—")
                        .font(.jakarta(22, weight: .bold))
                        .foregroundStyle(MomentraTokens.warning)
                }
            }
            if snapshot.locations.isEmpty {
                TradingMuted("No warehouse locations recorded")
            } else {
                ForEach(snapshot.locations.prefix(3)) { loc in
                    TradingMetricRow(loc.displayName, loc.locationKind ?? "Active")
                }
            }
            TradingMuted("Stock by location · Transfers · Delivery proof", size: 11)
        }
    }
}
