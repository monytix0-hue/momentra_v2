import SwiftUI

/// MKT Client masters copy (Figma `rknfN9EikSCdqmqXogR29o`): Clients & vendors `5:31960` / form
/// `5:32207`, Services & rate card `5:32029` / Create service `5:32390` / Create rate card `5:32521`,
/// Channels & teams `5:32134` / `5:32307`, Invite & QR `5:31876`. Payload keys mirror the server's
/// `MARKETING_MASTER_PAYLOAD_KEYS`. CLIENT_CAMPAIGN only. Lockstep with APK `MarketingMasterCopy`.
enum MarketingMasterCopy {
    enum Tab: String, CaseIterable, Identifiable {
        case clientsVendors = "Clients & vendors"
        case services = "Services & rate card"
        case channelsTeams = "Channels & teams"
        case invite = "Invite & QR"

        var id: String { rawValue }
        var title: String { rawValue }

        var figmaList: String {
            switch self {
            case .clientsVendors: return "5:31960"
            case .services: return "5:32029"
            case .channelsTeams: return "5:32134"
            case .invite: return "5:31876"
            }
        }

        var figmaForm: String {
            switch self {
            case .clientsVendors: return "5:32207"
            case .services: return "5:32390"
            case .channelsTeams: return "5:32307"
            case .invite: return "5:31876"
            }
        }

        var subtitle: String {
            switch self {
            case .clientsVendors: return "Brands · agencies · media vendors"
            case .services: return "Retainers · deliverables · rates"
            case .channelsTeams: return "Media · pods · people"
            case .invite: return "Join · people · roles"
            }
        }

        var note: String {
            switch self {
            case .clientsVendors:
                return "A client is billed; a vendor is paid. Spend picks vendors and invoices pick clients from this list only."
            case .services:
                return "A service carries SAC and GST. A rate card prices a service for one client; a posted invoice never rewrites it."
            case .channelsTeams:
                return "Channels group spend and results; teams own activities. Neither carries money."
            case .invite:
                return "Invite grants a role and its access. Joining ≠ approval ≠ payment."
            }
        }

        var kinds: Set<String> {
            switch self {
            case .clientsVendors: return ["CUSTOMER", "BUYER", "PARTY", "VENDOR", "SUPPLIER"]
            case .services: return ["SERVICE"]
            case .channelsTeams: return ["CHANNEL", "STAFF"]
            case .invite: return []
            }
        }
    }

    static let rateCardFigma = "5:32521"

    // MARK: Own Business (OWN_BUSINESS_CAMPAIGN) — MKT-OWN-MASTER `5:40128`/`5:40188`/`5:40270`/`5:40327`

    /// Own tab labels — no clients exist on Own (v5.1); rate cards price a vendor.
    static let ownTabVendors = "Vendors & creators"
    static let ownTabRates = "Vendor rates"
    static let ownPartyFormFigma = "5:42093"
    static let ownRateCardFigma = "5:42184"
    static let ownChannelFormFigma = "5:42304"

    /// Server `MARKETING_PARTY_TYPES` (label → `payload.partyType`). Own parties are always `VENDOR` kind.
    static let ownPartyTypes: [(label: String, code: String)] = [
        ("Creator", "CREATOR"), ("Retainer", "RETAINER"), ("Media", "MEDIA"),
        ("Events", "EVENTS"), ("Content", "CONTENT"), ("Vendor", "VENDOR"),
    ]
    /// Kinds Own lists — client kinds (CUSTOMER / BUYER / PARTY) are hidden (rejected 403 server-side).
    static let ownPartyKinds: Set<String> = ["VENDOR", "SUPPLIER"]

    static func ownTitle(_ tab: Tab) -> String {
        switch tab {
        case .clientsVendors: return ownTabVendors
        case .services: return ownTabRates
        default: return tab.title
        }
    }

    static func ownFigma(_ tab: Tab) -> String {
        switch tab {
        case .clientsVendors: return "5:40128"
        case .services: return "5:40188"
        case .channelsTeams: return "5:40270"
        case .invite: return "5:40327"
        }
    }

    static func ownSubtitle(_ tab: Tab) -> String {
        switch tab {
        case .clientsVendors: return "Creators · agencies · media vendors"
        case .services: return "What each vendor or creator charges"
        default: return tab.subtitle
        }
    }

    static func ownNote(_ tab: Tab) -> String {
        switch tab {
        case .clientsVendors:
            return "A vendor or creator is paid. Spend picks vendors from this list only. Own campaigns have no clients."
        case .services:
            return "A vendor rate card records what a vendor or creator charges. Spend can reuse it; nothing posts on save."
        case .channelsTeams: return "Channels carry spend; teams own activities. Neither carries money."
        case .invite: return "Invite grants a role and its access. Joining ≠ approval ≠ payment."
        }
    }

    /// Own tab kinds — Services lists no SERVICE masters ("Create service" is hidden on Own).
    static func ownKinds(_ tab: Tab) -> Set<String> {
        switch tab {
        case .clientsVendors: return ownPartyKinds
        case .services: return []
        default: return tab.kinds
        }
    }

