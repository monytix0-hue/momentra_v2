import SwiftUI

/// Pad chapter/heading HSN hits to 8 digits so catalogue / capture saves meet the precise-GST rule.
func eightDigitHsn(_ code: String) -> String {
    let digits = code.filter(\.isNumber)
    guard !digits.isEmpty else { return "" }
    return String(digits.prefix(8)).padding(toLength: 8, withPad: "0", startingAt: 0)
}

/// Searchable LOV option for Trading Quick Add (APK `OperatingLovOption` parity).
struct OperatingLovOption: Identifiable, Equatable {
    let id: String
    let name: String
    /// Picker kind (e.g. `PRODUCT`, `BUYER`), not necessarily the master row kind.
    let kind: String
    var subtitle: String?
    var unit: String?
    var detailAmount: String? = nil
    var category: String? = nil
    /// Commercial fields for product LOV prefill (sale ← sell/mrp, purchase ← buy).
    var sellPrice: String? = nil
    var purchasePrice: String? = nil
    var mrp: String? = nil
    var hsn: String? = nil
    var gstRate: String? = nil
    var salePriceIncludesGst: String? = nil
    var purchasePriceIncludesGst: String? = nil
}

enum OperatingLovKindMatch {
    static func masterMatches(pickerKind: String, masterKind: String) -> Bool {
        let picker = pickerKind.uppercased()
        let master = masterKind.uppercased()
        switch picker {
        case "BUYER", "CUSTOMER":
            // Sales / customer-order pickers: buyers only. PRINCIPAL is a supplier-side role.
            return ["BUYER", "CUSTOMER", "DEALER", "PARTY", "CONTACT"].contains(master)
        case "SUPPLIER":
            // Purchase / supplier-order pickers: suppliers only. DEALER is a buyer-side role.
            return ["SUPPLIER", "VENDOR", "PRINCIPAL"].contains(master)
        case "PAYEE":
            return ["VENDOR", "SUPPLIER", "PRINCIPAL", "PAYEE", "PARTY", "STAFF", "CONTACT"].contains(master)
        case "STAFF":
            return ["STAFF", "PERSON", "PEOPLE", "TEAM", "EMPLOYEE", "CONTACT"].contains(master)
        case "PRODUCT":
            return ["PRODUCT", "SKU", "ITEM", "BATCH", "PART", "MATERIAL", "RAW", "BOM"].contains(master)
        case "UOM":
            return ["UOM", "UNIT"].contains(master)
        case "CHANNEL":
            return ["CHANNEL", "ROUTE", "BEAT"].contains(master)
        case "LOCATION":
            return ["WAREHOUSE", "LOCATION", "DEPOT", "GODOWN", "ROUTE", "SITE"].contains(master)
        case "CARRIER":
            return ["CARRIER", "TRANSPORTER", "ROUTE", "VEHICLE"].contains(master)
        case "EXPENSE_TYPE", "EXPENSE_CATEGORY":
            return ["EXPENSE_CATEGORY", "EXPENSE_TYPE", "CATEGORY"].contains(master)
        default:
            return picker == master
        }
    }
}

enum OperatingSeedUoms {
    struct Entry: Identifiable, Equatable {
        let code: String
        let label: String
        let category: String
        var id: String { code }
    }

    static let categories = ["Count", "Mass", "Volume", "Length", "Area"]

