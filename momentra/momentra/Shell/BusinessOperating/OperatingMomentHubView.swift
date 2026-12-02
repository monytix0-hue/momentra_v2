import SwiftUI

/**
 Callers: AppShellView.businessDestinationContent (Ready + company + selected moment).
 No prior iOS operating hub remained after Business V4 rebuild placeholders.
 Reads: OperatingProjectionPayload + WidgetsProjectionPayload from APIClient.
 Writes: none locally; Quick Adds POST via recordOperatingEvent.
 User: "Wire Pulse, Moments, Life and Memory to real backend projections." +
 "Ensure every widget can navigate to its eligible source records."
 TRD-v12: trading amber palette + pulseMetrics groups + Quick Adds tile grid.
 */

enum OperatingHubTab: String {
    case pulse, moments, life, memory, quickAdd

    static func from(_ destination: BottomDestination) -> OperatingHubTab {
        switch destination {
        case .moments: return .moments
        case .life: return .life
        case .memory: return .memory
        case .create: return .quickAdd
        default: return .pulse
        }
    }

    var screenCode: String? {
        switch self {
        case .pulse: return "PULSE"
        case .moments: return "MOMENTS"
        case .life: return "LIFE"
        case .memory: return "MEMORY"
        case .quickAdd: return nil
        }
    }
}

enum WidgetCoveragePresentation: String {
    case complete = "COMPLETE"
    case partial = "PARTIAL"
    case unavailable = "UNAVAILABLE"
    case zero = "ZERO"
    case unknown = ""

    var label: String {
        switch self {
        case .complete: return "Complete"
        case .partial: return "Partial — incomplete history"
        case .unavailable: return "Unavailable"
        case .zero: return "Zero"
        case .unknown: return "Unknown coverage"
        }
    }

    var showValue: Bool { self == .complete || self == .zero }

    var showSources: Bool {
        self == .complete || self == .partial || self == .zero
    }

    static func fromServer(_ code: String?) -> WidgetCoveragePresentation {
        guard let raw = code?.trimmingCharacters(in: .whitespacesAndNewlines).uppercased(),
              let match = WidgetCoveragePresentation(rawValue: raw) else {
            return .unknown
        }
        return match
    }
}

struct HubPalette {
    let bg: Color
    let card: Color
    let border: Color
    let muted: Color
    let text: Color
    let accent: Color
    let onAccent: Color

    static func forType(subtype: String?, family: String?, tab: OperatingHubTab? = nil) -> HubPalette {
        let code = subtype?.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if code == DistributionDealershipHub.typeCode {
            return HubPalette(
                bg: BusinessTokens.Colors.distributionCanvas,
                card: BusinessTokens.Colors.distributionSurface,
                border: BusinessTokens.Colors.distributionAccent.opacity(0.28),
                muted: BusinessTokens.Colors.distributionHint,
                text: BusinessTokens.Colors.distributionLabel,
                accent: BusinessTokens.Colors.distributionAccent,
                onAccent: BusinessTokens.Colors.distributionOnAccent
            )
        }
        if OwnMarketingHub.isOwn(code) {
            return HubPalette(
                bg: BusinessTokens.Colors.marketingOwnCanvas,
                card: BusinessTokens.Colors.marketingOwnSurface,
                border: BusinessTokens.Colors.marketingOwnAccent.opacity(0.28),
                muted: BusinessTokens.Colors.marketingOwnHint,
                text: BusinessTokens.Colors.marketingOwnLabel,
                accent: BusinessTokens.Colors.marketingOwnAccent,
                onAccent: BusinessTokens.Colors.marketingOwnOnAccent
            )
        }
        if ClientMarketingHub.isClient(code) {
            return HubPalette(
                bg: BusinessTokens.Colors.marketingCanvas,
                card: BusinessTokens.Colors.marketingSurface,
                border: BusinessTokens.Colors.marketingAccent.opacity(0.28),
                muted: BusinessTokens.Colors.marketingHint,
                text: BusinessTokens.Colors.marketingLabel,
                accent: BusinessTokens.Colors.marketingAccent,
                onAccent: BusinessTokens.Colors.marketingOnAccent
            )
        }
        if code == "STANDARD_PRODUCTION" {
            return HubPalette(
                bg: BusinessTokens.Colors.manufacturingCanvas,
                card: BusinessTokens.Colors.manufacturingSurface,
                border: BusinessTokens.Colors.manufacturingAccent.opacity(0.28),
                muted: BusinessTokens.Colors.manufacturingHint,
                text: BusinessTokens.Colors.manufacturingLabel,
                accent: BusinessTokens.Colors.manufacturingAccent,
                onAccent: BusinessTokens.Colors.manufacturingOnAccent
            )
        }
        if code == "MADE_TO_ORDER" {
            // Soft-amber / zinc kit (MTO-HUB), matching Android MadeToOrderAmber.
            return HubPalette(
                bg: BusinessTokens.Colors.manufacturingCanvas,
                card: BusinessTokens.Colors.manufacturingSurface,
                border: BusinessTokens.Colors.manufacturingAccent.opacity(0.28),
                muted: BusinessTokens.Colors.manufacturingHint,
                text: Color(hex: "#FFFFFF"),
                accent: BusinessTokens.Colors.manufacturingAccent,
                onAccent: BusinessTokens.Colors.manufacturingOnAccent
            )
        }
        if code == "CONSUMER_SERVICE" {
            return HubPalette(
                bg: BusinessTokens.Colors.servicesCanvas,
                card: BusinessTokens.Colors.servicesSurface,
                border: BusinessTokens.Colors.servicesAccent.opacity(0.28),
                muted: BusinessTokens.Colors.servicesHint,
                text: Color(hex: "#FAFAF9"),
                accent: BusinessTokens.Colors.servicesAccent,
                onAccent: BusinessTokens.Colors.servicesOnAccent
            )
        }
        if code == "RETAIL_STORE" {
            return HubPalette(
                bg: BusinessTokens.Colors.retailCanvas,
                card: BusinessTokens.Colors.retailSurface,
                border: BusinessTokens.Colors.retailAccent.opacity(0.28),
                muted: OperatingV12.subtitle,
                text: OperatingV12.sectionTitle,
                accent: BusinessTokens.Colors.retailAccent,
                onAccent: OperatingV12.deepInk
            )
        }
        if code == "RESTAURANT_FOOD" {
            return HubPalette(
                bg: BusinessTokens.Colors.restaurantCanvas,
                card: BusinessTokens.Colors.restaurantSurface,
                border: BusinessTokens.Colors.restaurantAccent.opacity(0.28),
                muted: OperatingV12.subtitle,
                text: Color(hex: "#FAFAF9"),
                accent: BusinessTokens.Colors.restaurantAccent,
                onAccent: BusinessTokens.Colors.restaurantOnAccent
            )
        }
        let familyUpper = family?.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        let tradingWholesale = code == "TRADING_WHOLESALE" ||
            (familyUpper == "TRADING_DISTRIBUTION" && code != DistributionDealershipHub.typeCode)
        // Callers: HubPalette.palette(for:). Nested Colors enum needs .self metatype.
        // No alternate palette helper. Reads BusinessTokens only.
        // User: "Expected member name or initializer call after type name"
        if tradingWholesale {
            let c = BusinessTokens.Colors.self
            let (bg, card) = tradingSurfaces(tab: tab)
            return HubPalette(
                bg: bg,
                card: card,
                border: c.tradingAccent.opacity(0.28),
                muted: Color(hex: "#94A3B8"),
                text: Color(hex: "#F1F5F9"),
                accent: c.tradingAccent,
                onAccent: c.tradingOnAccent
            )
        }
        let accent = BusinessAppStateAccent.forTypeCode(subtype).color
        return HubPalette(
            bg: Color(hex: "#0C0F15"),
            card: Color(hex: "#161B26"),
            border: Color(hex: "#1E293B"),
            muted: Color(hex: "#94A3B8"),
            text: Color(hex: "#E5E0EE"),
            accent: accent,
            onAccent: Color(hex: "#0C0F15")
        )
    }

