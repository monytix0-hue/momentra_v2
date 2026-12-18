import SwiftUI

private let RetailAccent = Color(hex: 0x76D9FA)

/// Retail Store operating surfaces (V2.3 / V6.0) — counter-first, not a Trading dashboard.
/// Obsolete order / fulfilment / commitments navigation is intentionally absent.
struct RetailSurfaceHost: View {
    let companyId: String
    let companyName: String?
    let currencyCode: String
    let moment: BizMoment
    let moments: [BizMoment]
    let destination: ShellDestination
    let onSwitchMoment: (String) -> Void
    let onCreateAnother: () -> Void
    let onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Void
    let onFastSell: () -> Void
    var onStock: () -> Void = {}
    let onMasterData: () -> Void
    let onBackToCompany: () -> Void

    @State private var pulseLoading = true
    @State private var salesLabel = "Not recorded"
    @State private var cashLabel = "Not recorded"
    @State private var collectionsLabel = "Not recorded"
    @State private var expensesLabel = "Not recorded"
    @State private var receivablesLabel = "Not recorded"
    @State private var payablesLabel = "Not recorded"
    @State private var stockLabel = "Not recorded"
    @State private var loadError: String?
    @State private var showStory = false
    @State private var storyLibrary: [BusinessStoryDocument] = []

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\((companyName?.isEmpty == false ? companyName! : "Company")) · Retail Store")
                            .font(.jakarta(11))
                            .foregroundStyle(UnifiedObsidian.textSecondary)
                        Text(moment.displayName?.isEmpty == false ? moment.displayName! : "Retail Store")
                            .font(.jakarta(16, weight: .bold))
                            .foregroundStyle(UnifiedObsidian.textPrimary)
                    }
                    Spacer()
                    if pulseLoading {
                        ProgressView().tint(RetailAccent).scaleEffect(0.8)
                    }
                }

                switch destination {
                case .pulse:
                    RetailPulseSurface(
                        salesLabel: salesLabel,
                        cashLabel: cashLabel,
                        collectionsLabel: collectionsLabel,
                        expensesLabel: expensesLabel,
                        receivablesLabel: receivablesLabel,
                        payablesLabel: payablesLabel,
                        stockLabel: stockLabel,
                        loadError: loadError,
                        onFastSell: onFastSell,
                        onStock: onStock,
                        onQuickSale: { onQuickAdd(.recordSale, .quickAmount) },
                        onItemizedSale: { onQuickAdd(.recordSale, .itemized) },
                        onQuickAdd: onQuickAdd,
                        onMasterData: onMasterData
                    )
                case .moments:
                    RetailMomentsSurface(onQuickAdd: onQuickAdd, onMasterData: onMasterData, onFastSell: onFastSell, onStock: onStock)
                case .life:
                    RetailLifeSurface(onMasterData: onMasterData, onQuickAdd: onQuickAdd)
                case .memory:
                    RetailMemorySurface(onOpenStory: { showStory = true })
                case .add:
                    RetailAddSurface(
                        momentName: moment.displayName ?? "Retail",
                        onFastSell: onFastSell,
                        onStock: onStock,
                        onQuickAdd: onQuickAdd,
                        onMasterData: onMasterData
                    )
                default:
                    RetailPulseSurface(
                        salesLabel: salesLabel,
                        cashLabel: cashLabel,
                        collectionsLabel: collectionsLabel,
                        expensesLabel: expensesLabel,
                        receivablesLabel: receivablesLabel,
                        payablesLabel: payablesLabel,
                        stockLabel: stockLabel,
                        loadError: loadError,
                        onFastSell: onFastSell,
                        onStock: onStock,
                        onQuickSale: { onQuickAdd(.recordSale, .quickAmount) },
                        onItemizedSale: { onQuickAdd(.recordSale, .itemized) },
                        onQuickAdd: onQuickAdd,
                        onMasterData: onMasterData
                    )
                }

                RetailWorkspaceFooter(
                    moment: moment,
                    moments: moments,
                    onSwitchMoment: onSwitchMoment,
                    onMasterData: onMasterData,
                    onCreateAnother: onCreateAnother,
                    onBackToCompany: onBackToCompany
                )
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
        .task(id: "\(companyId)-\(moment.momentId)") {
            await loadPulse()
        }
        .fullScreenCover(isPresented: $showStory) {
            BusinessStoryHost(
                kind: .retail,
                momentName: moment.displayName?.isEmpty == false ? moment.displayName! : "Retail Store",
                userId: BusinessStorySession.userId,
                library: $storyLibrary,
                onClose: { showStory = false },
                compose: { selected in
                    BusinessStoryComposer.composeRetail(
                        momentName: moment.displayName?.isEmpty == false ? moment.displayName! : "Retail Store",
                        period: selected,
                        userId: BusinessStorySession.userId,
                        sales: salesLabel,
                        cash: cashLabel,
                        collections: collectionsLabel,
                        expenses: expensesLabel,
                        receivables: receivablesLabel,
                        payables: payablesLabel,
                        stock: stockLabel,
                        pulseFailed: loadError != nil,
                        operatingModel: moment.operatingModel
                    )
                }
            )
        }
    }

    private func loadPulse() async {
        pulseLoading = true
        loadError = nil
        do {
            let pulse = try await BusinessAPI.getTradingPulse(companyId: companyId, momentId: moment.momentId)
            salesLabel = moneyLabel(from: pulse["sales"] as? [String: Any], currency: currencyCode)
            cashLabel = moneyLabel(from: pulse["cashPosition"] as? [String: Any], currency: currencyCode)
            collectionsLabel = moneyLabel(from: pulse["collections"] as? [String: Any], currency: currencyCode)
            expensesLabel = moneyLabel(from: pulse["expenses"] as? [String: Any], currency: currencyCode)
            receivablesLabel = obligationLabel(from: pulse["receivables"] as? [String: Any], currency: currencyCode)
            payablesLabel = obligationLabel(from: pulse["payables"] as? [String: Any], currency: currencyCode)
            if let stock = pulse["stock"] as? [String: Any],
               let qty = stock["onHandQty"] as? String, !qty.isEmpty {
                stockLabel = "\(qty) units"
            } else if let stock = pulse["stock"] as? [String: Any] {
                stockLabel = moneyLabel(from: stock, currency: "")
                    .replacingOccurrences(of: " ", with: "")
                    .isEmpty ? "Not recorded" : ((stock["availability"] as? String) == "zero" ? "0 units" : "Not recorded")
                if (stock["availability"] as? String)?.lowercased() == "zero" { stockLabel = "0 units" }
                if ["unavailable", "forbidden"].contains((stock["availability"] as? String)?.lowercased() ?? "") {
                    stockLabel = "Unavailable"
                }
            } else {
                stockLabel = "Not recorded"
            }
        } catch {
            loadError = error.localizedDescription
        }
        pulseLoading = false
    }

    private func obligationLabel(from node: [String: Any]?, currency: String) -> String {
        guard let node else { return "Not recorded" }
        if let amount = node["outstandingAmount"] as? String, !amount.isEmpty {
            return "\(currency) \(amount)"
        }
        switch (node["availability"] as? String)?.lowercased() {
        case "zero": return "\(currency) 0.00"
        case "unavailable", "forbidden": return "Unavailable"
        default: return "Not recorded"
        }
    }

    private func moneyLabel(from node: [String: Any]?, currency: String) -> String {
        guard let node else { return "Not recorded" }
        if let amount = node["amount"] as? String, !amount.isEmpty {
            return "\(currency) \(amount)"
        }
        switch (node["availability"] as? String)?.lowercased() {
        case "zero": return "\(currency) 0.00"
        case "unavailable", "forbidden": return "Unavailable"
        default: return "Not recorded"
        }
    }
}