    /// Own label ↔ Tab (accepts both Own and Client labels).
    static func tabForOwnLabel(_ label: String?) -> Tab {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines) {
        case ownTabVendors: return .clientsVendors
        case ownTabRates: return .services
        default: return tabForLabel(label)
        }
    }

    static func partyTypeCode(_ label: String?) -> String? {
        let k = (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return ownPartyTypes.first { $0.label.caseInsensitiveCompare(k) == .orderedSame || $0.code.caseInsensitiveCompare(k) == .orderedSame }?.code
    }

    static func partyTypeLabel(_ code: String?) -> String? {
        let k = (code ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return ownPartyTypes.first { $0.code.caseInsensitiveCompare(k) == .orderedSame }?.label
    }

    /// Own party payload: `partyType` replaces Client-only clientCode / poNumber / retainerActive.
    static func ownPartyPayload(
        partyType: String?, contactName: String?, phone: String?, email: String?, paymentTerms: String?,
        billingAddress: String?, gstRegistration: String?
    ) -> [String: OperatingPayloadValue] {
        clean([
            "partyType": str(partyTypeCode(partyType)),
            "contactName": str(contactName),
            "phone": str(phone),
            "email": str(email),
            "paymentTerms": str(paymentTerms?.trimmingCharacters(in: .whitespaces).uppercased().replacingOccurrences(of: " ", with: "_")),
            "billingAddress": str(billingAddress),
            "gstRegistration": str(gstRegistration),
        ])
    }

    /// Own vendor rate card — `vendorMasterId`, never `clientMasterId` (server 400 `fieldErrors.clientMasterId`).
    static func ownRateCardPayload(
        vendorMasterId: String?, serviceMasterId: String?, rateUnit: String?, rate: String?,
        minimumFee: String?, retainerMonthly: String?, billingCycle: String?, currency: String = "INR"
    ) -> [String: OperatingPayloadValue] {
        var p = rateCardPayload(
            clientMasterId: nil, serviceMasterId: serviceMasterId, rateUnit: rateUnit, rate: rate,
            minimumFee: minimumFee, retainerMonthly: retainerMonthly, billingCycle: billingCycle, currency: currency
        )
        if let v = str(vendorMasterId) { p["vendorMasterId"] = v }
        return p
    }

    /// Client kinds never shown on Own (also strips seeded "… (client)" rows such as "Zest Foods (client)").
    static func isClientParty(kind: String, name: String) -> Bool {
        ["CUSTOMER", "BUYER", "PARTY"].contains(kind.uppercased())
            || name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased().hasSuffix("(client)")
    }

    static func isClientParty(_ m: OperatingMasterPayload) -> Bool { isClientParty(kind: m.kind, name: m.name) }

    static func payloadString(_ payload: [String: AnyDecodable]?, _ key: String) -> String? {
        guard let v = payload?[key]?.value else { return nil }
        if let s = v as? String { return s }
        return "\(v)"
    }

    /// Own vendor-rate validation (local; server mirrors with `fieldErrors`).
    static func validateOwnRate(name: String, vendorMasterId: String?, rate: String, validFrom: String) -> [String: String] {
        var e: [String: String] = [:]
        if name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { e["name"] = "Name is required." }
        if (vendorMasterId ?? "").trimmingCharacters(in: .whitespaces).isEmpty {
            e["vendorMasterId"] = "Choose the vendor or creator this rate prices."
        }
        if MarketingMoney.clean(rate) == nil { e["rate"] = "Rate is required." }
        if validFrom.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) == nil { e["validFrom"] = "Use YYYY-MM-DD." }
        return e
    }

    static let partyTypes = ["Client", "Vendor"]
    static let paymentTerms = ["Due on receipt", "NET 15", "NET 30", "NET 45"]
    static let gstRegistrations: [(label: String, code: String)] = [
        ("Registered", "REGISTERED"), ("Unregistered", "UNREGISTERED"), ("Composition", "COMPOSITION"), ("Not sure", "NOT_SURE"),
    ]
    static let serviceCategories = ["Retainer", "Project", "Content", "Media", "Strategy"]
    /// Server `MARKETING_RATE_UNITS`.
    static let rateUnits = ["HOUR", "DAY", "DELIVERABLE", "MONTH", "RETAINER", "FIXED"]
    static let billingCycles = ["Monthly", "Quarterly", "One-time"]
    /// v6: navigate 12 channel families → persist detailed channel IDs (family is roll-up only).
    static let channelGroups = MarketingTaxonomy.channelFamilies
    static let teamTypes = ["Channel", "Team member"]

    static func tabForLabel(_ label: String?) -> Tab {
        let k = (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if k.contains("invite") || k.contains("qr") || k == "people" { return .invite }
        if k.contains("service") || k.contains("rate") || k.contains("catalogue") { return .services }
        if k.contains("channel") || k.contains("team") { return .channelsTeams }
        return .clientsVendors
    }

    /// Client hub support tile → masters tab label (nil = not a masters tile).
    static func tabForTile(_ code: String?) -> String? {
        switch (code ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "CLIENTS_VENDORS": return Tab.clientsVendors.rawValue
        case "SERVICES_RATE_CARD": return Tab.services.rawValue
        case "CHANNELS_TEAMS": return Tab.channelsTeams.rawValue
        case "INVITE_QR": return Tab.invite.rawValue
        default: return nil
        }
    }

    static func partyKind(_ type: String) -> String { type.caseInsensitiveCompare("Vendor") == .orderedSame ? "VENDOR" : "CUSTOMER" }
    static func channelTeamKind(_ type: String) -> String { type.caseInsensitiveCompare("Channel") == .orderedSame ? "CHANNEL" : "STAFF" }

    static func partyLabel(kind: String) -> String {
        ["VENDOR", "SUPPLIER"].contains(kind.uppercased()) ? "Vendor" : "Client"
    }

    static func isRateCard(_ payload: [String: AnyDecodable]?) -> Bool {
        guard let v = payload?["rateCard"]?.value else { return false }
        if let b = v as? Bool { return b }
        if let s = v as? String { return s.lowercased() == "true" }
        if let i = v as? Int { return i == 1 }
        return false
    }

    private static func clean(_ map: [String: OperatingPayloadValue?]) -> [String: OperatingPayloadValue] {
        var out: [String: OperatingPayloadValue] = [:]
        for (k, v) in map {
            guard let v else { continue }
            if case let .string(s) = v, s.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { continue }
            out[k] = v
        }
        return out
    }

    private static func str(_ s: String?) -> OperatingPayloadValue? {
        guard let t = s?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return nil }
        return .string(t)
    }

    static func partyPayload(
        contactName: String?, phone: String?, email: String?, paymentTerms: String?,
        billingAddress: String?, gstRegistration: String?, clientCode: String?, poNumber: String?,
        retainerActive: Bool?
    ) -> [String: OperatingPayloadValue] {
        clean([
            "contactName": str(contactName),
            "phone": str(phone),
            "email": str(email),
            "paymentTerms": str(paymentTerms?.trimmingCharacters(in: .whitespaces).uppercased().replacingOccurrences(of: " ", with: "_")),
            "billingAddress": str(billingAddress),
            "gstRegistration": str(gstRegistration),
            "clientCode": str(clientCode),
            "poNumber": str(poNumber),
            "retainerActive": retainerActive.map { .bool($0) },
        ])
    }

    static func servicePayload(category: String?, rateUnit: String?, deliverableType: String?, sacCode: String?) -> [String: OperatingPayloadValue] {
        clean([
            "serviceCategory": str(category?.uppercased()),
            "defaultRateUnit": str(rateUnit),
            "deliverableType": str(deliverableType),
            "sacCode": str(sacCode),
        ])
    }

    static func channelPayload(group: String?, platform: String?, primaryMetric: String?) -> [String: OperatingPayloadValue] {
        let family = group.map { MarketingTaxonomy.familyCode($0) }
        return clean([
            "channelGroup": str(family),
            "channelFamily": str(family),
            "platform": str(platform),
            "primaryMetric": str(primaryMetric?.uppercased()),
            "defaultUnit": str(primaryMetric.map { MarketingClientQuickAddCopy.metricUnit($0) }),
        ])
    }

    static func rateCardPayload(
        clientMasterId: String?, serviceMasterId: String?, rateUnit: String?, rate: String?,
        minimumFee: String?, retainerMonthly: String?, billingCycle: String?, currency: String = "INR"
    ) -> [String: OperatingPayloadValue] {
        clean([
            "rateCard": .bool(true),
            "clientMasterId": str(clientMasterId),
            "serviceMasterId": str(serviceMasterId),
            "rateUnit": str(rateUnit),
            "rate": str(MarketingMoney.clean(rate)),
            "minimumFee": str(MarketingMoney.clean(minimumFee)),
            "retainerMonthly": str(MarketingMoney.clean(retainerMonthly)),
            "currency": str(currency),
            "billingCycle": str(billingCycle?.trimmingCharacters(in: .whitespaces).uppercased()
                .replacingOccurrences(of: "-", with: "_").replacingOccurrences(of: " ", with: "_")),
        ])
    }

    /// Only table-backed masters (uuid ids) can be referenced from a price-list line.
    static func isTableId(_ id: String?) -> Bool {
        guard let id else { return false }
        return id.range(of: #"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$"#, options: .regularExpression) != nil
    }

    // MARK: Client-side validation (server re-checks)

    static func validateParty(name: String, email: String) -> [String: String] {
        var e: [String: String] = [:]
        if name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { e["name"] = "Name is required." }
        let em = email.trimmingCharacters(in: .whitespacesAndNewlines)
        if !em.isEmpty, em.range(of: #"^[^@\s]+@[^@\s]+\.[^@\s]+$"#, options: .regularExpression) == nil {
            e["email"] = "Enter a valid email."
        }
        return e
    }

    static func validateService(name: String, gstRate: String) -> [String: String] {
        var e: [String: String] = [:]
        if name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { e["name"] = "Service name is required." }
        if !gstRate.isEmpty, MarketingMoney.decimal(gstRate) == nil { e["gstRate"] = "GST rate must be a number." }
        return e
    }

    static func validateRateCard(name: String, serviceId: String?, rate: String, validFrom: String) -> [String: String] {
        var e: [String: String] = [:]
        if name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { e["name"] = "Rate card name is required." }
        if !isTableId(serviceId) { e["service"] = "Choose a saved service." }
        if (MarketingMoney.decimal(rate) ?? 0) <= 0 { e["rate"] = "Rate must be more than 0." }
        if validFrom.isEmpty { e["validFrom"] = "Valid from is required." }
        return e
    }
}

// MARK: - Masters view

/// MKT Client masters sheet body (CLIENT_CAMPAIGN only) — dispatched from `TradingMastersSheetHost`.
struct MarketingClientMastersView: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialTab: String
    var companyId: String?
    var onDismiss: () -> Void = {}
    var onSaved: () -> Void = {}
    /// `.own` = OWN_BUSINESS_CAMPAIGN masters (vendors & creators, vendor rates; no clients / services).
    var variant: MarketingVariant = .client

    private var own: Bool { variant.isOwn }

    private enum FormKind: String, Identifiable {
        case party, service, rateCard, channelTeam
        var id: String { rawValue }
    }

    @State private var tab: MarketingMasterCopy.Tab = .clientsVendors
    @State private var masters: [OperatingMasterPayload] = []
    @State private var rateCards: [OperatingPriceListPayload] = []
    @State private var loading = false
    @State private var error: String?
    @State private var form: FormKind? = nil

    /// Prefer the moment's projection company — shell `companyId` can be the invitee's home firm.
    private var resolvedCompanyId: String? {
        let fromProjection = projection?.companyId?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let fromProjection, !fromProjection.isEmpty { return fromProjection }
        let fromProp = companyId?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let fromProp, !fromProp.isEmpty { return fromProp }
        return nil
    }

    private var rows: [OperatingMasterPayload] {
        let kinds = own ? MarketingMasterCopy.ownKinds(tab) : tab.kinds
        return masters.filter { kinds.contains($0.kind.uppercased()) && !(own && MarketingMasterCopy.isClientParty($0)) }
    }

    private func tabTitle(_ t: MarketingMasterCopy.Tab) -> String { own ? MarketingMasterCopy.ownTitle(t) : t.title }

    var body: some View {
        NavigationStack {
            VStack(alignment: .leading, spacing: 0) {
                tabBar
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) {
                        MkSheetHeader(
                            title: tabTitle(tab),
                            subtitle: own ? MarketingMasterCopy.ownSubtitle(tab) : tab.subtitle,
                            figmaNode: own ? MarketingMasterCopy.ownFigma(tab) : tab.figmaList
                        )
                        MkInfoCard(title: "How this list is used", message: own ? MarketingMasterCopy.ownNote(tab) : tab.note)
                        if let error { MkInfoCard(title: "Couldn't load", message: error, tone: MkUi.danger) }
                        if tab == .invite {
                            BusinessInviteQrView(
                                momentId: momentId,
                                title: projection?.title ?? "Campaign",
                                viewerRole: projection?.role,
                                companyIdHint: resolvedCompanyId,
                                accent: MkUi.theme.accent,
                                showIntroHeader: true,
                                onError: { error = $0 }
                            )
                        } else if resolvedCompanyId == nil {
                            Text("Masters need a company. This campaign is not attached to one yet.")
                                .font(.system(size: 13)).foregroundStyle(MkUi.theme.body)
                        } else {
                            listBody
                        }
                    }
                    .padding(.horizontal, 18)
                    .padding(.vertical, 14)
                }
                if tab != .invite, resolvedCompanyId != nil {
                    footerButtons
                }
            }
            .background(MkUi.theme.surface.ignoresSafeArea())
            .navigationTitle("Masters")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close", action: onDismiss).foregroundStyle(MkUi.theme.accentSoft)
                }
            }
        }
        .onAppear {
            MkUi.activate(variant)
            tab = own ? MarketingMasterCopy.tabForOwnLabel(initialTab) : MarketingMasterCopy.tabForLabel(initialTab)
        }
        .task(id: tab) { await load() }
        .sheet(item: $form) { kind in
            NavigationStack {
                formView(kind)
                    .background(MkUi.theme.surface.ignoresSafeArea())
                    .toolbar {
                        ToolbarItem(placement: .cancellationAction) {
                            Button("Close") { form = nil }.foregroundStyle(MkUi.theme.accentSoft)
                        }
                    }
            }
            .presentationDetents([.large])
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
    }

    private var tabBar: some View {
        MkChips(options: MarketingMasterCopy.Tab.allCases.map { tabTitle($0) }, selected: tabTitle(tab)) { label in
            tab = MarketingMasterCopy.Tab.allCases.first { tabTitle($0) == label } ?? .clientsVendors
        }
        .padding(.horizontal, 18)
        .padding(.top, 10)
    }

    private var listEmpty: Bool {
        switch tab {
        case .services: return rows.isEmpty && rateCards.isEmpty
        case .invite: return false
        default: return rows.isEmpty
        }
    }

    private var primaryCreate: FormKind? {
        switch tab {
        case .clientsVendors: return .party
        case .services: return own ? .rateCard : .service
        case .channelsTeams: return .channelTeam
        case .invite: return nil
        }
    }

    @ViewBuilder
    private var listBody: some View {
        if loading { ProgressView().tint(MkUi.theme.accent) }
        if !loading {
            Text("\(rows.count) record\(rows.count == 1 ? "" : "s")")
                .font(.system(size: 12)).foregroundStyle(MkUi.theme.body)
        }
        ForEach(rows) { m in
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(m.name).font(.system(size: 14, weight: .semibold)).foregroundStyle(MkUi.theme.ink)
                    Text(rowSubtitle(m)).font(.system(size: 11)).foregroundStyle(MkUi.theme.body)
                }
                Spacer()
            }
            .padding(12)
            .background(MkUi.fieldBg)
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
        if !loading, listEmpty, let primaryCreate {
            Button("Nothing yet — add now.") { form = primaryCreate }
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(MkUi.theme.accentSoft)
        }
        if tab == .services {
            MkSectionLabel(text: own ? "Vendor rates · \(rateCards.count)" : "Rate cards · \(rateCards.count)")
            ForEach(rateCards) { pl in
                VStack(alignment: .leading, spacing: 2) {
                    Text(pl.name).font(.system(size: 14, weight: .semibold)).foregroundStyle(MkUi.theme.ink)
                    Text("From \(pl.validFrom.prefix(10))\(pl.validTo.map { " · to \($0.prefix(10))" } ?? "")")
                        .font(.system(size: 11)).foregroundStyle(MkUi.theme.body)
                }
                .padding(12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(MkUi.fieldBg)
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }
        }
    }

    private func rowSubtitle(_ m: OperatingMasterPayload) -> String {
        switch tab {
        case .clientsVendors:
            if own {
                let type = MarketingMasterCopy.partyTypeLabel(MarketingMasterCopy.payloadString(m.payload, "partyType")) ?? "Vendor"
                return [type, m.code].compactMap { $0 }.joined(separator: " · ")
            }
            return [MarketingMasterCopy.partyLabel(kind: m.kind), m.code].compactMap { $0 }.joined(separator: " · ")
        case .services:
            return [m.hsn.map { "SAC \($0)" }, m.gstRate.map { "GST \($0)%" }, m.sellPrice.map { MarketingMoney.formatInr($0) }]
                .compactMap { $0 }.joined(separator: " · ")
        case .channelsTeams: return m.kind.uppercased() == "CHANNEL" ? "Channel" : "Team member"
        case .invite: return ""
        }
    }

    private var footerButtons: some View {
        VStack(alignment: .leading, spacing: 8) {
            switch tab {
            case .clientsVendors:
                MkPrimaryButton(title: own ? "+ Add vendor or creator" : "+ Add client or vendor") { form = .party }
            case .services:
                if own {
                    // Own: no SERVICE masters / SAC-GST — vendor rates only.
                    MkPrimaryButton(title: "+ Create vendor rate") { form = .rateCard }
                } else {
                    // Figma / Android: primary service, secondary rate-card link.
                    MkPrimaryButton(title: "+ Create service") { form = .service }
                    Button("+ Create rate card") { form = .rateCard }
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(MkUi.theme.accentSoft)
                }
            case .channelsTeams:
                MkPrimaryButton(title: "+ Add channel or team member") { form = .channelTeam }
            case .invite:
                EmptyView()
            }
        }
        .padding(.horizontal, 18)
        .padding(.vertical, 12)
    }

    @ViewBuilder
    private func formView(_ kind: FormKind) -> some View {
        let cid = resolvedCompanyId ?? ""
        let done: () -> Void = {
            form = nil
            onSaved()
            Task { await load() }
        }
        if own, kind == .party {
            MarketingOwnPartyForm(companyId: cid, momentId: momentId, onSaved: done)
        } else if own, kind == .rateCard {
            MarketingOwnRateCardForm(
                companyId: cid, momentId: momentId,
                vendors: masters.filter { MarketingMasterCopy.ownPartyKinds.contains($0.kind.uppercased()) && !MarketingMasterCopy.isClientParty($0) },
                onSaved: done
            )
        } else {
            clientFormView(kind, cid: cid, done: done)
        }
    }

    @ViewBuilder
    private func clientFormView(_ kind: FormKind, cid: String, done: @escaping () -> Void) -> some View {
        switch kind {
        case .party: MarketingPartyForm(companyId: cid, momentId: momentId, onSaved: done)
        case .service: MarketingServiceForm(companyId: cid, momentId: momentId, onSaved: done)
        case .rateCard:
            MarketingRateCardForm(
                companyId: cid, momentId: momentId,
                clients: masters.filter { ["CUSTOMER", "BUYER", "PARTY"].contains($0.kind.uppercased()) },
                services: masters.filter { $0.kind.uppercased() == "SERVICE" },
                onSaved: done
            )
        case .channelTeam: MarketingChannelTeamForm(companyId: cid, momentId: momentId, onSaved: done)
        }
    }

    @MainActor
    private func load() async {
        guard tab != .invite, let cid = resolvedCompanyId else { return }
        loading = true
        error = nil
        do {
            masters = try await APIClient.shared.listOperatingMasters(companyId: cid).items
            if tab == .services {
                rateCards = try await APIClient.shared.listOperatingPriceLists(companyId: cid, momentId: momentId).items
                    .filter { MarketingMasterCopy.isRateCard($0.payload) }
            }
        } catch {
            self.error = (error as? LocalizedError)?.errorDescription ?? "Try again."
        }
        loading = false
    }
}

