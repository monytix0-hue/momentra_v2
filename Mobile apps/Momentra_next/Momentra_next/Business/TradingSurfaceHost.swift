import SwiftUI

struct TradingWidgetDetail: Identifiable {
    let id = UUID()
    let title: String
    let badge: String
    let summary: String
    var lines: [(String, String)] = []
    var primaryActionLabel: String? = nil
    var primaryQuickAdd: BizQuickAddAction? = nil
    var openMasterData: Bool = false
}

/// Trading & Distribution V5 surface host for Momentra_next.
/// Renders Pulse, Moments, Life, or Memory by ShellDestination on Unified Obsidian (#101012)
/// with Business accent (#00DCA0). Never invents financial or inventory numbers client-side.
struct TradingSurfaceHost: View {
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

    @State private var snapshot: TradingProjectionSnapshot
    @State private var period: TradingReportingPeriod = .thisMonth
    @State private var detail: TradingWidgetDetail?
    @State private var showStory = false
    @State private var storyLibrary: [BusinessStoryDocument] = []

    init(
        companyId: String,
        companyName: String?,
        currencyCode: String,
        moment: BizMoment,
        moments: [BizMoment],
        destination: ShellDestination,
        onSwitchMoment: @escaping (String) -> Void,
        onCreateAnother: @escaping () -> Void,
        onQuickAdd: @escaping (BizQuickAddAction?) -> Void,
        onMasterData: @escaping () -> Void,
        onBackToCompany: @escaping () -> Void
    ) {
        self.companyId = companyId
        self.companyName = companyName
        self.currencyCode = currencyCode
        self.moment = moment
        self.moments = moments
        self.destination = destination
        self.onSwitchMoment = onSwitchMoment
        self.onCreateAnother = onCreateAnother
        self.onQuickAdd = onQuickAdd
        self.onMasterData = onMasterData
        self.onBackToCompany = onBackToCompany
        let initialCaps = TradingCapabilityResolver.collectCapabilities(enabledCapabilities: [], setupConfig: moment.setupConfig)
        _snapshot = State(initialValue: TradingProjectionSnapshot(
            companyId: companyId,
            momentId: moment.momentId,
            momentName: (moment.displayName?.isEmpty == false ? moment.displayName! : "Trading & Distribution"),
            lifecycleStatus: moment.lifecycleStatus ?? "ACTIVE",
            operatingModel: moment.operatingModel,
            currencyCode: currencyCode.isEmpty ? "INR" : currencyCode,
            enabledCapabilities: initialCaps,
            hasDistributionCapability: TradingCapabilityResolver.resolveDistributionCapability(
                enabledCapabilities: Array(initialCaps),
                setupConfig: moment.setupConfig,
                operatingModel: moment.operatingModel
            ),
            hasTaxCapability: TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities: Array(initialCaps),
                setupConfig: moment.setupConfig
            ),
            loading: true
        ))
    }

    var body: some View {
        Group {
            if let activeDetail = detail {
                detailPanel(activeDetail)
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        contextHeader
                        surfaceBody
                        workspaceFooter
                    }
                    .padding(.horizontal, 16)
                    .padding(.vertical, 14)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
        .task(id: "\(companyId)-\(moment.momentId)-\(moment.version ?? 0)") {
            await reload()
        }
        .fullScreenCover(isPresented: $showStory) {
            BusinessStoryHost(
                kind: .trading,
                momentName: snapshot.momentName,
                userId: BusinessStorySession.userId,
                initialPeriod: period,
                library: $storyLibrary,
                onClose: { showStory = false },
                compose: { selected in
                    BusinessStoryComposer.composeTrading(
                        snapshot: snapshot,
                        period: selected,
                        userId: BusinessStorySession.userId
                    )
                }
            )
        }
    }

    @MainActor
    private func reload() async {
        snapshot.loading = true
        snapshot = await TradingProjectionLoader.load(
            companyId: companyId,
            moment: moment,
            currencyCode: currencyCode
        )
    }

    private var contextHeader: some View {
        HStack(alignment: .center, spacing: 10) {
            VStack(alignment: .leading, spacing: 2) {
                Text("\((companyName?.isEmpty == false ? companyName! : "Company")) · Trading & Distribution")
                    .font(.jakarta(11))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                Text(snapshot.momentName)
                    .font(.jakarta(16, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
            }
            Spacer(minLength: 8)
            if snapshot.loading {
                ProgressView()
                    .tint(MomentraTokens.business)
                    .scaleEffect(0.8)
            }
            Button { onQuickAdd(nil) } label: {
                Text("+ Quick Add")
                    .font(.jakarta(12, weight: .semibold))
                    .foregroundStyle(MomentraTokens.inkOnAccent)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(MomentraTokens.business)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
            .buttonStyle(.plain)
        }
    }

    @ViewBuilder
    private var surfaceBody: some View {
        switch destination {
        case .pulse:
            TradingPulseSurface(
                snapshot: snapshot,
                onOpenDetail: { detail = $0 },
                onQuickAdd: onQuickAdd,
                onMasterData: onMasterData
            )
        case .moments:
            TradingMomentsSurface(
                snapshot: snapshot,
                onOpenDetail: { detail = $0 },
                onQuickAdd: onQuickAdd,
                onMasterData: onMasterData
            )
        case .life:
            TradingLifeSurface(
                snapshot: snapshot,
                onOpenDetail: { detail = $0 },
                onQuickAdd: onQuickAdd,
                onMasterData: onMasterData
            )
        case .memory:
            TradingMemorySurface(
                snapshot: snapshot,
                period: period,
                onSelectPeriod: { period = $0 },
                onOpenDetail: { detail = $0 },
                onQuickAdd: onQuickAdd,
                onOpenStory: { showStory = true }
            )
        case .add:
            quickAddLauncher
        }
    }

    private var quickAddLauncher: some View {
        TradingCard(accent: MomentraTokens.business) {
            TradingEyebrow("QUICK ADDS", color: MomentraTokens.business)
            TradingHeading("Make a move.", size: 24)
            TradingMuted("Record commercial or physical events for \(snapshot.momentName) through authoritative /v1/biz commands.")
            HStack(spacing: 10) {
                TradingActionChipTile(title: "Sell something", subtitle: "RecordSale", accent: MomentraTokens.business) {
                    onQuickAdd(.recordSale)
                }
                TradingActionChipTile(title: "Buy something", subtitle: "RecordPurchase", accent: MomentraTokens.warning) {
                    onQuickAdd(.recordPurchase)
                }
            }
            HStack(spacing: 10) {
                TradingActionChipTile(title: "Add expense", subtitle: "RecordExpense", accent: MomentraTokens.info) {
                    onQuickAdd(.recordExpense)
                }
                TradingActionChipTile(title: "All Quick Adds", subtitle: "Full V5 hub", accent: MomentraTokens.group) {
                    onQuickAdd(nil)
                }
            }
            MomentraSecondaryButton(title: "Business essentials", action: onMasterData)
        }
    }

    private var workspaceFooter: some View {
        VStack(alignment: .leading, spacing: 10) {
            if moments.count > 1 {
                TradingSectionTitle("Switch Moment")
                ForEach(moments.filter {
                    ($0.lifecycleStatus?.caseInsensitiveCompare("ACTIVE") == .orderedSame) || $0.momentId == moment.momentId
                }) { m in
                    let selected = m.momentId == moment.momentId
                    Button { onSwitchMoment(m.momentId) } label: {
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(m.displayName ?? "Moment")
                                    .font(.jakarta(14, weight: .medium))
                                    .foregroundStyle(UnifiedObsidian.textPrimary)
                                Text([m.momentType, m.lifecycleStatus].compactMap { $0 }.joined(separator: " · "))
                                    .font(.jakarta(11))
                                    .foregroundStyle(UnifiedObsidian.textSecondary)
                            }
                            Spacer()
                            if selected {
                                TradingStatusPill("Active", accent: MomentraTokens.business)
                            }
                        }
                        .padding(12)
                        .background(selected ? MomentraTokens.business.opacity(0.14) : UnifiedObsidian.raised)
                        .overlay(
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .stroke(selected ? MomentraTokens.business : UnifiedObsidian.border, lineWidth: 1)
                        )
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
            }

            HStack(spacing: 10) {
                MomentraSecondaryButton(title: "Essentials", action: onMasterData)
                MomentraSecondaryButton(title: "Company", action: onBackToCompany)
            }
            MomentraSecondaryButton(title: "Create another Moment", action: onCreateAnother)
        }
        .padding(.bottom, 12)
    }

    private func detailPanel(_ item: TradingWidgetDetail) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    TradingStatusPill(item.badge, accent: MomentraTokens.business)
                    Spacer()
                    Button { detail = nil } label: {
                        Text("Done")
                            .font(.jakarta(14, weight: .semibold))
                            .foregroundStyle(MomentraTokens.business)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(UnifiedObsidian.control)
                            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
                TradingHeading(item.title, size: 22)
                TradingMuted(item.summary)
                if !item.lines.isEmpty {
                    TradingCard {
                        ForEach(Array(item.lines.enumerated()), id: \.offset) { _, pair in
                            TradingMetricRow(pair.0, pair.1)
                        }
                    }
                }
                if let label = item.primaryActionLabel {
                    MomentraPrimaryButton(title: label) {
                        detail = nil
                        if item.openMasterData {
                            onMasterData()
                        } else {
                            onQuickAdd(item.primaryQuickAdd)
                        }
                    }
                }
                MomentraSecondaryButton(title: "Back to surface") { detail = nil }
            }
            .padding(20)
        }
    }
}

// MARK: - Shared Obsidian Trading primitives

struct TradingCard<Content: View>: View {
    let accent: Color?
    let onTap: (() -> Void)?
    let content: () -> Content

    init(
        accent: Color? = nil,
        onTap: (() -> Void)? = nil,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.accent = accent
        self.onTap = onTap
        self.content = content
    }

    var body: some View {
        let cardBody = VStack(alignment: .leading, spacing: 10) {
            content()
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(accent != nil ? UnifiedObsidian.raised : UnifiedObsidian.elevated)
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(accent?.opacity(0.35) ?? UnifiedObsidian.border, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))

        if let onTap {
            Button(action: onTap) { cardBody }
                .buttonStyle(.plain)
        } else {
            cardBody
        }
    }
}

struct TradingEyebrow: View {
    let text: String
    var color: Color = UnifiedObsidian.textSecondary
    init(_ text: String, color: Color = UnifiedObsidian.textSecondary) {
        self.text = text
        self.color = color
    }
    var body: some View {
        Text(text.uppercased())
            .font(.jakarta(11, weight: .semibold))
            .tracking(0.6)
            .foregroundStyle(color)
    }
}

struct TradingHeading: View {
    let text: String
    var size: CGFloat = 26
    var color: Color = UnifiedObsidian.textPrimary
    init(_ text: String, size: CGFloat = 26, color: Color = UnifiedObsidian.textPrimary) {
        self.text = text
        self.size = size
        self.color = color
    }
    var body: some View {
        Text(text)
            .font(.jakarta(size, weight: .bold))
            .foregroundStyle(color)
    }
}

struct TradingSectionTitle: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Text(text)
            .font(.jakarta(18, weight: .bold))
            .foregroundStyle(UnifiedObsidian.textPrimary)
    }
}

