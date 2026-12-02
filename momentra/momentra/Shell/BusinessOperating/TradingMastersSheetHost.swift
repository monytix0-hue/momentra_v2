import SwiftUI

/// Trading / Distribution masters host — APK `OperatingMastersSheet` parity.
/// List + New SKU / Edit; EVENT-sourced rows promote to a table master on save.
struct TradingMastersSheetHost: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialTab: String
    var companyId: String? = nil
    var editingMasterId: String? = nil
    var accent: Color = Color(red: 0.06, green: 0.73, blue: 0.51)
    var onDismiss: () -> Void = {}
    var onSaved: () -> Void = {}

    /// Prefer the moment's projection company — shell `companyId` can be the viewer's home
    /// company (wrong) when invited into another firm's moment (Kaveri / Gate QA case).
    private var resolvedCompanyId: String? {
        let fromProjection = projection?.companyId?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let fromProjection, !fromProjection.isEmpty { return fromProjection }
        let fromProp = companyId?.trimmingCharacters(in: .whitespacesAndNewlines)
        if let fromProp, !fromProp.isEmpty { return fromProp }
        return nil
    }

    @State private var tab: MasterTab = .catalogue
    @State private var remote: [OperatingMasterPayload] = []
    @State private var formOpen = false
    @State private var editing: OperatingMasterPayload? = nil
    @State private var name = ""
    @State private var unit = "pc"
    @State private var unitCategory = "Count"
    @State private var conversion = ""
    @State private var sellPrice = ""
    @State private var purchasePrice = ""
    @State private var saleIncludes = ""
    @State private var purchaseIncludes = ""
    @State private var hsn = ""
    @State private var gstRate = ""
    @State private var hsnHits: [HsnLookupResultPayload] = []
    @State private var hsnNote: String?
    @State private var error: String?
    @State private var saving = false
    @State private var archiveConfirm = false
    @State private var loaded = false
    /// Consumer Services catalogue: packages are a SERVICE payload flag, not a new kind.
    @State private var isServicePackage = false
    // DST-FORM extras (Distribution only) — persisted in operating_master.payload.
    @State private var gstRegistration = "REGISTERED"
    @State private var phone = ""
    @State private var email = ""
    @State private var paymentTerms = ""
    @State private var address = ""
    @State private var preferred = false
    @State private var leadName = ""
    @State private var printer = ""
    /// Branch / warehouse GSTIN (Locations details) — column on operating_master.
    @State private var gstin = ""
    @State private var skuCategory = ""
    @State private var pack = ""
    @State private var masterStatus = "ACTIVE"
    // TRD-FORM extras (`5:17995` party, `5:18086` godown, `5:18165` SKU).
    @State private var partyCategory = ""
    @State private var displayOrder = ""
    @State private var holdsCategories: [String] = []
    @State private var defaultWarehouseId = ""
    @State private var barcode = ""
    @State private var trackBatch = false
    @State private var code = ""
    @State private var mrp = ""
    @State private var optionalDetailsOpen = false
    // TRD-FORM price list (`5:18290`).
    @State private var plMargin = ""
    @State private var plScheme = ""
    @State private var plMinOrder = ""
    // DST-FORM price list (`5:8094`) — reached from the Distribution Catalogue tab.
    @State private var priceLists: [OperatingPriceListPayload] = []
    @State private var priceListFormOpen = false
    @State private var plName = ""
    @State private var plChannel = ""
    @State private var plValidFrom = ""
    @State private var plValidTo = ""
    @State private var plGstRate = ""
    @State private var plStatus = "ACTIVE"
    @State private var plPrices: [String: String] = [:]
    // Manufacturing Catalogue extras (payload.reorderPoint / minStock / bom) — no migration.
    @State private var mfgKind = "SKU"
    @State private var mfgReorderPoint = ""
    @State private var mfgMinStock = ""
    @State private var mfgBom: [ManufacturingBomLine] = []
    @State private var mfgErrors: [String: String] = [:]
    /// Consumer Services P1 master extras (SERVICE / STAFF / stock payload keys; no migration).
    @State private var svcKind = "SERVICE"
    @State private var svcExtras = ConsumerP1.MasterExtras()
    @State private var svcErrors: [String: String] = [:]
    /// Suppliers vs buyers list inside the shared principals tab (TRD / DST).
    @State private var partySection: PartyMasterSection = .suppliers

    enum MasterTab: String, CaseIterable, Identifiable {
        case principals = "Principals"
        case catalogue = "Catalogue"
        case locations = "Locations"
        case invite = "Invite"
        var id: String { rawValue }

        var sheetTitle: String {
            switch self {
            case .principals: return "Business contacts"
            case .catalogue: return "Catalogue & SKU"
            case .locations: return "Warehouses & routes"
            case .invite: return "Invite & QR"
            }
        }

        var singular: String {
            switch self {
            case .principals: return "supplier or customer"
            case .catalogue: return "SKU"
            case .locations: return "warehouse or route"
            case .invite: return "invite"
            }
        }

        var whyNote: String {
            switch self {
            case .principals:
                return "Identity is stable here: a contact row is referenced by id. One record can be Supplier, Customer, or both."
            case .catalogue:
                return "A SKU carries unit precision and standing prices. A posted bill never rewrites it."
            case .locations:
                return "A route belongs to a warehouse. Moving stock between them is a transfer, not a sale."
            case .invite:
                return "Invite grants a role and its access. Joining ≠ approval ≠ payment."
            }
        }

        var masterKind: String {
            switch self {
            case .principals: return "SUPPLIER"
            case .catalogue: return "PRODUCT"
            case .locations: return "WAREHOUSE"
            case .invite: return "PERSON"
            }
        }

        var kinds: Set<String> {
            switch self {
            case .principals: return ["PRINCIPAL", "DEALER", "SUPPLIER", "BUYER", "CUSTOMER", "CHANNEL"]
            // MATERIAL / CONSUMABLE: Manufacturing raw materials and consumables (BOM inputs).
            case .catalogue: return ["SKU", "PRODUCT", "BATCH", "MATERIAL", "CONSUMABLE"]
            case .locations: return ["WAREHOUSE", "LOCATION", "ROUTE"]
            case .invite: return []
            }
        }
    }

    private var isRestaurantFood: Bool {
        (projection?.subtype ?? "").uppercased() == "RESTAURANT_FOOD"
    }

    private var isConsumerService: Bool {
        (projection?.subtype ?? "").uppercased() == "CONSUMER_SERVICE"
    }

    private var isManufacturing: Bool { ManufacturingCapture.isManufacturing(projection?.subtype) }

    /// Manufacturing catalogue (SKU · Product · Material · Consumable + reorder / BOM).
    private var manufacturingCatalogue: Bool {
        isManufacturing && tab == .catalogue
            && (editing.map { ManufacturingP1.masterKinds.contains($0.kind.uppercased()) } ?? true)
    }

    private var manufacturingMaterials: [OperatingMasterPayload] {
        var seen = Set<String>()
        return ManufacturingP1.materialMasters(remote + (projection?.masters ?? [])).filter {
            $0.id != editing?.id && seen.insert($0.id).inserted
        }
    }

    /// Default kind stays PRODUCT / WAREHOUSE outside restaurant / consumer chrome.
    private var effectiveMasterKind: String {
        if manufacturingCatalogue { return mfgKind }
        if isConsumerService {
            switch tab {
            case .catalogue: return svcKind
            case .locations: return "LOCATION"
            case .principals: return "CUSTOMER"
            case .invite: return tab.masterKind
            }
        }
        if partySectionsEnabled { return partySection.createKind(distribution: isDistribution) }
        guard isRestaurantFood else { return tab.masterKind }
        switch tab {
        case .catalogue: return "MENU_DISH"
        case .locations: return "STATION"
        default: return tab.masterKind
        }
    }

    /// Kind the Consumer P1 extras apply to (the stored kind when editing a table master).
    private var consumerMasterKind: String {
        if let editing, !promoteFromEvent { return editing.kind.uppercased() }
        return effectiveMasterKind.uppercased()
    }

    private var consumerStock: [OperatingMasterPayload] {
        var seen = Set<String>()
        return ConsumerP1.stockMasters(remote + (projection?.masters ?? [])).filter {
            $0.id != editing?.id && seen.insert($0.id).inserted
        }
    }

    private var effectiveKinds: Set<String> {
        if partySectionsEnabled { return partySection.kinds }
        var kinds = tab.kinds
        if isConsumerService {
            switch tab {
            case .catalogue: kinds.insert("SERVICE")
            case .locations: kinds.insert("STAFF")
            default: break
            }
        }
        if isRestaurantFood {
            switch tab {
            case .catalogue: kinds.insert("MENU_DISH")
            case .locations: kinds.insert("STATION")
            default: break
            }
        }
        return kinds
    }

    private var rows: [OperatingMasterPayload] {
        let kinds = effectiveKinds
        guard !kinds.isEmpty else { return [] }
        let fromTable = remote.filter { kinds.contains($0.kind.uppercased()) }
        let seen = Set(fromTable.map { "\($0.kind.uppercased())|\($0.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())" })
        let fromEvents = (projection?.masters ?? []).filter {
            kinds.contains($0.kind.uppercased())
                && !seen.contains("\($0.kind.uppercased())|\($0.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())")
        }
        return (fromTable + fromEvents).sorted {
            $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending
        }
    }

    private var brand: String {
        projection?.title?.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank ?? "this moment"
    }

    private var isDistribution: Bool {
        (projection?.subtype ?? "").caseInsensitiveCompare("DISTRIBUTION_DEALERSHIP") == .orderedSame
    }

    /// Trading · Northstar (TRD-MASTER / TRD-FORM) — party / godown / SKU extras + price lists.
    private var isTrading: Bool { TradingMasterExtras.isTrading(projection?.subtype) }

    /// Masters that carry payload extras, status and price lists.
    private var usesExtras: Bool { isDistribution || isTrading }

    /// Split supplier / buyer lists on Trading and Distribution. Role is master `kind`.
    private var partySectionsEnabled: Bool { usesExtras && tab == .principals && !isConsumerService }

    /// Per-moment Create SKU / masters surface tokens (replaces hardcoded navy).
    private var palette: OperatingMasterPalette { OperatingMasterPalette.forSubtype(projection?.subtype) }

    private var trdTab: TradingMasterExtras.Tab {
        switch tab {
        case .principals: return .principals
        case .catalogue: return .catalogue
        case .locations: return .locations
        case .invite: return .invite
        }
    }

    private var sheetTitle: String {
        if isConsumerService {
            switch tab {
            case .principals: return "Clients"
            case .catalogue: return "Services catalogue"
            case .locations: return "Rooms & Staff"
            case .invite: return "Invite & QR"
            }
        }
        return isTrading ? TradingMasterExtras.tabTitle(trdTab) : tab.sheetTitle
    }

    private var consumerSingular: String {
        switch tab {
        case .principals: return "client"
        case .catalogue: return "service"
        case .locations: return "room or staff"
        case .invite: return "invite"
        }
    }
    private var whyNote: String { isTrading ? TradingMasterExtras.tabNote(trdTab) : tab.whyNote }
    private var priceListTitle: String { isTrading ? "Create price list" : "New price list" }

    private var promoteFromEvent: Bool { (editing?.source ?? "") == "EVENT" }
    private var tableBacked: Bool { editing != nil && !promoteFromEvent }

    /// MKT Client (CLIENT_CAMPAIGN) masters: Clients & vendors · Services & rate card · Channels & teams · Invite & QR.
    private var isClientMarketing: Bool {
        (projection?.subtype ?? "").uppercased() == "CLIENT_CAMPAIGN"
    }

    /// MKT Own (OWN_BUSINESS_CAMPAIGN) masters: Vendors & creators · Vendor rates · Channels & teams · Invite & QR.
    private var isOwnMarketing: Bool {
        (projection?.subtype ?? "").uppercased() == MarketingVariant.ownSubtype
    }

    @ViewBuilder
    var body: some View {
        if isClientMarketing || isOwnMarketing {
            MarketingClientMastersView(
                momentId: momentId,
                projection: projection,
                initialTab: initialTab,
                companyId: resolvedCompanyId,
                onDismiss: onDismiss,
                onSaved: onSaved,
                variant: isOwnMarketing ? .own : .client
            )
        } else {
            tradingBody
        }
    }

    private var tradingBody: some View {
        NavigationStack {
            Group {
                if priceListFormOpen {
                    priceListFormBody
                } else if formOpen {
                    formBody
                } else {
                    listBody
                }
            }
            .background(palette.canvasColor.ignoresSafeArea())
            .navigationTitle(priceListFormOpen ? priceListTitle : (formOpen ? formNavTitle : sheetTitle))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar(formOpen && tab == .catalogue ? .hidden : .automatic, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(formOpen || priceListFormOpen ? "Back" : "Close") {
                        if priceListFormOpen {
                            priceListFormOpen = false
                            clearPriceListForm()
                        } else if formOpen {
                            formOpen = false
                            editing = nil
                            clearForm()
                        } else {
                            onDismiss()
                        }
                    }
                    .foregroundStyle(accent)
                }
            }
            .task {
                resolveInitialTab()
                await reloadMasters()
                if !loaded, let id = editingMasterId, !id.isEmpty {
                    loaded = true
                    if let hit = rows.first(where: { $0.id == id })
                        ?? projection?.masters?.first(where: { $0.id == id }) {
                        openEdit(hit)
                    }
                }
            }
            .confirmationDialog(
                "Archive this master?",
                isPresented: $archiveConfirm,
                titleVisibility: .visible
            ) {
                Button("Archive", role: .destructive) {
                    Task { await archiveMaster() }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("Archived masters leave pickers; posted history stays linked.")
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }

    private var formNavTitle: String {
        if isConsumerService {
            if promoteFromEvent { return "Save as \(consumerSingular)" }
            if editing != nil { return "Edit \(editing?.name ?? consumerSingular)" }
            return "New \(consumerSingular)"
        }
        if promoteFromEvent { return "Save as \(tab.singular)" }
        if editing != nil { return "Edit \(editing?.name ?? tab.singular)" }
        if partySectionsEnabled {
            return partySection.formTitle(distribution: isDistribution, editingName: nil)
        }
        if isTrading { return TradingMasterExtras.formTitle(trdTab, editingName: nil) }
        return "New \(tab.singular)"
    }

    private var partySectionBar: some View {
        HStack(spacing: 8) {
            ForEach(PartyMasterSection.allCases) { section in
                let on = partySection == section
                Button {
                    partySection = section
                } label: {
                    Text(section.title(distribution: isDistribution))
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(on ? Color.black : Color.white.opacity(0.9))
                        .padding(.horizontal, 14)
                        .padding(.vertical, 8)
                        .background(on ? accent : palette.insetColor)
                        .clipShape(Capsule())
                }
                .buttonStyle(.plain)
            }
        }
    }

    private var listBody: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(sheetTitle)
                    .font(.system(size: 24, weight: .semibold))
                    .foregroundStyle(.white)
                if tab != .invite {
                    Text("\(rows.count) record\(rows.count == 1 ? "" : "s") · \(brand)")
                        .font(.system(size: 12))
                        .foregroundStyle(Color.white.opacity(0.55))
                }

                if tab == .invite {
                    BusinessInviteQrView(
                        momentId: momentId,
                        title: brand,
                        viewerRole: projection?.role,
                        companyIdHint: resolvedCompanyId,
                        accent: accent,
                        distribution: isDistribution,
                        showIntroHeader: true,
                        onError: { error = $0 }
                    )
                } else if resolvedCompanyId == nil {
                    Text("Masters need a company. This moment is not attached to one yet.")
                        .font(.system(size: 13))
                        .foregroundStyle(Color.white.opacity(0.6))
                } else {
                    if partySectionsEnabled {
                        partySectionBar
                    }
                    Button {
                        editing = nil
                        clearForm()
                        formOpen = true
                    } label: {
                        Text(partySectionsEnabled
                             ? partySection.newCta(distribution: isDistribution)
                             : (isTrading ? TradingMasterExtras.newCta(trdTab) : "New \(tab.singular)"))
                            .font(.system(size: 15, weight: .semibold))
                            .foregroundStyle(.black)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(accent)
                            .clipShape(RoundedRectangle(cornerRadius: 14))
                    }
                    .buttonStyle(.plain)

                    if rows.isEmpty {
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Nothing here yet")
                                .font(.system(size: 15, weight: .semibold))
                                .foregroundStyle(.white)
                            Text("Add the first row and it becomes pickable on every capture sheet.")
                                .font(.system(size: 12))
                                .foregroundStyle(Color.white.opacity(0.55))
                        }
                        .padding(14)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.insetColor)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                    }

                    ForEach(rows) { master in
                        Button {
                            openEdit(master)
                        } label: {
                            masterRow(master)
                        }
                        .buttonStyle(.plain)
                    }

                    if tab == .catalogue && usesExtras {
                        priceListSection
                    }

                    Text("Why: \(whyNote)")
                        .font(.system(size: 11))
                        .foregroundStyle(Color.white.opacity(0.45))
                        .padding(.top, 8)
                }

                if let error {
                    Text(error).font(.system(size: 12)).foregroundStyle(.red.opacity(0.9))
                }
            }
            .padding(16)
        }
    }

    private func masterRow(_ master: OperatingMasterPayload) -> some View {
        let meta = [
            master.unit.flatMap { $0.isEmpty ? nil : "per \($0)" },
            master.sellPrice.flatMap { $0.isEmpty ? nil : "sell \($0)" },
            master.purchasePrice.flatMap { $0.isEmpty ? nil : "buy \($0)" },
            master.gstRate.flatMap { $0.isEmpty ? nil : "GST \($0)%" },
            master.hsn.flatMap { $0.isEmpty ? nil : "HSN \($0)" },
        ].compactMap { $0 }.joined(separator: " · ")
        let fromEvent = (master.source ?? "") == "EVENT"
        return HStack(spacing: 10) {
            Text(String(master.kind.prefix(2)))
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(accent)
                .frame(width: 30, height: 30)
                .background(accent.opacity(0.16))
                .clipShape(RoundedRectangle(cornerRadius: 9))
            VStack(alignment: .leading, spacing: 2) {
                Text(master.name.isEmpty ? "Unnamed \(master.kind.lowercased())" : master.name)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(.white)
                    .lineLimit(1)
                Text(
                    meta.isEmpty
                        ? (fromEvent ? "From a posted record · tap to save as SKU" : "No price or GST set")
                        : meta
                )
                .font(.system(size: 11))
                .foregroundStyle(Color.white.opacity(0.55))
                .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if fromEvent {
                Text("From record")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(Color.white.opacity(0.85))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .overlay(
                        Capsule().stroke(Color.white.opacity(0.2), lineWidth: 1)
                    )
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(palette.insetColor)
        .clipShape(RoundedRectangle(cornerRadius: 14))
        .overlay(
            RoundedRectangle(cornerRadius: 14)
                .stroke(Color.white.opacity(0.08), lineWidth: 1)
        )
    }


    private var skuSaveLabel: String {
        if saving { return "Saving…" }
        if editing != nil && !promoteFromEvent { return "Update SKU" }
        return "Save SKU"
    }

    private var skuFormCanSave: Bool {
        CreateSkuRules.canSave(name: name, unit: unit, conversion: conversion)
    }

    private var optionalFilledCount: Int {
        [
            !barcode.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
            !defaultWarehouseId.isEmpty,
            trackBatch,
            usesExtras && masterStatus.uppercased() == "INACTIVE",
        ].filter { $0 }.count
    }

    private var catalogueWarehouses: [OperatingMasterPayload] {
        var seen = Set<String>()
        return (remote + (projection?.masters ?? [])).filter {
            ["WAREHOUSE", "LOCATION"].contains($0.kind.uppercased()) && seen.insert($0.id).inserted
        }
    }

    private var skuFormBody: some View {
        VStack(spacing: 0) {
            skuFormHeader
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    skuIdentityCard
                    skuUnitsCard
                    skuPricingCard
                    skuOptionalCard
                    if manufacturingCatalogue {
                        ManufacturingMasterExtrasCard(
                            palette: palette,
                            kind: $mfgKind,
                            kindEditable: editing == nil || promoteFromEvent,
                            reorderPoint: $mfgReorderPoint,
                            minStock: $mfgMinStock,
                            bom: $mfgBom,
                            materials: manufacturingMaterials,
                            errors: mfgErrors
                        )
                    }
                    if isConsumerService {
                        if editing == nil || promoteFromEvent {
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: 6) {
                                    ForEach(ConsumerP1.catalogueKinds, id: \.self) { option in
                                        let on = svcKind == option
                                        Button { svcKind = option } label: {
                                            Text(ConsumerP1.catalogueKindLabel(option))
                                                .font(.system(size: 12, weight: .semibold))
                                                .foregroundStyle(on ? palette.onAccent : palette.inkColor)
                                                .padding(.horizontal, 10)
                                                .padding(.vertical, 7)
                                                .background(on ? palette.accentColor : palette.insetColor)
                                                .clipShape(RoundedRectangle(cornerRadius: 10))
                                        }
                                        .buttonStyle(.plain)
                                    }
                                }
                            }
                        }
                        ConsumerMasterExtrasCard(
                            palette: palette,
                            kind: consumerMasterKind,
                            extras: $svcExtras,
                            stock: consumerStock,
                            errors: svcErrors
                        )
                    }
                    if isConsumerService && consumerMasterKind == "SERVICE" {
                        Toggle(isOn: $isServicePackage) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Package")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundStyle(palette.inkColor)
                                Text("Packages are a SERVICE payload flag, not a new master kind.")
                                    .font(.system(size: 11))
                                    .foregroundStyle(palette.bodyColor)
                            }
                        }
                        .tint(palette.accentColor)
                        .padding(14)
                        .background(palette.surfaceColor)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.borderColor, lineWidth: 1))
                    }
                    if let error {
                        Text(error).font(.system(size: 12)).foregroundStyle(Color(red: 0.97, green: 0.44, blue: 0.44))
                    }
                    if tableBacked, resolvedCompanyId != nil, editing?.version != nil {
                        Button("Archive") { archiveConfirm = true }
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(Color(red: 0.97, green: 0.44, blue: 0.44))
                    }
                    Spacer(minLength: 12)
                }
                .padding(16)
            }
            .scrollDismissesKeyboard(.interactively)
            skuFormCta
        }
        .background(palette.canvasColor.ignoresSafeArea())
    }

    private var skuFormHeader: some View {
        HStack(alignment: .center, spacing: 10) {
            VStack(alignment: .leading, spacing: 6) {
                Text(palette.badge)
                    .font(.system(size: 10, weight: .semibold))
                    .tracking(0.4)
                    .foregroundStyle(palette.accentColor)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(palette.accentColor.opacity(0.16))
                    .overlay(Capsule().stroke(palette.accentSoftColor.opacity(0.6), lineWidth: 1))
                    .clipShape(Capsule())
                Text(formNavTitle)
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(palette.inkColor)
            }
            Spacer()
            Button {
                formOpen = false
                editing = nil
                clearForm()
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(palette.inkColor)
                    .frame(width: 36, height: 36)
                    .background(palette.insetColor)
                    .clipShape(Circle())
                    .overlay(Circle().stroke(palette.borderColor, lineWidth: 1))
            }
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(palette.canvasColor)
    }

    private var skuFormCta: some View {
        VStack(spacing: 8) {
            Button {
                Task { await saveMaster() }
            } label: {
                Text(skuSaveLabel)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(skuFormCanSave && !saving ? palette.onAccent : palette.onAccent.opacity(0.5))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(skuFormCanSave && !saving ? palette.accentColor : palette.accentColor.opacity(0.4))
                    .clipShape(RoundedRectangle(cornerRadius: 14))
            }
            .buttonStyle(.plain)
            .disabled(saving || !skuFormCanSave)
            if usesExtras {
                Text("Master saved · now in Products and the SKU browser")
                    .font(.system(size: 10))
                    .foregroundStyle(palette.bodyColor)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(palette.surfaceColor)
        .overlay(alignment: .top) { Rectangle().fill(palette.borderColor).frame(height: 1) }
    }

    private var skuIdentityCard: some View {
        skuSection("Identity") {
            skuField("Name *", text: $name, placeholder: "e.g. Aashirvaad Atta 10 kg")
            skuField("Code", text: $code, placeholder: "Optional SKU code")
            if usesExtras {
                skuChipRow("Category", options: (isTrading ? TradingMasterExtras.skuCategories : DistributionMasterExtras.skuCategories).map { ($0, $0) }, selection: $skuCategory, clearsIfSame: true)
                skuField("Pack / case size", text: $pack, placeholder: "Optional, e.g. 10×1 kg")
            }
        }
    }

    private var skuUnitsCard: some View {
        skuSection("Units & packaging") {
            Text("Unit category")
                .font(.system(size: 11))
                .foregroundStyle(palette.bodyColor)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(OperatingSeedUoms.categories, id: \.self) { cat in
                        let on = unitCategory == cat
                        Button {
                            unitCategory = cat
                            let entries = OperatingSeedUoms.entries(category: cat)
                            let stillValid = entries.contains {
                                $0.code == unit || $0.label.compare(unit, options: .caseInsensitive) == .orderedSame
                            }
                            if !stillValid, let first = entries.first {
                                unit = first.code
                                conversion = CreateSkuRules.conversionAfterSelecting(unit: first.code, current: conversion)
                            }
                        } label: {
                            Text(cat)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(on ? palette.onAccent : palette.inkColor)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 7)
                                .background(on ? palette.accentColor : palette.insetColor)
                                .overlay(Capsule().stroke(on ? palette.accentColor : palette.borderColor, lineWidth: 1))
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            Text("Unit")
                .font(.system(size: 11))
                .foregroundStyle(palette.bodyColor)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 88), spacing: 8)], spacing: 8) {
                ForEach(OperatingSeedUoms.entries(category: unitCategory)) { entry in
                    let on = unit == entry.code || unit.compare(entry.label, options: .caseInsensitive) == .orderedSame
                    Button {
                        unit = entry.code
                        conversion = CreateSkuRules.conversionAfterSelecting(unit: entry.code, current: conversion)
                    } label: {
                        HStack(spacing: 4) {
                            if on {
                                Image(systemName: "checkmark")
                                    .font(.system(size: 10, weight: .bold))
                            }
                            Text(entry.label)
                                .font(.system(size: 12, weight: on ? .semibold : .medium))
                        }
                        .foregroundStyle(on ? palette.onAccent : palette.inkColor)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                        .padding(.horizontal, 8)
                        .background(on ? palette.accentColor : palette.insetColor)
                        .overlay(RoundedRectangle(cornerRadius: 10).stroke(on ? palette.accentColor : palette.borderColor, lineWidth: 1))
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    .buttonStyle(.plain)
                }
            }
            if CreateSkuRules.needsPackConversion(unit) {
                skuField("Conversion to base", text: $conversion, placeholder: "How many base units this pack holds", keyboard: .decimalPad)
                Text("Required for pack, box, carton and dozen. Dozen defaults to 12.")
                    .font(.system(size: 11))
                    .foregroundStyle(palette.bodyColor)
            } else {
                Text("Base unit — no conversion needed")
                    .font(.system(size: 11))
                    .foregroundStyle(palette.bodyColor)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(palette.accentColor.opacity(0.12))
                    .clipShape(RoundedRectangle(cornerRadius: 8))
            }
        }
    }

    private var skuPricingCard: some View {
        skuSection("Pricing & tax") {
            HStack(alignment: .top, spacing: 8) {
                skuField("Sell price", text: $sellPrice, placeholder: "0.00", keyboard: .decimalPad, prefix: "₹")
                skuField("Purchase price", text: $purchasePrice, placeholder: "0.00", keyboard: .decimalPad, prefix: "₹")
                skuField("MRP", text: $mrp, placeholder: "0.00", keyboard: .decimalPad, prefix: "₹")
            }
            skuIncludesChips
            HStack(alignment: .top, spacing: 8) {
                skuField("HSN", text: $hsn, placeholder: "2/4/6/8 digits", keyboard: .numberPad)
                    .onChange(of: hsn) { _, value in
                        let digits = String(value.filter(\.isNumber).prefix(8))
                        if digits != value { hsn = digits }
                        Task { await searchHsn(digits) }
                    }
                skuField("GST %", text: $gstRate, placeholder: "e.g. 18", keyboard: .decimalPad)
            }
            ForEach(hsnHits.prefix(6), id: \.code) { row in
                Button {
                    hsn = String(row.code.filter(\.isNumber).prefix(8))
                    if let rate = row.gstRate, !rate.isEmpty { gstRate = rate }
                    hsnHits = []
                } label: {
                    Text([row.code, row.description, row.gstRate.map { "\($0)%" }].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "))
                        .font(.system(size: 12))
                        .foregroundStyle(palette.inkColor)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(10)
                        .background(palette.insetColor)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                }
                .buttonStyle(.plain)
            }
            if let hsnNote, !hsnNote.isEmpty {
                Text(hsnNote)
                    .font(.system(size: 11))
                    .foregroundStyle(palette.bodyColor)
            }
        }
    }

    private var skuIncludesChips: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("GST pricing")
                .font(.system(size: 11))
                .foregroundStyle(palette.bodyColor)
            HStack(spacing: 6) {
                ForEach(["Default", "Included", "Added"], id: \.self) { label in
                    let selected = (label == "Default" && saleIncludes.isEmpty) || saleIncludes == label
                    Button {
                        let value = label == "Default" ? "" : label
                        saleIncludes = value
                        purchaseIncludes = value
                    } label: {
                        Text(label)
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(selected ? palette.onAccent : palette.inkColor)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 7)
                            .background(selected ? palette.accentColor : palette.insetColor)
                            .overlay(Capsule().stroke(selected ? palette.accentColor : palette.borderColor, lineWidth: 1))
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var skuOptionalCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            Button {
                optionalDetailsOpen.toggle()
            } label: {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("OPTIONAL DETAILS")
                            .font(.system(size: 10, weight: .semibold))
                            .tracking(1.1)
                            .foregroundStyle(palette.bodyColor)
                        if optionalFilledCount > 0 {
                            Text("\(optionalFilledCount) filled")
                                .font(.system(size: 11))
                                .foregroundStyle(palette.accentColor)
                        }
                    }
                    Spacer()
                    Image(systemName: optionalDetailsOpen ? "chevron.up" : "chevron.down")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(palette.bodyColor)
                }
            }
            .buttonStyle(.plain)
            if optionalDetailsOpen {
                skuField("Barcode", text: $barcode, placeholder: "EAN / UPC (optional)", keyboard: .numberPad)
                if !catalogueWarehouses.isEmpty {
                    skuChipRow(
                        "Default warehouse",
                        options: catalogueWarehouses.map { ($0.name, $0.id) },
                        selection: $defaultWarehouseId,
                        clearsIfSame: true
                    )
                }
                skuChipRow(
                    "Track batch / expiry",
                    options: [("On", "ON"), ("Off", "OFF")],
                    selection: Binding(
                        get: { trackBatch ? "ON" : "OFF" },
                        set: { trackBatch = $0 == "ON" }
                    ),
                    clearsIfSame: false
                )
                if usesExtras {
                    skuChipRow(
                        "Status",
                        options: [("Active", "ACTIVE"), ("Inactive", "INACTIVE")],
                        selection: $masterStatus,
                        clearsIfSame: false
                    )
                }
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.surfaceColor)
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.borderColor, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }

    private func skuSection<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title.uppercased())
                .font(.system(size: 10, weight: .semibold))
                .tracking(1.1)
                .foregroundStyle(palette.bodyColor)
            content()
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.surfaceColor)
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.borderColor, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 16))
    }

    private func skuField(_ label: String, text: Binding<String>, placeholder: String, keyboard: UIKeyboardType = .default, prefix: String? = nil) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.system(size: 11))
                .foregroundStyle(palette.bodyColor)
            HStack(spacing: 6) {
                if let prefix {
                    Text(prefix).font(.system(size: 14)).foregroundStyle(palette.bodyColor)
                }
                TextField(placeholder, text: text)
                    .textFieldStyle(.plain)
                    .keyboardType(keyboard)
                    .foregroundStyle(palette.inkColor)
            }
            .padding(12)
            .background(palette.insetColor)
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(palette.borderColor, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func skuChipRow(_ label: String, options: [(String, String)], selection: Binding<String>, clearsIfSame: Bool) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label)
                .font(.system(size: 11))
                .foregroundStyle(palette.bodyColor)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 88), spacing: 6)], alignment: .leading, spacing: 6) {
                ForEach(options, id: \.1) { caption, value in
                    let on = selection.wrappedValue.compare(value, options: .caseInsensitive) == .orderedSame
                    Button {
                        if clearsIfSame, on {
                            selection.wrappedValue = ""
                        } else {
                            selection.wrappedValue = value
                        }
                    } label: {
                        Text(caption)
                            .font(.system(size: 12))
                            .foregroundStyle(on ? palette.onAccent : palette.inkColor)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 7)
                            .background(on ? palette.accentColor : palette.insetColor)
                            .overlay(RoundedRectangle(cornerRadius: 10).stroke(on ? palette.accentColor : palette.borderColor, lineWidth: 1))
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var formBody: some View {
        Group {
            if tab == .catalogue {
                skuFormBody
            } else {
                legacyFormBody
            }
        }
    }

    private var legacyFormBody: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text(formNavTitle)
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundStyle(palette.inkColor)

                if partySectionsEnabled {
                    partySectionBar
                }

                TextField("Name", text: $name)
                    .textFieldStyle(.plain)
                    .padding(12)
                    .background(palette.insetColor)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                    .foregroundStyle(palette.inkColor)

                if isDistribution {
                    distributionExtras
                } else if isTrading {
                    tradingExtras
                }
                if isConsumerService && consumerMasterKind == "STAFF" {
                    ConsumerMasterExtrasCard(
                        palette: palette,
                        kind: consumerMasterKind,
                        extras: $svcExtras,
                        stock: [],
                        errors: svcErrors
                    )
                }

                if let error {
                    Text(error).font(.system(size: 12)).foregroundStyle(.red.opacity(0.9))
                }

                Button(saving ? "Saving…" : (partySectionsEnabled ? partySection.saveCta(distribution: isDistribution) : (isTrading ? TradingMasterExtras.saveCta(trdTab) : (promoteFromEvent || editing == nil ? "Create" : "Save changes")))) {
                    Task { await saveMaster() }
                }
                .disabled(saving || name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(palette.onAccent)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(accent)
                .clipShape(RoundedRectangle(cornerRadius: 14))

                if tableBacked, resolvedCompanyId != nil, editing?.version != nil {
                    Button("Archive") { archiveConfirm = true }
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(Color(red: 0.97, green: 0.44, blue: 0.44))
                }
            }
            .padding(16)
        }
    }

    private var catalogueFields: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Base unit")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.55))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(OperatingSeedUoms.categories, id: \.self) { cat in
                        Button {
                            unitCategory = cat
                            if let first = OperatingSeedUoms.entries(category: cat).first {
                                unit = first.code
                            }
                            if !OperatingSeedUoms.needsPackConversion(unit) {
                                conversion = ""
                            }
                        } label: {
                            Text(cat)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(unitCategory == cat ? Color.black : Color.white.opacity(0.85))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(unitCategory == cat ? accent : palette.insetColor)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 88), spacing: 8)], spacing: 8) {
                ForEach(OperatingSeedUoms.entries(category: unitCategory)) { entry in
                    Button {
                        unit = entry.code
                        if !OperatingSeedUoms.needsPackConversion(entry.code) {
                            conversion = ""
                        }
                    } label: {
                        Text(entry.label)
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(unit == entry.code ? Color.black : Color.white.opacity(0.9))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .padding(.horizontal, 8)
                            .background(unit == entry.code ? accent : palette.insetColor)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    .buttonStyle(.plain)
                }
            }
            if OperatingSeedUoms.needsPackConversion(unit) {
                TextField("Units of base (e.g. pc) per pack", text: $conversion)
                    .textFieldStyle(.plain)
                    .padding(12)
                    .background(palette.insetColor)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                    .foregroundStyle(.white)
            }
            Text("Sale / purchase prices & GST (optional)")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.55))
            TextField("Sale price", text: $sellPrice)
                .keyboardType(.decimalPad)
                .textFieldStyle(.plain)
                .padding(12)
                .background(palette.insetColor)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(.white)
            TextField("Purchase price", text: $purchasePrice)
                .keyboardType(.decimalPad)
                .textFieldStyle(.plain)
                .padding(12)
                .background(palette.insetColor)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(.white)
            // Sale and purchase GST inclusion are the same on a SKU.
            includesChips("GST", selection: Binding(
                get: {
                    if !saleIncludes.isEmpty { return saleIncludes }
                    return purchaseIncludes
                },
                set: { value in
                    saleIncludes = value
                    purchaseIncludes = value
                }
            ))
            TextField("HSN (2/4/6/8)", text: $hsn)
                .keyboardType(.numberPad)
                .textFieldStyle(.plain)
                .padding(12)
                .background(palette.insetColor)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(.white)
                .onChange(of: hsn) { _, value in
                    let digits = String(value.filter(\.isNumber).prefix(8))
                    if digits != value { hsn = digits }
                    Task { await searchHsn(digits) }
                }
            ForEach(hsnHits.prefix(6), id: \.code) { row in
                Button {
                    hsn = String(row.code.filter(\.isNumber).prefix(8))
                    if let rate = row.gstRate, !rate.isEmpty { gstRate = rate }
                    hsnHits = []
                } label: {
                    Text([row.code, row.description, row.gstRate.map { "\($0)%" }].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "))
                        .font(.system(size: 12))
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(10)
                        .background(palette.insetColor)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                }
                .buttonStyle(.plain)
            }
            if let hsnNote, !hsnNote.isEmpty {
                Text(hsnNote)
                    .font(.system(size: 11))
                    .foregroundStyle(Color.white.opacity(0.45))
            }
            TextField("GST rate % (optional)", text: $gstRate)
                .keyboardType(.decimalPad)
                .textFieldStyle(.plain)
                .padding(12)
                .background(palette.insetColor)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(.white)
        }
    }

    private func resolveInitialTab() {
        tab = MasterTab.allCases.first {
            initialTab.localizedCaseInsensitiveContains($0.rawValue)
                || ($0 == .catalogue && (
                    initialTab.localizedCaseInsensitiveContains("SKU")
                        || initialTab.localizedCaseInsensitiveContains("Catalogue")
                        || initialTab.localizedCaseInsensitiveContains("Product")
                ))
                || ($0 == .locations && (
                    initialTab.localizedCaseInsensitiveContains("Warehouse")
                        || initialTab.localizedCaseInsensitiveContains("Location")
                ))
                || ($0 == .invite && initialTab.localizedCaseInsensitiveContains("Invite"))
                || ($0 == .principals && (
                    initialTab.localizedCaseInsensitiveContains("Principal")
                        || initialTab.localizedCaseInsensitiveContains("Supplier")
                        || initialTab.localizedCaseInsensitiveContains("Contact")
                ))
        } ?? .catalogue
    }

    private func openEdit(_ master: OperatingMasterPayload) {
        editing = master
        name = master.name
        code = master.code ?? ""
        unit = master.unit ?? "pc"
        unitCategory = CreateSkuRules.category(forUnit: unit)
        conversion = {
            let existing = master.conversionToBase ?? ""
            if !existing.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { return existing }
            return CreateSkuRules.defaultConversion(unit) ?? ""
        }()
        sellPrice = master.sellPrice ?? ""
        purchasePrice = master.purchasePrice ?? ""
        mrp = master.mrp ?? ""
        hsn = master.hsn ?? ""
        gstRate = master.gstRate ?? ""
        let includesWire = master.salePriceIncludesGst
            ?? master.purchasePriceIncludesGst
            ?? master.priceIncludesGst
        let includesLabel: String = {
            guard let includesWire else { return "" }
            switch includesWire {
            case "YES": return "Included"
            case "NO": return "Added"
            default: return ""
            }
        }()
        saleIncludes = includesLabel
        purchaseIncludes = includesLabel
        let extras = master.payload?.mapValues { $0.value }
        phone = DistributionMasterExtras.string(extras, "phone")
        email = DistributionMasterExtras.string(extras, "email")
        paymentTerms = DistributionMasterExtras.string(extras, "paymentTerms")
        address = DistributionMasterExtras.string(extras, "address")
        preferred = DistributionMasterExtras.bool(extras, "preferred")
        gstRegistration = master.gstRegistration?.nilIfBlank
            ?? DistributionMasterExtras.string(extras, "gstRegistration").nilIfBlank
            ?? "REGISTERED"
        leadName = DistributionMasterExtras.string(extras, "leadName")
        printer = DistributionMasterExtras.string(extras, "printer")
        gstin = (master.gstin ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        skuCategory = master.category?.nilIfBlank ?? DistributionMasterExtras.string(extras, "category")
        pack = DistributionMasterExtras.string(extras, "pack")
        masterStatus = (master.status ?? "").uppercased() == "INACTIVE" ? "INACTIVE" : "ACTIVE"
        partyCategory = DistributionMasterExtras.string(extras, "partyCategory")
        displayOrder = {
            switch extras?["displayOrder"] {
            case let i as Int: return String(i)
            case let d as Double: return String(Int(d))
            case let s as String: return s
            default: return ""
            }
        }()
        holdsCategories = TradingMasterExtras.strings(extras, "holdsCategories")
        defaultWarehouseId = DistributionMasterExtras.string(extras, "defaultWarehouseMasterId")
        barcode = (master.barcode ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? DistributionMasterExtras.string(extras, "barcode")
            : (master.barcode ?? "")
        trackBatch = master.tracked == true || DistributionMasterExtras.bool(extras, "trackBatch")
        isServicePackage = DistributionMasterExtras.bool(extras, "isPackage")
            || DistributionMasterExtras.bool(extras, "package")
        svcExtras = ConsumerP1.extrasFromPayload(extras)
        svcKind = ConsumerP1.catalogueKinds.contains(master.kind.uppercased()) ? master.kind.uppercased() : "SERVICE"
        svcErrors = [:]
        mfgKind = ManufacturingP1.masterKinds.contains(master.kind.uppercased()) ? master.kind.uppercased() : "SKU"
        mfgReorderPoint = ManufacturingP1.readPayloadDecimal(extras, "reorderPoint")
        mfgMinStock = ManufacturingP1.readPayloadDecimal(extras, "minStock")
        mfgBom = ManufacturingP1.bomFromPayload(extras)
        mfgErrors = [:]
        if partySectionsEnabled {
            partySection = PartyMasterSection.section(forKind: master.kind)
        }
        formOpen = true
    }

    private func clearForm() {
        name = ""
        code = ""
        unit = "pc"
        unitCategory = "Count"
        conversion = ""
        sellPrice = ""
        purchasePrice = ""
        mrp = ""
        optionalDetailsOpen = false
        saleIncludes = ""
        purchaseIncludes = ""
        hsn = ""
        gstRate = ""
        hsnHits = []
        hsnNote = nil
        isServicePackage = false
        svcExtras = ConsumerP1.MasterExtras()
        svcKind = "SERVICE"
        svcErrors = [:]
        error = nil
        gstRegistration = "REGISTERED"
        phone = ""
        email = ""
        paymentTerms = ""
        address = ""
        preferred = false
        leadName = ""
        printer = ""
        gstin = ""
        skuCategory = ""
        pack = ""
        masterStatus = "ACTIVE"
        partyCategory = ""
        displayOrder = ""
        holdsCategories = []
        defaultWarehouseId = ""
        barcode = ""
        trackBatch = false
        mfgKind = "SKU"
        mfgReorderPoint = ""
        mfgMinStock = ""
        mfgBom = []
        mfgErrors = [:]
    }

    private func clearPriceListForm() {
        plName = ""
        plChannel = ""
        plValidFrom = ""
        plValidTo = ""
        plGstRate = ""
        plStatus = "ACTIVE"
        plPrices = [:]
        plMargin = ""
        plScheme = ""
        plMinOrder = ""
        error = nil
    }

    private func reloadMasters() async {
        guard let companyId = resolvedCompanyId, !companyId.isEmpty else { return }
        do {
            var payload = try await APIClient.shared.listOperatingMasters(
                companyId: companyId,
                momentId: momentId
            )
            // Backfill setup DC location → WAREHOUSE when Locations is empty.
            if tab == .locations {
                let locKinds: Set<String> = ["WAREHOUSE", "LOCATION", "ROUTE"]
                let hasLoc = payload.items.contains { locKinds.contains($0.kind.uppercased()) }
                    || (projection?.masters ?? []).contains { locKinds.contains($0.kind.uppercased()) }
                let setupLoc = projection?.location?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
                if !hasLoc, !setupLoc.isEmpty {
                    var body = OperatingMasterCreateBody(kind: "WAREHOUSE", name: setupLoc)
                    body.momentId = momentId
                    _ = try? await APIClient.shared.createOperatingMaster(
                        companyId: companyId,
                        body: body,
                        idempotencyKey: "setup-loc-\(momentId)-\(setupLoc.lowercased())"
                    )
                    if let again = try? await APIClient.shared.listOperatingMasters(
                        companyId: companyId,
                        momentId: momentId
                    ) {
                        payload = again
                    }
                }
            }
            remote = payload.items
            if usesExtras && tab == .catalogue,
               let lists = try? await APIClient.shared.listOperatingPriceLists(companyId: companyId, momentId: momentId) {
                priceLists = lists.items
            }
            error = nil
        } catch {
            // Keep projection-derived fallback rows when the company list fails.
            self.error = nil
        }
    }

    private func saveMaster() async {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        guard let companyId = resolvedCompanyId else {
            error = "Masters need a company."
            return
        }
        if tab == .catalogue, !CreateSkuRules.canSave(name: name, unit: unit, conversion: conversion) {
            error = "Enter a name and a positive conversion factor for pack, box, carton or dozen."
            return
        }
        if manufacturingCatalogue {
            mfgErrors = ManufacturingP1.validateMasterExtras(kind: effectiveMasterKind, reorderPoint: mfgReorderPoint, minStock: mfgMinStock, bom: mfgBom)
            if let first = mfgErrors.values.sorted().first {
                error = first
                return
            }
        }
        if isConsumerService {
            svcErrors = ConsumerP1.validateMasterExtras(kind: consumerMasterKind, extras: svcExtras)
            if let first = svcErrors.values.sorted().first {
                error = first
                return
            }
        }
        saving = true
        error = nil
        defer { saving = false }
        do {
            if let existing = editing, !promoteFromEvent, let version = existing.version {
                var body = OperatingMasterUpdateBody(expectedVersion: version)
                body.name = trimmed
                if partySectionsEnabled {
                    body.kind = effectiveMasterKind
                }
                if tab == .catalogue {
                    CreateSkuPayload.applyCatalogueFields(
                        to: &body,
                        code: code,
                        unit: unit,
                        category: unitCategory,
                        conversion: conversion,
                        sellPrice: sellPrice,
                        purchasePrice: purchasePrice,
                        mrp: mrp,
                        barcode: barcode,
                        tracked: trackBatch,
                        saleIncludes: includesWire(saleIncludes),
                        purchaseIncludes: includesWire(purchaseIncludes)
                    )
                    body.hsn = hsn.nilIfBlank
                    body.gstRate = gstRate.nilIfBlank
                    body.gstApplicable = gstRate.isEmpty ? nil : "YES"
                }
                if isConsumerService, tab == .catalogue || consumerMasterKind == "STAFF" {
                    body.payload = consumerServicePayload(existing: existing)
                }
                if usesExtras {
                    body.status = masterStatus
                    if tab == .principals { body.gstRegistration = gstRegistration }
                    body.payload = distributionPayload(existing: existing)
                }
                if tab == .locations { body.gstin = gstin.nilIfBlank }
                if manufacturingCatalogue {
                    body.payload = manufacturingPayload(base: body.payload, existing: existing)
                }
                _ = try await APIClient.shared.updateOperatingMaster(
                    companyId: companyId,
                    masterId: existing.id,
                    body: body,
                    idempotencyKey: UUID().uuidString
                )
            } else {
                // New or EVENT promote → CREATE table master.
                var body = OperatingMasterCreateBody(kind: effectiveMasterKind, name: trimmed)
                body.momentId = momentId
                if tab == .catalogue {
                    CreateSkuPayload.applyCatalogueFields(
                        to: &body,
                        code: code,
                        unit: unit,
                        category: unitCategory,
                        conversion: conversion,
                        sellPrice: sellPrice,
                        purchasePrice: purchasePrice,
                        mrp: mrp,
                        barcode: barcode,
                        tracked: trackBatch,
                        saleIncludes: includesWire(saleIncludes),
                        purchaseIncludes: includesWire(purchaseIncludes)
                    )
                    body.hsn = hsn.nilIfBlank
                    body.gstRate = gstRate.nilIfBlank
                    body.gstApplicable = gstRate.isEmpty ? nil : "YES"
                }
                if isConsumerService, tab == .catalogue || consumerMasterKind == "STAFF" {
                    body.payload = consumerServicePayload(existing: nil)
                }
                if usesExtras {
                    body.status = masterStatus
                    if tab == .principals { body.gstRegistration = gstRegistration }
                    // EVENT promote carries no table payload; start from the form extras only.
                    body.payload = distributionPayload(existing: nil)
                }
                if tab == .locations { body.gstin = gstin.nilIfBlank }
                if manufacturingCatalogue {
                    let merged = manufacturingPayload(base: body.payload, existing: nil)
                    body.payload = merged.isEmpty ? nil : merged
                }
                _ = try await APIClient.shared.createOperatingMaster(
                    companyId: companyId,
                    body: body,
                    idempotencyKey: UUID().uuidString
                )
            }
            await reloadMasters()
            formOpen = false
            editing = nil
            clearForm()
            onSaved()
        } catch {
            self.error = error.localizedDescription
        }
    }

    private func archiveMaster() async {
        guard let existing = editing, let companyId = resolvedCompanyId, let version = existing.version else {
            error = "Company or version missing for archive."
            return
        }
        saving = true
        error = nil
        defer { saving = false }
        do {
            _ = try await APIClient.shared.archiveOperatingMaster(
                companyId: companyId,
                masterId: existing.id,
                expectedVersion: version,
                idempotencyKey: UUID().uuidString
            )
            await reloadMasters()
            formOpen = false
            editing = nil
            clearForm()
            onSaved()
        } catch {
            self.error = error.localizedDescription
        }
    }

    /// Manufacturing extras over the stored (or already merged) payload; nil values clear keys.
    private func manufacturingPayload(base: [String: OperatingPayloadValue]?, existing: OperatingMasterPayload?) -> [String: OperatingPayloadValue] {
        var merged = base ?? DistributionMasterExtras.merge(existing: existing?.payload?.mapValues { $0.value }, extras: [:])
        let extras = ManufacturingP1.masterPayloadExtras(kind: effectiveMasterKind, reorderPoint: mfgReorderPoint, minStock: mfgMinStock, bom: mfgBom)
        let applied = DistributionMasterExtras.merge(existing: nil, extras: extras)
        for key in extras.keys { merged.removeValue(forKey: key) }
        merged.merge(applied) { _, new in new }
        return merged
    }

    // MARK: - DST-FORM extras

    /// Consumer Services packages live on SERVICE payload (`isPackage` / `package`).
    private func consumerServicePayload(existing: OperatingMasterPayload?) -> [String: OperatingPayloadValue]? {
        var extras: [String: OperatingPayloadValue?] = consumerMasterKind == "SERVICE"
            ? ["isPackage": .bool(isServicePackage), "package": .bool(isServicePackage)]
            : [:]
        // P1 extras (duration / SAC / package / recipe / commission / reorder); nil clears a key.
        for (key, value) in ConsumerP1.masterPayloadExtras(kind: consumerMasterKind, extras: svcExtras) {
            extras.updateValue(value, forKey: key)
        }
        let merged = DistributionMasterExtras.merge(
            existing: existing?.payload?.mapValues { $0.value },
            extras: extras
        )
        return merged.isEmpty ? nil : merged
    }

    /// Form extras merged over the stored payload (retail keys survive a PATCH).
    private func distributionPayload(existing: OperatingMasterPayload?) -> [String: OperatingPayloadValue]? {
        let extras: [String: OperatingPayloadValue?]
        if isTrading {
            switch tab {
            case .principals:
                extras = [
                    "phone": .string(phone),
                    "email": .string(email),
                    "partyCategory": .string(partyCategory),
                    "paymentTerms": .string(paymentTerms),
                    "address": .string(address),
                    "preferred": .bool(preferred),
                    "gstRegistration": .string(gstRegistration),
                ]
            case .locations:
                extras = [
                    "printer": .string(printer),
                    "displayOrder": Int(displayOrder).map { OperatingPayloadValue.number(Double($0)) },
                    "holdsCategories": .strings(holdsCategories),
                    "leadName": .string(leadName),
                ]
            case .catalogue:
                extras = [
                    "category": .string(skuCategory),
                    "pack": .string(pack),
                    "defaultWarehouseMasterId": .string(defaultWarehouseId),
                    "barcode": .string(barcode),
                    "trackBatch": .bool(trackBatch),
                ]
            case .invite:
                return nil
            }
            let merged = DistributionMasterExtras.merge(
                existing: existing?.payload?.mapValues { $0.value },
                extras: extras
            )
            return merged.isEmpty ? nil : merged
        }
        switch tab {
        case .principals:
            extras = [
                "phone": .string(phone),
                "email": .string(email),
                "paymentTerms": .string(paymentTerms),
                "address": .string(address),
                "preferred": .bool(preferred),
                "gstRegistration": .string(gstRegistration),
            ]
        case .locations:
            extras = ["leadName": .string(leadName), "printer": .string(printer)]
        case .catalogue:
            extras = [
                "category": .string(skuCategory),
                "pack": .string(pack),
                "defaultWarehouseMasterId": .string(defaultWarehouseId),
                "barcode": .string(barcode),
                "trackBatch": .bool(trackBatch),
            ]
        case .invite:
            return nil
        }
        let merged = DistributionMasterExtras.merge(
            existing: existing?.payload?.mapValues { $0.value },
            extras: extras
        )
        return merged.isEmpty ? nil : merged
    }

    private var distributionExtras: some View {
        VStack(alignment: .leading, spacing: 12) {
            switch tab {
            case .principals:
                chipRow("GST registration", options: DistributionMasterExtras.gstRegistrations, selection: $gstRegistration)
                Text(DistributionMasterExtras.gstRegistrationNote(gstRegistration))
                    .font(.system(size: 11))
                    .foregroundStyle(Color.white.opacity(0.55))
                masterField("Phone (optional)", text: $phone, keyboard: .phonePad)
                masterField("Email (optional)", text: $email, keyboard: .emailAddress)
                chipRow(
                    "Payment terms",
                    options: DistributionMasterExtras.paymentTerms.map { ($0, $0) },
                    selection: $paymentTerms,
                    allowsClear: true
                )
                masterField("Address (optional)", text: $address)
                chipRow(
                    "Preferred",
                    options: [("Yes", "YES"), ("No", "NO")],
                    selection: Binding(
                        get: { preferred ? "YES" : "NO" },
                        set: { preferred = $0 == "YES" }
                    )
                )
            case .locations:
                masterField("GSTIN (optional)", text: Binding(
                    get: { gstin },
                    set: { gstin = $0.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() }
                ))
                masterField("Warehouse in-charge / route lead (optional)", text: $leadName)
                masterField("Invoice printer (optional)", text: $printer)
            case .catalogue:
                chipRow(
                    "Category",
                    options: DistributionMasterExtras.skuCategories.map { ($0, $0) },
                    selection: $skuCategory,
                    allowsClear: true
                )
                masterField("Pack / case size (optional)", text: $pack)
            case .invite:
                EmptyView()
            }
            if tab != .invite {
                chipRow("Status", options: DistributionMasterExtras.statuses, selection: $masterStatus)
            }
        }
    }

    // MARK: - TRD-FORM extras (`5:17995`, `5:18086`, `5:18165`)

    private var warehouseMasters: [OperatingMasterPayload] {
        remote.filter { ["WAREHOUSE", "LOCATION"].contains($0.kind.uppercased()) }
    }

    private var tradingExtras: some View {
        VStack(alignment: .leading, spacing: 12) {
            switch tab {
            case .principals:
                chipRow("GST registration", options: TradingMasterExtras.gstRegistrations, selection: $gstRegistration)
                Text(DistributionMasterExtras.gstRegistrationNote(gstRegistration))
                    .font(.system(size: 11))
                    .foregroundStyle(Color.white.opacity(0.55))
                masterField("Phone", text: $phone, keyboard: .phonePad)
                masterField("Email (optional)", text: $email, keyboard: .emailAddress)
                chipRow(
                    "Type",
                    options: TradingMasterExtras.partyCategories.map { ($0, $0) },
                    selection: $partyCategory,
                    allowsClear: true
                )
                chipRow(
                    "Payment terms",
                    options: TradingMasterExtras.paymentTerms.map { ($0, $0) },
                    selection: $paymentTerms,
                    allowsClear: true
                )
                masterField("Address", text: $address)
                chipRow(
                    "Status",
                    options: TradingMasterExtras.partyStatuses,
                    selection: Binding(
                        get: { TradingMasterExtras.partyStatusChip(status: masterStatus, preferred: preferred) },
                        set: { chip in
                            let wire = TradingMasterExtras.partyStatusWire(chip)
                            masterStatus = wire.status
                            preferred = wire.preferred
                        }
                    )
                )
            case .locations:
                masterField("GSTIN (optional)", text: Binding(
                    get: { gstin },
                    set: { gstin = $0.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() }
                ))
                chipRow(
                    "Challan printer",
                    options: TradingMasterExtras.challanPrinters.map { ($0, $0) },
                    selection: $printer,
                    allowsClear: true
                )
                masterField("Display order", text: Binding(
                    get: { displayOrder },
                    set: { displayOrder = $0.filter(\.isNumber) }
                ), keyboard: .numberPad)
                VStack(alignment: .leading, spacing: 6) {
                    Text("Holds stock").font(.system(size: 12)).foregroundStyle(Color.white.opacity(0.55))
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(TradingMasterExtras.holdsStock, id: \.self) { option in
                                let on = holdsCategories.contains { $0.caseInsensitiveCompare(option) == .orderedSame }
                                Button {
                                    holdsCategories = TradingMasterExtras.toggle(holdsCategories, option)
                                } label: {
                                    Text(option)
                                        .font(.system(size: 12, weight: .semibold))
                                        .foregroundStyle(on ? Color.black : Color.white.opacity(0.85))
                                        .padding(.horizontal, 12)
                                        .padding(.vertical, 8)
                                        .background(on ? accent : palette.insetColor)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
                masterField("Sales exec (optional)", text: $leadName)
                chipRow("Status", options: TradingMasterExtras.locationStatuses, selection: $masterStatus)
            case .catalogue:
                chipRow(
                    "Category",
                    options: TradingMasterExtras.skuCategories.map { ($0, $0) },
                    selection: $skuCategory,
                    allowsClear: true
                )
                masterField("Pack / case size (optional)", text: $pack)
                if !warehouseMasters.isEmpty {
                    chipRow(
                        "Default warehouse",
                        options: warehouseMasters.map { ($0.name, $0.id) },
                        selection: $defaultWarehouseId,
                        allowsClear: true
                    )
                }
                masterField("Barcode / EAN (optional)", text: $barcode, keyboard: .numberPad)
                chipRow(
                    "Track batch / expiry",
                    options: TradingMasterExtras.trackBatchOptions,
                    selection: Binding(
                        get: { trackBatch ? "ON" : "OFF" },
                        set: { trackBatch = $0 == "ON" }
                    )
                )
                chipRow("Status", options: DistributionMasterExtras.statuses, selection: $masterStatus)
            case .invite:
                EmptyView()
            }
            if tab != .invite {
                Text(TradingMasterExtras.saveFootnote(trdTab))
                    .font(.system(size: 11))
                    .foregroundStyle(Color.white.opacity(0.45))
            }
        }
    }

    private func masterField(_ label: String, text: Binding<String>, keyboard: UIKeyboardType = .default) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 12)).foregroundStyle(Color.white.opacity(0.55))
            TextField(label, text: text)
                .textFieldStyle(.plain)
                .keyboardType(keyboard)
                .textInputAutocapitalization(keyboard == .emailAddress ? .never : .sentences)
                .padding(12)
                .background(palette.insetColor)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(.white)
        }
    }

    /// DST-FORM chip row (label → wire code). `allowsClear` lets a second tap unset the value.
    private func chipRow(
        _ title: String,
        options: [(label: String, code: String)],
        selection: Binding<String>,
        allowsClear: Bool = false
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.system(size: 12)).foregroundStyle(Color.white.opacity(0.55))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(options, id: \.code) { option in
                        let on = selection.wrappedValue.caseInsensitiveCompare(option.code) == .orderedSame
                        Button {
                            selection.wrappedValue = (allowsClear && on) ? "" : option.code
                        } label: {
                            Text(option.label)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(on ? Color.black : Color.white.opacity(0.85))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(on ? accent : palette.insetColor)
                                .clipShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    // MARK: - DST-FORM price list (`5:8094`)

    private var catalogueSkus: [OperatingMasterPayload] {
        remote.filter { ["SKU", "PRODUCT"].contains($0.kind.uppercased()) && ($0.source ?? "MASTER") != "EVENT" }
            .sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
    }

    private var priceListSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Price lists · \(priceLists.count)")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(.white)
                Spacer()
                Button("New price list") {
                    clearPriceListForm()
                    plValidFrom = Self.isoDay(Date())
                    priceListFormOpen = true
                }
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(accent)
            }
            ForEach(priceLists) { list in
                VStack(alignment: .leading, spacing: 2) {
                    Text(list.name)
                        .font(.system(size: 14, weight: .medium))
                        .foregroundStyle(.white)
                    Text([
                        list.channel?.nilIfBlank,
                        "from \(list.validFrom)",
                        list.validTo?.nilIfBlank.map { "to \($0)" },
                        "\(list.lines?.count ?? 0) SKU",
                        (list.status ?? "").uppercased() == "INACTIVE" ? "Inactive" : nil,
                    ].compactMap { $0 }.joined(separator: " · "))
                    .font(.system(size: 11))
                    .foregroundStyle(Color.white.opacity(0.55))
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(palette.insetColor)
                .clipShape(RoundedRectangle(cornerRadius: 14))
            }
        }
        .padding(.top, 8)
    }

    private var priceListFormBody: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(priceListTitle)
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundStyle(.white)
                if isTrading {
                    Text("Buyer price list · SKU rates, scheme %, valid dates before a Sales Order can use it")
                        .font(.system(size: 12))
                        .foregroundStyle(Color.white.opacity(0.55))
                }
                masterField("Name", text: $plName)
                if isTrading {
                    chipRow(
                        "Channel",
                        options: TradingMasterExtras.priceListChannels.map { ($0, $0) },
                        selection: $plChannel,
                        allowsClear: true
                    )
                    masterField("Default margin % (optional)", text: $plMargin, keyboard: .decimalPad)
                    masterField("Scheme % (optional · blank = Off)", text: $plScheme, keyboard: .decimalPad)
                    masterField("Min order (optional)", text: $plMinOrder, keyboard: .decimalPad)
                } else {
                    masterField("Channel (optional)", text: $plChannel)
                }
                masterField("Valid from (YYYY-MM-DD)", text: $plValidFrom)
                masterField("Valid to (YYYY-MM-DD, optional)", text: $plValidTo)
                masterField("GST rate %", text: $plGstRate, keyboard: .decimalPad)
                chipRow("Status", options: DistributionMasterExtras.statuses, selection: $plStatus)
                if catalogueSkus.isEmpty {
                    Text("Create a SKU first — a price list prices SKUs, it does not invent them.")
                        .font(.system(size: 12))
                        .foregroundStyle(Color.white.opacity(0.55))
                }
                ForEach(catalogueSkus) { sku in
                    HStack(spacing: 8) {
                        Text(sku.name)
                            .font(.system(size: 13))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        TextField("Price", text: Binding(
                            get: { plPrices[sku.id] ?? "" },
                            set: { plPrices[sku.id] = $0 }
                        ))
                        .keyboardType(.decimalPad)
                        .textFieldStyle(.plain)
                        .padding(10)
                        .frame(width: 110)
                        .background(palette.insetColor)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                        .foregroundStyle(.white)
                    }
                }
                if let error {
                    Text(error).font(.system(size: 12)).foregroundStyle(.red.opacity(0.9))
                }
                Button(saving ? "Saving…" : (isTrading ? TradingMasterExtras.saveCta(.priceLists) : "Create price list")) {
                    Task { await savePriceList() }
                }
                .disabled(saving || plName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                .font(.system(size: 15, weight: .semibold))
                .foregroundStyle(.black)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(accent)
                .clipShape(RoundedRectangle(cornerRadius: 14))
            }
            .padding(16)
        }
    }

    private func savePriceList() async {
        let trimmed = plName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        guard let companyId = resolvedCompanyId else {
            error = "Masters need a company."
            return
        }
        let from = plValidFrom.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank ?? Self.isoDay(Date())
        let dayPattern = #"^\d{4}-\d{2}-\d{2}$"#
        if from.range(of: dayPattern, options: .regularExpression) == nil {
            error = "Valid from must be YYYY-MM-DD."
            return
        }
        if let to = plValidTo.nilIfBlank {
            if to.range(of: dayPattern, options: .regularExpression) == nil {
                error = "Valid to must be YYYY-MM-DD."
                return
            }
            if to < from {
                error = "Valid to must be on or after valid from."
                return
            }
        }
        let lines = plPrices.compactMap { id, raw -> OperatingPriceListLineInput? in
            let price = BusinessSetupAmountFormatting.plainAmount(raw)
            guard !price.isEmpty else { return nil }
            return OperatingPriceListLineInput(masterId: id, price: price, schemePct: nil)
        }
        saving = true
        error = nil
        defer { saving = false }
        do {
            _ = try await APIClient.shared.createOperatingPriceList(
                companyId: companyId,
                body: OperatingPriceListCreateBody(
                    name: trimmed,
                    momentId: momentId,
                    channel: plChannel.nilIfBlank,
                    priceUnit: nil,
                    marginPct: isTrading ? BusinessSetupAmountFormatting.plainAmount(plMargin).nilIfBlank : nil,
                    schemePct: isTrading ? BusinessSetupAmountFormatting.plainAmount(plScheme).nilIfBlank : nil,
                    gstRate: BusinessSetupAmountFormatting.plainAmount(plGstRate).nilIfBlank,
                    validFrom: from,
                    validTo: plValidTo.nilIfBlank,
                    warehouseMasterId: nil,
                    minOrder: isTrading ? BusinessSetupAmountFormatting.plainAmount(plMinOrder).nilIfBlank : nil,
                    status: plStatus,
                    lines: lines.isEmpty ? nil : lines
                ),
                idempotencyKey: UUID().uuidString
            )
            priceListFormOpen = false
            clearPriceListForm()
            await reloadMasters()
            onSaved()
        } catch {
            self.error = error.localizedDescription
        }
    }

    private static func isoDay(_ date: Date) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }

    private func includesWire(_ label: String) -> String? {
        switch label {
        case "Included": return "YES"
        case "Added": return "NO"
        default: return nil
        }
    }

    private func includesChips(_ title: String, selection: Binding<String>) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.system(size: 12)).foregroundStyle(Color.white.opacity(0.55))
            HStack(spacing: 8) {
                ForEach(["Default", "Included", "Added"], id: \.self) { label in
                    Button {
                        selection.wrappedValue = label == "Default" ? "" : label
                    } label: {
                        Text(label)
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle((selection.wrappedValue == label || (label == "Default" && selection.wrappedValue.isEmpty)) ? Color.black : Color.white.opacity(0.85))
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background((selection.wrappedValue == label || (label == "Default" && selection.wrappedValue.isEmpty)) ? accent : palette.insetColor)
                            .clipShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private func searchHsn(_ query: String) async {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else {
            hsnHits = []
            hsnNote = nil
            return
        }
        do {
            let payload = try await APIClient.shared.searchHsn(query: q, limit: 8)
            hsnHits = payload.results ?? []
            hsnNote = payload.note
        } catch {
            hsnHits = []
            hsnNote = nil
        }
    }
}

private extension String {
    var nilIfBlank: String? {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}