// MARK: - Forms

private struct MkMasterFormShell<Content: View>: View {
    let title: String
    let subtitle: String
    let figma: String
    let cta: String
    let saving: Bool
    let serverError: String?
    let onSave: () -> Void
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    MkSheetHeader(title: title, subtitle: subtitle, figmaNode: figma)
                    if let serverError { MkInfoCard(title: "Can't save yet", message: serverError, tone: MkUi.danger) }
                    content()
                }
                .padding(.horizontal, 18)
                .padding(.vertical, 14)
            }
            MkPrimaryButton(title: cta, busy: saving, action: onSave)
                .padding(.horizontal, 18)
                .padding(.vertical, 12)
        }
    }
}

@MainActor
private func mkSaveMaster(companyId: String, body: OperatingMasterCreateBody, key: String) async -> String? {
    do {
        _ = try await APIClient.shared.createOperatingMaster(companyId: companyId, body: body, idempotencyKey: key)
        return nil
    } catch {
        return (error as? LocalizedError)?.errorDescription ?? "Couldn't save. Try again."
    }
}

private struct MarketingPartyForm: View {
    let companyId: String
    let momentId: String
    let onSaved: () -> Void

    @State private var type = "Client"
    @State private var name = ""
    @State private var contact = ""
    @State private var phone = ""
    @State private var email = ""
    @State private var terms = MarketingMasterCopy.paymentTerms[2]
    @State private var gstReg = "REGISTERED"
    @State private var gstin = ""
    @State private var address = ""
    @State private var clientCode = ""
    @State private var po = ""
    @State private var retainer = false
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?
    @State private var saving = false
    @State private var key = UUID().uuidString