    private static func tradingSurfaces(tab: OperatingHubTab?) -> (Color, Color) {
        // Callers: palette(for:). Nested enum metatype — not a value instance.
        // User: fix "Expected member name or initializer call after type name"
        let c = BusinessTokens.Colors.self
        switch tab {
        case .pulse:
            return (c.tradingPulseCanvas, c.tradingPulseSurface)
        case .moments:
            return (c.tradingMomentsCanvas, c.tradingMomentsSurface)
        case .life:
            return (c.tradingLifeCanvas, c.tradingLifeSurface)
        case .memory:
            return (c.tradingMemoryCanvas, c.tradingMemorySurface)
        case .quickAdd:
            return (c.tradingQuickAddCanvas, c.tradingQuickAddSurface)
        case nil:
            return (c.tradingCanvas, c.tradingPulseSurface)
        }
    }
}

private func pulseGroupTitle(_ code: String) -> String {
    switch code.uppercased() {
    case "TARGET_BUDGET": return "Target & budget"
    case "FINANCE": return "Finance"
    case "PAYMENT_READINESS": return "Payment readiness"
    case "ATTENTION": return "Needs Attention"
    case "ACTIVITY": return "Activity"
    case "GST": return "GST"
    default: return code.replacingOccurrences(of: "_", with: " ")
    }
}

struct OperatingMomentHubView: View {
    let momentId: String
    let momentTitle: String?
    var momentTypeCode: String? = nil
    var companyId: String? = nil
    let tab: OperatingHubTab
    let refreshToken: Int
    var onCreateMoment: () -> Void = {}
    var onOpenQuickAdd: () -> Void = {}
    var onViewAllAttention: () -> Void = {}
    var onQuickAddCode: (String) -> Void = { _ in }
    var onGenerateStory: () -> Void = {}
    /// DST-QA Saved toast "View" → Pulse (Distribution + Trading only).
    var onOpenPulse: () -> Void = {}

    @State private var projection: OperatingProjectionPayload?
    @State private var widgets: WidgetsProjectionPayload?
    @State private var sources: WidgetSourcesPayload?
    @State private var drillWidgetId: String?
    @State private var error: String?
    @State private var confirm: String?
    @State private var selectedQuickAdd: String = ""
    @State private var quickAddSearch = ""
    @State private var titleText = ""
    @State private var amountText = ""
    /// True while the fallback quick-add save is in flight — blocks double-submit (each tap posts a new event).
    @State private var submittingQuickAdd = false
    @State private var tick = 0
    @State private var loading = true
    @State private var tradingViewAll: TradingSheetState? = nil
    @State private var manufacturingViewAll: ManufacturingViewAllRequest? = nil
    @State private var restaurantViewAll: RestaurantViewAllRequest? = nil
    @State private var consumerViewAll: ConsumerViewAllRequest? = nil
    /// MKT Client per-widget View all (P01…ME04).
    @State private var clientViewAll: ClientViewAllRequest? = nil
    /// Identifiable wrapper so `.sheet(item:)` always presents with a stable code (no empty first frame).
    @State private var captureItem: CaptureSheetCode? = nil
    @State private var mastersTab: String? = nil
    @State private var mastersEditId: String? = nil
    @State private var activityActionRow: OperatingActivityPayload? = nil
    @State private var reverseConfirmRow: OperatingActivityPayload? = nil
    @State private var reviseSeed: OperatingActivityPayload? = nil
    @State private var activityActionError: String? = nil
    /// DST-QA `34:16855` Saved toast (Distribution + Trading). Token guards the auto-hide.
    @State private var savedToastToken: Int = 0
    @State private var savedToastVisible = false
    /// A Quick Add that kept saving after "Back to hub" and then failed.
    @State private var qaBackgroundError: String? = nil

    private var captureCode: String? {
        get { captureItem?.code }
        nonmutating set {
            if let value = newValue, !value.isEmpty {
                captureItem = CaptureSheetCode(code: value.uppercased())
            } else {
                captureItem = nil
            }
        }
    }

    private var palette: HubPalette {
        HubPalette.forType(
            subtype: momentTypeCode ?? projection?.subtype,
            family: projection?.familyCode,
            tab: tab
        )
    }

    private var typeCode: String? {
        (momentTypeCode ?? projection?.subtype)?.uppercased()
    }

    private var isDistribution: Bool {
        DistributionDealershipHub.isDistribution(typeCode)
    }

    /// DST-QA Saved toast applies to Distribution, Trading, Marketing, Manufacturing, and Retail.
    private var usesQaSavedToast: Bool {
        isDistribution || isTradingWholesale || isClient || isOwn || isManufacturing || isRetailStore || isRestaurantFood || isConsumerService
    }

    /// Marketing variant for the shared Mk* sheets (Own = OWN_BUSINESS_CAMPAIGN).
    private var marketingVariant: MarketingVariant { isOwn ? .own : .client }

    /// Own Quick Add / hub routing: capture + Hold / Transfer open sheets, master tiles open masters,
    /// client-only codes (INVOICE / COLLECTION / SALE / REPRINT) never open on Own.
    private func routeOwn(_ code: String) {
        switch MarketingHubTarget.forCode(code, variant: .own) {
        case .capture, .utility:
            captureCode = code.uppercased()
        case .masters(let tab):
            mastersTab = tab
        case .unavailable(let c):
            confirm = MarketingVariantRules.isClientOnly(c) ? MarketingVariantRules.ownClientOnlyMessage : chromeOnlyMessage(for: c)
        }
    }

    private func showSavedToast() {
        savedToastToken += 1
        let token = savedToastToken
        savedToastVisible = true
        DispatchQueue.main.asyncAfter(deadline: .now() + OperatingQaStates.savedToastSeconds) {
            if savedToastToken == token { savedToastVisible = false }
        }
    }

    private var isOwn: Bool {
        OwnMarketingHub.isOwn(typeCode)
    }

    private var isClient: Bool {
        ClientMarketingHub.isClient(typeCode)
    }

    /// HubPalette-aligned: exact wholesale subtype, or trading family that is not dealership.
    private var isTradingWholesale: Bool {
        if typeCode == "TRADING_WHOLESALE" { return true }
        let family = (projection?.familyCode ?? "").uppercased()
        return family == "TRADING_DISTRIBUTION" && !isDistribution
    }

    private var isStandardProduction: Bool {
        typeCode == "STANDARD_PRODUCTION"
    }

    private var isMadeToOrder: Bool {
        typeCode == "MADE_TO_ORDER"
    }

    private var isConsumerService: Bool {
        typeCode == "CONSUMER_SERVICE"
    }

    private var isRetailStore: Bool {
        typeCode == "RETAIL_STORE"
    }

