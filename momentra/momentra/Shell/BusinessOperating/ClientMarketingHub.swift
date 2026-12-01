import SwiftUI

/**
 Figma Client Campaign hub (MKT-PULSE/MOMENTS/LIFE/MEMORY-v12 · MKT-HUB-v5).
 Presentation only — binds to GET /operating + /widgets; no invented finance math.
 Keep in lockstep with `ClientMarketingHub.kt` on Android.
 */
/// Where a Client Quick Add hub tile goes (CLIENT_CAMPAIGN only).
enum ClientMarketingTileRoute: Equatable {
    case capture(String)
    case utility(String)
    case masters(String)
    case chromeOnly(String)
}

enum ClientMarketingHub {
    /// Marketing Client masters tabs (`5:31876` Invite · `5:31960` Clients · `5:32029` Services · `5:32134` Channels).
    static let mastersClientsTab = "Clients & vendors"
    static let mastersServicesTab = "Services & rate card"
    static let mastersChannelsTab = "Channels & teams"
    static let mastersInviteTab = "Invite & QR"

    /// Hub tile → route. Utilities win over `mapsTo` so HOLD / TRANSFER / REPRINT open their own sheets.
    static func routeTile(code: String, kind: String?, mapsTo: String?, chromeOnly: Bool?) -> ClientMarketingTileRoute {
        let upper = code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if MarketingClientUtilities.isUtility(upper) { return .utility(upper) }
        switch upper {
        case "CLIENTS_VENDORS", "VENDORS_CREATORS": return .masters(mastersClientsTab)
        case "SERVICES_RATE_CARD", "VENDOR_RATES": return .masters(mastersServicesTab)
        case "CHANNELS_TEAMS": return .masters(mastersChannelsTab)
        case "INVITE_QR": return .masters(mastersInviteTab)
        default: break
        }
        if (kind ?? "WRITE").uppercased() == "WRITE" { return .capture(upper) }
        if let mapsTo, !mapsTo.trimmingCharacters(in: .whitespaces).isEmpty { return .capture(mapsTo.uppercased()) }
        return chromeOnly == true ? .chromeOnly(upper) : .capture(upper)
    }

    /// Tiles with a real destination never show "Unavailable".
    static func isRouted(code: String, kind: String?, mapsTo: String?, chromeOnly: Bool?) -> Bool {
        if case .chromeOnly = routeTile(code: code, kind: kind, mapsTo: mapsTo, chromeOnly: chromeOnly) { return false }
        return true
    }

    /// Every Client widget (P01…ME04) has its own View all sheet.
    static func hasViewAll(_ widgetId: String) -> Bool { ClientMarketingViewAll.spec(widgetId) != nil }

    static let typeCode = ClientCampaignHubWidgets.typeCode
    static let tagline = "Plan. Launch. Measure."

    private static let anCodes: [String: String] = [
        "P04": "AN-P01", "P01": "AN-P02", "P03": "AN-P03", "P02": "AN-P04", "P05": "AN-P05",
        "M01": "AN-M01", "M02": "AN-M02", "M03": "AN-M03", "M04": "AN-M04",
        "L01": "AN-L01", "L02": "AN-L02", "L03": "AN-L03", "L04": "AN-L04",
        "ME01": "AN-ME01", "ME02": "AN-ME02", "ME03": "AN-ME03", "ME04": "AN-ME04",
    ]

    private static let pulseGroupAn: [String: String] = [
        "ATTENTION": "AN-P01",
        "TARGET_BUDGET": "AN-P02",
        "PAYMENT_READINESS": "AN-P03",
        "FINANCE": "AN-P04",
        "ACTIVITY": "AN-P05",
    ]

    static func isClient(_ typeCode: String?) -> Bool {
        ClientCampaignHubWidgets.isClientCampaign(typeCode)
    }

    static func displayTitle(widgetId: String, serverTitle: String) -> String {
        ClientCampaignHubWidgets.displayTitle(widgetId: widgetId, serverTitle: serverTitle)
    }

    static func displayCode(widgetId: String, serverDisplayCode: String?) -> String? {
        if let server = serverDisplayCode?.trimmingCharacters(in: .whitespacesAndNewlines), !server.isEmpty {
            return server
        }
        return anCodes[widgetId]
    }

