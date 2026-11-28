import SwiftUI

/// MKT Client sheet chrome — indigo/violet on the campaign canvas (CLIENT_CAMPAIGN only).
extension OperatingSheetTheme {
    static let marketingClient = OperatingSheetTheme(
        accent: BusinessTokens.Colors.marketingAccent,
        accentSoft: BusinessTokens.Colors.marketingAccentSoft,
        canvas: BusinessTokens.Colors.marketingCanvas,
        surface: BusinessTokens.Colors.marketingSurface,
        inset: BusinessTokens.Colors.marketingInset,
        border: BusinessTokens.Colors.marketingAccent.opacity(0.28),
        ink: .white,
        body: BusinessTokens.Colors.marketingHint,
        warning: Color(hex: "#F59E0B"),
        negative: Color(hex: "#F87171")
    )
}

/// One Client view-all sheet (Figma `5:34152`…`5:35605`).
struct ClientViewAllSpec: Equatable {
    let widgetId: String
    let title: String
    let figmaNodeId: String
    /// Code [OperatingSheetChrome] keys status chips on.
    let sheetCode: String
    let footerCta: String
    /// QUICK_ADD · ATTENTION · PAYMENT · MEMORY
    let footerAction: String
}

/// Lockstep with APK `ClientMarketingViewAll`.
enum ClientMarketingViewAll {
    private static let quickAdd = "Open Quick Add"

    static let specs: [ClientViewAllSpec] = [
        .init(widgetId: "P01", title: "Target & Budget", figmaNodeId: "5:34152", sheetCode: "TARGET_BUDGET", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "P02", title: "Finance", figmaNodeId: "5:34417", sheetCode: "FINANCE", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "P03", title: "Payment Readiness", figmaNodeId: "5:34337", sheetCode: "PAYMENT_READINESS", footerCta: "Record payment", footerAction: "PAYMENT"),
        .init(widgetId: "P04", title: "Needs Attention", figmaNodeId: "5:34250", sheetCode: "ATTENTION", footerCta: "Resolve all", footerAction: "ATTENTION"),
        .init(widgetId: "P05", title: "Activity", figmaNodeId: "5:34510", sheetCode: "ACTIVITY", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "M01", title: "Campaign / Moment", figmaNodeId: "5:34603", sheetCode: "M1", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "M02", title: "People", figmaNodeId: "5:34702", sheetCode: "M2", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "M03", title: "Channels & Network", figmaNodeId: "5:34796", sheetCode: "M3", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "M04", title: "Open Commitments", figmaNodeId: "5:34884", sheetCode: "M4", footerCta: "Resolve commitments", footerAction: "ATTENTION"),
        .init(widgetId: "L01", title: "Current Campaign", figmaNodeId: "5:34971", sheetCode: "L1", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "L02", title: "Channel Activity", figmaNodeId: "5:35053", sheetCode: "L2", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "L03", title: "Money Moving", figmaNodeId: "5:35160", sheetCode: "L3", footerCta: "Record payment", footerAction: "PAYMENT"),
        .init(widgetId: "L04", title: "People Today", figmaNodeId: "5:35253", sheetCode: "L4", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "ME01", title: "Monthly Memory", figmaNodeId: "5:35340", sheetCode: "ME1", footerCta: "Open Memory", footerAction: "MEMORY"),
        .init(widgetId: "ME02", title: "Money Memory", figmaNodeId: "5:35433", sheetCode: "ME2", footerCta: "Open Memory", footerAction: "MEMORY"),
        .init(widgetId: "ME03", title: "People & Activity", figmaNodeId: "5:35525", sheetCode: "ME3", footerCta: "Open Memory", footerAction: "MEMORY"),
        .init(widgetId: "ME04", title: "Patterns & Decisions", figmaNodeId: "5:35605", sheetCode: "ME4", footerCta: "Open Memory", footerAction: "MEMORY"),
    ]

