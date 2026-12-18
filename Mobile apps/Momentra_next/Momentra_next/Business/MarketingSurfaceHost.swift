import SwiftUI

private let MktClientAccent = Color(hex: 0xBCA8FA)
private let MktOwnAccent = Color(hex: 0xE8A0F0)
private let MktMint = Color(hex: 0x00DCA0)

/// Distinct Marketing Moment surfaces — Client Campaign vs Own Business Campaign.
struct MarketingSurfaceHost: View {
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
    @State private var arLabel = "Not recorded"
    @State private var loadError: String?
    @State private var showStory = false
    @State private var storyLibrary: [BusinessStoryDocument] = []

    private var isClient: Bool {
        (moment.momentType ?? "").caseInsensitiveCompare("CLIENT_CAMPAIGN") == .orderedSame
    }

    private var storyKind: BusinessStoryKind {
        let resolved = BusinessStoryCatalog.resolveKind(momentType: moment.momentType, operatingModel: moment.operatingModel)
        return resolved == .client ? .client : .own
    }

    private var accent: Color { isClient ? MktClientAccent : MktOwnAccent }
    private var typeLabel: String { isClient ? "Client Campaign" : "Own Business Campaign" }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\((companyName?.isEmpty == false ? companyName! : "Company")) · \(typeLabel)")
                            .font(.jakarta(11))
                            .foregroundStyle(UnifiedObsidian.textSecondary)
                        Text(moment.displayName?.isEmpty == false ? moment.displayName! : typeLabel)
                            .font(.jakarta(16, weight: .bold))
                            .foregroundStyle(UnifiedObsidian.textPrimary)
                    }
                    Spacer()
                    if pulseLoading {
                        ProgressView().tint(accent).scaleEffect(0.8)
                    }
                }

                switch destination {
                case .pulse: mktPulse
                case .moments: mktMoments
                case .life: mktLife
                case .memory: mktMemory
                case .add: mktAdd
                }

                mktFooter
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
        }
        .background(UnifiedObsidian.canvas)
        .task(id: moment.momentId) { await loadPulse() }
        .fullScreenCover(isPresented: $showStory) {
            BusinessStoryHost(
                kind: storyKind,
                momentName: moment.displayName?.isEmpty == false ? moment.displayName! : typeLabel,
                userId: BusinessStorySession.userId,
                library: $storyLibrary,
                onClose: { showStory = false },
                compose: { selected in
                    let title = moment.displayName?.isEmpty == false ? moment.displayName! : typeLabel
                    if storyKind == .client {
                        return BusinessStoryComposer.composeClient(
                            momentName: title,
                            period: selected,
                            userId: BusinessStorySession.userId,
                            invoiced: salesLabel,
                            cash: cashLabel,
                            spend: expensesLabel,
                            receivable: arLabel,
                            pulseFailed: loadError != nil,
                            operatingModel: moment.operatingModel
                        )
                    }
                    return BusinessStoryComposer.composeOwn(
                        momentName: title,
                        period: selected,
                        userId: BusinessStorySession.userId,
                        cash: cashLabel,
                        spend: expensesLabel,
                        pulseFailed: loadError != nil,
                        operatingModel: moment.operatingModel
                    )
                }
            )
        }
    }

    private var mktPulse: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(isClient ? "Client Campaign Pulse" : "Own Brand Pulse")
                .font(.jakarta(27, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            Text(
                isClient
                    ? "Spend, deliverables, client billing & collections. No invented performance."
                    : "Spend and campaign work for your brand. No client receivables."
            )
            .font(.jakarta(13))
            .foregroundStyle(UnifiedObsidian.textSecondary)

            HStack(spacing: 10) {
                mktHero("Record spend", "Campaign expense") { onQuickAdd(.recordExpense) }
                if isClient {
                    mktHero("Create invoice", "Client commercial") { onQuickAdd(.recordSale) }
                } else {
                    mktHero("Pay someone", "Vendor settlement") { onQuickAdd(.paySomeone) }
                }
            }

            mktCard {
                Text("TODAY").font(.jakarta(11, weight: .bold)).foregroundStyle(accent)
                metric(isClient ? "Invoiced fees" : "Attributed sales (not accounting)", isClient ? salesLabel : "Not an accounting sale")
                metric("Cash", cashLabel)
                metric("Campaign spend", expensesLabel)
                if isClient {
                    metric("Client receivable", arLabel)
                } else {
                    Text("Client receivable widgets are hidden for Own Business Campaign.")
                        .font(.jakarta(11))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
                Text("Zero / unavailable / not recorded are distinct. No invented ROAS.")
                    .font(.jakarta(11))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                if let loadError {
                    Text(loadError).font(.jakarta(12)).foregroundStyle(Color(hex: 0xFFB4A8))
                }
            }

            if isClient {
                mktCard {
                    Text("CLIENT COMMERCIAL").font(.jakarta(11, weight: .bold)).foregroundStyle(accent)
                    HStack(spacing: 8) {
                        mktTile("Collect money", "CollectMoney") { onQuickAdd(.collectMoney) }
                        mktTile("Pay vendor", "PaySomeone") { onQuickAdd(.paySomeone) }
                    }
                }
            }
        }
    }

    private var mktMoments: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Campaign plan").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Text("Manual recording only — no social publishing integrations.")
                .font(.jakarta(13))
                .foregroundStyle(UnifiedObsidian.textSecondary)
            mktCard {
                Text("OPERATING").font(.jakarta(11, weight: .bold)).foregroundStyle(accent)
                mktTile("Record spend", "RecordExpense") { onQuickAdd(.recordExpense) }
                if isClient {
                    mktTile("Create invoice", "RecordSale") { onQuickAdd(.recordSale) }
                    mktTile("Collect money", "CollectMoney") { onQuickAdd(.collectMoney) }
                }
                mktTile("Pay someone", "PaySomeone") { onQuickAdd(.paySomeone) }
                Text("Record results / creative / calendar stay gated until approved result commands ship.")
                    .font(.jakarta(11))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }
        }
    }

    private var mktLife: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Campaign Life").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            mktCard {
                Text(isClient ? "Clients · Vendors · Channels · Documents" : "Vendors · Channels · Brand offer · Documents")
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                if !isClient {
                    Text("No external-client commercial profiles on Own Business Campaign.")
                        .font(.jakarta(11))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
                mktTile("Master data", "Catalogue") { onMasterData() }
                mktTile("Record spend", "Expense") { onQuickAdd(.recordExpense) }
            }
        }
    }

    private var mktMemory: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Campaign Memory").font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
            Button { showStory = true } label: {
                mktCard {
                    Text("STORY/LIVE")
                        .font(.jakarta(11, weight: .bold))
                        .foregroundStyle(MomentraTokens.brandGold)
                    Text("Generate Business Story")
                        .font(.jakarta(18, weight: .bold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    Text(isClient ? "Client campaign · eight pages · live preview" : "Own campaign · eight pages · live preview. No client billing.")
                        .font(.jakarta(13))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
            }
            .buttonStyle(.plain)
            mktCard {
                Text(
                    isClient
                        ? "History of spend, invoices, collections, and journal. This story is a live preview. Snapshots are not saved yet."
                        : "History of spend and campaign work. No client billing summaries. This story is a live preview. Snapshots are not saved yet."
                )
                .font(.jakarta(13))
                .foregroundStyle(UnifiedObsidian.textSecondary)
                Text("No invented profitability or attribution causality.")
                    .font(.jakarta(11))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }
        }
    }

    private var mktAdd: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("YOUR CAMPAIGN QUICK ADDS")
                .font(.jakarta(11, weight: .bold))
                .foregroundStyle(accent)
            Text("Make some noise.")
                .font(.jakarta(22, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            let type = isClient ? "CLIENT_CAMPAIGN" : "OWN_BUSINESS_CAMPAIGN"
            ForEach(BusinessCommandEligibility.quickAdds(for: type)) { action in
                mktTile(action.title, action.commandType) { onQuickAdd(action) }
            }
            MarketingExecutionSheets(
                companyId: companyId,
                momentId: moment.momentId,
                isClient: isClient,
                accent: accent
            )
        }
    }

    private var mktFooter: some View {
        mktCard {
            Text("WORKSPACE").font(.jakarta(11, weight: .bold)).foregroundStyle(MktMint)
            ForEach(moments.prefix(6), id: \.momentId) { m in
                let selected = m.momentId == moment.momentId
                Button { onSwitchMoment(m.momentId) } label: {
                    Text((m.displayName?.isEmpty == false ? m.displayName! : (m.momentType ?? "Moment")) + (selected ? " · current" : ""))
                        .font(.jakarta(13))
                        .foregroundStyle(selected ? UnifiedObsidian.textPrimary : UnifiedObsidian.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonStyle(.plain)
            }
            HStack(spacing: 8) {
                mktTile("Another Moment", "Create") { onCreateAnother() }
                mktTile("Company", "Overview") { onBackToCompany() }
            }
        }
    }

    private func mktCard<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            content()
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            LinearGradient(
                colors: [accent.opacity(0.14), UnifiedObsidian.raised],
                startPoint: .top,
                endPoint: .bottom
            )
        )
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(accent.opacity(0.28), lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func metric(_ label: String, _ value: String) -> some View {
        HStack {
            Text(label).font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
            Spacer()
            Text(value).font(.jakarta(13, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
        }
    }

    private func mktHero(_ title: String, _ subtitle: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.jakarta(15, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                Text(subtitle).font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                LinearGradient(
                    colors: [accent.opacity(0.22), UnifiedObsidian.raised],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(accent.opacity(0.35), lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private func mktTile(_ title: String, _ subtitle: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.jakarta(13, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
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
        if let outstanding = dict?["outstandingAmount"] as? String, !outstanding.isEmpty {
            return currency.isEmpty ? outstanding : "\(currency) \(outstanding)"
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
            arLabel = moneyLabel(from: pulse["receivables"] as? [String: Any], currency: currencyCode)
        } catch {
            loadError = error.localizedDescription
        }
    }
}
