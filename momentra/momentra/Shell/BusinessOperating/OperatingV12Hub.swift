import SwiftUI

/// `TRD-HUB-v11` / `DST-HUB-v11` / `MFG-HUB-v3` / `MTO-HUB` — mirrors Android `OperatingV12HubScreen`.
struct OperatingV12HubScreen: View {
    let model: OperatingProjectionPayload
    let theme: OperatingV12Theme
    var onCapture: (String) -> Void
    var onOpenMasters: (String) -> Void = { _ in }

    @State private var query = ""

    /// Hub palette derived from theme for rendering chips and cards.
    private var palette: HubPalette {
        HubPalette(
            bg: theme.canvas,
            card: theme.surface,
            border: theme.accent.opacity(0.28),
            muted: Color(hex: "#94A3B8"),
            text: OperatingV12.title,
            accent: theme.accent,
            onAccent: OperatingV12.title
        )
    }

    private struct Tile: Identifiable {
        let id: String
        let title: String
        let subtitle: String
        let iconAsset: String
        let master: String?
        let requires: [String]

        init(
            id: String,
            title: String,
            subtitle: String,
            iconAsset: String? = nil,
            master: String? = nil,
            requires: [String] = []
        ) {
            self.id = id
            self.title = title
            self.subtitle = subtitle
            self.iconAsset = iconAsset ?? TradingChromeIcons.hubAsset(id)
            self.master = master
            self.requires = requires.map { $0.uppercased() }
        }
    }

    private var allowed: Set<String> {
        Set((model.quickAdds ?? []).map { $0.code.uppercased() })
    }

    private var isDistribution: Bool { theme.verticalKey == "distribution" }
    private var isPlant: Bool { theme.verticalKey == "manufacturing" }
    private var isMto: Bool { theme.verticalKey == "madeToOrder" }
    private var isSvc: Bool { theme.verticalKey == "consumerService" }
    private var isRtl: Bool { theme.verticalKey == "retailStore" }
    private var isRst: Bool { theme.verticalKey == "restaurantFood" }

    private var projectionGroups: [OperatingQuickAddHubGroupPayload] {
        model.quickAddHub?.groups ?? []
    }

    private var useProjectionPlant: Bool {
        isPlant && !projectionGroups.isEmpty
    }

    private var useProjectionMto: Bool {
        isMto && !projectionGroups.isEmpty
    }

    private var useProjectionSvc: Bool {
        isSvc && !projectionGroups.isEmpty
    }

    private var useProjectionRtl: Bool {
        isRtl && !projectionGroups.isEmpty
    }

    private var useProjectionRst: Bool {
        isRst && !projectionGroups.isEmpty
    }

    private var core: [Tile] {
        if useProjectionRst { return tilesFromGroup("CORE") }
        if useProjectionRtl { return tilesFromGroup("CORE") }
        if useProjectionSvc { return tilesFromGroup("CORE") }
        if useProjectionMto { return tilesFromGroup("CORE") }
        if useProjectionPlant { return tilesFromGroup("CORE") }
        if isRst { return rstCoreFallback }
        if isRtl { return rtlCoreFallback }
        if isSvc { return svcCoreFallback }
        if isMto { return mtoCoreFallback }
        if isPlant { return plantCoreFallback }
        if isDistribution {
            return [
                Tile(id: "SALE", title: "Sale", subtitle: "Invoice · dealer · GST", requires: ["SALE"]),
                Tile(id: "PURCHASE", title: "Purchase", subtitle: "Principal · GRN", requires: ["PURCHASE"]),
                Tile(id: "COLLECTION", title: "Collection", subtitle: "Allocate open AR", requires: ["COLLECTION"]),
                Tile(id: "PAYMENT", title: "Payment", subtitle: "Settle open AP", requires: ["PAYMENT"]),
                Tile(id: "SPEND", title: "Expense", subtitle: "Route · van · depot", requires: ["SPEND"]),
                Tile(id: "STOCK", title: "Stock", subtitle: "Adjust · count · batch", requires: ["STOCK"]),
                Tile(id: "ORDER", title: "Order", subtitle: "SO · PO commitment", requires: ["ORDER", "CUSTOMER_ORDER"]),
                Tile(id: "SHIPMENT", title: "Delivery", subtitle: "Dispatch · POD", requires: ["SHIPMENT", "DELIVERY"]),
                Tile(id: "BUDGET", title: "Budget", subtitle: "Versioned revise", requires: ["BUDGET"]),
                Tile(id: "RETURN", title: "Return", subtitle: "Credit · goods explicit", requires: ["RETURN"]),
                Tile(id: "APPROVAL", title: "Approval", subtitle: "Decide · reimburse", requires: ["UPDATE", "ISSUE", "PAYMENT"]),
            ]
        }
        return [
            Tile(id: "SALE", title: "Sale", subtitle: "TRD-QA-01 · amount · buyer", requires: ["SALE"]),
            Tile(id: "PURCHASE", title: "Purchase", subtitle: "TRD-QA-02 · supplier · goods", requires: ["PURCHASE"]),
            Tile(id: "COLLECTION", title: "Collection", subtitle: "TRD-QA-03 · allocate AR", requires: ["COLLECTION"]),
            Tile(id: "PAYMENT", title: "Payment", subtitle: "TRD-QA-04 · settle AP", requires: ["PAYMENT"]),
            Tile(id: "SPEND", title: "Expense", subtitle: "TRD-QA-05 · paid / later", requires: ["SPEND"]),
            Tile(id: "STOCK", title: "Stock", subtitle: "TRD-QA-06 · set · add · reduce", requires: ["STOCK"]),
            Tile(id: "RETURN", title: "Return", subtitle: "TRD-QA-07 · credit note", requires: ["RETURN"]),
            Tile(id: "BUDGET", title: "Budget", subtitle: "TRD-QA-08 · versioned revise", requires: ["BUDGET"]),
            Tile(id: "ORDER", title: "Order", subtitle: "TRD-QA-11 · commitment only", requires: ["ORDER", "CUSTOMER_ORDER"]),
            Tile(id: "SHIPMENT", title: "Delivery", subtitle: "TRD-QA-12 · goods move", requires: ["SHIPMENT", "DELIVERY"]),
        ]
    }

