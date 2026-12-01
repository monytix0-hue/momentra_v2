import Foundation

/// JSON scalar for master payload extras (string or bool — `preferred` is a bool on APK too).
enum OperatingPayloadValue: Encodable, Equatable, ExpressibleByStringLiteral, ExpressibleByBooleanLiteral {
    case string(String)
    case bool(Bool)
    case number(Double)
    /// String list (Trading godown `holdsCategories`, `5:18086`).
    case strings([String])
    /// List of flat string objects (Manufacturing `payload.bom[]` lines).
    case objects([[String: String]])

    init(stringLiteral value: String) { self = .string(value) }
    init(booleanLiteral value: Bool) { self = .bool(value) }

    /// Lifts a decoded payload value back to an encodable one (unknown shapes are dropped).
    init?(any value: Any) {
        switch value {
        case let b as Bool: self = .bool(b)
        case let s as String: self = .string(s)
        case let i as Int: self = .number(Double(i))
        case let d as Double: self = .number(d)
        case let list as [String]: self = .strings(list)
        case let list as [Any]:
            let strings = list.compactMap { $0 as? String }
            if strings.count == list.count {
                self = .strings(strings)
                return
            }
            // Manufacturing BOM lines: objects of scalars, kept as strings (the server reads both).
            let objects = list.compactMap { item -> [String: String]? in
                guard let dict = item as? [String: Any] else { return nil }
                var out: [String: String] = [:]
                for (k, v) in dict {
                    switch v {
                    case let s as String: out[k] = s
                    case let n as NSNumber: out[k] = ManufacturingP1.plain(n.doubleValue)
                    default: continue
                    }
                }
                return out
            }
            guard !list.isEmpty, objects.count == list.count else { return nil }
            self = .objects(objects)
        default: return nil
        }
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .string(let s): try container.encode(s)
        case .bool(let b): try container.encode(b)
        case .number(let d): try container.encode(d)
        case .strings(let list): try container.encode(list)
        case .objects(let list): try container.encode(list)
        }
    }
}


/// DST-FORM extras for Distribution masters (`5:7799` party, `5:7890` location, `5:7969` SKU,
/// `5:8094` price list). Stored in `operating_master.payload` — no migration. APK twin:
/// `DistributionMasterCopy.kt` (gstRegistrations / paymentTerms / statuses / mergePayload).
enum DistributionMasterExtras {
    /// Label → wire code; Composition dealers cannot charge GST on the invoice.
    static let gstRegistrations: [(label: String, code: String)] = [
        ("Registered", "REGISTERED"),
        ("Composition", "COMPOSITION"),
        ("Unregistered", "UNREGISTERED"),
        ("Not sure", "NOT_SURE"),
    ]

    static let paymentTerms = ["Cash", "NET 15", "NET 30", "NET 45"]

    static let statuses: [(label: String, code: String)] = [("Active", "ACTIVE"), ("Inactive", "INACTIVE")]

    static let skuCategories = ["Staples", "Beverages", "Personal care", "Home care", "Snacks"]

    static func gstRegistrationNote(_ code: String?) -> String {
        switch (code ?? "").uppercased() {
        case "COMPOSITION": return "Composition dealer · bill of supply, no GST charged · no ITC for them"
        case "UNREGISTERED": return "Unregistered · B2C invoice · place of supply from address"
        case "NOT_SURE": return "Confirm before the first invoice · GSTIN decides ITC"
        default: return "Registered · GSTIN drives ITC on GRN and place of supply on invoice"
        }
    }

    /// Merges form extras over the existing payload so retail keys (category / subcategory)
    /// survive a PATCH. Blank strings and nil clear their key.
    static func merge(
        existing: [String: Any]?,
        extras: [String: OperatingPayloadValue?]
    ) -> [String: OperatingPayloadValue] {
        var merged: [String: OperatingPayloadValue] = [:]
        for (key, value) in existing ?? [:] {
            if let lifted = OperatingPayloadValue(any: value) { merged[key] = lifted }
        }
        for (key, value) in extras {
            switch value {
            case .none:
                merged.removeValue(forKey: key)
            case .some(.string(let s)):
                let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
                if t.isEmpty { merged.removeValue(forKey: key) } else { merged[key] = .string(t) }
            case .some(.strings(let list)):
                let kept = list.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { !$0.isEmpty }
                if kept.isEmpty { merged.removeValue(forKey: key) } else { merged[key] = .strings(kept) }
            case .some(.objects(let list)):
                if list.isEmpty { merged.removeValue(forKey: key) } else { merged[key] = .objects(list) }
            case .some(let other):
                merged[key] = other
            }
        }
        return merged
    }