    static func pulseGroupDisplayCode(code: String, server: String?) -> String? {
        if let server = server?.trimmingCharacters(in: .whitespacesAndNewlines), !server.isEmpty {
            return server
        }
        return pulseGroupAn[code.uppercased()]
    }

    static func sortWidgets(screen: String, widgets: [OperatingWidgetPayload]) -> [OperatingWidgetPayload] {
        ClientCampaignHubWidgets.sortWidgets(screen: screen, widgets: widgets)
    }

    static func tabHeading(_ tab: OperatingHubTab) -> String {
        switch tab {
        case .moments: return "Plan, people, and channels"
        case .life: return "How this campaign connects"
        case .memory: return "What stays on record"
        default: return "Pulse"
        }
    }

    static func buildHeroStats(_ model: OperatingProjectionPayload?) -> String {
        guard let model else { return "" }
        var parts: [String] = []
        if let target = model.target, target.configured == true {
            let metric = target.metric.replacingOccurrences(of: "_", with: " ").lowercased()
            let titled = metric.prefix(1).uppercased() + metric.dropFirst()
            parts.append("\(titled) \(target.progress) / \(target.value)")
        }
        if let budget = model.budget, budget.configured == true, !budget.amount.isEmpty {
            if let amount = Double(budget.amount), amount > 0, let spent = Double(budget.spent) {
                let pct = ((spent / amount) * 1000).rounded() / 10.0
                parts.append("Budget used \(pct)%")
            } else {
                parts.append("Budget \(budget.amount)")
            }
        }
        if let ar = model.finance?.outstanding, !ar.isEmpty, ar != "0", ar != "0.0000" {
            parts.append("AR ₹\(ar) open")
        }
        if let pacing = model.marketing?.pacing, !pacing.isEmpty {
            parts.append(pacing)
        }
        return parts.joined(separator: " · ")
    }
}

// MARK: - Headers

struct ClientMarketingHeroHeader: View {
    let projection: OperatingProjectionPayload?
    let momentTitle: String?
    let palette: HubPalette

    private var title: String { ClientMarketingFigmaModel.momentName(projection, momentTitle: momentTitle) }

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            VStack(alignment: .leading, spacing: 2) {
                Text("\(title) Pulse")
                    .font(v12Font(24, weight: .bold))
                    .foregroundStyle(ClientMktPalette.text)
                // Figma "Owner · client" line: only the client party is on the projection.
                if let party = ClientMarketingFigmaModel.clean(projection?.partyName) {
                    Text(party)
                        .font(v12Font(12, weight: .medium))
                        .foregroundStyle(ClientMktPalette.violet)
                }
            }
            ClientMktContextChips(chips: ClientMarketingFigmaModel.contextChips(projection, momentTitle: momentTitle))
            ClientMktPulseHero(
                label: ClientMarketingFigmaModel.heroLabel(projection, momentTitle: momentTitle),
                tagline: ClientMarketingFigmaModel.clean(projection?.tagline) ?? ClientMarketingHub.tagline,
                stats: ClientMarketingFigmaModel.heroStats(projection)
            )
        }
    }
}

/// Moments / Life / Memory header: title, subtitle, context chips, then the Figma summary card.
struct ClientMarketingTabHeader: View {
    let tab: OperatingHubTab
    let projection: OperatingProjectionPayload?
    let momentTitle: String?
    let palette: HubPalette

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            VStack(alignment: .leading, spacing: 2) {
                Text(ClientMarketingFigmaModel.tabTitle(tab))
                    .font(v12Font(24, weight: .bold))
                    .foregroundStyle(ClientMktPalette.text)
                if let subtitle = ClientMarketingFigmaModel.tabSubtitle(tab) {
                    Text(subtitle)
                        .font(v12Font(12, weight: .medium))
                        .foregroundStyle(ClientMktPalette.violet)
                }
            }
            ClientMktContextChips(chips: ClientMarketingFigmaModel.contextChips(projection, momentTitle: momentTitle))
            if let summary = ClientMarketingFigmaModel.summary(projection, tab: tab, momentTitle: momentTitle) {
                ClientMktSummaryView(summary: summary)
            }
        }
    }
}