    private var isRestaurantFood: Bool {
        typeCode == "RESTAURANT_FOOD"
    }

    /// Standard Production + Made-to-Order share the Manufacturing board strip & void path.
    private var isManufacturing: Bool {
        isStandardProduction || isMadeToOrder
    }

    /// Soft amber for MTO / plant amber for Standard / teal Service / rose Retail / ember Restaurant / flame Distribution / emerald Trading.
    /// The new verticals share `palette.accent` exactly; only Distribution/Trading keep their
    /// legacy RGB literals for byte parity with the capture chrome.
    private var captureAccent: Color {
        if isClient { return BusinessTokens.Colors.marketingAccent }
        if isOwn { return BusinessTokens.Colors.marketingOwnAccent }
        if isRestaurantFood { return BusinessTokens.Colors.restaurantAccent }
        if isRetailStore { return BusinessTokens.Colors.retailAccent }
        if isConsumerService { return BusinessTokens.Colors.servicesAccent }
        if isMadeToOrder || isStandardProduction { return BusinessTokens.Colors.manufacturingAccent }
        if isDistribution { return Color(red: 0.92, green: 0.35, blue: 0.05) }
        return Color(red: 0.06, green: 0.73, blue: 0.51)
    }

    /// Figma Trading / Distribution / MFG / MTO / Service / Retail / Restaurant V12 — shared hub path (Android `OperatingMomentPage`).
    private var usesOperatingV12Hub: Bool {
        isTradingWholesale || isDistribution || isManufacturing || isConsumerService || isRetailStore || isRestaurantFood
    }

    @State private var storyConfigOpen = false

    // Stack-depth guard: the original single `body` VStack closure compiled (Debug) to a ~420 KB stack frame
    // (plus a ~140 KB `body` frame), which overflowed the 1 MB main-thread stack on first Business render.
    // Each section below is evaluated sequentially in its own small frame instead.
    @ViewBuilder
    // AnyView keeps this frame small in Debug (a typed 5-way _ConditionalContent needed ~160 KB of stack).
    private var hubHeaderSection: some View {
        if isOwn, tab == .pulse {
            AnyView(hubOwnHeroHeader)
        } else if isClient, tab == .pulse {
            AnyView(hubClientHeroHeader)
        } else if isOwn, tab != .quickAdd {
            AnyView(hubOwnTabHeader)
        } else if isClient, tab != .quickAdd {
            AnyView(hubClientTabHeader)
        } else if !isOwn && !isClient && !(usesOperatingV12Hub && tab != .quickAdd) {
            AnyView(hubDefaultHeader)
        }
    }

    private var hubOwnHeroHeader: some View {
        OwnMarketingHeroHeader(
            projection: projection,
            momentTitle: momentTitle,
            palette: palette
        )
    }

    private var hubClientHeroHeader: some View {
        ClientMarketingHeroHeader(
            projection: projection,
            momentTitle: momentTitle,
            palette: palette
        )
    }

    private var hubClientTabHeader: some View {
        ClientMarketingTabHeader(
            tab: tab,
            projection: projection,
            momentTitle: momentTitle,
            palette: palette
        )
    }

    @ViewBuilder
    private var hubOwnTabHeader: some View {
        OwnMarketingTabHeader(
            tab: tab,
            projection: projection,
            momentTitle: momentTitle
        )
        switch tab {
        case .moments:
            OwnMarketingMomentsStrip(projection: projection, palette: palette)
        case .life:
            OwnMarketingLifeStrip(projection: projection, palette: palette)
        case .memory:
            OwnMarketingMemoryStrip(projection: projection, palette: palette)
        default:
            EmptyView()
        }
    }

    @ViewBuilder
    private var hubDefaultHeader: some View {
        Text(familyKicker(projection?.familyCode))
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(palette.accent)
        Text(
            projection?.title.flatMap { $0.isEmpty ? nil : $0 }
                ?? momentTitle
                ?? projection?.subtypeLabel
                ?? "Business moment"
        )
        .font(.system(size: 22, weight: .semibold))
        .foregroundStyle(palette.text)
        if let party = projection?.partyName, !party.isEmpty {
            Text(party).font(.system(size: 13)).foregroundStyle(palette.muted)
        }
        if let role = projection?.role, !role.isEmpty {
            Text(role.replacingOccurrences(of: "_", with: " "))
                .font(.system(size: 12))
                .foregroundStyle(palette.accent)
        }
    }

    @ViewBuilder
    private var hubStatusSection: some View {
        if loading && projection == nil {
            ProgressView().tint(palette.accent).frame(maxWidth: .infinity).padding()
        }

        if let error, projection == nil {
            infoCard(label: "Couldn't load", body: error)
            Button("Retry") { tick += 1 }.foregroundStyle(palette.accent)
        }

        if let confirm {
            infoCard(label: "Saved", body: confirm)
        }

        if let qaBackgroundError {
            infoCard(label: "Not saved", body: qaBackgroundError)
        }
    }

    /// Bundle shared inputs + host actions for a vertical view in `Verticals/`.
    private func makeContext(_ projection: OperatingProjectionPayload) -> HubContext {
        HubContext(
            momentId: momentId,
            momentTypeCode: momentTypeCode,
            companyId: companyId,
            tab: tab,
            projection: projection,
            widgets: widgets,
            palette: palette,
            onCapture: { captureCode = $0 },
            onOpenMasters: { mastersTab = $0 },
            onOpenRow: { activityActionRow = $0 },
            onQuickAddCode: { onQuickAddCode($0) },
            onGenerateStory: { storyConfigOpen = true },
            onOpenPulse: { onOpenPulse() },
            onViewAllAttention: { onViewAllAttention() },
            onOpenQuickAdd: { onOpenQuickAdd() },
            onBackgroundFailure: { qaBackgroundError = $0 },
            onSaved: { tick += 1 }
        )
    }

    @ViewBuilder
    private var hubTabContentSection: some View {
        // Extracted verticals own their tab content + view-all sheet + quick-add form.
        // Unextracted verticals keep the inline logic below until they move to Verticals/.
        if let projection, BusinessOperatingVertical.forSubtype(typeCode) == .retailStore {
            RetailStoreVerticalContent(ctx: makeContext(projection))
        } else {
            switch tab {
            case .pulse, .moments, .life, .memory:
                if usesOperatingV12Hub {
                    if let projection {
                        operatingV12Body(projection)
                    }
                } else {
                    widgetBlocks(for: tab.screenCode ?? "PULSE")
                    boardFallback
                }
            case .quickAdd:
                quickAddForm
            }
        }
    }

    /// Client uses the Figma indigo story CTA (5:30454); Own keeps its fuchsia → amber button.
    @ViewBuilder
    private var memoryStoryButton: some View {
        if isClient {
            ClientMarketingStoryButton(action: { storyConfigOpen = true })
        } else {
            OwnGenerateBusinessStoryButton(palette: palette, action: { storyConfigOpen = true })
        }
    }