    static func string(_ payload: [String: Any]?, _ key: String) -> String {
        (payload?[key] as? String) ?? ""
    }

    /// Accepts JSON `true` (and "true"/"YES" written by older clients).
    static func bool(_ payload: [String: Any]?, _ key: String) -> Bool {
        switch payload?[key] {
        case let b as Bool: return b
        case let s as String: return ["true", "yes"].contains(s.lowercased())
        default: return false
        }
    }
}

/// TRD-FORM extras for Trading · Northstar masters (Figma `rknfN9EikSCdqmqXogR29o`: party `5:17995`,
/// godown / branch `5:18086`, SKU `5:18165`, price list `5:18290`). Same `operating_master.payload`
/// keys as Distribution — no migration. APK twin: `TradingMasterCopy.kt`.
enum TradingMasterExtras {
    enum Tab { case principals, catalogue, locations, priceLists, invite }

    static func isTrading(_ subtype: String?) -> Bool {
        (subtype ?? "").caseInsensitiveCompare("TRADING_WHOLESALE") == .orderedSame
    }

    static func tabTitle(_ tab: Tab) -> String {
        switch tab {
        case .principals: return "Suppliers & buyers"
        case .catalogue: return "Catalogue & SKU"
        case .locations: return "Godowns & branches"
        case .priceLists: return "Price lists"
        case .invite: return "Invite & QR"
        }
    }

    static func tabNote(_ tab: Tab) -> String {
        switch tab {
        case .principals:
            return "Party is a master write. GSTIN state code decides CGST+SGST vs IGST on GRN / invoice. PO save is commitment only."
        case .catalogue:
            return "Create SKU is a master write. SO and PO only pick saved SKUs; GST posts on invoice / GRN, not on save."
        case .locations:
            return "Warehouses are stock points; routes are beats. SKUs pick a default warehouse; transfers move stock between them."
        case .priceLists:
            return "Price list is a master write. Sales Orders pick rates from it; stock and ledger move only on dispatch and invoice."
        case .invite:
            return "Invite grants a role and its access. Joining ≠ approval ≠ payment."
        }
    }

    static func newCta(_ tab: Tab) -> String {
        switch tab {
        case .principals: return "+ New supplier / buyer"
        case .catalogue: return "+ New SKU"
        case .locations: return "+ New godown / branch"
        case .priceLists: return "+ New price list"
        case .invite: return "Done"
        }
    }

    static func formTitle(_ tab: Tab, editingName: String?) -> String {
        if let editingName { return "Edit \(editingName)" }
        switch tab {
        case .principals: return "New supplier / buyer"
        case .catalogue: return "Create SKU"
        case .locations: return "Add godown / branch"
        case .priceLists: return "Create price list"
        case .invite: return "Invite"
        }
    }

    static func saveCta(_ tab: Tab) -> String {
        switch tab {
        case .principals: return "Save party"
        case .catalogue: return "Save SKU"
        case .locations: return "Save godown / branch"
        case .priceLists: return "Save price list"
        case .invite: return "Done"
        }
    }

    static func saveFootnote(_ tab: Tab) -> String {
        switch tab {
        case .principals: return "Party saved · available in PO / SO"
        case .locations: return "Saved · beat ready"
        case .catalogue, .priceLists: return "Master saved · now in Products and the SKU browser"
        case .invite: return "Roles apply on join"
        }
    }