struct TradingCardTitle: View {
    let text: String
    var accent: Color = UnifiedObsidian.textPrimary
    init(_ text: String, accent: Color = UnifiedObsidian.textPrimary) {
        self.text = text
        self.accent = accent
    }
    var body: some View {
        Text(text)
            .font(.jakarta(16, weight: .bold))
            .foregroundStyle(accent)
    }
}

struct TradingMuted: View {
    let text: String
    var size: CGFloat = 12
    init(_ text: String, size: CGFloat = 12) {
        self.text = text
        self.size = size
    }
    var body: some View {
        Text(text)
            .font(.jakarta(size))
            .foregroundStyle(UnifiedObsidian.textSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

struct TradingStatusPill: View {
    let label: String
    let accent: Color
    init(_ label: String, accent: Color) {
        self.label = label
        self.accent = accent
    }
    var body: some View {
        HStack(spacing: 6) {
            Circle().fill(accent).frame(width: 6, height: 6)
            Text(label)
                .font(.jakarta(11, weight: .semibold))
                .foregroundStyle(accent)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 4)
        .background(accent.opacity(0.16))
        .overlay(Capsule().stroke(accent.opacity(0.35), lineWidth: 1))
        .clipShape(Capsule())
    }
}

struct TradingMetricRow: View {
    let left: String
    let right: String
    var rightColor: Color = UnifiedObsidian.textPrimary
    init(_ left: String, _ right: String, rightColor: Color = UnifiedObsidian.textPrimary) {
        self.left = left
        self.right = right
        self.rightColor = rightColor
    }
    var body: some View {
        HStack {
            Text(left)
                .font(.jakarta(13))
                .foregroundStyle(UnifiedObsidian.textSecondary)
            Spacer(minLength: 8)
            Text(right)
                .font(.jakarta(13, weight: .semibold))
                .foregroundStyle(rightColor)
        }
    }
}

struct TradingProgressBar: View {
    let ratio: Double?
    var fill: Color = MomentraTokens.business
    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(UnifiedObsidian.control)
                if let ratio {
                    Capsule()
                        .fill(fill)
                        .frame(width: geo.size.width * min(max(ratio, 0), 1))
                }
            }
        }
        .frame(height: 7)
    }
}