private struct ClientChip: View {
    let label: String
    var selected: Bool = false
    let palette: HubPalette

    var body: some View {
        Text(label)
            .font(.system(size: 12, weight: selected ? .bold : .medium))
            .foregroundStyle(selected ? Color.white : palette.muted)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(selected ? BusinessTokens.Colors.marketingAccent : BusinessTokens.Colors.marketingInset)
            .overlay(
                Capsule().stroke(
                    selected ? BusinessTokens.Colors.marketingAccentSoft : palette.border,
                    lineWidth: 1
                )
            )
            .clipShape(Capsule())
    }
}

// MARK: - Section cards

struct ClientMarketingWidgetCards: View {
    let widgets: [OperatingWidgetPayload]
    let financeVisible: Bool
    let palette: HubPalette
    var onOpenSources: (String) -> Void
    var onViewAll: (() -> Void)? = nil
    /// Per-widget View all (P01…ME04 → `ClientMarketingViewAllSheet`). Falls back to [onViewAll] for P04.
    var onViewAllWidget: ((String) -> Void)? = nil

    private func viewAll(_ widgetId: String) -> (() -> Void)? {
        if let onViewAllWidget, ClientMarketingHub.hasViewAll(widgetId) { return { onViewAllWidget(widgetId) } }
        return widgetId == "P04" ? onViewAll : nil
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(widgets) { w in
                let cov = WidgetCoveragePresentation.fromServer(w.coverage)
                let metricLine = (w.metrics ?? []).map { m -> String in
                    let mCov = WidgetCoveragePresentation.fromServer(m.coverage)
                    let valueText: String
                    if !mCov.showValue || m.valueString == nil {
                        valueText = mCov.label
                    } else {
                        valueText = "\(m.valueString!)\(m.unit.map { " \($0)" } ?? "")"
                    }
                    return "\(m.label ?? m.key ?? "metric"): \(valueText)"
                }.joined(separator: " · ")
                ClientSectionCard(
                    displayCode: ClientMarketingHub.displayCode(widgetId: w.widgetId, serverDisplayCode: w.displayCode),
                    title: ClientMarketingHub.displayTitle(widgetId: w.widgetId, serverTitle: w.title ?? ""),
                    detail: {
                        if !financeVisible && (w.financeOnly == true) {
                            return "Finance redacted for your role"
                        }
                        return metricLine.isEmpty ? cov.label : metricLine
                    }(),
                    why: w.why,
                    palette: palette,
                    onViewAll: viewAll(w.widgetId),
                    onClick: { onOpenSources(w.widgetId) }
                )
            }
        }
    }
}

struct ClientMarketingPulseGroups: View {
    let groups: [OperatingPulseMetricGroupPayload]
    let palette: HubPalette
    var onViewAllAttention: () -> Void
    /// Per-group View all (TARGET_BUDGET→P01 … ACTIVITY→P05).
    var onViewAllWidget: ((String) -> Void)? = nil
    /// Figma AN-P01…AN-P05 cards read rows straight from the projection.
    var projection: OperatingProjectionPayload? = nil
    /// Pulse Activity Edit (MKT-08) — operating event id.
    var onEditActivity: ((String) -> Void)? = nil

    private var cards: [ClientMktCard] { ClientMarketingFigmaModel.pulseCards(projection) }

    private func openViewAll(_ widgetId: String) {
        if let onViewAllWidget { onViewAllWidget(widgetId) } else if widgetId == "P04" { onViewAllAttention() }
    }

    var body: some View {
        ClientMktCardList(cards: cards, onViewAll: { openViewAll($0) }, onEditActivity: onEditActivity)
    }
}

struct ClientMarketingBoardSections: View {
    let sections: [OperatingBoardSectionPayload]
    let heading: String
    let palette: HubPalette
    var tab: OperatingHubTab = .moments
    var projection: OperatingProjectionPayload? = nil
    var onViewAllWidget: ((String) -> Void)? = nil