    var body: some View {
        MkMasterFormShell(
            title: "New client or vendor", subtitle: "Saved once · picked everywhere",
            figma: MarketingMasterCopy.Tab.clientsVendors.figmaForm,
            cta: "Save \(type.lowercased())", saving: saving, serverError: serverError, onSave: save
        ) {
            MkChips(options: MarketingMasterCopy.partyTypes, selected: type) { type = $0 }
            MkTextField(label: "Name", text: $name, placeholder: type == "Client" ? "e.g. Brightline Foods" : "e.g. PixelCraft Studio", error: errors["name"])
            MkTextField(label: "Contact person", text: $contact, placeholder: "Optional")
            MkTextField(label: "Phone", text: $phone, placeholder: "Optional", keyboard: .phonePad)
            MkTextField(label: "Email", text: $email, placeholder: "Optional", error: errors["email"], keyboard: .emailAddress)
            Text("Payment terms").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: MarketingMasterCopy.paymentTerms, selected: terms) { terms = $0 }
            Text("GST registration").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(
                options: MarketingMasterCopy.gstRegistrations.map(\.label),
                selected: MarketingMasterCopy.gstRegistrations.first { $0.code == gstReg }?.label ?? ""
            ) { label in gstReg = MarketingMasterCopy.gstRegistrations.first { $0.label == label }?.code ?? "REGISTERED" }
            if gstReg == "REGISTERED" || gstReg == "COMPOSITION" {
                MkTextField(label: "GSTIN", text: $gstin, placeholder: "15-character GSTIN", error: errors["gstin"])
            }
            MkTextField(label: "Billing address", text: $address, placeholder: "Optional", multiline: true)
            if type == "Client" {
                MkTextField(label: "Client code", text: $clientCode, placeholder: "Optional")
                MkTextField(label: "PO number", text: $po, placeholder: "Optional")
                Toggle("Retainer active", isOn: $retainer).tint(MkUi.theme.accent).foregroundStyle(MkUi.theme.ink)
            }
        }
    }

    private func save() {
        errors = MarketingMasterCopy.validateParty(name: name, email: email)
        guard errors.isEmpty else { return }
        saving = true
        var body = OperatingMasterCreateBody(kind: MarketingMasterCopy.partyKind(type), name: name.trimmingCharacters(in: .whitespaces))
        body.gstin = gstin.nilIfBlankMkt
        body.gstRegistration = gstReg
        body.payload = MarketingMasterCopy.partyPayload(
            contactName: contact, phone: phone, email: email, paymentTerms: terms, billingAddress: address,
            gstRegistration: gstReg, clientCode: type == "Client" ? clientCode : nil,
            poNumber: type == "Client" ? po : nil, retainerActive: type == "Client" ? retainer : nil
        )
        Task {
            serverError = await mkSaveMaster(companyId: companyId, body: body, key: key)
            saving = false
            if serverError == nil { onSaved() }
        }
    }
}