    static let all: [Entry] = [
        Entry(code: "pc", label: "piece (pc)", category: "Count"),
        Entry(code: "pair", label: "pair", category: "Count"),
        Entry(code: "set", label: "set", category: "Count"),
        Entry(code: "pack", label: "pack", category: "Count"),
        Entry(code: "box", label: "box", category: "Count"),
        Entry(code: "carton", label: "carton", category: "Count"),
        Entry(code: "dozen", label: "dozen (12 pc)", category: "Count"),
        Entry(code: "kg", label: "kg", category: "Mass"),
        Entry(code: "g", label: "g", category: "Mass"),
        Entry(code: "tonne", label: "tonne", category: "Mass"),
        Entry(code: "L", label: "litre (L)", category: "Volume"),
        Entry(code: "mL", label: "mL", category: "Volume"),
        Entry(code: "m", label: "metre (m)", category: "Length"),
        Entry(code: "cm", label: "cm", category: "Length"),
        Entry(code: "foot", label: "foot", category: "Length"),
        Entry(code: "sq ft", label: "sq ft", category: "Area"),
        Entry(code: "sq m", label: "sq m", category: "Area"),
    ]

    static func entries(category: String) -> [Entry] {
        all.filter { $0.category.caseInsensitiveCompare(category) == .orderedSame }
    }

    static func needsPackConversion(_ code: String) -> Bool {
        ["pack", "box", "carton", "dozen"].contains(code.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())
    }
}

private func masterHasCommercialPrice(_ master: OperatingMasterPayload) -> Bool {
    [master.sellPrice, master.mrp, master.purchasePrice]
        .compactMap { $0?.trimmingCharacters(in: .whitespacesAndNewlines) }
        .contains { !$0.isEmpty }
}

/// Same-name product rows: prefer table MASTER, then any row with sell/buy/MRP.
func preferPricedMastersByName(_ rows: [OperatingMasterPayload]) -> [OperatingMasterPayload] {
    func rank(_ master: OperatingMasterPayload) -> Int {
        var score = 0
        if (master.source ?? "").caseInsensitiveCompare("MASTER") == .orderedSame { score += 2 }
        if masterHasCommercialPrice(master) { score += 1 }
        return score
    }
    var best: [String: OperatingMasterPayload] = [:]
    for row in rows {
        let key = row.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !key.isEmpty else { continue }
        if let existing = best[key] {
            if rank(row) > rank(existing) { best[key] = row }
        } else {
            best[key] = row
        }
    }
    // Preserve first-seen order among winners.
    var seen = Set<String>()
    var ordered: [OperatingMasterPayload] = []
    for row in rows {
        let key = row.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard let winner = best[key], seen.insert(key).inserted else { continue }
        ordered.append(winner)
    }
    return ordered
}