    private var support: [Tile] {
        if useProjectionRst { return tilesFromGroup("SUPPORT", masterMap: rstMasterMap) }
        if useProjectionRtl { return tilesFromGroup("SUPPORT", masterMap: rtlMasterMap) }
        if useProjectionSvc { return tilesFromGroup("SUPPORT", masterMap: svcMasterMap) }
        if useProjectionMto { return tilesFromGroup("SUPPORT", masterMap: plantMasterMap) }
        if useProjectionPlant { return tilesFromGroup("SUPPORT", masterMap: plantMasterMap) }
        if isRst { return rstSupportFallback }
        if isRtl { return rtlSupportFallback }
        if isSvc { return svcSupportFallback }
        if isMto { return mtoSupportFallback }
        if isPlant { return plantSupportFallback }
        if isDistribution {
            return [
                Tile(id: "PRINCIPALS", title: "Principals & dealers", subtitle: "Suppliers · retailers", master: "Principals"),
                Tile(id: "CATALOGUE", title: "Catalogue & SKU", subtitle: "SKU · batch · price", master: "Catalogue"),
                Tile(id: "LOCATIONS", title: "Warehouses & routes", subtitle: "Depots · beats", master: "Locations"),
                Tile(id: "INVITE", title: "Invite & QR", subtitle: "Join · people · roles", master: "Invite"),
                Tile(id: "UPDATE", title: "Update / Issue", subtitle: "Update · blocker · risk", requires: ["UPDATE", "ISSUE"]),
            ]
        }
        return [
            Tile(id: "PRINCIPALS", title: "Suppliers & buyers", subtitle: "Suppliers · retailers", master: "Principals"),
            Tile(id: "CATALOGUE", title: "Catalogue & SKU", subtitle: "SKU · batch · price", master: "Catalogue"),
            Tile(id: "LOCATIONS", title: "Godowns & branches", subtitle: "Depots · beats", master: "Locations"),
            Tile(id: "INVITE", title: "Invite & QR", subtitle: "Join · people · roles", master: "Invite"),
            Tile(id: "UPDATE", title: "Update / Issue", subtitle: "TRD-QA-09 · ops signal", requires: ["UPDATE", "ISSUE"]),
            Tile(id: "APPROVAL", title: "Approval", subtitle: "TRD-QA-10 · decide · reimburse", requires: ["UPDATE", "ISSUE", "PAYMENT"]),
        ]
    }

    private var journey: [Tile] {
        if useProjectionMto { return tilesFromGroup("JOURNEY") }
        if isMto { return mtoJourneyFallback }
        return []
    }

    private var fulfilment: [Tile] {
        if useProjectionMto { return tilesFromGroup("FULFILMENT") }
        if useProjectionPlant { return tilesFromGroup("FULFILMENT") }
        if isMto { return mtoFulfilmentFallback }
        if isPlant { return plantFulfilmentFallback }
        return []
    }