private struct MarketingServiceForm: View {
    let companyId: String
    let momentId: String
    let onSaved: () -> Void

    @State private var name = ""
    @State private var category = MarketingMasterCopy.serviceCategories[0]
    @State private var rateUnit = "MONTH"
    @State private var sac = ""
    @State private var gstRate = "18"
    @State private var rate = ""
    @State private var deliverable = ""
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?
    @State private var saving = false
    @State private var key = UUID().uuidString

    var body: some View {
        MkMasterFormShell(
            title: "Create service", subtitle: "SAC + GST · reused on invoices",
            figma: MarketingMasterCopy.Tab.services.figmaForm,
            cta: "Save service", saving: saving, serverError: serverError, onSave: save
        ) {
            MkTextField(label: "Service name", text: $name, placeholder: "e.g. Social media retainer", error: errors["name"])
            Text("Category").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: MarketingMasterCopy.serviceCategories, selected: category) { category = $0 }
            Text("Default rate unit").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: MarketingMasterCopy.rateUnits, selected: rateUnit) { rateUnit = $0 }
            MkTextField(label: "Default rate (₹)", text: $rate, placeholder: "Optional", keyboard: .decimalPad)
            MkTextField(label: "SAC code", text: $sac, placeholder: "e.g. 998361", keyboard: .numberPad)
            MkTextField(label: "GST rate (%)", text: $gstRate, error: errors["gstRate"], keyboard: .decimalPad)
            MkTextField(label: "Deliverable type", text: $deliverable, placeholder: "e.g. Reel, post, report")
        }
    }

    private func save() {
        errors = MarketingMasterCopy.validateService(name: name, gstRate: gstRate)
        guard errors.isEmpty else { return }
        saving = true
        var body = OperatingMasterCreateBody(kind: "SERVICE", name: name.trimmingCharacters(in: .whitespaces))
        body.hsn = sac.nilIfBlankMkt
        body.gstRate = MarketingMoney.clean(gstRate)
        body.sellPrice = MarketingMoney.clean(rate)
        body.unit = rateUnit.lowercased()
        body.payload = MarketingMasterCopy.servicePayload(category: category, rateUnit: rateUnit, deliverableType: deliverable, sacCode: sac)
        Task {
            serverError = await mkSaveMaster(companyId: companyId, body: body, key: key)
            saving = false
            if serverError == nil { onSaved() }
        }
    }
}