    private var cards: [ClientMktCard] { ClientMarketingFigmaModel.boardCards(projection, tab: tab) }

    // No board heading here: the tab header already titles the screen (Figma has no second heading).
    var body: some View {
        ClientMktCardList(cards: cards, onViewAll: onViewAllWidget)
    }
}

private func clientPulseGroupTitle(_ code: String) -> String {
    switch code.uppercased() {
    case "TARGET_BUDGET": return "Target & Budget"
    case "FINANCE": return "Finance"
    case "PAYMENT_READINESS": return "Payment Readiness"
    case "ATTENTION": return "Needs Attention"
    case "ACTIVITY": return "Activity"
    default: return code.replacingOccurrences(of: "_", with: " ")
    }
}

private struct ClientSectionCard: View {
    var displayCode: String?
    let title: String
    var detail: String? = nil
    var metrics: [(String, String)] = []
    var rows: [(String, String)] = []
    var why: String? = nil
    let palette: HubPalette
    var onViewAll: (() -> Void)? = nil
    var onClick: (() -> Void)? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .center, spacing: 8) {
                HStack(spacing: 8) {
                    if let code = displayCode?.trimmingCharacters(in: .whitespacesAndNewlines), !code.isEmpty {
                        Text(code)
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(BusinessTokens.Colors.marketingAccentSoft)
                    }
                    Text(title)
                        .font(.system(size: 16, weight: .bold))
                        .foregroundStyle(palette.text)
                }
                Spacer(minLength: 8)
                if let onViewAll {
                    Button("View all ›", action: onViewAll)
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(BusinessTokens.Colors.marketingAccentSoft)
                }
            }
            if !metrics.isEmpty {
                FlowLayout(spacing: 8) {
                    ForEach(Array(metrics.enumerated()), id: \.offset) { _, pair in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(pair.0)
                                .font(.system(size: 11))
                                .foregroundStyle(palette.muted)
                            Text(pair.1)
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundStyle(palette.text)
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 10)
                        .background(BusinessTokens.Colors.marketingInset)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                }
            }
            if let detail, !detail.isEmpty {
                Text(detail)
                    .font(.system(size: 12))
                    .foregroundStyle(palette.muted)
            }
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                HStack {
                    Text(row.0)
                        .font(.system(size: 13))
                        .foregroundStyle(palette.text)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text(row.1)
                        .font(.system(size: 11))
                        .foregroundStyle(palette.accent)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .background(BusinessTokens.Colors.marketingInset)
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }
            if let why, !why.isEmpty {
                Text(why)
                    .font(.system(size: 12))
                    .foregroundStyle(palette.muted)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.card)
        .overlay(RoundedRectangle(cornerRadius: 20).stroke(palette.border, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 20))
        .contentShape(RoundedRectangle(cornerRadius: 20))
        .onTapGesture { onClick?() }
    }
}

// MARK: - Quick Adds

struct ClientMarketingQuickAddHub: View {
    let projection: OperatingProjectionPayload?
    let palette: HubPalette
    var onOpenCapture: (String) -> Void
    var onOpenMasters: (String) -> Void
    var onChromeOnly: (String) -> Void = { _ in }
    /// HOLD / TRANSFER / REPRINT → `MarketingUtilitySheet` (nil keeps the legacy capture route).
    var onOpenUtility: ((String) -> Void)? = nil
    /// Business moment name for the hero meta line (Figma "Brightline · Skyline II · Client · …").
    var momentTitle: String? = nil

    @State private var query = ""

    private var groups: [OperatingQuickAddHubGroupPayload] {
        projection?.quickAddHub?.groups ?? []
    }

    private var writeAdds: [OperatingQuickAddPayload] {
        projection?.quickAdds ?? []
    }

    private let theme = OperatingV12Theme.marketingClient()

    private func matches(_ label: String, _ subtitle: String?, code: String = "") -> Bool {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return true }
        let title = MarketingHubTiles.title(code: code, fallback: label)
        return label.localizedCaseInsensitiveContains(q)
            || title.localizedCaseInsensitiveContains(q)
            || (!code.isEmpty && code.localizedCaseInsensitiveContains(q))
            || (subtitle?.localizedCaseInsensitiveContains(q) ?? false)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            ClientMktQuickAddHero(
                tagline: ClientMarketingFigmaModel.clean(projection?.tagline) ?? ClientMarketingHub.tagline,
                meta: ClientMarketingFigmaModel.quickAddMeta(projection, momentTitle: momentTitle)
            )
            ClientMktSearchField(query: $query)

