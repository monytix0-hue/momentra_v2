import SwiftUI

private let MfgAccent = Color(hex: 0x00DCA0)

/// Unified Manufacturing Moment surfaces (V8.1) — stock / MTO / job-work in one Moment.
struct ManufacturingSurfaceHost: View {
    let companyId: String
    let companyName: String?
    let currencyCode: String
    let moment: BizMoment
    let moments: [BizMoment]
    let destination: ShellDestination
    let onSwitchMoment: (String) -> Void
    let onCreateAnother: () -> Void
    let onQuickAdd: (BizQuickAddAction?) -> Void
    let onMasterData: () -> Void
    let onBackToCompany: () -> Void

    @State private var pulseLoading = true
    @State private var salesLabel = "Not recorded"
    @State private var cashLabel = "Not recorded"
    @State private var expensesLabel = "Not recorded"
    @State private var stockLabel = "Not recorded"
    @State private var loadError: String?
    @State private var showStory = false
    @State private var storyLibrary: [BusinessStoryDocument] = []

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\((companyName?.isEmpty == false ? companyName! : "Company")) · Manufacturing")
                            .font(.jakarta(11))
                            .foregroundStyle(UnifiedObsidian.textSecondary)
                        Text(moment.displayName?.isEmpty == false ? moment.displayName! : "Manufacturing")
                            .font(.jakarta(16, weight: .bold))
                            .foregroundStyle(UnifiedObsidian.textPrimary)
                    }
                    Spacer()
                    if pulseLoading {
                        ProgressView().tint(MfgAccent).scaleEffect(0.8)
                    }
                }

                switch destination {
                case .pulse:
                    mfgPulse
                case .moments:
                    mfgMoments
                case .life:
                    mfgLife
                case .memory:
                    mfgMemory
                case .add:
                    mfgAdd
                }

                mfgFooter
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
        }
        .background(UnifiedObsidian.canvas)
        .task(id: moment.momentId) { await loadPulse() }
        .fullScreenCover(isPresented: $showStory) {
            BusinessStoryHost(
                kind: .manufacturing,
                momentName: moment.displayName?.isEmpty == false ? moment.displayName! : "Manufacturing",
                userId: BusinessStorySession.userId,
                library: $storyLibrary,
                onClose: { showStory = false },
                compose: { selected in
                    BusinessStoryComposer.composeManufacturing(
                        momentName: moment.displayName?.isEmpty == false ? moment.displayName! : "Manufacturing",
                        period: selected,
                        userId: BusinessStorySession.userId,
                        sales: salesLabel,
                        cash: cashLabel,
                        expenses: expensesLabel,
                        stock: stockLabel,
                        pulseFailed: loadError != nil,
                        operatingModel: moment.operatingModel
                    )
                }
            )
        }
    }

    private var mfgPulse: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Production Pulse")
                .font(.jakarta(27, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            Text("Plan → consume materials → accept output → fulfil. No invented efficiency.")
                .font(.jakarta(13))
                .foregroundStyle(UnifiedObsidian.textSecondary)

            HStack(spacing: 10) {
                mfgHero("Materials used", "Actual consumption") { onQuickAdd(.recordMaterialConsumption) }
                mfgHero("Record output", "Accepted finished goods") { onQuickAdd(.recordProductionOutput) }
            }

            mfgCard {
                Text("TODAY").font(.jakarta(11, weight: .bold)).foregroundStyle(MfgAccent)
                metric("Sales", salesLabel)
                metric("Cash", cashLabel)
                metric("Expenses", expensesLabel)
                metric("On-hand stock", stockLabel)
                Text("Zero / unavailable / not recorded are distinct.")
                    .font(.jakarta(11))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                if let loadError {
                    Text(loadError).font(.jakarta(12)).foregroundStyle(Color(hex: 0xFFB4A8))
                }
            }

            mfgCard {
                Text("JOB WORK").font(.jakarta(11, weight: .bold)).foregroundStyle(MfgAccent)
                HStack(spacing: 8) {
                    mfgTile("Send materials", "DispatchCustody") { onQuickAdd(.dispatchCustody) }
                    mfgTile("Receive materials", "ReceiveCustody") { onQuickAdd(.receiveCustody) }
                }
                mfgTile("Production cost", "AllocateProductionCost") { onQuickAdd(.allocateProductionCost) }
            }

            mfgCard {
                Text("KEEP MOVING").font(.jakarta(11, weight: .bold)).foregroundStyle(MfgAccent)
                HStack(spacing: 8) {
                    mfgTile("Customer order", "MTO") { onQuickAdd(.customerOrder) }
                    mfgTile("Sale", "RecordSale") { onQuickAdd(.recordSale) }
                }
                HStack(spacing: 8) {
                    mfgTile("Purchase", "RecordPurchase") { onQuickAdd(.recordPurchase) }
                    mfgTile("Expense", "RecordExpense") { onQuickAdd(.recordExpense) }
                }
                Button("Business essentials", action: onMasterData)
                    .font(.jakarta(14, weight: .semibold))
                    .foregroundStyle(MfgAccent)
            }
        }
    }

    private var mfgMoments: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Moments").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Text("Production work and job-work commitments.")
                .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            mfgCard {
                mfgTile("Materials used", "RecordMaterialConsumption") { onQuickAdd(.recordMaterialConsumption) }
                mfgTile("Record output", "RecordProductionOutput") { onQuickAdd(.recordProductionOutput) }
                mfgTile("Customer order", "CreateCustomerOrder") { onQuickAdd(.customerOrder) }
            }
            mfgCard {
                mfgTile("Send job materials", "DispatchCustody") { onQuickAdd(.dispatchCustody) }
                mfgTile("Receive job materials", "ReceiveCustody") { onQuickAdd(.receiveCustody) }
            }
        }
    }

    private var mfgLife: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Life").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            mfgCard {
                mfgTile("Catalogue & essentials", "Products · materials · parties", action: onMasterData)
                mfgTile("Receive goods", "Inbound stock") { onQuickAdd(.receiveGoods) }
                mfgTile("Update stock", "Adjust / scrap") { onQuickAdd(.adjustStock) }
            }
        }
    }

    private var mfgMemory: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Memory").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Button { showStory = true } label: {
                mfgCard {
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
            mfgCard {
                Text("Production history stays source-backed. This story is a live preview. Snapshots are not saved yet.")
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }
        }
    }

    private var mfgAdd: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Quick Adds").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            ForEach(BusinessCommandEligibility.quickAdds(for: "MANUFACTURING")) { action in
                mfgTile(action.title, action.subtitle) { onQuickAdd(action) }
            }
            Button("Essentials", action: onMasterData)
                .font(.jakarta(14, weight: .semibold))
                .foregroundStyle(MfgAccent)
        }
    }

    private var mfgFooter: some View {
        mfgCard {
            Text("WORKSPACE").font(.jakarta(11, weight: .bold)).foregroundStyle(UnifiedObsidian.textSecondary)
            ForEach(moments.filter { $0.momentId != moment.momentId }.prefix(4), id: \.momentId) { m in
                Button(m.displayName ?? m.momentId) { onSwitchMoment(m.momentId) }
                    .font(.jakarta(14))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
            }
            HStack(spacing: 12) {
                Button("Essentials", action: onMasterData).foregroundStyle(MfgAccent)
                Button("Another Moment", action: onCreateAnother).foregroundStyle(MfgAccent)
                Button("Company", action: onBackToCompany).foregroundStyle(UnifiedObsidian.textSecondary)
            }
            .font(.jakarta(13))
        }
    }

    @ViewBuilder
    private func mfgCard<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 8, content: content)
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.raised)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func metric(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
            Text(value).font(.jakarta(16, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
        }
    }

    private func mfgHero(_ title: String, _ subtitle: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.jakarta(16, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text(subtitle).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                LinearGradient(colors: [Color(hex: 0x123528), Color(hex: 0x0A1A14)], startPoint: .topLeading, endPoint: .bottomTrailing)
            )
            .overlay(RoundedRectangle(cornerRadius: 18).stroke(MfgAccent.opacity(0.4), lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private func mfgTile(_ title: String, _ subtitle: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.jakarta(14, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text(subtitle).font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.control)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private func moneyLabel(from dict: [String: Any]?, currency: String) -> String {
        if let amount = dict?["amount"] as? String, !amount.isEmpty {
            return currency.isEmpty ? amount : "\(currency) \(amount)"
        }
        switch (dict?["availability"] as? String)?.lowercased() {
        case "zero": return currency.isEmpty ? "0" : "\(currency) 0.00"
        case "unavailable", "forbidden": return "Unavailable"
        case "loading": return "Loading…"
        default: return "Not recorded"
        }
    }

    private func loadPulse() async {
        pulseLoading = true
        loadError = nil
        defer { pulseLoading = false }
        do {
            let pulse = try await BusinessAPI.getTradingPulse(companyId: companyId, momentId: moment.momentId)
            salesLabel = moneyLabel(from: pulse["sales"] as? [String: Any], currency: currencyCode)
            cashLabel = moneyLabel(from: pulse["cashPosition"] as? [String: Any], currency: currencyCode)
            expensesLabel = moneyLabel(from: pulse["expenses"] as? [String: Any], currency: currencyCode)
            if let stock = pulse["stock"] as? [String: Any],
               let qty = stock["onHandQty"] as? String, !qty.isEmpty {
                stockLabel = "\(qty) units"
            } else if let stock = pulse["stock"] as? [String: Any] {
                let avail = (stock["availability"] as? String)?.lowercased()
                if avail == "zero" { stockLabel = "0 units" }
                else if ["unavailable", "forbidden"].contains(avail ?? "") { stockLabel = "Unavailable" }
                else { stockLabel = "Not recorded" }
            } else {
                stockLabel = "Not recorded"
            }
        } catch {
            loadError = error.localizedDescription
        }
    }
}