private struct MarketingRateCardForm: View {
    let companyId: String
    let momentId: String
    let clients: [OperatingMasterPayload]
    let services: [OperatingMasterPayload]
    let onSaved: () -> Void

    @State private var name = ""
    @State private var clientId: String? = nil
    @State private var serviceId: String? = nil
    @State private var rateUnit = "MONTH"
    @State private var rate = ""
    @State private var minimumFee = ""
    @State private var retainerMonthly = ""
    @State private var billingCycle = "Monthly"
    @State private var validFrom = MkUi.today()
    @State private var validTo = ""
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?
    @State private var saving = false
    @State private var key = UUID().uuidString

    var body: some View {
        MkMasterFormShell(
            title: "Create rate card", subtitle: "Prices a service for one client",
            figma: MarketingMasterCopy.rateCardFigma,
            cta: "Save rate card", saving: saving, serverError: serverError, onSave: save
        ) {
            MkTextField(label: "Rate card name", text: $name, placeholder: "e.g. Brightline · FY26", error: errors["name"])
            Text("Client").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: clients.map(\.name), selected: clients.first { $0.id == clientId }?.name ?? "") { n in
                clientId = clients.first { $0.name == n }?.id
            }
            Text("Service").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: services.map(\.name), selected: services.first { $0.id == serviceId }?.name ?? "", error: errors["service"]) { n in
                serviceId = services.first { $0.name == n }?.id
            }
            if services.isEmpty {
                Text("Create a service first.").font(.system(size: 12)).foregroundStyle(MkUi.theme.body)
            }
            MkChips(options: MarketingMasterCopy.rateUnits, selected: rateUnit) { rateUnit = $0 }
            MkTextField(label: "Rate (₹)", text: $rate, placeholder: "0", error: errors["rate"], keyboard: .decimalPad)
            MkTextField(label: "Minimum fee (₹)", text: $minimumFee, placeholder: "Optional", keyboard: .decimalPad)
            MkTextField(label: "Retainer / month (₹)", text: $retainerMonthly, placeholder: "Optional", keyboard: .decimalPad)
            MkChips(options: MarketingMasterCopy.billingCycles, selected: billingCycle) { billingCycle = $0 }
            MkDateField(label: "Valid from", day: $validFrom, error: errors["validFrom"])
            MkDateField(label: "Valid to", day: $validTo, optional: true)
        }
    }

    private func save() {
        errors = MarketingMasterCopy.validateRateCard(name: name, serviceId: serviceId, rate: rate, validFrom: validFrom)
        guard errors.isEmpty, let serviceId else { return }
        saving = true
        let body = OperatingPriceListCreateBody(
            name: name.trimmingCharacters(in: .whitespaces),
            momentId: momentId,
            channel: nil,
            priceUnit: rateUnit,
            marginPct: nil,
            schemePct: nil,
            gstRate: nil,
            validFrom: validFrom,
            validTo: validTo.nilIfBlankMkt,
            warehouseMasterId: nil,
            minOrder: nil,
            status: "ACTIVE",
            lines: [OperatingPriceListLineInput(masterId: serviceId, price: MarketingMoney.clean(rate) ?? "0", schemePct: nil)],
            payload: MarketingMasterCopy.rateCardPayload(
                clientMasterId: MarketingMasterCopy.isTableId(clientId) ? clientId : nil,
                serviceMasterId: serviceId, rateUnit: rateUnit, rate: rate,
                minimumFee: minimumFee, retainerMonthly: retainerMonthly, billingCycle: billingCycle
            )
        )
        Task { @MainActor in
            do {
                _ = try await APIClient.shared.createOperatingPriceList(companyId: companyId, body: body, idempotencyKey: key)
                saving = false
                onSaved()
            } catch {
                saving = false
                serverError = (error as? LocalizedError)?.errorDescription ?? "Couldn't save. Try again."
            }
        }
    }
}