    static let gstRegistrations: [(label: String, code: String)] = [
        ("Regular", "REGISTERED"),
        ("Composition", "COMPOSITION"),
        ("Unregistered", "UNREGISTERED"),
    ]
    static let partyCategories = ["Staples", "Personal care", "Snacks", "Home care"]
    static let paymentTerms = ["Cash", "Net 7 days", "Net 15 days", "Net 30 days"]
    static let partyStatuses: [(label: String, code: String)] = [("Active", "ACTIVE"), ("Preferred", "PREFERRED"), ("Inactive", "INACTIVE")]
    static let challanPrinters = ["DC printer 1", "Label printer", "Van app only"]
    static let holdsStock = ["Staples", "Beverages", "Personal care", "Home care", "Snacks"]
    static let locationStatuses: [(label: String, code: String)] = [("Active", "ACTIVE"), ("Paused", "INACTIVE")]
    static let skuCategories = ["Staples", "Beverages", "Personal care", "Home care", "Snacks"]
    static let trackBatchOptions: [(label: String, code: String)] = [("On · FEFO on dispatch", "ON"), ("Off", "OFF")]
    static let priceListChannels = ["Retail", "Wholesale", "Modern trade", "HoReCa", "Institutional", "Online"]

    /// Status chip from stored status + `payload.preferred`.
    static func partyStatusChip(status: String?, preferred: Bool) -> String {
        if (status ?? "").uppercased() == "INACTIVE" { return "INACTIVE" }
        return preferred ? "PREFERRED" : "ACTIVE"
    }

    /// Chip → wire status + preferred flag (Preferred = ACTIVE + preferred).
    static func partyStatusWire(_ chip: String) -> (status: String, preferred: Bool) {
        switch chip.uppercased() {
        case "INACTIVE": return ("INACTIVE", false)
        case "PREFERRED": return ("ACTIVE", true)
        default: return ("ACTIVE", false)
        }
    }

    static func toggle(_ current: [String], _ value: String) -> [String] {
        if current.contains(where: { $0.caseInsensitiveCompare(value) == .orderedSame }) {
            return current.filter { $0.caseInsensitiveCompare(value) != .orderedSame }
        }
        return current + [value]
    }

    static func strings(_ payload: [String: Any]?, _ key: String) -> [String] {
        ((payload?[key] as? [Any]) ?? []).compactMap { ($0 as? String)?.nilIfBlankTrimmed }
    }
}

/// Trading / Distribution party lists. Role is `operating_master.kind` (BUYER / SUPPLIER / …).
enum PartyMasterSection: String, CaseIterable, Identifiable {
    case suppliers
    case buyers

    var id: String { rawValue }

    static let supplierKinds: Set<String> = ["SUPPLIER", "PRINCIPAL", "VENDOR"]
    static let buyerKinds: Set<String> = ["BUYER", "CUSTOMER", "DEALER"]

    var kinds: Set<String> {
        switch self {
        case .suppliers: return Self.supplierKinds
        case .buyers: return Self.buyerKinds
        }
    }

    func title(distribution: Bool) -> String {
        switch self {
        case .suppliers: return distribution ? "Principals" : "Suppliers"
        case .buyers: return distribution ? "Dealers" : "Buyers"
        }
    }

    func singular(distribution: Bool) -> String {
        switch self {
        case .suppliers: return distribution ? "principal" : "supplier"
        case .buyers: return distribution ? "dealer" : "buyer"
        }
    }

    func newCta(distribution: Bool) -> String {
        "+ New \(singular(distribution: distribution))"
    }

    func formTitle(distribution: Bool, editingName: String?) -> String {
        if let editingName { return "Edit \(editingName)" }
        return "New \(singular(distribution: distribution))"
    }

    func saveCta(distribution: Bool) -> String {
        "Save \(singular(distribution: distribution))"
    }

    func createKind(distribution: Bool) -> String {
        switch self {
        case .suppliers: return distribution ? "PRINCIPAL" : "SUPPLIER"
        case .buyers: return distribution ? "DEALER" : "BUYER"
        }
    }

    static func section(forKind kind: String) -> PartyMasterSection {
        buyerKinds.contains(kind.uppercased()) ? .buyers : .suppliers
    }
}

private extension String {
    var nilIfBlankTrimmed: String? {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}