    private var utilities: [Tile] {
        if useProjectionRst {
            let allowed: Set<String> = ["KOT_SEND", "KOT_FIRE", "KOT_REPRINT", "PURCHASE_ORDER"]
            let tiles = tilesFromGroup("UTILITIES").filter { allowed.contains($0.id.uppercased()) }
            return tiles.isEmpty ? rstUtilitiesFallback : tiles
        }
        if useProjectionRtl { return tilesFromGroup("UTILITIES") }
        if useProjectionSvc { return tilesFromGroup("UTILITIES") }
        if useProjectionMto { return tilesFromGroup("UTILITIES") }
        if useProjectionPlant { return tilesFromGroup("UTILITIES") }
        if isRst { return rstUtilitiesFallback }
        if isRtl { return rtlUtilitiesFallback }
        if isSvc { return svcUtilitiesFallback }
        if isMto { return mtoUtilitiesFallback }
        if isPlant { return plantUtilitiesFallback }
        if isDistribution {
            return [
                Tile(id: "HOLD", title: "Hold", subtitle: "Park order · DO", requires: ["ORDER", "CUSTOMER_ORDER"]),
                Tile(id: "TRANSFER", title: "Transfer", subtitle: "Depots · vans", requires: ["STOCK"]),
                Tile(id: "REPRINT", title: "Reprint", subtitle: "Invoice · challan", requires: ["SALE"]),
            ]
        }
        return [
            Tile(id: "HOLD", title: "Hold", subtitle: "Freeze open order or DO", requires: ["ORDER", "CUSTOMER_ORDER"]),
            Tile(id: "TRANSFER", title: "Transfer", subtitle: "Move stock between locations", requires: ["STOCK"]),
            Tile(id: "REPRINT", title: "Reprint", subtitle: "Invoice · duplicate copy", requires: ["SALE"]),
        ]
    }

    private var plantMasterMap: [String: String] {
        [
            "VENDORS_BUYERS": "Principals",
            "PRODUCTS_BOM": "Catalogue",
            "LINES_STORES": "Locations",
            "INVITE_QR": "Invite",
        ]
    }

    private var svcMasterMap: [String: String] {
        [
            "CLIENTS": "Principals",
            "SERVICES_RATE_CARD": "Catalogue",
            "ROOMS_STAFF": "Locations",
            "INVITE_QR": "Invite",
        ]
    }

    private var rtlMasterMap: [String: String] {
        [
            "SUPPLIERS": "Principals",
            "CATALOGUE": "Catalogue",
            "LOCATIONS": "Locations",
            "INVITE_QR": "Invite",
        ]
    }

    private var rstMasterMap: [String: String] {
        [
            "VENDORS": "Principals",
            "MENU": "Catalogue",
            "STATIONS": "Locations",
            "INVITE_QR": "Invite",
        ]
    }

    private var plantCoreFallback: [Tile] {
        [
            Tile(id: "SALE", title: "Sale", subtitle: "Invoice · customer · GST", requires: ["SALE"]),
            Tile(id: "PURCHASE", title: "Purchase", subtitle: "Materials · supplier", requires: ["PURCHASE"]),
            Tile(id: "COLLECTION", title: "Collection", subtitle: "Allocate open AR", requires: ["COLLECTION"]),
            Tile(id: "PAYMENT", title: "Payment", subtitle: "Settle open AP", requires: ["PAYMENT"]),
            Tile(id: "SPEND", title: "Expense", subtitle: "Running cost · job", requires: ["SPEND"]),
            Tile(id: "STOCK", title: "Stock", subtitle: "Adjust · count · custody", requires: ["STOCK"]),
            Tile(id: "ORDER", title: "Order", subtitle: "SO · PO · work order", requires: ["ORDER", "CUSTOMER_ORDER"]),
            Tile(id: "PRODUCTION", title: "Production", subtitle: "Batch · accept / reject", requires: ["PRODUCTION"]),
            Tile(id: "BUDGET", title: "Budget", subtitle: "Versioned revise", requires: ["BUDGET"]),
        ]
    }

    private var plantSupportFallback: [Tile] {
        [
            Tile(id: "VENDORS_BUYERS", title: "Vendors & buyers", subtitle: "Suppliers · buyers", master: "Principals"),
            Tile(id: "PRODUCTS_BOM", title: "Products & BOM", subtitle: "Parts · WIP · FG", master: "Catalogue"),
            Tile(id: "LINES_STORES", title: "Lines & stores", subtitle: "Stations · floors", master: "Locations"),
            Tile(id: "INVITE_QR", title: "Invite & QR", subtitle: "Join · people · roles", master: "Invite"),
            Tile(id: "ISSUE", title: "Issue", subtitle: "Update · blocker · risk", requires: ["UPDATE", "ISSUE"]),
        ]
    }