private struct RetailPulseSurface: View {
    let salesLabel: String
    let cashLabel: String
    let collectionsLabel: String
    let expensesLabel: String
    let receivablesLabel: String
    let payablesLabel: String
    let stockLabel: String
    let loadError: String?
    let onFastSell: () -> Void
    let onStock: () -> Void
    let onQuickSale: () -> Void
    let onItemizedSale: () -> Void
    let onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Void
    let onMasterData: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Store Pulse")
                    .font(.jakarta(27, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Stock → sell at counter → collect → replenish.")
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }

            Button(action: onFastSell) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("FAST SELL")
                        .font(.jakarta(11, weight: .bold))
                        .foregroundStyle(RetailAccent)
                    Text("Serve the next customer.")
                        .font(.jakarta(24, weight: .bold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("Browse categories, build a basket, take payment — ready for the next sale.")
                        .font(.jakarta(13))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
                .padding(18)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(
                    LinearGradient(
                        colors: [Color(hex: 0x123043), Color(hex: 0x0A1A22)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .stroke(RetailAccent.opacity(0.45), lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            }
            .buttonStyle(.plain)

            HStack(spacing: 10) {
                RetailActionTile(title: "Quick Sale", subtitle: "Amount only", action: onQuickSale)
                RetailActionTile(title: "Itemized sale", subtitle: "Detailed lines", action: onItemizedSale)
            }

            RetailCard {
                Text("TODAY").font(.jakarta(11, weight: .bold)).foregroundStyle(RetailAccent)
                Text("Sales").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                Text(salesLabel).font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Collections").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                Text(collectionsLabel).font(.jakarta(16, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Cash position").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                Text(cashLabel).font(.jakarta(18, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                if let loadError {
                    Text(loadError).font(.jakarta(12)).foregroundStyle(Color(hex: 0xFFB4A8))
                }
            }

            HStack(spacing: 10) {
                RetailMetricTile(title: "Stock", value: stockLabel)
                RetailMetricTile(title: "Expenses", value: expensesLabel)
            }
            HStack(spacing: 10) {
                RetailMetricTile(title: "Receivables", value: receivablesLabel)
                RetailMetricTile(title: "Payables", value: payablesLabel)
            }

            RetailCard {
                Text("KEEP MOVING").font(.jakarta(11, weight: .bold)).foregroundStyle(RetailAccent)
                HStack(spacing: 8) {
                    RetailActionTile(title: "Collect", subtitle: "CollectMoney") { onQuickAdd(.collectMoney, nil) }
                    RetailActionTile(title: "Buy stock", subtitle: "RecordPurchase") { onQuickAdd(.recordPurchase, nil) }
                }
                HStack(spacing: 8) {
                    RetailActionTile(title: "Expense", subtitle: "RecordExpense") { onQuickAdd(.recordExpense, nil) }
                    RetailActionTile(title: "Stock ops", subtitle: "Receive · adjust · move", action: onStock)
                }
                HStack(spacing: 8) {
                    RetailActionTile(title: "Return", subtitle: "ReturnGoods") { onQuickAdd(.returnGoods, nil) }
                    RetailActionTile(title: "Pay", subtitle: "PaySomeone") { onQuickAdd(.paySomeone, nil) }
                }
                Button("Business essentials", action: onMasterData)
                    .font(.jakarta(14, weight: .semibold))
                    .foregroundStyle(RetailAccent)
            }

            RetailCard {
                Text("NOT IN RETAIL NAV")
                    .font(.jakarta(11, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                Text("Customer orders, purchase orders, fulfilment and commitments are blocked for Retail Store. Historic records stay readable under approved permissions.")
                    .font(.jakarta(12))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }
        }
    }
}

private struct RetailMetricTile: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.jakarta(11, weight: .bold)).foregroundStyle(RetailAccent)
            Text(value).font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(UnifiedObsidian.raised)
        .overlay(
            RoundedRectangle(cornerRadius: 14, style: .continuous)
                .stroke(UnifiedObsidian.border, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}

private struct RetailMomentsSurface: View {
    let onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Void
    let onMasterData: () -> Void
    let onFastSell: () -> Void
    var onStock: () -> Void = {}

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Moments").font(.jakarta(24, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Text("Operating lists — no obsolete order boards.")
                .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            RetailActionTile(title: "Fast Sell", subtitle: "Counter basket", action: onFastSell)
            RetailActionTile(title: "Stock", subtitle: "Receive · adjust · move", action: onStock)
            RetailActionTile(title: "Receive stock", subtitle: "ReceiveGoods") { onQuickAdd(.receiveGoods, nil) }
            RetailActionTile(title: "Adjust stock", subtitle: "AdjustStock") { onQuickAdd(.adjustStock, nil) }
            RetailActionTile(title: "Move stock", subtitle: "Transfer") { onQuickAdd(.transferStock, nil) }
            RetailActionTile(title: "Money", subtitle: "Collect / pay") { onQuickAdd(.collectMoney, nil) }
            RetailActionTile(title: "Catalogue", subtitle: "Business essentials", action: onMasterData)
        }
    }
}

private struct RetailLifeSurface: View {
    let onMasterData: () -> Void
    let onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Life").font(.jakarta(24, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Text("People, places, and products for this store.")
                .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            RetailActionTile(title: "Products & categories", subtitle: "Master data", action: onMasterData)
            RetailActionTile(title: "Customers & suppliers", subtitle: "Parties", action: onMasterData)
            RetailActionTile(title: "Locations", subtitle: "Floor & warehouse", action: onMasterData)
            RetailActionTile(title: "Pay someone", subtitle: "Supplier settlement") { onQuickAdd(.paySomeone, nil) }
        }
    }
}

private struct RetailMemorySurface: View {
    let onOpenStory: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Memory").font(.jakarta(24, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Button(action: onOpenStory) {
                RetailCard {
                    Text("STORY/LIVE")
                        .font(.jakarta(11, weight: .bold))
                        .foregroundStyle(MomentraTokens.brandGold)
                    Text("Generate Business Story")
                        .font(.jakarta(18, weight: .bold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("Eight pages · live preview")
                        .font(.jakarta(13))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
            }
            .buttonStyle(.plain)
            RetailCard {
                Text("Historical sales, purchases, and stock stay on the server pulse. This story is a live preview. Snapshots are not saved yet.")
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }
        }
    }
}

private struct RetailAddSurface: View {
    let momentName: String
    let onFastSell: () -> Void
    var onStock: () -> Void = {}
    let onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Void
    let onMasterData: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Make a move.").font(.jakarta(24, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Text("Counter-first actions for \(momentName).")
                .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            RetailActionTile(title: "Fast Sell", subtitle: "Primary counter path", action: onFastSell)
            RetailActionTile(title: "Quick Sale", subtitle: "Value only · RecordSale") {
                onQuickAdd(.recordSale, .quickAmount)
            }
            RetailActionTile(title: "Buy stock", subtitle: "RecordPurchase") { onQuickAdd(.recordPurchase, nil) }
            RetailActionTile(title: "Stock ops", subtitle: "Receive · adjust · move", action: onStock)
            RetailActionTile(title: "All Quick Adds", subtitle: "Eligible retail commands") { onQuickAdd(nil, nil) }
            RetailActionTile(title: "Business essentials", subtitle: "Catalogue & parties", action: onMasterData)
        }
    }
}

private struct RetailWorkspaceFooter: View {
    let moment: BizMoment
    let moments: [BizMoment]
    let onSwitchMoment: (String) -> Void
    let onMasterData: () -> Void
    let onCreateAnother: () -> Void
    let onBackToCompany: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            if moments.count > 1 {
                Text("Switch Moment").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                ForEach(moments.filter {
                    ($0.lifecycleStatus?.caseInsensitiveCompare("ACTIVE") == .orderedSame) || $0.momentId == moment.momentId
                }) { m in
                    let selected = m.momentId == moment.momentId
                    Button { onSwitchMoment(m.momentId) } label: {
                        Text(m.displayName ?? m.momentId)
                            .font(.jakarta(14))
                            .foregroundStyle(selected ? RetailAccent : UnifiedObsidian.textPrimary)
                            .padding(12)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(selected ? RetailAccent.opacity(0.12) : UnifiedObsidian.raised)
                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
            }
            HStack(spacing: 8) {
                Button("Essentials", action: onMasterData).foregroundStyle(RetailAccent)
                Button("New Moment", action: onCreateAnother).foregroundStyle(RetailAccent)
                Button("Company", action: onBackToCompany).foregroundStyle(RetailAccent)
            }
            .font(.jakarta(14))
        }
    }
}

private struct RetailCard<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            content
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(UnifiedObsidian.raised)
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(UnifiedObsidian.border, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

private struct RetailActionTile: View {
    let title: String
    let subtitle: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.jakarta(14, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text(subtitle).font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.raised)
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(UnifiedObsidian.border, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}