    @ViewBuilder
    private var hubFooterSection: some View {
        if let sources, !usesOperatingV12Hub {
            sourceSection(sources)
        }

        // Client Figma frames end at the last card — Quick adds lives in the bottom bar.
        if tab != .quickAdd && !usesOperatingV12Hub && !isClient {
            Button("Quick Adds", action: onOpenQuickAdd).foregroundStyle(palette.accent)
        }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                hubHeaderSection
                hubStatusSection
                hubTabContentSection
                hubFooterSection
            }
            .padding(20)
        }
        .refreshable {
            await reload()
        }
        .background(palette.bg)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            if tab == .memory && (isOwn || isClient) {
                memoryStoryButton
                    .padding(.horizontal, 20)
                    .padding(.vertical, 12)
                    .background(palette.bg.opacity(0.95))
            }
        }
        .task(id: "\(momentId)-\(refreshToken)-\(tick)") {
            await reload()
        }
        .overlay {
            if let sheet = tradingViewAll, let model = projection {
                TradingBoardSheet(
                    state: sheet,
                    model: model,
                    theme: {
                        if isRetailStore { return .retail }
                        if isRestaurantFood { return .restaurant }
                        if isDistribution { return .distribution }
                        if isConsumerService { return .consumerService }
                        return .trading
                    }(),
                    onDismiss: { tradingViewAll = nil },
                    onFooterAction: { action in
                        switch action {
                        case "PAYMENT":
                            captureCode = "PAYMENT"
                        case "ATTENTION":
                            captureCode = "ISSUE"
                        case "MEMORY":
                            storyConfigOpen = true
                        default:
                            if isConsumerService {
                                captureCode = "SERVICE"
                            } else if isTradingWholesale || isDistribution || isRestaurantFood || isRetailStore {
                                captureCode = "SALE"
                            } else {
                                onOpenQuickAdd()
                            }
                        }
                        tradingViewAll = nil
                    },
                    onOpenRow: { row in
                        tradingViewAll = nil
                        activityActionRow = row
                    }
                )
            }
        }
        .sheet(isPresented: $storyConfigOpen) {
            if let projection {
                let chrome = BusinessOperatingVertical.forSubtype(typeCode)?.storyChrome
                    ?? BusinessOperatingVertical.tradingWholesale.storyChrome
                OperatingStoryConfigSheet(
                    model: projection,
                    momentId: momentId,
                    theme: chrome.theme,
                    noun: chrome.noun,
                    onDismiss: { storyConfigOpen = false },
                    flavor: chrome.flavor
                )
            }
        }
        .sheet(item: $clientViewAll) { request in
            if let model = projection {
                ClientMarketingViewAllSheet(
                    widgetId: request.widgetId,
                    momentId: momentId,
                    model: model,
                    onDismiss: { clientViewAll = nil },
                    onFooterAction: { action in
                        clientViewAll = nil
                        // Let the view-all sheet finish dismissing before presenting the next one.
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                            switch action {
                            case "PAYMENT": captureCode = "PAYMENT"
                            case "ATTENTION": captureCode = "UPDATE"
                            case "MEMORY": storyConfigOpen = true
                            default: onOpenQuickAdd()
                            }
                        }
                    },
                    variant: marketingVariant
                )
            }
        }
        .sheet(item: $manufacturingViewAll) { request in
            if let model = projection {
                ManufacturingViewAllSheet(
                    widgetId: request.widgetId,
                    momentId: momentId,
                    model: model,
                    onDismiss: { manufacturingViewAll = nil },
                    onFooterAction: { action in
                        manufacturingViewAll = nil
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                            switch action {
                            case "PAYMENT": captureCode = "PAYMENT"
                            case "ATTENTION": captureCode = "ISSUE"
                            case "MEMORY": storyConfigOpen = true
                            default: onOpenQuickAdd()
                            }
                        }
                    }
                )
            }
        }
        .sheet(item: $restaurantViewAll) { request in
            if let model = projection {
                RestaurantViewAllSheet(
                    widgetId: request.widgetId,
                    momentId: momentId,
                    model: model,
                    onDismiss: { restaurantViewAll = nil },
                    onFooterAction: { action in
                        restaurantViewAll = nil
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                            switch action {
                            case "PAYMENT": captureCode = "PAYMENT"
                            case "ATTENTION": captureCode = "ISSUE"
                            case "MEMORY": storyConfigOpen = true
                            default: captureCode = "SALE"
                            }
                        }
                    }
                )
            }
        }
        .sheet(item: $consumerViewAll) { request in
            if let model = projection {
                ConsumerViewAllSheet(
                    widgetId: request.widgetId,
                    momentId: momentId,
                    model: model,
                    onDismiss: { consumerViewAll = nil },
                    onFooterAction: { action in
                        consumerViewAll = nil
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                            switch action {
                            case "PAYMENT": captureCode = "PAYMENT"
                            case "ATTENTION": captureCode = "ISSUE"
                            case "MEMORY": storyConfigOpen = true
                            default: captureCode = "SERVICE"
                            }
                        }
                    }
                )
            }
        }
        .sheet(item: $captureItem) { item in
            TradingCaptureSheetHost(
                momentId: momentId,
                projection: projection,
                initialCode: item.code,
                accent: captureAccent,
                revisesEventId: reviseSeed?.id,
                seedActivity: reviseSeed,
                onDismiss: {
                    captureItem = nil
                    reviseSeed = nil
                },
                onSaved: {
                    tick += 1
                    if usesQaSavedToast {
                        qaBackgroundError = nil
                        showSavedToast()
                    }
                },
                onBackgroundFailure: { message in
                    qaBackgroundError = message
                }
            )
        }
        // `34:16855`: Saved toast sits at the top of the hub (4.2 s auto-hide).
        .overlay(alignment: .top) {
            if savedToastVisible {
                OperatingHubSavedToast(accent: captureAccent) {
                    savedToastVisible = false
                    onOpenPulse()
                }
                .padding(.horizontal, 16)
                .padding(.top, 12)
                .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .animation(.easeOut(duration: 0.2), value: savedToastVisible)
        .sheet(isPresented: Binding(
            get: { mastersTab != nil },
            set: { if !$0 { mastersTab = nil; mastersEditId = nil } }
        )) {
            TradingMastersSheetHost(
                momentId: momentId,
                projection: projection,
                initialTab: mastersTab ?? (isClient ? ClientMarketingHub.mastersClientsTab : (isOwn ? MarketingMasterCopy.ownTabVendors : "Principals")),
                companyId: companyId,
                editingMasterId: mastersEditId,
                accent: captureAccent,
                onDismiss: {
                    mastersTab = nil
                    mastersEditId = nil
                },
                onSaved: { tick += 1 }
            )
        }
        .confirmationDialog(
            activityActionRow?.title ?? "Activity",
            isPresented: Binding(
                get: { activityActionRow != nil },
                set: { if !$0 { activityActionRow = nil } }
            ),
            titleVisibility: .visible
        ) {
            Button("Edit") {
                guard let row = activityActionRow else { return }
                activityActionRow = nil
                handleActivityEdit(row)
            }
            Button("Delete", role: .destructive) {
                guard let row = activityActionRow else { return }
                activityActionRow = nil
                reverseConfirmRow = row
            }
            Button("Cancel", role: .cancel) {
                activityActionRow = nil
            }
        }
        .confirmationDialog(
            "Reverse this record?",
            isPresented: Binding(
                get: { reverseConfirmRow != nil },
                set: { if !$0 { reverseConfirmRow = nil } }
            ),
            titleVisibility: .visible
        ) {
            Button("Reverse", role: .destructive) {
                guard let row = reverseConfirmRow else { return }
                reverseConfirmRow = nil
                Task { await reverseActivity(row) }
            }
            Button("Cancel", role: .cancel) {
                reverseConfirmRow = nil
            }
        } message: {
            Text("The original stays in the timeline as reversed. Money and stock effects are undone.")
        }
        .alert(
            "Couldn’t update",
            isPresented: Binding(
                get: { activityActionError != nil },
                set: { if !$0 { activityActionError = nil } }
            )
        ) {
            Button("OK", role: .cancel) { activityActionError = nil }
        } message: {
            Text(activityActionError ?? "")
        }
    }

    private func handleActivityEdit(_ row: OperatingActivityPayload) {
        let type = row.eventType.uppercased()
        if type == "REVERSAL" || type == "CORRECTION" {
            activityActionError = "Reversal rows cannot be edited."
            return
        }
        if let master = projection?.masters?.first(where: {
            $0.name.trimmingCharacters(in: .whitespacesAndNewlines)
                .caseInsensitiveCompare(row.title.trimmingCharacters(in: .whitespacesAndNewlines)) == .orderedSame
                && ["PRODUCT", "SKU", "PART", "MATERIAL", "SERVICE"].contains($0.kind.uppercased())
        }), type == "UPDATE" || type == "SKU" || type == "PRODUCT" || type == "MASTERS" {
            mastersEditId = master.id
            mastersTab = "Catalogue"
            return
        }
        reviseSeed = row
        captureCode = captureModeForActivity(row)
    }

    private func captureModeForActivity(_ row: OperatingActivityPayload) -> String {
        if isClient || isOwn {
            if let mode = MarketingClientModes.forCode(row.eventType) { return mode }
            switch row.eventType.uppercased() {
            case "VENDOR_COST": return MarketingClientModes.spend
            default: return row.eventType.uppercased()
            }
        }
        switch row.eventType.uppercased() {
        case "SPEND": return "SPEND"
        case "PAYMENT": return "PAYMENT"
        case "COLLECTION": return "COLLECTION"
        case "PURCHASE", "VENDOR": return "PURCHASE"
        case "STOCK", "TRANSFER": return "STOCK"
        case "ORDER", "CUSTOMER_ORDER", "PURCHASE_ORDER": return "ORDER"
        case "SHIPMENT", "DELIVERY": return "SHIPMENT"
        case "RETURN": return "RETURN"
        case "ISSUE": return "ISSUE"
        case "SERVICE": return "SERVICE"
        case "BUDGET": return "BUDGET"
        case "TARGET": return "TARGET"
        default: return "SALE"
        }
    }

    private func reverseActivity(_ row: OperatingActivityPayload) async {
        if isManufacturing {
            // Manufacturing void: carries the opened version (409 on a stale row) and surfaces
            // the server's "void the linked … first" child block verbatim.
            do {
                _ = try await APIClient.shared.recordManufacturingEvent(
                    momentId: momentId,
                    request: ManufacturingPayload.voidRequest(row)
                )
                tick += 1
            } catch {
                activityActionError = ManufacturingPayload.saveFailureMessage(error)
            }
            return
        }
        do {
            let type = row.eventType.uppercased()
            var voidContract: OperatingContractInput? = nil
            if type == "ORDER" || type == "CUSTOMER_ORDER" {
                voidContract = OperatingContractInput(orderStatus: "CANCELLED")
            } else if type == "SHIPMENT" {
                voidContract = OperatingContractInput(shipmentStatus: "CANCELLED")
            } else if type == "DELIVERY" {
                voidContract = OperatingContractInput(deliveryStatus: "CANCELLED")
            }
            _ = try await APIClient.shared.recordOperatingEvent(
                momentId: momentId,
                eventType: row.eventType.isEmpty ? "SALE" : row.eventType,
                title: row.title.isEmpty ? "Reversed" : row.title,
                amount: "0",
                note: "Reversed from activity",
                channelName: row.channelName,
                counterpartyName: row.counterpartyName,
                paymentStatus: nil,
                occurredAt: nil,
                parentEventId: row.parentEventId.flatMap { $0.isEmpty ? nil : $0 },
                quantity: "0",
                unit: row.unit,
                revisesEventId: row.id,
                activityStatus: "CANCELLED",
                contract: voidContract,
                expectedVersion: row.version,
                idempotencyKey: UUID().uuidString
            )
            tick += 1
        } catch {
            activityActionError = error.localizedDescription
        }
    }

    @ViewBuilder
    private func operatingV12Body(_ model: OperatingProjectionPayload) -> some View {
        let theme = OperatingV12Theme.forSubtype(model.subtype ?? momentTypeCode, tab: tab)
        let onCapture: (String) -> Void = { code in
            BusinessMomentFamilyConfig.setPendingQuickAdd(momentId: momentId, code: code)
            if usesOperatingV12Hub {
                captureCode = code.uppercased()
            } else {
                onQuickAddCode(code)
            }
        }
        let onViewAll: (String) -> Void = { code in
            if isManufacturing {
                manufacturingViewAll = ManufacturingViewAllRequest(widgetId: code)
                return
            }
            if isRestaurantFood {
                restaurantViewAll = RestaurantViewAllRequest(widgetId: code)
                return
            }
            if isConsumerService {
                consumerViewAll = ConsumerViewAllRequest(widgetId: code)
                return
            }
            if let sheet = tradingSheetForPulseOrBoard(code) {
                tradingViewAll = sheet
            }
        }
        let onOpenRow: (OperatingActivityPayload) -> Void = { row in
            activityActionRow = row
        }
        switch tab {
        case .pulse:
            if isManufacturing {
                VStack(alignment: .leading, spacing: 16) {
                    ManufacturingBoardStrip(model: model, onViewAll: onViewAll)
                    OperatingV12PulseScreen(
                        model: model,
                        theme: theme,
                        onCapture: onCapture,
                        onViewAll: onViewAll,
                        onOpenRow: onOpenRow
                    )
                }
            } else {
                OperatingV12PulseScreen(
                    model: model,
                    theme: theme,
                    onCapture: onCapture,
                    onViewAll: onViewAll,
                    onOpenRow: onOpenRow
                )
            }
        case .moments:
            OperatingV12MomentsScreen(
                model: model,
                theme: theme,
                onCapture: onCapture,
                onViewAll: onViewAll,
                onOpenRow: onOpenRow
            )
        case .life:
            if isManufacturing {
                VStack(alignment: .leading, spacing: 16) {
                    ManufacturingBoardStrip(model: model, onViewAll: onViewAll)
                    OperatingV12LifeScreen(
                        model: model,
                        theme: theme,
                        onCapture: onCapture,
                        onViewAll: onViewAll,
                        onOpenRow: onOpenRow
                    )
                }
            } else {
                OperatingV12LifeScreen(
                    model: model,
                    theme: theme,
                    onCapture: onCapture,
                    onViewAll: onViewAll,
                    onOpenRow: onOpenRow
                )
            }
        case .memory:
            OperatingV12MemoryScreen(
                model: model,
                theme: theme,
                onCapture: onCapture,
                onStory: { storyConfigOpen = true },
                onViewAll: onViewAll,
                onOpenRow: onOpenRow
            )
        case .quickAdd:
            EmptyView()
        }
    }

    @ViewBuilder
    private func sourceSection(_ sources: WidgetSourcesPayload) -> some View {
        let cov = WidgetCoveragePresentation.fromServer(sources.coverage)
        let totalPart: String = {
            guard cov.showValue, let total = sources.reconciledTotal else { return "" }
            return " · server total \(total)"
        }()
        let header = "\(cov.label)\(totalPart) · \(sources.formula)"
        infoCard(label: "Sources · \(sources.widgetId)", body: header)
        ForEach(sources.sources, id: \.sourceEventId) { row in
            infoCard(
                label: row.eventType.replacingOccurrences(of: "_", with: " "),
                body: [row.title, row.amount, row.occurredAt].compactMap { $0 }.joined(separator: " · ")
            )
        }
        if sources.sources.isEmpty {
            infoCard(label: "Sources", body: "No eligible source records for this widget.")
        }
        Button("Close sources") {
            drillWidgetId = nil
            self.sources = nil
        }
        .foregroundStyle(palette.accent)
    }

    private func widgetTitle(_ w: OperatingWidgetPayload, clientCampaign: Bool) -> String {
        let server = w.title ?? ""
        if clientCampaign {
            return ClientMarketingHub.displayTitle(widgetId: w.widgetId, serverTitle: server)
        }
        if OwnMarketingHub.isOwn(typeCode) {
            return OwnMarketingHub.displayTitle(widgetId: w.widgetId, serverTitle: server)
        }
        if DistributionDealershipHub.isDistribution(typeCode) {
            return DistributionDealershipHub.displayTitle(widgetId: w.widgetId, serverTitle: server)
        }
        return server.isEmpty ? w.widgetId : server
    }

    @ViewBuilder
    private var boardFallback: some View {
        if tab == .pulse {
            if isOwn {
                OwnMarketingPulseGroups(
                    groups: projection?.pulseMetrics ?? [],
                    palette: palette,
                    onViewAllAttention: onViewAllAttention,
                    onViewAllWidget: { clientViewAll = ClientViewAllRequest(widgetId: $0) },
                    projection: projection,
                    onEditActivity: { id in
                        if let row = projection?.activity?.first(where: { $0.id == id })
                            ?? projection?.openActivities?.first(where: { $0.id == id }) {
                            handleActivityEdit(row)
                        }
                    }
                )
            } else if isClient {
                ClientMarketingPulseGroups(
                    groups: projection?.pulseMetrics ?? [],
                    palette: palette,
                    onViewAllAttention: onViewAllAttention,
                    onViewAllWidget: { clientViewAll = ClientViewAllRequest(widgetId: $0) },
                    projection: projection,
                    onEditActivity: { id in
                        if let row = projection?.activity?.first(where: { $0.id == id })
                            ?? projection?.openActivities?.first(where: { $0.id == id }) {
                            handleActivityEdit(row)
                        }
                    }
                )
            } else if isDistribution {
                ForEach(projection?.pulseMetrics ?? []) { group in
                    pulseGroupCard(group, distribution: true)
                }
            } else {
                let groups = projection?.pulseMetrics ?? []
                if !groups.isEmpty {
                    ForEach(groups) { group in
                        pulseGroupCard(group)
                    }
                } else {
                    legacyPulseFallback
                }
            }
        } else if isOwn {
            let sections: [OperatingBoardSectionPayload] = {
                switch tab {
                case .moments: return projection?.boards?.moments ?? []
                case .life: return projection?.boards?.life ?? []
                case .memory: return projection?.boards?.memory ?? []
                default: return []
                }
            }()
            OwnMarketingBoardSections(
                sections: sections,
                heading: OwnMarketingHub.tabHeading(tab),
                palette: palette,
                onViewAllWidget: { clientViewAll = ClientViewAllRequest(widgetId: $0) }
            )
        } else if isClient {
            let sections: [OperatingBoardSectionPayload] = {
                switch tab {
                case .moments: return projection?.boards?.moments ?? []
                case .life: return projection?.boards?.life ?? []
                case .memory: return projection?.boards?.memory ?? []
                default: return []
                }
            }()
            ClientMarketingBoardSections(
                sections: sections,
                heading: ClientMarketingHub.tabHeading(tab),
                palette: palette,
                tab: tab,
                projection: projection,
                onViewAllWidget: { clientViewAll = ClientViewAllRequest(widgetId: $0) }
            )
        } else {
            let sections: [OperatingBoardSectionPayload] = {
                switch tab {
                case .moments: return projection?.boards?.moments ?? []
                case .life: return projection?.boards?.life ?? []
                case .memory: return projection?.boards?.memory ?? []
                default: return []
                }
            }()
            Text(boardHeading)
                .font(.system(size: 15, weight: .medium))
                .foregroundStyle(palette.text)
            if sections.isEmpty {
                infoCard(label: "This moment", body: "Nothing recorded yet.")
            }
            ForEach(sections) { section in
                sectionCard(section)
            }
        }
    }

    @ViewBuilder
    private var legacyPulseFallback: some View {
        if projection?.financeVisible == true {
            // Callers: legacyPulseFallback. OperatingMoney/Target fields are non-optional String.
            // User: fix "Left side of nil coalescing operator '??' has non-optional type 'String'"
            if let budget = projection?.budget {
                let body = budget.configured == true
                    ? "\(budget.remaining) left of \(budget.amount) \(projection?.currency ?? "")"
                    : "Not recorded"
                infoCard(label: "Budget", body: body)
            }
            if let target = projection?.target {
                let body = target.configured == true
                    ? "\(target.progress) of \(target.value) (\(target.metric))"
                    : "Not recorded"
                infoCard(label: "Target", body: body)
            }
        } else {
            infoCard(label: "Your view", body: "Finance totals stay with Finance, Approver, and Owner.")
        }
        let attention = projection?.attention ?? []
        if attention.isEmpty {
            infoCard(label: "Needs Attention", body: "Nothing is waiting.")
        } else {
            ForEach(attention) { item in
                attentionRow(title: item.title, badge: item.kind)
            }
        }
    }

    private var boardHeading: String {
        if ClientMarketingHub.isClient(momentTypeCode ?? projection?.subtype) {
            return ClientMarketingHub.tabHeading(tab)
        }
        switch tab {
        case .life: return "How this moment connects"
        case .memory: return "What stays"
        default:
            switch projection?.familyCode {
            case "TRADING_DISTRIBUTION": return "Sales, purchases, and movement"
            case "MARKETING_CAMPAIGNS": return "Spend, results, and delivery"
            case "MANUFACTURING_PRODUCTION": return "Production, orders, and delivery"
            default: return "Sales, stock, and service"
            }
        }
    }

    @ViewBuilder
    private func pulseGroupCard(_ group: OperatingPulseMetricGroupPayload, distribution: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text(pulseGroupTitle(group.code))
                    .font(.system(size: 16, weight: .bold))
                    .foregroundStyle(palette.text)
                Spacer()
                if distribution && group.code.uppercased() == "ATTENTION" {
                    Button("View all ›", action: onViewAllAttention)
                        .font(.system(size: 12))
                        .foregroundStyle(palette.accent)
                }
            }
            metricTiles(group.metrics ?? [])
            if let why = group.why, !why.isEmpty {
                Text(why)
                    .font(.system(size: 12))
                    .italic(distribution)
                    .foregroundStyle(palette.muted)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.card)
        .overlay(
            RoundedRectangle(cornerRadius: 20).stroke(palette.border, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 20))
    }

    @ViewBuilder
    private func sectionCard(_ section: OperatingBoardSectionPayload) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(section.title)
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(palette.text)
            Text(section.detail.isEmpty ? "Nothing recorded yet." : section.detail)
                .font(.system(size: 12))
                .foregroundStyle(palette.muted)
            if let metrics = section.metrics, !metrics.isEmpty {
                metricTiles(metrics)
            }
            ForEach(section.rows ?? []) { row in
                let amount = row.amount.map { " · \($0)" } ?? ""
                attentionRow(
                    title: row.title + amount,
                    badge: row.badge ?? row.eventType.replacingOccurrences(of: "_", with: " ")
                )
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.card)
        .overlay(
            RoundedRectangle(cornerRadius: 20).stroke(palette.border, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 20))
    }

    @ViewBuilder
    private func metricTiles(_ metrics: [OperatingBoardMetricPayload]) -> some View {
        // Callers: metricTiles. Renamed — PersonalMoneyQuickAddSheets already defines FlowLayout.
        // User: fix "Invalid redeclaration of 'FlowLayout'"
        OperatingHubFlowLayout(spacing: 8) {
            ForEach(metrics) { m in
                VStack(alignment: .leading, spacing: 2) {
                    Text(m.label.isEmpty ? m.key : m.label)
                        .font(.system(size: 11))
                        .foregroundStyle(palette.muted)
                    Text(
                        isDistribution
                            ? DistributionDealershipHub.formatMetricValue(m.value)
                            : (m.value.isEmpty ? "Not recorded" : m.value)
                    )
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(palette.text)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .background(palette.bg)
                .overlay(
                    RoundedRectangle(cornerRadius: 12).stroke(palette.border.opacity(0.6), lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }
        }
    }

    private func attentionRow(title: String, badge: String) -> some View {
        HStack {
            Rectangle()
                .fill(palette.accent)
                .frame(width: 3)
            Text(title)
                .font(.system(size: 13))
                .foregroundStyle(palette.text)
            Spacer()
            Text(badge)
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(palette.accent)
        }
        .padding(.vertical, 10)
        .padding(.trailing, 10)
        .background(palette.bg)
        .clipShape(RoundedRectangle(cornerRadius: 12))
        .overlay(
            RoundedRectangle(cornerRadius: 12).stroke(palette.border, lineWidth: 1)
        )
    }

    @ViewBuilder
    private func widgetBlocks(for screen: String) -> some View {
        let subtype = (momentTypeCode ?? projection?.subtype)?.uppercased()
        let filtered = (widgets?.widgets ?? []).filter {
            ($0.screen ?? "").caseInsensitiveCompare(screen) == .orderedSame
        }
        let sorted: [OperatingWidgetPayload] = {
            if ClientMarketingHub.isClient(subtype) {
                return ClientMarketingHub.sortWidgets(screen: screen, widgets: filtered)
            }
            if OwnMarketingHub.isOwn(subtype) {
                return OwnMarketingHub.sortWidgets(screen: screen, widgets: filtered)
            }
            if DistributionDealershipHub.isDistribution(subtype) {
                return DistributionDealershipHub.sortWidgets(screen: screen, widgets: filtered)
            }
            return filtered
        }()
        // Prefer rich Pulse / board tiles when they already cover a widget code.
        let list = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            sorted,
            typeCode: subtype,
            pulseGroups: tab == .pulse ? (projection?.pulseMetrics ?? []) : [],
            boardSections: {
                switch tab {
                case .moments: return projection?.boards?.moments ?? []
                case .life: return projection?.boards?.life ?? []
                case .memory: return projection?.boards?.memory ?? []
                default: return []
                }
            }()
        )
        if !list.isEmpty {
            if OwnMarketingHub.isOwn(subtype) {
                OwnMarketingWidgetCards(
                    widgets: list,
                    financeVisible: widgets?.financeVisible == true,
                    palette: palette,
                    onOpenSources: { id in Task { await openSources(id) } },
                    onViewAll: onViewAllAttention,
                    onViewAllWidget: { clientViewAll = ClientViewAllRequest(widgetId: $0) }
                )
            } else if ClientMarketingHub.isClient(subtype) {
                ClientMarketingWidgetCards(
                    widgets: list,
                    financeVisible: widgets?.financeVisible == true,
                    palette: palette,
                    onOpenSources: { id in Task { await openSources(id) } },
                    onViewAll: onViewAllAttention,
                    onViewAllWidget: { clientViewAll = ClientViewAllRequest(widgetId: $0) }
                )
            } else {
                Text("Widgets")
                    .font(.system(size: 15, weight: .medium))
                    .foregroundStyle(palette.text)
                ForEach(list, id: \.widgetId) { w in
                    let cov = WidgetCoveragePresentation.fromServer(w.coverage)
                    let financeVisible = widgets?.financeVisible == true
                    Button {
                        Task { await openSources(w.widgetId) }
                    } label: {
                        VStack(alignment: .leading, spacing: 4) {
                            HStack {
                                Text(widgetTitle(w, clientCampaign: ClientMarketingHub.isClient(subtype)))
                                    .font(.system(size: 11))
                                    .foregroundStyle(palette.muted)
                                Spacer()
                                Text(cov.label).font(.system(size: 11)).foregroundStyle(palette.accent)
                            }
                            Text(
                                (!financeVisible && (w.financeOnly == true))
                                    ? "Finance redacted for your role"
                                    : metricLine(w, cov: cov)
                            )
                            .font(.system(size: 14))
                            .foregroundStyle(palette.text)
                            if let why = w.why, !why.isEmpty {
                                Text(why).font(.system(size: 12)).foregroundStyle(palette.muted)
                            }
                        }
                        .padding(14)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.card)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                        .overlay(
                            RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 1)
                        )
                    }
                    .disabled(!(cov.showSources || !(w.sourceEventIds ?? []).isEmpty))
                }
            }
        }
    }

    private func metricLine(_ w: OperatingWidgetPayload, cov: WidgetCoveragePresentation) -> String {
        let parts = (w.metrics ?? []).map { m -> String in
            let mCov = WidgetCoveragePresentation.fromServer(m.coverage)
            let valueText: String
            if !mCov.showValue || m.valueString == nil {
                valueText = mCov.label
            } else {
                valueText = "\(m.valueString!)\(m.unit.map { " \($0)" } ?? "")"
            }
            return "\(m.label ?? m.key ?? "metric"): \(valueText)"
        }
        return parts.isEmpty ? cov.label : parts.joined(separator: " · ")
    }

    @ViewBuilder
    private var quickAddForm: some View {
        let adds = projection?.quickAdds ?? []
        if isClient {
            ClientMarketingQuickAddHub(
                projection: projection,
                palette: palette,
                onOpenCapture: { code in
                    captureCode = code.uppercased()
                    onQuickAddCode(code.uppercased())
                },
                onOpenMasters: { tab in
                    mastersTab = tab
                },
                onChromeOnly: { code in
                    confirm = chromeOnlyMessage(for: code)
                },
                onOpenUtility: { code in
                    captureCode = code.uppercased()
                },
                momentTitle: momentTitle
            )
        } else if isOwn {
            OwnMarketingQuickAddHub(
                projection: projection,
                palette: palette,
                onOpenCapture: { code in
                    if MarketingVariantRules.isClientOnly(code) {
                        confirm = MarketingVariantRules.ownClientOnlyMessage
                        return
                    }
                    captureCode = code.uppercased()
                    onQuickAddCode(code.uppercased())
                },
                onOpenMasters: { tab in
                    mastersTab = tab
                },
                onChromeOnly: { code in
                    // Own Hold / Transfer are real sheets now (MKT-OWN-QA-HOLD / -TRANSFER).
                    routeOwn(code)
                }
            )
        } else if usesOperatingV12Hub, let projection {
            OperatingV12HubScreen(
                model: projection,
                theme: OperatingV12Theme.forSubtype(typeCode, tab: .quickAdd),
                onCapture: { code in
                    let hint = code.uppercased()
                    // Restaurant utilities are real writes. Ignore leftover Trading Hold/Transfer/Reprint chrome.
                    if isRestaurantFood && (hint == "HOLD" || hint == "TRANSFER" || hint == "REPRINT") {
                        return
                    }
                    captureCode = hint
                },
                onOpenMasters: { tab in
                    mastersTab = tab
                }
            )
        } else {
            Text("Quick Adds")
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(palette.text)
            Text("Post a real capture — empty tiles stay honest until you add.")
                .font(.system(size: 12))
                .foregroundStyle(palette.muted)
            if adds.isEmpty {
                Text("Your role cannot add to this moment.")
                    .font(.system(size: 13))
                    .foregroundStyle(palette.muted)
            }
            // Callers: quick-add chips. Avoid clash with PersonalMoneyQuickAddSheets.FlowLayout.
            // User: "Invalid redeclaration of 'FlowLayout'"
            OperatingHubFlowLayout(spacing: 10) {
                ForEach(adds) { add in
                    let on = add.code == selectedQuickAdd
                    Button {
                        selectedQuickAdd = add.code
                    } label: {
                        Text(add.label)
                            .font(.system(size: 12, weight: .bold))
                            .foregroundStyle(on ? palette.accent : palette.text)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 14)
                            .background(on ? palette.accent.opacity(0.18) : palette.card)
                            .overlay(
                                RoundedRectangle(cornerRadius: 16)
                                    .stroke(on ? palette.accent : palette.border, lineWidth: 1)
                            )
                            .clipShape(RoundedRectangle(cornerRadius: 16))
                    }
                }
            }
            TextField("Title", text: $titleText)
                .textFieldStyle(.plain)
                .padding(12)
                .background(palette.card)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(palette.text)
            if adds.first(where: { $0.code == selectedQuickAdd })?.needsAmount == true {
                TextField("Amount", text: $amountText)
                    .textFieldStyle(.plain)
                    .padding(12)
                    .background(palette.card)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                    .foregroundStyle(palette.text)
            }
            Button("Add") {
                Task { await submitQuickAdd() }
            }
            .disabled(submittingQuickAdd || selectedQuickAdd.isEmpty || titleText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            .font(.system(size: 15, weight: .semibold))
            .foregroundStyle(palette.onAccent)
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
            .background(palette.accent)
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
    }

    private func chromeOnlyMessage(for code: String) -> String {
        switch code.uppercased() {
        case "HOLD": return "Hold is not available on this moment."
        case "TRANSFER": return "Transfer is not available on this moment."
        case "REPRINT": return "Reprint is chrome-only — no write API yet"
        case "KOT_REPRINT": return "KOT Reprint is chrome-only — same ticket id; no printer/PDF API yet"
        default: return "\(code) is unavailable on this moment"
        }
    }

    private func infoCard(label: String, body: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11)).foregroundStyle(palette.muted)
            Text(body).font(.system(size: 14)).foregroundStyle(palette.text)
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.card)
        .overlay(
            RoundedRectangle(cornerRadius: 16).stroke(palette.border, lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }

    private func familyKicker(_ family: String?) -> String {
        switch family {
        case "TRADING_DISTRIBUTION": return "TRADING & DISTRIBUTION"
        case "MARKETING_CAMPAIGNS": return "MARKETING & CAMPAIGNS"
        case "MANUFACTURING_PRODUCTION": return "MANUFACTURING & PRODUCTION"
        default: return "RETAIL & CONSUMER"
        }
    }

    private func reload() async {
        loading = projection == nil
        do {
            let op = try await APIClient.shared.getOperatingMoment(momentId: momentId)
            projection = op
            if let pending = BusinessMomentFamilyConfig.consumePendingQuickAdd(momentId: momentId) {
                if isTradingWholesale || isDistribution {
                    captureCode = pending
                } else if isOwn {
                    routeOwn(pending)
                } else if tab == .quickAdd {
                    selectedQuickAdd = pending
                }
            } else if selectedQuickAdd.isEmpty, tab == .quickAdd, !(isTradingWholesale || isDistribution) {
                selectedQuickAdd = op.quickAdds?.first?.code ?? ""
            }
            error = nil
        } catch {
            if projection == nil {
                self.error = error.localizedDescription
            }
        }
        do {
            widgets = try await APIClient.shared.getBusinessMomentWidgets(momentId: momentId)
        } catch {
            // Hub still paints boards from operating projection.
        }
        if let id = drillWidgetId {
            sources = try? await APIClient.shared.getBusinessMomentWidgetSources(
                momentId: momentId,
                widgetId: id
            )
        }
        loading = false
    }

    private func openSources(_ widgetId: String) async {
        drillWidgetId = widgetId
        sources = try? await APIClient.shared.getBusinessMomentWidgetSources(
            momentId: momentId,
            widgetId: widgetId
        )
    }

    private func submitQuickAdd() async {
        guard !submittingQuickAdd else { return }
        submittingQuickAdd = true
        defer { submittingQuickAdd = false }
        let title = titleText.trimmingCharacters(in: .whitespacesAndNewlines)
        let amount = amountText.trimmingCharacters(in: .whitespacesAndNewlines)
        do {
            _ = try await APIClient.shared.recordOperatingEvent(
                momentId: momentId,
                eventType: selectedQuickAdd,
                title: title,
                amount: amount.isEmpty ? nil : amount
            )
            confirm = "Saved \(title)"
            titleText = ""
            amountText = ""
            tick += 1
        } catch {
            self.error = error.localizedDescription
        }
    }

}