    private var plantFulfilmentFallback: [Tile] {
        [
            Tile(id: "RETURN", title: "Credit note", subtitle: "Credit note · restock", requires: ["RETURN"]),
            Tile(id: "DELIVERY", title: "Delivery", subtitle: "Receipt in · dispatch out", requires: ["DELIVERY", "SHIPMENT"]),
            Tile(id: "APPROVAL", title: "Governed", subtitle: "Governed decision", requires: ["APPROVAL", "UPDATE", "ISSUE"]),
            Tile(id: "REWORK", title: "Scrap · job", subtitle: "Scrap · job work", requires: ["STOCK"]),
        ]
    }

    private var plantUtilitiesFallback: [Tile] {
        [
            Tile(id: "HOLD", title: "Hold", subtitle: "Work order pause"),
            Tile(id: "TRANSFER", title: "Transfer", subtitle: "Stock · WIP move"),
            Tile(id: "REPRINT", title: "Reprint", subtitle: "Invoice · job card"),
        ]
    }

    private var mtoCoreFallback: [Tile] {
        [
            Tile(id: "SALE", title: "Sale", subtitle: "Against order · GST", requires: ["SALE"]),
            Tile(id: "PURCHASE", title: "Purchase", subtitle: "Materials · supplier", requires: ["PURCHASE"]),
            Tile(id: "COLLECTION", title: "Collection", subtitle: "Allocate open AR", requires: ["COLLECTION"]),
            Tile(id: "PAYMENT", title: "Payment", subtitle: "Settle open AP", requires: ["PAYMENT"]),
            Tile(id: "SPEND", title: "Expense", subtitle: "Running cost · job link", requires: ["SPEND"]),
            Tile(id: "STOCK", title: "Stock", subtitle: "Adjust · count · custody", requires: ["STOCK"]),
            Tile(id: "QUOTATION", title: "Quotation", subtitle: "Quote → accept → job", requires: ["CUSTOMER_ORDER", "ORDER"]),
            Tile(id: "PRODUCTION", title: "Production", subtitle: "Against job · accept / reject", requires: ["PRODUCTION"]),
            Tile(id: "BUDGET", title: "Budget", subtitle: "Versioned revise", requires: ["BUDGET"]),
        ]
    }

    private var mtoSupportFallback: [Tile] {
        [
            Tile(id: "VENDORS_BUYERS", title: "Customers & suppliers", subtitle: "Customers · suppliers", master: "Principals"),
            Tile(id: "PRODUCTS_BOM", title: "Products & BOM", subtitle: "Parts · WIP · FG", master: "Catalogue"),
            Tile(id: "LINES_STORES", title: "Lines & stores", subtitle: "Stations · floors", master: "Locations"),
            Tile(id: "INVITE_QR", title: "Invite & QR", subtitle: "Join · people · roles", master: "Invite"),
            Tile(id: "ISSUE", title: "Issue", subtitle: "Update · blocker · risk", requires: ["UPDATE", "ISSUE"]),
        ]
    }

    private var mtoJourneyFallback: [Tile] {
        [
            Tile(id: "CONFIRM", title: "Accept order", subtitle: "Confirm quote · SO", requires: ["CUSTOMER_ORDER", "ORDER"]),
            Tile(id: "OPEN_JOB", title: "Open job", subtitle: "From confirmed order", requires: ["UPDATE", "PRODUCTION"]),
            Tile(id: "QUOTE_REVISE", title: "Quote revise", subtitle: "Version · expire", requires: ["CUSTOMER_ORDER", "ORDER"]),
            Tile(id: "JOB_STATUS", title: "Job status", subtitle: "Active · blocked · hold", requires: ["UPDATE", "ISSUE"]),
        ]
    }

    private var mtoFulfilmentFallback: [Tile] { plantFulfilmentFallback }

    private var mtoUtilitiesFallback: [Tile] {
        [
            Tile(id: "HOLD", title: "Hold", subtitle: "Job pause"),
            Tile(id: "TRANSFER", title: "Transfer", subtitle: "WIP · job move"),
            Tile(id: "REPRINT", title: "Reprint", subtitle: "Invoice · job card"),
        ]
    }