struct TradingRingGauge: View {
    let ratio: Double?
    let centerLabel: String
    let subLabel: String
    var accent: Color = MomentraTokens.business

    var body: some View {
        ZStack {
            Circle().stroke(UnifiedObsidian.control, lineWidth: 8)
            if let ratio {
                Circle()
                    .trim(from: 0, to: min(max(ratio, 0), 1))
                    .stroke(accent, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
            VStack(spacing: 2) {
                Text(centerLabel)
                    .font(.jakarta(18, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text(subLabel)
                    .font(.jakarta(10))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }
        }
        .frame(width: 92, height: 92)
    }
}

struct TradingActionChipTile: View {
    let title: String
    let subtitle: String
    let accent: Color
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.jakarta(14, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text(subtitle)
                    .font(.jakarta(11, weight: .medium))
                    .foregroundStyle(accent)
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(accent.opacity(0.14))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(accent.opacity(0.35), lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

func tradingObligationValueLabel(_ bucket: TradingObligationBucket, currencyCode: String) -> String {
    switch bucket.availability {
    case .live: return TradingCapabilityResolver.formatMoney(bucket.totalOutstanding, currencyCode: currencyCode)
    case .insufficientData: return "None open"
    case .restricted: return "Restricted"
    case .projectionUnavailable: return "Unavailable"
    }
}

func tradingObligationHint(_ bucket: TradingObligationBucket, defaultHint: String) -> String {
    switch bucket.availability {
    case .live: return "\(bucket.openCount) open · \(defaultHint)"
    case .insufficientData: return "0 open · \(defaultHint)"
    case .restricted: return "Finance permission required"
    case .projectionUnavailable: return "Obligations unavailable"
    }
}