    static func spec(_ widgetId: String?) -> ClientViewAllSpec? {
        let key = (widgetId ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        return specs.first { $0.widgetId == key }
    }

    /// Own Business view-all ×17 (Figma `5:39609`–`5:41413`). Same widget ids / chips / footers as
    /// Client; Own reads spend-led sources and never SALE / INVOICE / COLLECTION.
    static let ownSpecs: [ClientViewAllSpec] = [
        .init(widgetId: "P01", title: "Target & Budget", figmaNodeId: "5:39609", sheetCode: "TARGET_BUDGET", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "P02", title: "Finance", figmaNodeId: "5:39874", sheetCode: "FINANCE", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "P03", title: "Payment Readiness", figmaNodeId: "5:39794", sheetCode: "PAYMENT_READINESS", footerCta: "Record payment", footerAction: "PAYMENT"),
        .init(widgetId: "P04", title: "Needs Attention", figmaNodeId: "5:39707", sheetCode: "ATTENTION", footerCta: "Resolve all", footerAction: "ATTENTION"),
        .init(widgetId: "P05", title: "Activity", figmaNodeId: "5:39967", sheetCode: "ACTIVITY", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "M01", title: "Campaign / Moment", figmaNodeId: "5:40411", sheetCode: "M1", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "M02", title: "People", figmaNodeId: "5:40510", sheetCode: "M2", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "M03", title: "Channels & Network", figmaNodeId: "5:40604", sheetCode: "M3", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "M04", title: "Open Commitments", figmaNodeId: "5:40692", sheetCode: "M4", footerCta: "Resolve commitments", footerAction: "ATTENTION"),
        .init(widgetId: "L01", title: "Current Campaign", figmaNodeId: "5:40779", sheetCode: "L1", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "L02", title: "Channel Activity", figmaNodeId: "5:40861", sheetCode: "L2", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "L03", title: "Money Moving", figmaNodeId: "5:40968", sheetCode: "L3", footerCta: "Record payment", footerAction: "PAYMENT"),
        .init(widgetId: "L04", title: "People Today", figmaNodeId: "5:41061", sheetCode: "L4", footerCta: quickAdd, footerAction: "QUICK_ADD"),
        .init(widgetId: "ME01", title: "Monthly Memory", figmaNodeId: "5:41148", sheetCode: "ME1", footerCta: "Open Memory", footerAction: "MEMORY"),
        .init(widgetId: "ME02", title: "Money Memory", figmaNodeId: "5:41241", sheetCode: "ME2", footerCta: "Open Memory", footerAction: "MEMORY"),
        .init(widgetId: "ME03", title: "People & Activity", figmaNodeId: "5:41333", sheetCode: "ME3", footerCta: "Open Memory", footerAction: "MEMORY"),
        .init(widgetId: "ME04", title: "Patterns & Decisions", figmaNodeId: "5:41413", sheetCode: "ME4", footerCta: "Open Memory", footerAction: "MEMORY"),
    ]

    static func specs(_ variant: MarketingVariant) -> [ClientViewAllSpec] { variant.isOwn ? ownSpecs : specs }

    static func spec(_ widgetId: String?, variant: MarketingVariant) -> ClientViewAllSpec? {
        let key = (widgetId ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        return specs(variant).first { $0.widgetId == key }
    }

    /// Board section code (M1 / L1 / L4 / L5 / ME1 …) → view-all widget id.
    static func widgetForSection(_ code: String?) -> String? {
        let c = (code ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if c.isEmpty { return nil }
        if c == "L5" { return "L04" }
        if c.range(of: #"^(M|L|ME)0[1-4]$"#, options: .regularExpression) != nil { return c }
        guard c.range(of: #"^(M|L|ME)[1-4]$"#, options: .regularExpression) != nil else { return nil }
        let digit = c.suffix(1)
        let prefix = c.dropLast()
        return "\(prefix)0\(digit)"
    }

    /// Event types Own drill-downs never show (client billing). Mirrors server `MARKETING_OWN_HIDDEN_SOURCE_TYPES`.
    static let ownHiddenSourceTypes: Set<String> = ["SALE", "INVOICE", "COLLECTION"]

    /// Rows a variant shows — Own drops client billing rows even if an older server still sends them.
    static func visibleRows(_ rows: [WidgetSourceRowPayload], variant: MarketingVariant) -> [WidgetSourceRowPayload] {
        variant.isOwn ? rows.filter { !ownHiddenSourceTypes.contains($0.eventType.uppercased()) } : rows
    }

    static let ownObservedCaption = "Attributed sales (observed) · not booked revenue"

    /// Own MKT-ATTRIBUTION row label: observed outcome, never booked revenue.
    static func ownRowCaption(_ row: WidgetSourceRowPayload) -> String? {
        row.observational == true ? ownObservedCaption : nil
    }

    /// Pulse group code → widget id so every Pulse card gets its own View all.
    static func widgetForPulseGroup(_ code: String) -> String? {
        switch code.uppercased() {
        case "TARGET_BUDGET": return "P01"
        case "FINANCE": return "P02"
        case "PAYMENT_READINESS": return "P03"
        case "ATTENTION": return "P04"
        case "ACTIVITY": return "P05"
        default: return nil
        }
    }

    static func statusChips(_ widgetId: String) -> [String] {
        spec(widgetId).map { OperatingSheetChrome.statusFilters($0.sheetCode) } ?? ["All", "Open", "Done"]
    }

    /// Chip label → `/widgets/:id/sources?status=`.
    static func statusQuery(_ chip: String?) -> String? {
        switch (chip ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "all": return "all"
        case "open": return "open"
        case "done": return "done"
        case "overdue": return "overdue"
        case "settled": return "settled"
        default: return nil
        }
    }

    /// Chip label → `period=` (nil keeps the historic unscoped load).
    static func periodQuery(_ label: String?) -> String? {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines) {
        case "This month": return "this_month"
        case "Last month": return "last_month"
        case "Custom range ›", "Custom range", "Custom": return "custom"
        default: return nil
        }
    }
}

/// Identifiable wrapper so the hub can present `.sheet(item:)`.
struct ClientViewAllRequest: Identifiable, Equatable {
    let widgetId: String
    var id: String { widgetId }
}

/// Client view-all sheet: period (This month / Last month / Custom) + status chips, rows from
/// `GET /widgets/:widgetId/sources?period=&status=` filtered server-side.
struct ClientMarketingViewAllSheet: View {
    let widgetId: String
    let momentId: String
    let model: OperatingProjectionPayload
    var onDismiss: () -> Void
    var onFooterAction: (String) -> Void
    /// `.own` = MKT-OWN-SHEET view-all (magenta, Own node ids, no client billing rows).
    var variant: MarketingVariant = .client

    private var theme: OperatingSheetTheme { MarketingVariantRules.sheetTheme(variant) }
    @State private var period = OperatingSheetChrome.periodFilters[0]
    @State private var status = ""
    @State private var customFrom = Calendar.current.date(byAdding: .day, value: -30, to: Date()) ?? Date()
    @State private var customTo = Date()
    @State private var rows: [WidgetSourceRowPayload] = []
    @State private var formula: String?
    @State private var errorText: String?
    @State private var loading = true

    private var spec: ClientViewAllSpec? { ClientMarketingViewAll.spec(widgetId, variant: variant) }
    private var chips: [String] { ClientMarketingViewAll.statusChips(widgetId) }

    private var contextLine: String {
        let name = (model.title ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return "\(name.isEmpty ? "Campaign" : name) · \(period) · full activity, newest first"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text(spec?.title ?? "View all")
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundStyle(theme.ink)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Button(action: onDismiss) {
                        Text("✕").font(.system(size: 16)).foregroundStyle(theme.body)
                            .padding(.horizontal, 10).padding(.vertical, 6)
                    }
                    .accessibilityLabel("Close")
                }
                Text(contextLine).font(.system(size: 12)).foregroundStyle(theme.body)
                chipRow(OperatingSheetChrome.periodFilters, selected: period) { period = $0 }
                if ClientMarketingViewAll.periodQuery(period) == "custom" {
                    HStack {
                        DatePicker("From", selection: $customFrom, displayedComponents: .date)
                        DatePicker("To", selection: $customTo, in: customFrom..., displayedComponents: .date)
                    }
                    .font(.system(size: 12))
                    .foregroundStyle(theme.body)
                    .tint(theme.accent)
                }
                chipRow(chips, selected: status) { status = $0 }
            }
            .padding(.horizontal, 17)
            .padding(.top, 18)

            ScrollView {
                VStack(alignment: .leading, spacing: 10) {
                    if loading {
                        ProgressView().tint(theme.accent).frame(maxWidth: .infinity).padding(.top, 24)
                    } else if let errorText {
                        Text(errorText).font(.system(size: 13)).foregroundStyle(theme.negative)
                    } else if rows.isEmpty {
                        Text("Nothing here yet for this filter.")
                            .font(.system(size: 13)).foregroundStyle(theme.body)
                    } else {
                        ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                            sourceRow(row)
                        }
                    }
                    if let formula, !formula.isEmpty {
                        Text(formula).font(.system(size: 11)).foregroundStyle(theme.body.opacity(0.8))
                    }
                }
                .padding(.horizontal, 17)
                .padding(.vertical, 12)
            }

            VStack(alignment: .leading, spacing: 8) {
                Text("Showing \(rows.count) · tap a row for detail")
                    .font(.system(size: 12)).foregroundStyle(theme.body)
                Button {
                    onFooterAction(spec?.footerAction ?? "QUICK_ADD")
                    onDismiss()
                } label: {
                    Text(spec?.footerCta ?? "Open Quick Add")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(theme.accent)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                }
            }
            .padding(.horizontal, 17)
            .padding(.vertical, 12)
        }
        .background(theme.surface.ignoresSafeArea())
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
        .onAppear { if status.isEmpty { status = chips.first ?? "All" } }
        .task(id: "\(period)|\(status)|\(customFrom.timeIntervalSince1970)|\(customTo.timeIntervalSince1970)") {
            await load()
        }
    }

    private func load() async {
        guard !status.isEmpty else { return }
        loading = true
        errorText = nil
        let p = ClientMarketingViewAll.periodQuery(period)
        let fmt = DateFormatter()
        fmt.calendar = Calendar(identifier: .gregorian)
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.dateFormat = "yyyy-MM-dd"
        do {
            let payload = try await APIClient.shared.getBusinessMomentWidgetSources(
                momentId: momentId,
                widgetId: widgetId,
                period: p,
                status: ClientMarketingViewAll.statusQuery(status),
                from: p == "custom" ? fmt.string(from: customFrom) : nil,
                to: p == "custom" ? fmt.string(from: customTo) : nil
            )
            rows = ClientMarketingViewAll.visibleRows(payload.sources, variant: variant)
            formula = payload.formula
        } catch {
            rows = []
            errorText = (error as? LocalizedError)?.errorDescription ?? "Couldn't load this list. Pull to retry."
        }
        loading = false
    }

    private func sourceRow(_ row: WidgetSourceRowPayload) -> some View {
        HStack(alignment: .top, spacing: 10) {
            VStack(alignment: .leading, spacing: 3) {
                Text(row.title).font(.system(size: 14, weight: .semibold)).foregroundStyle(theme.ink)
                Text("\(OperatingV12Date.short(row.occurredAt) ?? String(row.occurredAt.prefix(10))) · \(row.eventType.replacingOccurrences(of: "_", with: " ").capitalized)")
                    .font(.system(size: 11)).foregroundStyle(theme.body)
                if variant.isOwn, let caption = ClientMarketingViewAll.ownRowCaption(row) {
                    Text(caption).font(.system(size: 11, weight: .medium)).foregroundStyle(theme.accentSoft)
                }
            }
            Spacer(minLength: 8)
            VStack(alignment: .trailing, spacing: 3) {
                if variant.isOwn, row.observational == true, let attributed = row.attributedSales, !attributed.isEmpty {
                    Text(MarketingMoney.formatInr(attributed))
                        .font(.system(size: 14, weight: .semibold)).foregroundStyle(theme.accentSoft)
                } else if let amount = row.amount, !amount.isEmpty {
                    Text(MarketingMoney.formatInr(amount))
                        .font(.system(size: 14, weight: .semibold)).foregroundStyle(theme.ink)
                }
                if let ledger = row.ledgerStatus, !ledger.isEmpty {
                    Text(ledger.capitalized)
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(theme.accentSoft)
                        .padding(.horizontal, 8).padding(.vertical, 3)
                        .background(theme.accent.opacity(0.18))
                        .clipShape(Capsule())
                }
            }
        }
        .padding(12)
        .background(theme.inset)
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }

    private func chipRow(_ options: [String], selected: String, onSelect: @escaping (String) -> Void) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(options, id: \.self) { option in
                    let on = option == selected
                    Button { onSelect(option) } label: {
                        Text(option)
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(on ? theme.ink : theme.body)
                            .padding(.horizontal, 13).padding(.vertical, 7)
                            .background(on ? theme.accent.opacity(0.22) : theme.inset)
                            .overlay(Capsule().stroke(on ? theme.accent.opacity(0.55) : theme.border, lineWidth: 1))
                            .clipShape(Capsule())
                    }
                }
            }
        }
    }
}

/// MKT Client Memory story (`5:35694` config … `5:36472` share). APK `MARKETING_STORY_PAGES` parity.
/// The iOS story experience has no per-vertical page list yet; the pages ride as the copy contract.
enum ClientMarketingStory {
    static let noun = "campaign"
    static let pages = ["Campaign", "Spend", "Results", "People"]
    static let configFigma = "5:35694"
    static let chapterFigma = ["5:35797", "5:35856", "5:35941", "5:36011", "5:36077", "5:36159", "5:36247", "5:36345"]
}