    private var svcCoreFallback: [Tile] {
        [
            Tile(id: "SERVICE", title: "Charge", subtitle: "Finalize / walk-in", requires: ["SERVICE"]),
            Tile(id: "PURCHASE", title: "Purchase", subtitle: "Supplies · receive", requires: ["PURCHASE"]),
            Tile(id: "COLLECTION", title: "Collection", subtitle: "Charge AR", requires: ["COLLECTION"]),
            Tile(id: "PAYMENT", title: "Payment", subtitle: "Settle AP", requires: ["PAYMENT"]),
            Tile(id: "SPEND", title: "Expense", subtitle: "Service running", requires: ["SPEND"]),
            Tile(id: "STOCK", title: "Stock", subtitle: "Supply count", requires: ["STOCK"]),
            Tile(id: "APPOINTMENT", title: "Booking", subtitle: "Appoint / walk-in", requires: ["APPOINTMENT"]),
            Tile(id: "STATUS", title: "Status", subtitle: "Start · complete", requires: ["UPDATE", "ISSUE"]),
            Tile(id: "BUDGET", title: "Budget", subtitle: "Versioned revise", requires: ["BUDGET"]),
            Tile(id: "ISSUE", title: "Issue", subtitle: "Update · approval", requires: ["ISSUE", "UPDATE", "APPROVAL"]),
        ]
    }

    private var svcSupportFallback: [Tile] {
        [
            Tile(id: "CLIENTS", title: "Clients", subtitle: "Guests · patients", master: "Principals"),
            Tile(id: "SERVICES_RATE_CARD", title: "Services", subtitle: "Offerings · packages", master: "Catalogue"),
            Tile(id: "ROOMS_STAFF", title: "Rooms", subtitle: "Rooms · chairs · staff", master: "Locations"),
            Tile(id: "INVITE_QR", title: "Invite & QR", subtitle: "Join · people · roles", master: "Invite"),
        ]
    }

    private var svcUtilitiesFallback: [Tile] {
        [
            Tile(id: "HOLD", title: "Hold", subtitle: "Pause a slot"),
            Tile(id: "TRANSFER", title: "Transfer", subtitle: "Staff · room"),
            Tile(id: "REPRINT", title: "Reprint", subtitle: "Invoice copy"),
        ]
    }

    private var rtlCoreFallback: [Tile] {
        [
            Tile(id: "SALE", title: "Sale", subtitle: "Quick or itemized", requires: ["SALE"]),
            Tile(id: "PURCHASE", title: "Purchase", subtitle: "Goods · receive", requires: ["PURCHASE"]),
            Tile(id: "COLLECTION", title: "Collection", subtitle: "Allocate open AR", requires: ["COLLECTION"]),
            Tile(id: "PAYMENT", title: "Payment", subtitle: "Settle open AP", requires: ["PAYMENT"]),
            Tile(id: "SPEND", title: "Expense", subtitle: "Store running", requires: ["SPEND"]),
            Tile(id: "STOCK", title: "Stock", subtitle: "Count · damage", requires: ["STOCK"]),
            Tile(id: "ORDER", title: "Order", subtitle: "Optional customer", requires: ["ORDER", "CUSTOMER_ORDER"]),
            Tile(id: "STATUS", title: "Status", subtitle: "Dispatch / fulfil", requires: ["UPDATE", "ISSUE"]),
            Tile(id: "BUDGET", title: "Budget", subtitle: "Versioned revise", requires: ["BUDGET"]),
            Tile(id: "ISSUE", title: "Issue", subtitle: "Update · approval", requires: ["ISSUE", "UPDATE", "APPROVAL"]),
        ]
    }

    private var rtlSupportFallback: [Tile] {
        [
            Tile(id: "SUPPLIERS", title: "Suppliers", subtitle: "Vendors", master: "Principals"),
            Tile(id: "CATALOGUE", title: "Catalogue", subtitle: "SKU · UOM", master: "Catalogue"),
            Tile(id: "LOCATIONS", title: "Locations", subtitle: "Stores · aisles", master: "Locations"),
            Tile(id: "INVITE_QR", title: "Invite & QR", subtitle: "Join · people · roles", master: "Invite"),
        ]
    }

    private var rtlUtilitiesFallback: [Tile] {
        [
            Tile(id: "HOLD", title: "Hold", subtitle: "Park a bill"),
            Tile(id: "TRANSFER", title: "Transfer", subtitle: "Move stock"),
            Tile(id: "REPRINT", title: "Reprint", subtitle: "Receipt copy"),
            Tile(id: "PURCHASE_ORDER", title: "Purchase Order", subtitle: "Supplier", requires: ["ORDER", "CUSTOMER_ORDER"]),
        ]
    }