/// Own vendor / creator form (`5:42093`): partyType chips, always kind VENDOR, no client code / PO / retainer.
private struct MarketingOwnPartyForm: View {
    let companyId: String
    let momentId: String
    let onSaved: () -> Void

    @State private var type = MarketingMasterCopy.ownPartyTypes[0].label
    @State private var name = ""
    @State private var contact = ""
    @State private var phone = ""
    @State private var email = ""
    @State private var terms = MarketingMasterCopy.paymentTerms[2]
    @State private var gstReg = "REGISTERED"
    @State private var gstin = ""
    @State private var address = ""
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?
    @State private var saving = false
    @State private var key = UUID().uuidString

    var body: some View {
        MkMasterFormShell(
            title: "New vendor or creator", subtitle: "Saved once · picked on spend",
            figma: MarketingMasterCopy.ownPartyFormFigma,
            cta: "Save \(type.lowercased())", saving: saving, serverError: serverError, onSave: save
        ) {
            Text("Type").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: MarketingMasterCopy.ownPartyTypes.map(\.label), selected: type) { type = $0 }
            MkTextField(label: "Name", text: $name, placeholder: "e.g. Meta Ads", error: errors["name"])
            MkTextField(label: "Contact person", text: $contact, placeholder: "Optional")
            MkTextField(label: "Phone", text: $phone, placeholder: "Optional", keyboard: .phonePad)
            MkTextField(label: "Email", text: $email, placeholder: "Optional", error: errors["email"], keyboard: .emailAddress)
            Text("Payment terms").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: MarketingMasterCopy.paymentTerms, selected: terms) { terms = $0 }
            Text("GST registration").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(
                options: MarketingMasterCopy.gstRegistrations.map(\.label),
                selected: MarketingMasterCopy.gstRegistrations.first { $0.code == gstReg }?.label ?? ""
            ) { label in gstReg = MarketingMasterCopy.gstRegistrations.first { $0.label == label }?.code ?? "REGISTERED" }
            if gstReg == "REGISTERED" || gstReg == "COMPOSITION" {
                MkTextField(label: "GSTIN", text: $gstin, placeholder: "15-character GSTIN", error: errors["gstin"])
            }
            MkTextField(label: "Billing address", text: $address, placeholder: "Optional", multiline: true)
        }
    }

    private func save() {
        errors = MarketingMasterCopy.validateParty(name: name, email: email)
        guard errors.isEmpty else { return }
        saving = true
        var body = OperatingMasterCreateBody(kind: "VENDOR", name: name.trimmingCharacters(in: .whitespaces))
        body.momentId = momentId.isEmpty ? nil : momentId
        body.gstin = gstin.nilIfBlankMkt
        body.gstRegistration = gstReg
        body.payload = MarketingMasterCopy.ownPartyPayload(
            partyType: type, contactName: contact, phone: phone, email: email, paymentTerms: terms,
            billingAddress: address, gstRegistration: gstReg
        )
        Task {
            serverError = await mkSaveMaster(companyId: companyId, body: body, key: key)
            saving = false
            if serverError == nil { onSaved() }
        }
    }
}

/// Own vendor rate (`5:42184`): vendor required, no client, no service / SAC / Output GST.
private struct MarketingOwnRateCardForm: View {
    let companyId: String
    let momentId: String
    let vendors: [OperatingMasterPayload]
    let onSaved: () -> Void