/// Simple wrapping layout for metric tiles / quick-add chips.
/// Callers: metricTiles / quick-add chips in this file only.
/// Named uniquely — `FlowLayout` already exists in PersonalMoneyQuickAddSheets.
/// User: "Invalid redeclaration of 'FlowLayout'"
private struct OperatingHubFlowLayout: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let maxWidth = proposal.width ?? .infinity
        var x: CGFloat = 0
        var y: CGFloat = 0
        var rowHeight: CGFloat = 0
        var height: CGFloat = 0
        for sub in subviews {
            let size = sub.sizeThatFits(.unspecified)
            if x + size.width > maxWidth, x > 0 {
                x = 0
                y += rowHeight + spacing
                rowHeight = 0
            }
            rowHeight = max(rowHeight, size.height)
            x += size.width + spacing
            height = y + rowHeight
        }
        return CGSize(width: maxWidth.isFinite ? maxWidth : x, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX
        var y = bounds.minY
        var rowHeight: CGFloat = 0
        for sub in subviews {
            let size = sub.sizeThatFits(.unspecified)
            if x + size.width > bounds.maxX, x > bounds.minX {
                x = bounds.minX
                y += rowHeight + spacing
                rowHeight = 0
            }
            sub.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
            rowHeight = max(rowHeight, size.height)
            x += size.width + spacing
        }
    }
}