    private var rstCoreFallback: [Tile] {
        [
            Tile(id: "SALE", title: "Sale", subtitle: "Bill / direct sale", requires: ["SALE"]),
            Tile(id: "PURCHASE", title: "Purchase", subtitle: "Ingredients", requires: ["PURCHASE"]),
            Tile(id: "COLLECTION", title: "Collection", subtitle: "AR · platform", requires: ["COLLECTION"]),
            Tile(id: "PAYMENT", title: "Payment", subtitle: "Settle AP", requires: ["PAYMENT"]),
            Tile(id: "SPEND", title: "Expense", subtitle: "Kitchen · platform", requires: ["SPEND"]),
            Tile(id: "STOCK", title: "Stock", subtitle: "Count · waste", requires: ["STOCK"]),
            Tile(id: "ORDER", title: "Order", subtitle: "Food / catering", requires: ["ORDER", "CUSTOMER_ORDER"]),
            Tile(id: "STATUS", title: "Status", subtitle: "Prep · fulfill", requires: ["UPDATE", "ISSUE"]),
            Tile(id: "BUDGET", title: "Budget", subtitle: "Versioned revise", requires: ["BUDGET"]),
            Tile(id: "ISSUE", title: "Issue", subtitle: "Update · approval", requires: ["ISSUE", "UPDATE", "APPROVAL"]),
        ]
    }

    private var rstSupportFallback: [Tile] {
        [
            Tile(id: "VENDORS", title: "Vendors", subtitle: "Suppliers", master: "Principals"),
            Tile(id: "MENU", title: "Menu", subtitle: "Items · modifiers", master: "Catalogue"),
            Tile(id: "STATIONS", title: "Stations", subtitle: "Prep · pass", master: "Locations"),
            Tile(id: "INVITE_QR", title: "Invite & QR", subtitle: "Join Moment", master: "Invite"),
        ]
    }

    private var rstUtilitiesFallback: [Tile] {
        [
            Tile(id: "KOT_SEND", title: "KOT Send", subtitle: "Kitchen ticket", requires: ["ORDER", "CUSTOMER_ORDER"]),
            Tile(id: "KOT_FIRE", title: "KOT Fire", subtitle: "Release held lines", requires: ["UPDATE", "ISSUE"]),
            Tile(id: "KOT_REPRINT", title: "KOT Reprint", subtitle: "Same ticket id"),
            Tile(id: "PURCHASE_ORDER", title: "Purchase Order", subtitle: "Supplier", requires: ["ORDER", "CUSTOMER_ORDER"]),
        ]
    }