    @State private var name = ""
    @State private var vendorId: String? = nil
    @State private var rateUnit = "DELIVERABLE"
    @State private var rate = ""
    @State private var minimumFee = ""
    @State private var retainerMonthly = ""
    @State private var billingCycle = "One-time"
    @State private var validFrom = MkUi.today()
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?
    @State private var saving = false
    @State private var key = UUID().uuidString

    var body: some View {
        MkMasterFormShell(
            title: "Create vendor rate", subtitle: "What a vendor or creator charges",
            figma: MarketingMasterCopy.ownRateCardFigma,
            cta: "Save vendor rate", saving: saving, serverError: serverError, onSave: save
        ) {
            MkTextField(label: "Rate name", text: $name, placeholder: "e.g. Creator · reel package", error: errors["name"])
            Text("Vendor / creator").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: vendors.map(\.name), selected: vendors.first { $0.id == vendorId }?.name ?? "", error: errors["vendorMasterId"]) { n in
                vendorId = vendors.first { $0.name == n }?.id
            }
            if vendors.isEmpty {
                Text("No vendors yet. Add a vendor or creator first.").font(.system(size: 12)).foregroundStyle(MkUi.theme.body)
            }
            Text("Rate unit").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: MarketingMasterCopy.rateUnits, selected: rateUnit) { rateUnit = $0 }
            MkTextField(label: "Rate (₹)", text: $rate, placeholder: "45,000", error: errors["rate"], keyboard: .decimalPad)
            MkTextField(label: "Minimum fee (₹)", text: $minimumFee, placeholder: "Optional", keyboard: .decimalPad)
            MkTextField(label: "Retainer / month (₹)", text: $retainerMonthly, placeholder: "Optional", keyboard: .decimalPad)
            Text("Billing cycle").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
            MkChips(options: MarketingMasterCopy.billingCycles, selected: billingCycle) { billingCycle = $0 }
            MkDateField(label: "Valid from", day: $validFrom, error: errors["validFrom"])
        }
    }

    private func save() {
        errors = MarketingMasterCopy.validateOwnRate(name: name, vendorMasterId: vendorId, rate: rate, validFrom: validFrom)
        guard errors.isEmpty else { return }
        saving = true
        let body = OperatingPriceListCreateBody(
            name: name.trimmingCharacters(in: .whitespaces),
            momentId: momentId,
            channel: nil,
            priceUnit: rateUnit,
            marginPct: nil,
            schemePct: nil,
            gstRate: nil,
            validFrom: validFrom,
            validTo: nil,
            warehouseMasterId: nil,
            minOrder: nil,
            status: "ACTIVE",
            lines: nil,
            payload: MarketingMasterCopy.ownRateCardPayload(
                vendorMasterId: vendorId, serviceMasterId: nil, rateUnit: rateUnit, rate: rate,
                minimumFee: minimumFee, retainerMonthly: retainerMonthly, billingCycle: billingCycle
            )
        )
        Task { @MainActor in
            do {
                _ = try await APIClient.shared.createOperatingPriceList(companyId: companyId, body: body, idempotencyKey: key)
                saving = false
                onSaved()
            } catch {
                saving = false
                serverError = (error as? LocalizedError)?.errorDescription ?? "Couldn't save. Try again."
            }
        }
    }
}

private struct MarketingChannelTeamForm: View {
    let companyId: String
    let momentId: String
    let onSaved: () -> Void

    @State private var type = "Channel"
    @State private var name = ""
    @State private var group = MarketingTaxonomy.channelFamilies[0]
    @State private var platform = ""
    @State private var metric = "LEADS"
    @State private var errors: [String: String] = [:]
    @State private var serverError: String?
    @State private var saving = false
    @State private var key = UUID().uuidString

    var body: some View {
        MkMasterFormShell(
            title: "Add channel or team", subtitle: "Groups spend and results · no money",
            figma: MarketingMasterCopy.Tab.channelsTeams.figmaForm,
            cta: type == "Channel" ? "Save channel" : "Save team member", saving: saving, serverError: serverError, onSave: save
        ) {
            MkChips(options: MarketingMasterCopy.teamTypes, selected: type) { type = $0 }
            MkTextField(label: "Name", text: $name, placeholder: type == "Channel" ? "e.g. Instagram" : "e.g. Priya (Design)", error: errors["name"])
            if type == "Channel" {
                Text("Channel family").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
                MkChips(options: MarketingMasterCopy.channelGroups, selected: group) { group = $0 }
                MkTextField(label: "Platform", text: $platform, placeholder: "e.g. Meta, Google")
                Text("Primary metric").font(.system(size: 12, weight: .medium)).foregroundStyle(MkUi.theme.body)
                MkChips(options: MarketingClientQuickAddCopy.resultHeadlineMetrics.map { MarketingClientQuickAddCopy.metricLabel($0) },
                        selected: MarketingClientQuickAddCopy.metricLabel(metric)) { label in
                    metric = MarketingClientQuickAddCopy.resultMetrics.first { $0.label == label }?.code ?? "LEADS"
                }
            }
        }
    }

    private func save() {
        errors = name.trimmingCharacters(in: .whitespaces).isEmpty ? ["name": "Name is required."] : [:]
        guard errors.isEmpty else { return }
        saving = true
        var body = OperatingMasterCreateBody(kind: MarketingMasterCopy.channelTeamKind(type), name: name.trimmingCharacters(in: .whitespaces))
        if type == "Channel" {
            body.payload = MarketingMasterCopy.channelPayload(group: group, platform: platform, primaryMetric: metric)
        }
        Task {
            serverError = await mkSaveMaster(companyId: companyId, body: body, key: key)
            saving = false
            if serverError == nil { onSaved() }
        }
    }
}