/// Resolve the product master used for Sale/Purchase prefill.
/// Prefer same-name MASTER rows that carry HSN/GST — projection EVENT duplicates often have
/// sell/MRP price but empty tax fields, which must not win over the catalogue row.
func resolveProductMasterForPrefill(
    option: OperatingLovOption,
    masters: [OperatingMasterPayload]
) -> OperatingMasterPayload? {
    func hasTax(_ m: OperatingMasterPayload) -> Bool {
        !(m.hsn ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            || !(m.gstRate ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }
    func isMaster(_ m: OperatingMasterPayload) -> Bool {
        (m.source ?? "").caseInsensitiveCompare("MASTER") == .orderedSame
    }
    let byId = masters.first(where: { $0.id == option.id })
    if let byId, masterHasCommercialPrice(byId), hasTax(byId) { return byId }
    let byName = masters.filter { $0.name.caseInsensitiveCompare(option.name) == .orderedSame }
    if let hit = byName.first(where: { isMaster($0) && masterHasCommercialPrice($0) && hasTax($0) }) { return hit }
    if let hit = byName.first(where: { isMaster($0) && hasTax($0) }) { return hit }
    if let hit = byName.first(where: { masterHasCommercialPrice($0) && hasTax($0) }) { return hit }
    if let hit = byName.first(where: hasTax) { return hit }
    if let byId, masterHasCommercialPrice(byId) { return byId }
    if let hit = byName.first(where: { isMaster($0) && masterHasCommercialPrice($0) }) { return hit }
    if let hit = byName.first(where: { masterHasCommercialPrice($0) }) { return hit }
    return byId ?? byName.first
}

/// Overlay catalogue listMasters commercial fields onto PRODUCT LOV options by id, then name.
func mergeProductLovCommercial(
    options: [OperatingLovOption],
    tableMasters: [OperatingMasterPayload]
) -> [OperatingLovOption] {
    let products = tableMasters.filter {
        OperatingLovKindMatch.masterMatches(pickerKind: "PRODUCT", masterKind: $0.kind)
    }
    guard !products.isEmpty else { return options }
    var byId: [String: OperatingMasterPayload] = [:]
    for product in products where !product.id.isEmpty {
        byId[product.id] = product
    }
    var byName: [String: OperatingMasterPayload] = [:]
    for product in preferPricedMastersByName(products) {
        let key = product.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !key.isEmpty else { continue }
        byName[key] = product
    }
    var merged = options.map { option in
        let key = option.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard let table = byId[option.id] ?? byName[key] else { return option }
        let unitRaw = (table.unit ?? option.unit)?
            .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let unit = unitRaw.isEmpty ? option.unit : unitRaw
        let codePart = table.code.flatMap { raw -> String? in
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : trimmed
        }
        let subtitleParts = [
            unit.map { "Base unit: \($0)" },
            codePart,
        ].compactMap { $0 }
        func pick(_ tableValue: String?, _ fallback: String?) -> String? {
            if let t = tableValue?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty {
                return t
            }
            return fallback
        }
        return OperatingLovOption(
            id: table.id.isEmpty ? option.id : table.id,
            name: option.name,
            kind: option.kind,
            subtitle: subtitleParts.isEmpty ? option.subtitle : subtitleParts.joined(separator: " · "),
            unit: unit,
            sellPrice: pick(table.sellPrice, option.sellPrice),
            purchasePrice: pick(table.purchasePrice, option.purchasePrice),
            mrp: pick(table.mrp, option.mrp),
            hsn: pick(table.hsn, option.hsn),
            gstRate: pick(table.gstRate, option.gstRate),
            salePriceIncludesGst: pick(table.salePriceIncludesGst, option.salePriceIncludesGst),
            purchasePriceIncludesGst: pick(table.purchasePriceIncludesGst, option.purchasePriceIncludesGst)
        )
    }
    var seenIds = Set(merged.map(\.id).filter { !$0.isEmpty })
    var seenNames = Set(merged.map { $0.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }.filter { !$0.isEmpty })
    for product in preferPricedMastersByName(products) {
        let nameKey = product.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if seenIds.contains(product.id) || seenNames.contains(nameKey) { continue }
        if product.id.isEmpty || nameKey.isEmpty { continue }
        seenIds.insert(product.id)
        seenNames.insert(nameKey)
        let unitRaw = (product.unit ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let unit = unitRaw.isEmpty ? nil : unitRaw
        let codePart = product.code.flatMap { raw -> String? in
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : trimmed
        }
        let subtitleParts = [unit.map { "Base unit: \($0)" }, codePart].compactMap { $0 }
        merged.append(
            OperatingLovOption(
                id: product.id,
                name: product.name,
                kind: "PRODUCT",
                subtitle: subtitleParts.isEmpty ? nil : subtitleParts.joined(separator: " · "),
                unit: unit,
                sellPrice: product.sellPrice,
                purchasePrice: product.purchasePrice,
                mrp: product.mrp,
                hsn: product.hsn,
                gstRate: product.gstRate,
                salePriceIncludesGst: product.salePriceIncludesGst,
                purchasePriceIncludesGst: product.purchasePriceIncludesGst
            )
        )
    }
    return merged
}

/// Merge live `listOperatingMasters` into BUYER/SUPPLIER LOVs so Principals / LOV creates appear before projection refresh.
func mergePartyLovMasters(
    options: [OperatingLovOption],
    tableMasters: [OperatingMasterPayload],
    pickerKind: String
) -> [OperatingLovOption] {
    let picker = pickerKind.uppercased()
    let parties = tableMasters.filter {
        OperatingLovKindMatch.masterMatches(pickerKind: picker, masterKind: $0.kind)
    }
    guard !parties.isEmpty else { return options }
    var byId: [String: OperatingMasterPayload] = [:]
    var byName: [String: OperatingMasterPayload] = [:]
    for party in parties {
        if !party.id.isEmpty { byId[party.id] = party }
        let key = party.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if !key.isEmpty { byName[key] = party }
    }
    var merged = options.map { option -> OperatingLovOption in
        let key = option.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard let table = byId[option.id] ?? byName[key] else { return option }
        return OperatingLovOption(
            id: table.id.isEmpty ? option.id : table.id,
            name: option.name,
            kind: option.kind,
            subtitle: option.subtitle,
            unit: option.unit,
            detailAmount: option.detailAmount,
            category: option.category
        )
    }
    var seenIds = Set(merged.map(\.id).filter { !$0.isEmpty })
    var seenNames = Set(
        merged.map { $0.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }
            .filter { !$0.isEmpty }
    )
    for party in parties {
        let nameKey = party.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if party.id.isEmpty || nameKey.isEmpty { continue }
        if seenIds.contains(party.id) || seenNames.contains(nameKey) { continue }
        seenIds.insert(party.id)
        seenNames.insert(nameKey)
        merged.append(
            OperatingLovOption(
                id: party.id,
                name: party.name,
                kind: picker,
                subtitle: party.kind.uppercased() == picker ? nil : party.kind,
                category: "All"
            )
        )
    }
    return merged
}

/// Merge live `listOperatingMasters` into LOCATION LOV so a warehouse saved in Masters appears before projection refresh.
func mergeLocationLovMasters(
    options: [OperatingLovOption],
    tableMasters: [OperatingMasterPayload]
) -> [OperatingLovOption] {
    let locations = tableMasters.filter {
        OperatingLovKindMatch.masterMatches(pickerKind: "LOCATION", masterKind: $0.kind)
    }
    guard !locations.isEmpty else { return options }
    var byId: [String: OperatingMasterPayload] = [:]
    var byName: [String: OperatingMasterPayload] = [:]
    for loc in locations {
        if !loc.id.isEmpty { byId[loc.id] = loc }
        let key = loc.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if !key.isEmpty { byName[key] = loc }
    }
    func locationSubtitle(_ master: OperatingMasterPayload, fallback: String?) -> String? {
        let codePart = master.code.flatMap { raw -> String? in
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : trimmed
        }
        let gstinPart = master.gstin.flatMap { raw -> String? in
            let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : "GSTIN \(trimmed)"
        }
        let parts = [codePart, gstinPart].compactMap { $0 }
        if parts.isEmpty { return fallback ?? "Stock location" }
        return parts.joined(separator: " · ")
    }
    var merged = options.map { option -> OperatingLovOption in
        let key = option.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard let table = byId[option.id] ?? byName[key] else { return option }
        return OperatingLovOption(
            id: table.id.isEmpty ? option.id : table.id,
            name: option.name,
            kind: option.kind,
            subtitle: locationSubtitle(table, fallback: option.subtitle),
            unit: option.unit,
            detailAmount: option.detailAmount,
            category: option.category,
            sellPrice: option.sellPrice,
            purchasePrice: option.purchasePrice,
            mrp: option.mrp,
            hsn: option.hsn,
            gstRate: option.gstRate,
            salePriceIncludesGst: option.salePriceIncludesGst,
            purchasePriceIncludesGst: option.purchasePriceIncludesGst
        )
    }
    var seenIds = Set(merged.map(\.id).filter { !$0.isEmpty })
    var seenNames = Set(merged.map { $0.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() }.filter { !$0.isEmpty })
    for loc in locations {
        let nameKey = loc.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if loc.id.isEmpty || nameKey.isEmpty { continue }
        if seenIds.contains(loc.id) || seenNames.contains(nameKey) { continue }
        seenIds.insert(loc.id)
        seenNames.insert(nameKey)
        merged.append(
            OperatingLovOption(
                id: loc.id,
                name: loc.name,
                kind: "LOCATION",
                subtitle: locationSubtitle(loc, fallback: nil),
                category: "All"
            )
        )
    }
    return merged
}

func tradingLovOptions(
    kind: String,
    masters: [OperatingMasterPayload],
    local: [OperatingLovOption] = []
) -> [OperatingLovOption] {
    let pickerKind = kind.uppercased()
    let filtered = masters.filter {
        OperatingLovKindMatch.masterMatches(pickerKind: pickerKind, masterKind: $0.kind)
    }
    let preferred = pickerKind == "PRODUCT" ? preferPricedMastersByName(filtered) : filtered
    let fromMasters = preferred.map { master -> OperatingLovOption in
        let unitLabel: String? = {
            guard pickerKind == "PRODUCT" || pickerKind == "UOM" else { return master.unit }
            let raw = (master.unit ?? (pickerKind == "UOM" ? master.name : nil))?
                .trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            return raw.isEmpty ? nil : raw
        }()
        let subtitle: String? = {
            if pickerKind == "PRODUCT" {
                let codePart = master.code.flatMap { raw -> String? in
                    let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                    return trimmed.isEmpty ? nil : trimmed
                }
                let parts = [
                    unitLabel.map { "Base unit: \($0)" },
                    codePart,
                ].compactMap { $0 }
                return parts.isEmpty ? nil : parts.joined(separator: " · ")
            }
            if pickerKind == "LOCATION" {
                let codePart = master.code.flatMap { raw -> String? in
                    let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                    return trimmed.isEmpty ? nil : trimmed
                }
                let gstinPart = master.gstin.flatMap { raw -> String? in
                    let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                    return trimmed.isEmpty ? nil : "GSTIN \(trimmed)"
                }
                let parts = [codePart, gstinPart].compactMap { $0 }
                return parts.isEmpty ? "Stock location" : parts.joined(separator: " · ")
            }
            return nil
        }()
        return OperatingLovOption(
            id: master.id,
            name: master.name,
            kind: pickerKind,
            subtitle: subtitle,
            unit: unitLabel,
            sellPrice: master.sellPrice,
            purchasePrice: master.purchasePrice,
            mrp: master.mrp,
            hsn: master.hsn,
            gstRate: master.gstRate,
            salePriceIncludesGst: master.salePriceIncludesGst,
            purchasePriceIncludesGst: master.purchasePriceIncludesGst
        )
    }
    // Masters first so local duplicates lose; PRODUCT already preferred priced MASTER above.
    let seeded = fromMasters + local.filter { $0.kind.uppercased() == pickerKind }
    var seen = Set<String>()
    return seeded.filter { row in
        let key = row.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !key.isEmpty, !seen.contains(key) else { return false }
        seen.insert(key)
        return true
    }
}

func filterOperatingLovOptions(
    query: String,
    kind: String,
    options: [OperatingLovOption]
) -> [OperatingLovOption] {
    let pickerKind = kind.uppercased()
    let scoped = options.filter { $0.kind.uppercased() == pickerKind }
    let q = query.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard !q.isEmpty else { return scoped }
    return scoped.filter {
        $0.name.lowercased().contains(q) || ($0.subtitle?.lowercased().contains(q) ?? false)
    }
}

func operatingLovTitle(for kind: String) -> String {
    OperatingLovKind.title(for: kind)
}

/// Searchable product/party/UOM sheet with category-filtered base units (APK parity).
struct SearchableOperatingLovSheet: View {
    let kind: String
    let title: String
    let options: [OperatingLovOption]
    let canAdd: Bool
    var accent: Color = Color(red: 0.06, green: 0.73, blue: 0.51)
    var selectedId: String? = nil
    /// When set for PRODUCT, merge catalogue listMasters commercial fields onto LOV options.
    var companyId: String? = nil
    var momentId: String? = nil
    /// Optional empty-state body when no rows match (marketing open-activity pickers).
    var emptyHint: String? = nil
    let onSelect: (OperatingLovOption) -> Void
    /// Name, optional unit, optional conversion-to-base.
    let onAdd: ((String, String?, String?) -> Void)?
    let onDismiss: () -> Void

    @State private var query = ""
    @State private var adding = false
    @State private var newName = ""
    @State private var newUnit = "pc"
    @State private var newConversion = ""
    @State private var unitCategory = "Count"
    @State private var chip = "All"
    @State private var mergedOptions: [OperatingLovOption]? = nil

    private let fieldBg = Color(red: 0.09, green: 0.11, blue: 0.15)
    private let sheetBg = Color(red: 0.06, green: 0.07, blue: 0.12)
    private let muted = Color.white.opacity(0.55)

    private var effectiveOptions: [OperatingLovOption] {
        mergedOptions ?? options
    }

    private var categories: [String] {
        OperatingLovSeeds.lovChipCategories(from: effectiveOptions)
    }

    private var filtered: [OperatingLovOption] {
        let base = filterOperatingLovOptions(query: query, kind: kind, options: effectiveOptions)
        let scoped = base.isEmpty ? effectiveOptions : base
        guard chip != "All" else { return scoped }
        return scoped.filter { ($0.category ?? "All").caseInsensitiveCompare(chip) == .orderedSame }
    }

    private var exactMatch: OperatingLovOption? {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return nil }
        return filtered.first { $0.name.caseInsensitiveCompare(q) == .orderedSame }
    }

    private var productPicker: Bool { kind.uppercased() == "PRODUCT" }
    private var locationPicker: Bool { kind.uppercased() == "LOCATION" }
    private var partyPicker: Bool {
        ["BUYER", "CUSTOMER", "SUPPLIER"].contains(kind.uppercased())
    }
    /// PRODUCT + LOCATION + party hydrate from live `listOperatingMasters` (masters save must not wait on projection).
    private var liveMasterPicker: Bool { productPicker || locationPicker || partyPicker }
    private var uomPicker: Bool { kind.uppercased() == "UOM" }
    private var needsUnit: Bool { productPicker || uomPicker }

    private var categoryUnits: [OperatingSeedUoms.Entry] {
        OperatingSeedUoms.entries(category: unitCategory)
    }

    private var showPackConversion: Bool {
        productPicker && OperatingSeedUoms.needsPackConversion(newUnit)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        TextField(
                            "",
                            text: $query,
                            prompt: Text(OperatingLovKind.searchHint(for: kind)).foregroundStyle(muted)
                        )
                        .textFieldStyle(.plain)
                        .foregroundStyle(.white)
                        Text("Filter")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundStyle(accent)
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 12)
                    .background(fieldBg)
                    .clipShape(RoundedRectangle(cornerRadius: 14))

                    if !categories.isEmpty {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 8) {
                            ForEach(categories, id: \.self) { cat in
                                Button {
                                    chip = cat
                                } label: {
                                    Text(cat)
                                        .font(.system(size: 13, weight: .semibold))
                                        .foregroundStyle(chip == cat ? Color.black : Color.white.opacity(0.9))
                                        .padding(.horizontal, 14)
                                        .padding(.vertical, 8)
                                        .background(chip == cat ? accent : fieldBg)
                                        .clipShape(Capsule())
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    }

                    if filtered.isEmpty {
                        Text("No matching \(title.lowercased())")
                            .font(.system(size: 13))
                            .foregroundStyle(muted)
                        if canAdd {
                            addButton
                        } else {
                            Text(emptyHint ?? Self.defaultEmptyHint(for: kind))
                                .font(.system(size: 12))
                                .foregroundStyle(muted)
                        }
                    } else {
                        LazyVStack(spacing: 8) {
                            ForEach(filtered) { option in
                                let selected = selectedId == option.id
                                    || (selectedId?.caseInsensitiveCompare(option.name) == .orderedSame)
                                Button {
                                    onSelect(option)
                                    onDismiss()
                                } label: {
                                    HStack(alignment: .center, spacing: 8) {
                                        VStack(alignment: .leading, spacing: 4) {
                                            Text(option.name)
                                                .font(.system(size: 15, weight: .semibold))
                                                .foregroundStyle(.white)
                                            if let subtitle = option.subtitle, !subtitle.isEmpty {
                                                Text(subtitle)
                                                    .font(.system(size: 12))
                                                    .foregroundStyle(muted)
                                            }
                                        }
                                        Spacer(minLength: 8)
                                        if let trail = option.detailAmount, !trail.isEmpty {
                                            Text(trail)
                                                .font(.system(size: 13, weight: .medium))
                                                .foregroundStyle(.white.opacity(0.85))
                                        }
                                        Text(selected ? "Selected" : "Select")
                                            .font(.system(size: 13, weight: .semibold))
                                            .foregroundStyle(selected ? Color.black : Color.white.opacity(0.9))
                                            .padding(.horizontal, 12)
                                            .padding(.vertical, 8)
                                            .background(selected ? accent : sheetBg)
                                            .overlay(
                                                RoundedRectangle(cornerRadius: 10)
                                                    .stroke(selected ? accent : Color.white.opacity(0.12), lineWidth: 1)
                                            )
                                            .clipShape(RoundedRectangle(cornerRadius: 10))
                                    }
                                    .padding(12)
                                    .background(fieldBg)
                                    .clipShape(RoundedRectangle(cornerRadius: 12))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    footerBar

                    if canAdd, !adding, !filtered.isEmpty, OperatingLovKind.footerLeft(for: kind).isEmpty {
                        addButton
                    }

                    if adding {
                        addForm
                    }
                }
                .padding(16)
            }
            .background(sheetBg.ignoresSafeArea())
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { onDismiss() }
                        .foregroundStyle(accent)
                }
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .task(id: "\(kind)-\(companyId ?? "")-\(momentId ?? "")-\(options.count)") {
            guard liveMasterPicker,
                  let companyId,
                  !companyId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            else {
                mergedOptions = nil
                return
            }
            do {
                let list = try await APIClient.shared.listOperatingMasters(
                    companyId: companyId,
                    momentId: momentId
                )
                if productPicker {
                    mergedOptions = mergeProductLovCommercial(options: options, tableMasters: list.items)
                } else if partyPicker {
                    mergedOptions = mergePartyLovMasters(
                        options: options,
                        tableMasters: list.items,
                        pickerKind: kind
                    )
                } else {
                    mergedOptions = mergeLocationLovMasters(options: options, tableMasters: list.items)
                }
            } catch {
                mergedOptions = nil
            }
        }
    }

    @ViewBuilder
    private var footerBar: some View {
        let left = OperatingLovKind.footerLeft(for: kind)
        let right = OperatingLovKind.footerRight(for: kind)
        if !adding, !left.isEmpty || !right.isEmpty {
            HStack {
                Text(left.isEmpty ? right : left)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(canAdd && (left.hasPrefix("+") || right.hasPrefix("+")) ? accent : muted)
                Spacer()
                if !right.isEmpty, right != left {
                    Text(right)
                        .font(.system(size: 12))
                        .foregroundStyle(muted)
                }
            }
            .padding(12)
            .background(fieldBg)
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .onTapGesture {
                guard canAdd, left.hasPrefix("+") || right.hasPrefix("+") || OperatingLovKind.allowsFreeTextEntry(kind) else { return }
                newName = query.trimmingCharacters(in: .whitespacesAndNewlines)
                adding = true
            }
        }
    }

    private static func defaultEmptyHint(for kind: String) -> String {
        if kind.uppercased() == OperatingLovKind.openActivities {
            return "No eligible open activity in this campaign yet — add one first."
        }
        return "Ask an admin to add this."
    }

    private var addButton: some View {
        Button {
            newName = query.trimmingCharacters(in: .whitespacesAndNewlines)
            adding = true
        } label: {
            Text("+ Add \(title)")
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(accent)
        }
        .buttonStyle(.plain)
    }

    private var addForm: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Add \(title)")
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(.white)
            TextField("Name", text: $newName)
                .textFieldStyle(.plain)
                .foregroundStyle(.white)
                .padding(12)
                .background(sheetBg)
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(Color.white.opacity(0.12), lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 12))

            if productPicker {
                Text("Base unit")
                    .font(.system(size: 12))
                    .foregroundStyle(muted)
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(OperatingSeedUoms.categories, id: \.self) { cat in
                            Button {
                                unitCategory = cat
                                if let first = OperatingSeedUoms.entries(category: cat).first {
                                    newUnit = first.code
                                }
                            } label: {
                                Text(cat)
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundStyle(unitCategory == cat ? Color.black : Color.white.opacity(0.85))
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 8)
                                    .background(unitCategory == cat ? accent : fieldBg)
                                    .clipShape(Capsule())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 88), spacing: 8)], spacing: 8) {
                    ForEach(categoryUnits) { entry in
                        Button {
                            newUnit = entry.code
                            if !OperatingSeedUoms.needsPackConversion(entry.code) {
                                newConversion = ""
                            }
                        } label: {
                            Text(entry.label)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundStyle(newUnit == entry.code ? Color.black : Color.white.opacity(0.9))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 10)
                                .padding(.horizontal, 8)
                                .background(newUnit == entry.code ? accent : sheetBg)
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                        }
                        .buttonStyle(.plain)
                    }
                }
                if showPackConversion {
                    TextField(
                        "",
                        text: $newConversion,
                        prompt: Text("Units of base (e.g. pc) per pack").foregroundStyle(muted)
                    )
                    .textFieldStyle(.plain)
                    .foregroundStyle(.white)
                    .padding(12)
                    .background(sheetBg)
                    .overlay(
                        RoundedRectangle(cornerRadius: 12)
                            .stroke(Color.white.opacity(0.12), lineWidth: 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                }
            } else if uomPicker {
                TextField(
                    "",
                    text: $newUnit,
                    prompt: Text("Code / unit (required)").foregroundStyle(muted)
                )
                .textFieldStyle(.plain)
                .foregroundStyle(.white)
                .padding(12)
                .background(sheetBg)
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }

            if let match = exactMatch {
                Text("Matching existing: \(match.name). Choose existing or confirm a distinct name.")
                    .font(.system(size: 11))
                    .foregroundStyle(Color(red: 0.94, green: 0.78, blue: 0.45))
                Button("Use existing") {
                    onSelect(match)
                    onDismiss()
                }
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(accent)
            }

            HStack {
                Button("Cancel") { adding = false }
                    .font(.system(size: 13))
                    .foregroundStyle(muted)
                Spacer()
                Button("Save", action: saveAdd)
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(accent)
            }
        }
        .padding(12)
        .background(fieldBg)
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }

    private func saveAdd() {
        let name = newName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return }
        let unit = newUnit.trimmingCharacters(in: .whitespacesAndNewlines)
        if needsUnit, unit.isEmpty { return }
        if showPackConversion {
            let conv = newConversion.trimmingCharacters(in: .whitespacesAndNewlines)
            if conv.isEmpty { return }
        }
        if let match = exactMatch {
            onSelect(match)
            onDismiss()
            return
        }
        let unitArg = unit.isEmpty ? nil : unit
        let conversionArg = showPackConversion
            ? newConversion.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank
            : nil
        onAdd?(name, unitArg, conversionArg)
        adding = false
        onDismiss()
    }
}

private extension String {
    var nilIfBlank: String? {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}