    private func tilesFromGroup(_ id: String, masterMap: [String: String] = [:]) -> [Tile] {
        guard let group = projectionGroups.first(where: { $0.id.caseInsensitiveCompare(id) == .orderedSame }) else {
            return []
        }
        return (group.tiles ?? []).map { tile in
            let code = tile.code.uppercased()
            let mapped = tile.mapsTo?.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() ?? ""
            let writeCode = mapped.isEmpty ? code : mapped
            let master = masterMap[code]
            let iconId: String = {
                switch code {
                case "VENDORS_BUYERS", "CLIENTS_VENDORS", "VENDORS_CREATORS": return "PRINCIPALS"
                case "PRODUCTS_BOM", "SERVICES_RATE_CARD", "VENDOR_RATES": return "CATALOGUE"
                case "LINES_STORES", "CHANNELS_TEAMS": return "LOCATIONS"
                case "INVITE_QR": return "INVITE"
                case "ISSUE", "JOB_STATUS", "STATUS", "REWORK": return "UPDATE"
                case "CUSTOMER_ORDER", "QUOTATION", "CONFIRM", "QUOTE_REVISE", "APPOINTMENT": return "ORDER"
                case "OPEN_JOB": return "PRODUCTION"
                case "SERVICE", "CHARGE": return "SALE"
                case "CLIENTS", "SUPPLIERS", "VENDORS": return "PRINCIPALS"
                case "MENU": return "CATALOGUE"
                case "ROOMS_STAFF", "STATIONS": return "LOCATIONS"
                case "PURCHASE_ORDER", "KOT_SEND": return "ORDER"
                case "KOT_FIRE": return "UPDATE"
                case "KOT_REPRINT": return "REPRINT"
                default: return code
                }
            }()
            // Keep hub `code` as tile id so Journey modes reach capture, not only mapsTo.
            return Tile(
                id: code,
                title: tile.label,
                subtitle: (tile.subtitle?.isEmpty == false ? tile.subtitle ?? tile.label : tile.label),
                iconAsset: TradingChromeIcons.hubAsset(iconId),
                master: master,
                requires: {
                    if master != nil || tile.chromeOnly == true { return [] }
                    return Array(Set([writeCode, code]))
                }()
            )
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 24) {
            // Header card with search field (like Marketing hubs)
            VStack(alignment: .leading, spacing: 8) {
                Text("QUICK ADDS · v5")
                    .font(.system(size: 11, weight: .bold))
                    .foregroundStyle(theme.accent.opacity(0.8))
                Text("Quick Adds")
                    .font(.system(size: 22, weight: .bold))
                    .foregroundStyle(palette.text)
                Text(model.tagline?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "Plan, execute, measure.")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(palette.accent)
                let subtype = (model.subtype?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "").lowercased()
                let modeLabel = subtype == "made_to_order" ? "MTO" : (subtype == "standard_production" ? "Plant" : subtype.capitalized)
                let meta = [
                    model.partyName?.trimmingCharacters(in: .whitespacesAndNewlines),
                    model.title?.trimmingCharacters(in: .whitespacesAndNewlines),
                    modeLabel,
                    model.currency?.trimmingCharacters(in: .whitespacesAndNewlines)
                ].compactMap { $0 }.joined(separator: " · ")
                if !meta.isEmpty {
                    Text(meta)
                        .font(.system(size: 12))
                        .foregroundStyle(palette.muted)
                }
                // Search field
                HStack(spacing: 8) {
                    Image(systemName: "magnifyingglass")
                        .foregroundStyle(Color(hex: "#64748B"))
                    TextField("Search actions…", text: $query)
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(palette.text)
                        .textFieldStyle(.plain)
                }
                .padding(12)
                .background(palette.card)
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(palette.border, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }
            .padding(16)
            .background(palette.card)
            .overlay(RoundedRectangle(cornerRadius: 20).stroke(palette.border, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 20))

            // Empty state when no tiles after filtering
            if filtered(core).isEmpty && filtered(support).isEmpty && filtered(journey).isEmpty &&
                filtered(fulfilment).isEmpty && filtered(utilities).isEmpty {
                VStack(spacing: 10) {
                    Text("📋")
                        .font(.system(size: 22))
                    Text("No quick adds yet")
                        .font(.system(size: 15, weight: .semibold))
                        .foregroundStyle(palette.text)
                    Text("This manufacturing context has no Quick Add tiles ready. Check back after setup is complete.")
                        .font(.system(size: 13))
                        .foregroundStyle(palette.muted)
                        .multilineTextAlignment(.center)
                        .frame(maxWidth: 320)
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, 24)
            } else {
                tileGrid(
                    title: "Core actions · \(filtered(core).count)",
                    trailing: {
                        if isRst { return "RFC Food Journey" }
                        if isRtl { return "Stock · sell · settle" }
                        if isSvc { return "Services journey" }
                        if isMto { return "Make-to-order journey" }
                        if isPlant { return "Make for stock" }
                        return "Tap to record"
                    }(),
                    tiles: filtered(core)
                ) { tile in
                    onCapture(tile.id)
                }
                tileGrid(
                    title: "Support & management · \(filtered(support).count)",
                    trailing: "Role-gated",
                    tiles: filtered(support)
                ) { tile in
                    if let master = tile.master {
                        onOpenMasters(master)
                    } else {
                        onCapture(tile.id)
                    }
                }
                if !journey.isEmpty {
                    tileGrid(
                        title: "Journey · \(filtered(journey).count)",
                        trailing: "Quote · job · status",
                        tiles: filtered(journey)
                    ) { tile in
                        onCapture(tile.id)
                    }
                }
                if !fulfilment.isEmpty {
                    tileGrid(
                        title: "Fulfilment · \(filtered(fulfilment).count)",
                        trailing: isMto ? "Returns · dispatch · QC" : "Credit · dispatch · govern",
                        tiles: filtered(fulfilment)
                    ) { tile in
                        onCapture(tile.id)
                    }
                }
                if !utilities.isEmpty {
                    tileGrid(
                        title: "Utilities · \(filtered(utilities).count)",
                        trailing: "Hold · transfer · reprint",
                        tiles: filtered(utilities)
                    ) { tile in
                        onCapture(tile.id)
                    }
                }
                whyCard
            }
        }
    }

    private func filtered(_ tiles: [Tile]) -> [Tile] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        if q.isEmpty { return tiles }
        return tiles.filter {
            $0.title.localizedCaseInsensitiveContains(q) || $0.subtitle.localizedCaseInsensitiveContains(q)
        }
    }