            if !groups.isEmpty {
                let visible: [(id: String, title: String, trailing: String, tiles: [OperatingQuickAddHubTilePayload])] = groups.compactMap { group in
                    let tiles = (group.tiles ?? []).filter { matches($0.label, $0.subtitle, code: $0.code) }
                    guard !tiles.isEmpty else { return nil }
                    return (
                        group.id,
                        MarketingHubTiles.sectionTitle(groupId: group.id, groupTitle: group.title, count: tiles.count),
                        MarketingHubTiles.sectionTrailing(groupId: group.id),
                        tiles
                    )
                }
                if visible.isEmpty && !query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    Text("No actions match.")
                        .font(.system(size: 12))
                        .foregroundStyle(palette.muted)
                }
                ForEach(visible, id: \.id) { section in
                    OperatingV12ActionTileGrid(
                        title: section.title,
                        trailing: section.trailing,
                        items: section.tiles.enumerated().map { index, tile in
                            let unavailable = !ClientMarketingHub.isRouted(
                                code: tile.code, kind: tile.kind, mapsTo: tile.mapsTo, chromeOnly: tile.chromeOnly
                            )
                            return OperatingV12GridItem(
                                id: "\(tile.code)#\(index)",
                                title: ClientMarketingFigmaModel.hubTileTitle(code: tile.code, label: tile.label),
                                subtitle: unavailable
                                    ? "Unavailable"
                                    : MarketingHubTiles.subtitle(code: tile.code, explicit: tile.subtitle, own: false),
                                iconAsset: TradingChromeIcons.hubAsset(tile.code)
                            )
                        },
                        theme: theme
                    ) { item in
                        if let tile = section.tiles.first(where: { item.id == $0.code || item.id.hasPrefix($0.code + "#") }) {
                            handleTile(tile)
                        }
                    }
                }
            } else if writeAdds.isEmpty {
                // Empty state — no tiles and no write adds
                VStack(spacing: 10) {
                    Text("📋")
                        .font(.system(size: 22))
                    Text("No quick adds yet")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(palette.text)
                    Text("This campaign has no Quick Add tiles ready. Check back after setup is complete.")
                        .font(.system(size: 13))
                        .foregroundStyle(palette.muted)
                        .multilineTextAlignment(.center)
                        .frame(maxWidth: 320)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 24)
            } else {
                let filtered = writeAdds.filter { matches($0.label, nil, code: $0.code) }
                if filtered.isEmpty {
                    Text("No actions match.")
                        .font(.system(size: 12))
                        .foregroundStyle(palette.muted)
                } else {
                    OperatingV12ActionTileGrid(
                        title: "Core actions · \(filtered.count)",
                        trailing: "Tap to record",
                        items: filtered.map { add in
                            OperatingV12GridItem(
                                id: add.code,
                                title: MarketingHubTiles.title(code: add.code, fallback: add.label),
                                subtitle: MarketingHubTiles.subtitle(code: add.code, explicit: nil, own: false),
                                iconAsset: TradingChromeIcons.hubAsset(add.code)
                            )
                        },
                        theme: theme
                    ) { item in
                        onOpenCapture(item.id)
                    }
                }
            }

            ClientMktQuickAddWhy()
        }
    }

    private func handleTile(_ tile: OperatingQuickAddHubTilePayload) {
        switch ClientMarketingHub.routeTile(code: tile.code, kind: tile.kind, mapsTo: tile.mapsTo, chromeOnly: tile.chromeOnly) {
        case let .utility(code):
            if let onOpenUtility { onOpenUtility(code) } else { onOpenCapture(code) }
        case let .masters(tab):
            onOpenMasters(tab)
        case let .capture(code):
            onOpenCapture(code)
        case let .chromeOnly(code):
            onChromeOnly(code)
        }
    }
}