    private func lockedReason(_ tile: Tile) -> String? {
        if tile.master != nil || tile.requires.isEmpty || allowed.isEmpty { return nil }
        if tile.requires.contains(where: { allowed.contains($0) }) { return nil }
        let softLock = [
            "RETURN", "HOLD", "TRANSFER", "REPRINT",
            "QUOTATION", "CONFIRM", "OPEN_JOB", "QUOTE_REVISE", "JOB_STATUS",
            "STATUS", "APPOINTMENT", "SERVICE", "PURCHASE_ORDER", "ORDER",
            "KOT_SEND", "KOT_FIRE", "KOT_REPRINT",
        ]
        if softLock.contains(tile.id) { return "Unavailable" }
        return "Role locked"
    }

    private func tileGrid(
        title: String,
        trailing: String,
        tiles: [Tile],
        onOpen: @escaping (Tile) -> Void
    ) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            OperatingV12SectionHead(title: title, trailing: trailing, trailingTone: OperatingV12.cyan)
            if tiles.isEmpty {
                Text("No action matches.")
                    .font(v12Font(12, weight: .medium))
                    .foregroundStyle(OperatingV12.subtitle)
            } else {
                let rows = stride(from: 0, to: tiles.count, by: 3).map { start in
                    Array(tiles[start..<min(start + 3, tiles.count)])
                }
                ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                    HStack(spacing: 8) {
                        ForEach(row) { tile in
                            let locked = lockedReason(tile)
                            OperatingV12ActionTile(
                                theme: theme,
                                title: tile.title,
                                subtitle: tile.subtitle,
                                iconAsset: tile.iconAsset,
                                lockedReason: locked
                            ) {
                                if locked == nil { onOpen(tile) }
                            }
                        }
                        if row.count < 3 {
                            ForEach(0..<(3 - row.count), id: \.self) { _ in
                                Color.clear.frame(maxWidth: .infinity)
                            }
                        }
                    }
                }
            }
        }
    }

    private var whyCard: some View {
        let rules: [String] = {
            if isRst {
                return [
                    "Order → prep → ready → fulfill → bill posted → collect",
                    "KOT / Status ≠ revenue — only posted bill owns AR/GST",
                    "Spoilage and aggregator fees must not duplicate facts",
                    "Recipe stock deduction excluded in v5",
                    "Empty analytics = Unavailable, never fabricated zero",
                ]
            }
            if isRtl {
                return [
                    "Posted sale = revenue once — Collection/Payment allocate only",
                    "Quick amount ≠ SKU movement; itemized sale may move stock",
                    "Order = commitment only — not revenue, cash, or stock",
                    "Credit sales need a named customer",
                    "Empty analytics = Unavailable, never fabricated zero",
                ]
            }
            if isSvc {
                return [
                    "Book → assign → perform → finalize charge + collect",
                    "Appointment state ≠ financial state",
                    "Booking / completion / hold ≠ revenue — only finalized charge posts AR/GST",
                    "Deposits stay distinct until allocated on Finalize Charge",
                    "Empty analytics = Unavailable, never fabricated zero",
                ]
            }
            if isMto {
                return [
                    "Quote / order / advance ≠ revenue — only posted invoice owns revenue/AR",
                    "Confirm = commitment only; open job reserves capacity, not stock",
                    "Only accepted job output becomes sellable",
                    "Production alone never posts finance",
                    "Empty analytics = Unavailable, never fabricated zero",
                    "Rework / scrap maps to stock — never silent overwrite",
                ]
            }
            if isPlant {
                return [
                    "Quote / order / advance ≠ revenue — posted invoice owns revenue/AR",
                    "Only accepted production quantity becomes sellable stock",
                    "Production alone never posts finance",
                    "Payment settles payable only — Collection settles receivable",
                    "Return / credit note reuses tax + physical return outcome",
                    "Rework / scrap maps to stock — never silent overwrite",
                ]
            }
            return [
                "Sale ≠ receipt — cash lands only via Collection",
                "Order = commitment only, no stock or ledger move",
                "Delivery = physical movement only",
                "Submit ≠ approval ≠ payment",
                "Stock changes only on receipt / dispatch",
                isDistribution
                    ? "Principal stock in → dealer dispatch out → route settles collections"
                    : "Supplier stock in → buyer dispatch out → route settles collections",
            ]
        }()
        return VStack(alignment: .leading, spacing: 8) {
            Text("Why these tiles save differently")
                .font(v12Font(13, weight: .bold))
                .foregroundStyle(OperatingV12.cyan)
            ForEach(rules, id: \.self) { rule in
                Text("• \(rule)")
                    .font(v12Font(12, weight: .medium))
                    .foregroundStyle(Color(hex: "#CBD5E1"))
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(OperatingV12.cyan.opacity(0.08))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(OperatingV12.cyan.opacity(0.4), lineWidth: 1)
        )
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .shadow(color: OperatingV12.cyan.opacity(0.25), radius: 24, y: 8)
    }
}

