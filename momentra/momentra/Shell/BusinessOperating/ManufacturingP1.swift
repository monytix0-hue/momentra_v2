import SwiftUI

// MARK: - Manufacturing P1 wire models (projection.manufacturing, widget sources, challan)

/// Numbers arrive as JSON numbers or numeric strings; both decode, unknown shapes read as nil.
private extension KeyedDecodingContainer {
    func flexDouble(_ key: Key) -> Double? {
        if let d = try? decodeIfPresent(Double.self, forKey: key) { return d }
        if let s = try? decodeIfPresent(String.self, forKey: key) {
            return Double(s.replacingOccurrences(of: ",", with: "").trimmingCharacters(in: .whitespaces))
        }
        return nil
    }

    func flexString(_ key: Key) -> String? {
        if let s = try? decodeIfPresent(String.self, forKey: key) { return s }
        if let d = try? decodeIfPresent(Double.self, forKey: key) { return ManufacturingP1.plain(d) }
        return nil
    }

    func flexInt(_ key: Key) -> Int? {
        if let i = try? decodeIfPresent(Int.self, forKey: key) { return i }
        if let d = try? decodeIfPresent(Double.self, forKey: key) { return Int(d) }
        if let s = try? decodeIfPresent(String.self, forKey: key) { return Int(s) }
        return nil
    }

    func list<T: Decodable>(_ type: T.Type, _ key: Key) -> [T] {
        (try? decodeIfPresent([T].self, forKey: key)) ?? []
    }
}

struct ManufacturingQuotesPayload: Decodable, Equatable {
    var open: Int? = nil
    var openValue: String? = nil
    var expired: Int? = nil
    var superseded: Int? = nil
    var validityDays: Int? = nil

    enum CodingKeys: String, CodingKey { case open, openValue, expired, superseded, validityDays }

    init(open: Int? = nil, openValue: String? = nil, expired: Int? = nil, superseded: Int? = nil, validityDays: Int? = nil) {
        self.open = open; self.openValue = openValue; self.expired = expired; self.superseded = superseded; self.validityDays = validityDays
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        open = c.flexInt(.open)
        openValue = c.flexString(.openValue)
        expired = c.flexInt(.expired)
        superseded = c.flexInt(.superseded)
        validityDays = c.flexInt(.validityDays)
    }
}

struct ManufacturingStockPayload: Decodable, Equatable {
    var item: String = ""
    var unit: String? = nil
    var kind: String? = nil
    var onHand: Double? = nil
    var masterId: String? = nil

    enum CodingKeys: String, CodingKey { case item, unit, kind, onHand, masterId }

    init(item: String, unit: String? = nil, kind: String? = nil, onHand: Double? = nil, masterId: String? = nil) {
        self.item = item; self.unit = unit; self.kind = kind; self.onHand = onHand; self.masterId = masterId
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        item = c.flexString(.item) ?? ""
        unit = c.flexString(.unit)
        kind = c.flexString(.kind)
        onHand = c.flexDouble(.onHand)
        masterId = c.flexString(.masterId)
    }
}

struct ManufacturingLowStockPayload: Decodable, Equatable {
    var masterId: String? = nil
    var name: String = ""
    var kind: String? = nil
    var unit: String? = nil
    var onHand: Double? = nil
    var reorderPoint: Double? = nil
    var minStock: Double? = nil
    var severity: String? = nil

    enum CodingKeys: String, CodingKey { case masterId, name, kind, unit, onHand, reorderPoint, minStock, severity }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        masterId = c.flexString(.masterId)
        name = c.flexString(.name) ?? ""
        kind = c.flexString(.kind)
        unit = c.flexString(.unit)
        onHand = c.flexDouble(.onHand)
        reorderPoint = c.flexDouble(.reorderPoint)
        minStock = c.flexDouble(.minStock)
        severity = c.flexString(.severity)
    }
}

struct ManufacturingWarehousePositionPayload: Decodable, Equatable {
    var item: String = ""
    var unit: String? = nil
    var onHand: Double? = nil

    enum CodingKeys: String, CodingKey { case item, unit, onHand }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        item = c.flexString(.item) ?? ""
        unit = c.flexString(.unit)
        onHand = c.flexDouble(.onHand)
    }
}

struct ManufacturingWarehousePayload: Decodable, Equatable {
    var locationId: String? = nil
    var locationName: String? = nil
    var positions: [ManufacturingWarehousePositionPayload] = []

    enum CodingKeys: String, CodingKey { case locationId, locationName, positions }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        locationId = c.flexString(.locationId)
        locationName = c.flexString(.locationName)
        positions = c.list(ManufacturingWarehousePositionPayload.self, .positions)
    }
}

struct ManufacturingShortageLinePayload: Decodable, Equatable {
    var materialMasterId: String? = nil
    var materialName: String = ""
    var unit: String? = nil
    var required: Double? = nil
    var onHand: Double? = nil
    var shortage: Double? = nil

    enum CodingKeys: String, CodingKey { case materialMasterId, materialName, unit, required, onHand, shortage }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        materialMasterId = c.flexString(.materialMasterId)
        materialName = c.flexString(.materialName) ?? ""
        unit = c.flexString(.unit)
        required = c.flexDouble(.required)
        onHand = c.flexDouble(.onHand)
        shortage = c.flexDouble(.shortage)
    }
}

struct ManufacturingShortagePayload: Decodable, Equatable {
    var jobId: String? = nil
    var orderId: String? = nil
    var productName: String = ""
    var productMasterId: String? = nil
    var plannedQuantity: Double? = nil
    var lines: [ManufacturingShortageLinePayload] = []

    enum CodingKeys: String, CodingKey { case jobId, orderId, productName, productMasterId, plannedQuantity, lines }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        jobId = c.flexString(.jobId)
        orderId = c.flexString(.orderId)
        productName = c.flexString(.productName) ?? ""
        productMasterId = c.flexString(.productMasterId)
        plannedQuantity = c.flexDouble(.plannedQuantity)
        lines = c.list(ManufacturingShortageLinePayload.self, .lines)
    }
}

struct ManufacturingBatchCostPayload: Decodable, Equatable {
    var eventId: String = ""
    var productName: String = ""
    var batchNumber: String? = nil
    var output: Double? = nil
    var accepted: Double? = nil
    var unitCost: String? = nil
    var batchTotalCost: String? = nil
    var yieldPercent: Double? = nil
    var scrapRatePercent: Double? = nil

    enum CodingKeys: String, CodingKey {
        case eventId, productName, batchNumber, output, accepted, unitCost, batchTotalCost, yieldPercent, scrapRatePercent
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        eventId = c.flexString(.eventId) ?? ""
        productName = c.flexString(.productName) ?? ""
        batchNumber = c.flexString(.batchNumber)
        output = c.flexDouble(.output)
        accepted = c.flexDouble(.accepted)
        unitCost = c.flexString(.unitCost)
        batchTotalCost = c.flexString(.batchTotalCost)
        yieldPercent = c.flexDouble(.yieldPercent)
        scrapRatePercent = c.flexDouble(.scrapRatePercent)
    }
}

struct ManufacturingJobPnlPayload: Decodable, Equatable {
    var orderId: String = ""
    var title: String = ""
    var counterpartyName: String? = nil
    var status: String? = nil
    var quoted: String? = nil
    var invoiced: String? = nil
    var grossMargin: String? = nil

    enum CodingKeys: String, CodingKey { case orderId, title, counterpartyName, status, quoted, invoiced, grossMargin }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        orderId = c.flexString(.orderId) ?? ""
        title = c.flexString(.title) ?? ""
        counterpartyName = c.flexString(.counterpartyName)
        status = c.flexString(.status)
        quoted = c.flexString(.quoted)
        invoiced = c.flexString(.invoiced)
        grossMargin = c.flexString(.grossMargin)
    }
}

struct ManufacturingCostingTotalsPayload: Decodable, Equatable {
    var materialCost: String? = nil
    var expenseCost: String? = nil
    var revenue: String? = nil
    var cogs: String? = nil
    var grossMargin: String? = nil
    var grossMarginPercent: Double? = nil

    enum CodingKeys: String, CodingKey { case materialCost, expenseCost, revenue, cogs, grossMargin, grossMarginPercent }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        materialCost = c.flexString(.materialCost)
        expenseCost = c.flexString(.expenseCost)
        revenue = c.flexString(.revenue)
        cogs = c.flexString(.cogs)
        grossMargin = c.flexString(.grossMargin)
        grossMarginPercent = c.flexDouble(.grossMarginPercent)
    }
}

struct ManufacturingCostingPayload: Decodable, Equatable {
    var batches: [ManufacturingBatchCostPayload] = []
    var jobs: [ManufacturingJobPnlPayload] = []
    var totals: ManufacturingCostingTotalsPayload? = nil

    enum CodingKeys: String, CodingKey { case batches, jobs, totals }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        batches = c.list(ManufacturingBatchCostPayload.self, .batches)
        jobs = c.list(ManufacturingJobPnlPayload.self, .jobs)
        totals = try? c.decodeIfPresent(ManufacturingCostingTotalsPayload.self, forKey: .totals)
    }
}

/// `projection.manufacturing` — nil for non-manufacturing moments.
struct ManufacturingProjectionPayload: Decodable, Equatable {
    var quotes: ManufacturingQuotesPayload? = nil
    var stock: [ManufacturingStockPayload] = []
    var lowStock: [ManufacturingLowStockPayload] = []
    var warehouses: [ManufacturingWarehousePayload] = []
    var shortages: [ManufacturingShortagePayload] = []
    /// Nil when finance is hidden for the viewer's role.
    var costing: ManufacturingCostingPayload? = nil

    enum CodingKeys: String, CodingKey { case quotes, stock, lowStock, warehouses, shortages, costing }

    init(stock: [ManufacturingStockPayload] = []) {
        self.stock = stock
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        quotes = try? c.decodeIfPresent(ManufacturingQuotesPayload.self, forKey: .quotes)
        stock = c.list(ManufacturingStockPayload.self, .stock)
        lowStock = c.list(ManufacturingLowStockPayload.self, .lowStock)
        warehouses = c.list(ManufacturingWarehousePayload.self, .warehouses)
        shortages = c.list(ManufacturingShortagePayload.self, .shortages)
        costing = try? c.decodeIfPresent(ManufacturingCostingPayload.self, forKey: .costing)
    }
}

/// Widget-sources `manufacturing` drill-down (L01 / L04 / P02 / P04 / M03 / M04 only).
struct ManufacturingWidgetDetailPayload: Decodable, Equatable {
    var lowStock: [ManufacturingLowStockPayload]? = nil
    var shortages: [ManufacturingShortagePayload]? = nil
    var warehouses: [ManufacturingWarehousePayload]? = nil
    /// Costing totals only (nil when finance is hidden).
    var costing: ManufacturingCostingTotalsPayload? = nil
    var batches: [ManufacturingBatchCostPayload]? = nil
    var jobs: [ManufacturingJobPnlPayload]? = nil
    var quotes: ManufacturingQuotesPayload? = nil

    enum CodingKeys: String, CodingKey { case lowStock, shortages, warehouses, costing, batches, jobs, quotes }

    init(
        lowStock: [ManufacturingLowStockPayload]? = nil,
        shortages: [ManufacturingShortagePayload]? = nil,
        warehouses: [ManufacturingWarehousePayload]? = nil,
        costing: ManufacturingCostingTotalsPayload? = nil,
        batches: [ManufacturingBatchCostPayload]? = nil,
        jobs: [ManufacturingJobPnlPayload]? = nil,
        quotes: ManufacturingQuotesPayload? = nil
    ) {
        self.lowStock = lowStock; self.shortages = shortages; self.warehouses = warehouses
        self.costing = costing; self.batches = batches; self.jobs = jobs; self.quotes = quotes
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        lowStock = try? c.decodeIfPresent([ManufacturingLowStockPayload].self, forKey: .lowStock)
        shortages = try? c.decodeIfPresent([ManufacturingShortagePayload].self, forKey: .shortages)
        warehouses = try? c.decodeIfPresent([ManufacturingWarehousePayload].self, forKey: .warehouses)
        costing = try? c.decodeIfPresent(ManufacturingCostingTotalsPayload.self, forKey: .costing)
        batches = try? c.decodeIfPresent([ManufacturingBatchCostPayload].self, forKey: .batches)
        jobs = try? c.decodeIfPresent([ManufacturingJobPnlPayload].self, forKey: .jobs)
        quotes = try? c.decodeIfPresent(ManufacturingQuotesPayload.self, forKey: .quotes)
    }
}

/// CHALLAN reprint metadata (itemized DELIVERY only).
struct OperatingDocumentChallanPayload: Decodable, Equatable {
    var deliveryStatus: String? = nil
    var orderId: String? = nil
    var saleId: String? = nil
    var customerName: String? = nil
    var batchNumbers: [String] = []

    enum CodingKeys: String, CodingKey { case deliveryStatus, orderId, saleId, customerName, batchNumbers }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        deliveryStatus = c.flexString(.deliveryStatus)
        orderId = c.flexString(.orderId)
        saleId = c.flexString(.saleId)
        customerName = c.flexString(.customerName)
        batchNumbers = c.list(String.self, .batchNumbers)
    }
}

// MARK: - Palette tokens (Amber on Zinc) — no hardcoded hex in Manufacturing views.

enum ManufacturingPalette {
    private static let base = OperatingMasterPalette.manufacturing
    static let accent = BusinessTokens.Colors.manufacturingAccent
    static let accentSoft = base.accentSoftColor
    static let canvas = BusinessTokens.Colors.manufacturingCanvas
    static let surface = BusinessTokens.Colors.manufacturingSurface
    static let inset = base.insetColor
    static let border = base.borderColor
    static let ink = base.inkColor
    static let body = base.bodyColor
    static let onAccent = base.onAccent
    static let warning = OperatingV12.amber
    static let negative = OperatingV12.red
    static let field = Color.white.opacity(0.05)
}

// MARK: - Pure P1 rules (twin of Android `ManufacturingP1.kt`)

struct ManufacturingBomLine: Equatable {
    var materialMasterId: String
    var materialName: String
    var qtyPerUnit: String
    var unit: String? = nil
}

enum ManufacturingP1 {
    static let actionWorkOrder = "WORK_ORDER"
    static let actionCancelOrder = "ORDER_CANCEL"

    static let notRecorded = "Not recorded"
    static let dash = "—"
    static let expired = "EXPIRED"
    static let superseded = "SUPERSEDED"
    static let searchThreshold = 6

    static let fieldQuoteValidUntil = "quoteValidUntil"
    static let fieldProductionStatus = "productionStatus"
    static let fieldOrderStatus = "orderStatus"
    static let fieldAllocations = "allocations"
    static let fieldBom = "bom"
    static let fieldReorderPoint = "reorderPoint"
    static let fieldMinStock = "minStock"

    static let expiredQuoteHint = "This quote is past its valid-until date. Re-issue it with a new date or a new price before confirming."
    static let orderCancelHint = "Cancelling keeps the order on record. The server refuses while jobs, runs, deliveries or invoices are still live."

    /// Draft mode after the in-sheet action (work-order quick add, order cancel).
    static func effectiveMode(_ mode: String, action: String) -> String {
        if action == actionWorkOrder && mode == "ORDER" { return actionWorkOrder }
        if action == actionCancelOrder && ["ORDER", "QUOTATION", "JOB_STATUS", "CONFIRM", "QUOTE_REVISE"].contains(mode) {
            return actionCancelOrder
        }
        return mode
    }

    // MARK: Masters / BOM

    static let masterKinds = ["SKU", "PRODUCT", "MATERIAL", "CONSUMABLE"]
    static let bomKinds: Set<String> = ["SKU", "PRODUCT"]
    static let materialKinds: Set<String> = ["MATERIAL", "CONSUMABLE"]

    static func kindLabel(_ kind: String) -> String {
        switch kind.uppercased() {
        case "SKU": return "SKU"
        case "PRODUCT": return "Product"
        case "MATERIAL": return "Material"
        case "CONSUMABLE": return "Consumable"
        default: return kind.capitalized
        }
    }

    static func materialMasters(_ masters: [OperatingMasterPayload]) -> [OperatingMasterPayload] {
        masters.filter { materialKinds.contains($0.kind.uppercased()) && ($0.status ?? "").uppercased() != "INACTIVE" }
    }

    static func productMasters(_ masters: [OperatingMasterPayload]) -> [OperatingMasterPayload] {
        masters.filter { bomKinds.contains($0.kind.uppercased()) && ($0.status ?? "").uppercased() != "INACTIVE" }
    }

    /// Reads `payload.bom` (numbers or strings) back into editable lines.
    static func bomFromPayload(_ payload: [String: Any]?) -> [ManufacturingBomLine] {
        guard let raw = payload?["bom"] as? [Any] else { return [] }
        return raw.compactMap { entry in
            guard let map = entry as? [String: Any] else { return nil }
            let id = scalar(map["materialMasterId"])
            guard !id.isEmpty else { return nil }
            let unit = scalar(map["unit"])
            return ManufacturingBomLine(
                materialMasterId: id,
                materialName: scalar(map["materialName"]),
                qtyPerUnit: plainNumber(map["qtyPerUnit"]),
                unit: unit.isEmpty ? nil : unit
            )
        }
    }

    static func bomPayload(_ lines: [ManufacturingBomLine]) -> [[String: String]] {
        lines.filter { !$0.materialMasterId.trimmingCharacters(in: .whitespaces).isEmpty }.map { line in
            var out: [String: String] = ["materialMasterId": line.materialMasterId]
            if let name = text(line.materialName) { out["materialName"] = name }
            if let q = decimal(line.qtyPerUnit) { out["qtyPerUnit"] = q }
            if let u = text(line.unit ?? "") { out["unit"] = u }
            return out
        }
    }

    static func readPayloadDecimal(_ payload: [String: Any]?, _ key: String) -> String {
        plainNumber(payload?[key])
    }

    /// Master payload extras merged over the stored payload (nil clears the key).
    static func masterPayloadExtras(kind: String, reorderPoint: String, minStock: String, bom: [ManufacturingBomLine]) -> [String: OperatingPayloadValue?] {
        let lines = bomKinds.contains(kind.uppercased()) ? bomPayload(bom) : []
        return [
            "reorderPoint": decimalValue(reorderPoint).map { d in OperatingPayloadValue.number(NSDecimalNumber(decimal: d).doubleValue) },
            "minStock": decimalValue(minStock).map { d in OperatingPayloadValue.number(NSDecimalNumber(decimal: d).doubleValue) },
            "bom": lines.isEmpty ? nil : OperatingPayloadValue.objects(lines),
        ]
    }

    static func validateMasterExtras(kind: String, reorderPoint: String, minStock: String, bom: [ManufacturingBomLine]) -> [String: String] {
        var errors: [String: String] = [:]
        if !reorderPoint.trimmingCharacters(in: .whitespaces).isEmpty, (decimalValue(reorderPoint) ?? -1) < 0 {
            errors[fieldReorderPoint] = "Reorder point must be zero or more."
        }
        if !minStock.trimmingCharacters(in: .whitespaces).isEmpty, (decimalValue(minStock) ?? -1) < 0 {
            errors[fieldMinStock] = "Minimum stock must be zero or more."
        }
        let used = bom.filter { !$0.materialMasterId.isEmpty || !$0.qtyPerUnit.isEmpty }
        if !used.isEmpty && !bomKinds.contains(kind.uppercased()) {
            errors[fieldBom] = "Only a SKU or product carries a BOM / recipe."
        } else if used.contains(where: { $0.materialMasterId.isEmpty }) {
            errors[fieldBom] = "Pick a material or consumable for every BOM line."
        } else if used.contains(where: { (decimalValue($0.qtyPerUnit) ?? 0) <= 0 }) {
            errors[fieldBom] = "Each BOM line needs a quantity per unit above zero."
        } else if Set(used.map(\.materialMasterId)).count != used.count {
            errors[fieldBom] = "A material appears twice in the BOM."
        }
        return errors
    }

    static func payloadMap(_ master: OperatingMasterPayload?) -> [String: Any]? {
        master?.payload?.mapValues { $0.value }
    }

    /// BOM of the chosen product master (by id, else by exact name).
    static func bomForProduct(_ masters: [OperatingMasterPayload], productMasterId: String?, productName: String?) -> [ManufacturingBomLine] {
        let byId = masters.first { m in productMasterId.map { !$0.isEmpty && m.id == $0 } ?? false }
        let name = (productName ?? "").trimmingCharacters(in: .whitespaces)
        let product = byId ?? masters.first {
            bomKinds.contains($0.kind.uppercased()) && !name.isEmpty && $0.name.caseInsensitiveCompare(name) == .orderedSame
        }
        return bomFromPayload(payloadMap(product))
    }

    /// Detailed batch pre-fill: BOM qty-per-unit × output quantity, keyed to the material master.
    static func prefillConsumption(_ bom: [ManufacturingBomLine], outputQuantity: String) -> [OperatingConsumptionLineInput] {
        guard let output = decimalValue(outputQuantity), output > 0 else { return [] }
        return bom.compactMap { line in
            guard let per = decimalValue(line.qtyPerUnit), per > 0 else { return nil }
            return OperatingConsumptionLineInput(
                itemName: line.materialName.isEmpty ? line.materialMasterId : line.materialName,
                quantity: plain(per * output),
                unit: line.unit,
                masterId: line.materialMasterId
            )
        }
    }

    // MARK: Shortages

    static func onHand(_ projection: ManufacturingProjectionPayload?, masterId: String?, itemName: String?) -> Double? {
        let stock = projection?.stock ?? []
        if let id = masterId, !id.isEmpty, let hit = stock.first(where: { $0.masterId == id }) { return hit.onHand }
        let name = (itemName ?? "").trimmingCharacters(in: .whitespaces)
        guard !name.isEmpty else { return nil }
        return stock.first { $0.item.caseInsensitiveCompare(name) == .orderedSame }?.onHand
    }

    /// Pre-save shortage warnings: the job's server shortages plus each consumption line whose
    /// required quantity exceeds recorded on-hand. Unknown on-hand never reads as zero.
    static func shortageWarnings(_ projection: ManufacturingProjectionPayload?, lines: [OperatingConsumptionLineInput], parentId: String? = nil) -> [String] {
        var out: [String] = []
        func add(_ s: String) { if !out.contains(s) { out.append(s) } }
        if let parentId, !parentId.isEmpty {
            for job in (projection?.shortages ?? []) where job.jobId == parentId || job.orderId == parentId {
                for line in job.lines where (line.shortage ?? 0) > 0 {
                    add("\(line.materialName): short \(qty(line.shortage, line.unit)) (need \(qty(line.required, line.unit)), on hand \(qty(line.onHand, line.unit)))")
                }
            }
        }
        for line in lines {
            guard let required = decimalValue(line.quantity ?? "").map({ NSDecimalNumber(decimal: $0).doubleValue }), required > 0 else { continue }
            guard let have = onHand(projection, masterId: line.masterId, itemName: line.itemName) else { continue }
            if required - have > 0.00005 {
                add("\(line.itemName): short \(qty(required - have, line.unit)) (need \(qty(required, line.unit)), on hand \(qty(have, line.unit)))")
            }
        }
        return out
    }

    // MARK: Quotes

    static func validDate(_ raw: String) -> String? {
        let t = raw.trimmingCharacters(in: .whitespaces)
        guard t.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil else { return nil }
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "UTC")
        f.dateFormat = "yyyy-MM-dd"
        guard let date = f.date(from: t), f.string(from: date) == t else { return nil }
        return t
    }

    static func dayString(_ date: Date) -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = .current
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }

    static func isQuote(_ row: OperatingActivityPayload) -> Bool {
        row.eventType.uppercased() == "CUSTOMER_ORDER" && ["DRAFT", "SENT", expired].contains((row.quotationStatus ?? "").uppercased())
    }

    static func isSuperseded(_ row: OperatingActivityPayload) -> Bool {
        !(row.supersededByEventId ?? "").isEmpty || (row.quotationStatus ?? "").uppercased() == superseded
    }

    /// EXPIRED is read-time: the server flag, or an open quote past its valid-until day.
    static func isQuoteExpired(_ row: OperatingActivityPayload, today: String = ManufacturingP1.dayString(Date())) -> Bool {
        let status = (row.quotationStatus ?? "").uppercased()
        if status == expired { return true }
        guard ["DRAFT", "SENT"].contains(status) else { return false }
        guard let until = validDate(String((row.quoteValidUntil ?? "").prefix(10))) else { return false }
        return until < today
    }

    /// Badge text for a quote row: EXPIRED / SUPERSEDED win over the stored status.
    static func quoteBadge(_ row: OperatingActivityPayload, today: String = ManufacturingP1.dayString(Date())) -> String? {
        guard row.eventType.uppercased() == "CUSTOMER_ORDER" else { return nil }
        if isSuperseded(row) { return superseded }
        if isQuoteExpired(row, today: today) { return expired }
        let s = (row.quotationStatus ?? "").uppercased()
        return s.isEmpty ? nil : s
    }

    /// Quotes still open for confirm / revise (expired ones stay listed with their badge).
    static func openQuotes(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        rows.filter { isQuote($0) && !isSuperseded($0) && !ManufacturingCapture.isCancelled($0) && !isClosedOrder($0) }
    }

    // MARK: Orders, jobs, work orders

    private static let closedOrder: Set<String> = ["CANCELLED", "CANCELED", "COMPLETED", "CLOSED", "FULFILLED"]

    static func isClosedOrder(_ row: OperatingActivityPayload) -> Bool {
        closedOrder.contains((row.orderStatus ?? "").uppercased())
    }

    static func jobStatus(_ row: OperatingActivityPayload?) -> String {
        let raw = (row?.jobStatus ?? row?.productionStatus ?? "").uppercased()
        return raw.isEmpty ? "PLANNED" : raw
    }

    static func isTerminalJob(_ row: OperatingActivityPayload) -> Bool {
        let raw = (row.jobStatus ?? row.productionStatus ?? "").uppercased()
        return raw == "COMPLETED" || raw == "CANCELLED"
    }

    /// UPDATE rows that open a job / work order: written PLANNED (a STATUS change never moves
    /// back to PLANNED) or auto-opened by the server on confirm.
    static func isWorkOrder(_ row: OperatingActivityPayload) -> Bool {
        row.eventType.uppercased() == "UPDATE" && ((row.productionStatus ?? "").uppercased() == "PLANNED" || row.autoOpened == true)
    }

    static func isOpenRecord(_ row: OperatingActivityPayload) -> Bool {
        !ManufacturingCapture.isCancelled(row) && !isSuperseded(row) && !isClosedOrder(row) && !isTerminalJob(row)
    }

    static func openOrders(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        rows.filter { ManufacturingCapture.isConfirmedJob($0) && isOpenRecord($0) }
    }

    static func openWorkOrders(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        rows.filter { isWorkOrder($0) && isOpenRecord($0) }
    }

    static func jobStatusTargets(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        unique(openOrders(rows) + openWorkOrders(rows))
    }

    /// Production parents: the existing picker set plus UPDATE work orders, open records only.
    static func openProductionParents(_ rows: [OperatingActivityPayload], subtype: String?) -> [OperatingActivityPayload] {
        unique(ManufacturingCapture.productionParents(rows, subtype: subtype) + rows.filter { isWorkOrder($0) })
            .filter { isOpenRecord($0) }
    }

    static func openDeliveryParents(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        unique(openOrders(rows) + rows.filter { $0.eventType.uppercased() == "SALE" && isOpenRecord($0) })
    }

    static func search(_ rows: [OperatingActivityPayload], query: String) -> [OperatingActivityPayload] {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        guard !q.isEmpty else { return rows }
        return rows.filter { row in
            [row.title, row.counterpartyName, row.quotationStatus, row.jobStatus, row.batchNumber, String(row.id.prefix(8))]
                .compactMap { $0 }
                .contains { $0.lowercased().contains(q) }
        }
    }

    static func showSearch(_ rows: [OperatingActivityPayload]) -> Bool { rows.count > searchThreshold }

    private static func unique(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        var seen = Set<String>()
        return rows.filter { seen.insert($0.id).inserted }
    }

    // MARK: Job status transitions

    static let jobTransitions: [String: [String]] = [
        "PLANNED": ["IN_PROGRESS", "ON_HOLD", "BLOCKED", "CANCELLED"],
        "IN_PROGRESS": ["COMPLETED", "ON_HOLD", "BLOCKED", "CANCELLED"],
        "ON_HOLD": ["IN_PROGRESS", "BLOCKED", "CANCELLED"],
        "BLOCKED": ["IN_PROGRESS", "ON_HOLD", "CANCELLED"],
        "COMPLETED": [],
        "CANCELLED": [],
    ]

    static func allowedNextStatuses(_ current: String?) -> [String] {
        let key = (current ?? "").uppercased()
        return jobTransitions[key.isEmpty ? "PLANNED" : key] ?? []
    }

    static func statusLabel(_ code: String) -> String {
        switch code.uppercased() {
        case "PLANNED": return "Planned"
        case "IN_PROGRESS": return "In progress"
        case "ON_HOLD": return "On hold"
        case "BLOCKED": return "Blocked"
        case "COMPLETED": return "Completed"
        case "CANCELLED": return "Cancelled"
        default: return code
        }
    }

    /// Only moves the server will accept from the target's current status.
    static func allowedStatusChoices(_ target: OperatingActivityPayload?) -> [String] {
        allowedNextStatuses(jobStatus(target)).map(statusLabel)
    }

    // MARK: Advance application

    /// Live advances (a collection on no parent or on an order) with an unapplied balance.
    static func advanceSources(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        rows.filter { row in
            guard row.eventType.uppercased() == "COLLECTION", !ManufacturingCapture.isCancelled(row) else { return false }
            let parentType = rows.first { $0.id == row.parentEventId }?.eventType.uppercased()
            let isAdvance = (row.parentEventId ?? "").isEmpty || parentType == "CUSTOMER_ORDER"
            return isAdvance && (unappliedAdvance(row, rows: rows) ?? 0) > 0
        }
    }

    static func unappliedAdvance(_ advance: OperatingActivityPayload, rows: [OperatingActivityPayload]) -> Decimal? {
        guard let total = decimalValue(advance.amount ?? "") else { return nil }
        let applied = rows
            .filter { $0.eventType.uppercased() == "COLLECTION" && $0.parentEventId == advance.id && !ManufacturingCapture.isCancelled($0) }
            .reduce(Decimal(0)) { $0 + (decimalValue($1.amount ?? "") ?? 0) }
        return total - applied
    }

    /// Invoices an advance can settle (posted, not fully collected).
    static func openInvoices(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        rows.filter {
            ["SALE", "INVOICE"].contains($0.eventType.uppercased()) && ManufacturingCapture.isPosted($0)
                && !["COLLECTED", "SETTLED", "PAID"].contains(($0.paymentStatus ?? "").uppercased())
        }
    }

    static func allocations(saleId: String?, amount: String) -> [OperatingAllocationInput]? {
        guard let id = saleId?.trimmingCharacters(in: .whitespaces), !id.isEmpty,
              let value = decimalValue(amount), value > 0 else { return nil }
        return [OperatingAllocationInput(sourceId: id, amount: money2(value))]
    }

    // MARK: Challan reprint

    static let reprintKinds = ["INVOICE", "JOB_CARD", "CHALLAN"]
    static let reprintLabels = ["Invoice", "Job Card", "Challan"]

    static func reprintKind(_ label: String?) -> String {
        (label ?? "").trimmingCharacters(in: .whitespaces).lowercased() == "challan" ? "CHALLAN" : ManufacturingCapture.reprintKind(label)
    }

    /// Challan reprints exist only for itemized (quantity-bearing) live deliveries.
    static func challanSources(_ rows: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        rows.filter {
            guard $0.eventType.uppercased() == "DELIVERY", !ManufacturingCapture.isCancelled($0) else { return false }
            let mode = ($0.entryMode ?? "").uppercased()
            return mode == "ITEMIZED" || (mode.isEmpty && !($0.quantity ?? "").isEmpty)
        }
    }

    static func reprintSources(_ rows: [OperatingActivityPayload], kind: String?) -> [OperatingActivityPayload] {
        (kind ?? "").uppercased() == "CHALLAN" ? challanSources(rows) : ManufacturingCapture.reprintSources(rows, kind: kind)
    }

    static func challanLines(_ doc: OperatingDocumentPayload) -> [String] {
        guard let challan = doc.challan else { return [] }
        var out: [String] = []
        if !doc.documentNumber.isEmpty { out.append("Challan \(doc.documentNumber)") }
        if let name = challan.customerName, !name.isEmpty { out.append("To \(name)") }
        if let status = challan.deliveryStatus, !status.isEmpty { out.append("Status \(status)") }
        if !challan.batchNumbers.isEmpty { out.append("Batches \(challan.batchNumbers.joined(separator: ", "))") }
        for line in doc.lines ?? [] {
            var parts: [String] = []
            if let name = line.itemName, !name.isEmpty { parts.append(name) }
            if let q = line.quantity, !q.isEmpty { parts.append([q, line.unit].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " ")) }
            if let b = line.batchNumber, !b.isEmpty { parts.append("Batch \(b)") }
            out.append(parts.joined(separator: " · "))
        }
        return out
    }

    // MARK: View-all / board detail

    struct DetailRow: Equatable {
        let label: String
        let value: String
        var warning = false
    }

    struct DetailSection: Equatable {
        let title: String
        let rows: [DetailRow]
    }

    /// Which P1 facts each widget carries — mirrors the server `manufacturingWidgetDetail`.
    static func detailFromProjection(_ widgetId: String, block: ManufacturingProjectionPayload?) -> ManufacturingWidgetDetailPayload? {
        guard let block else { return nil }
        let totals = block.costing?.totals
        switch ManufacturingWidgets.canonicalId(widgetId) {
        case "L01": return ManufacturingWidgetDetailPayload(warehouses: block.warehouses, costing: totals)
        case "L04": return ManufacturingWidgetDetailPayload(lowStock: block.lowStock, shortages: block.shortages, batches: block.costing?.batches)
        case "P02": return ManufacturingWidgetDetailPayload(costing: totals, jobs: block.costing?.jobs)
        case "P04": return ManufacturingWidgetDetailPayload(lowStock: block.lowStock, shortages: block.shortages)
        case "M03": return ManufacturingWidgetDetailPayload(warehouses: block.warehouses)
        case "M04": return ManufacturingWidgetDetailPayload(jobs: block.costing?.jobs, quotes: block.quotes)
        default: return nil
        }
    }

    static func detailSections(_ detail: ManufacturingWidgetDetailPayload?, currency: String?) -> [DetailSection] {
        guard let detail else { return [] }
        var out: [DetailSection] = []
        if let q = detail.quotes { out.append(quotesSection(q, currency)) }
        if let rows = detail.lowStock { out.append(lowStockSection(rows)) }
        if let rows = detail.shortages { out.append(shortageSection(rows)) }
        if let rows = detail.warehouses { out.append(warehouseSection(rows)) }
        if let t = detail.costing { out.append(costingSection(t, currency)) }
        if let rows = detail.batches { out.append(batchSection(rows, currency)) }
        if let rows = detail.jobs { out.append(jobSection(rows, currency)) }
        return out
    }

    private static func quotesSection(_ q: ManufacturingQuotesPayload, _ currency: String?) -> DetailSection {
        DetailSection(title: "Quotes", rows: [
            DetailRow(label: "Open quotes", value: count(q.open)),
            DetailRow(label: "Open quote value", value: money(q.openValue, currency)),
            DetailRow(label: "Expired", value: count(q.expired), warning: (q.expired ?? 0) > 0),
            DetailRow(label: "Superseded", value: count(q.superseded)),
            DetailRow(label: "Default validity", value: q.validityDays.map { days in "\(days) days" } ?? notRecorded),
        ])
    }

    private static func lowStockSection(_ rows: [ManufacturingLowStockPayload]) -> DetailSection {
        DetailSection(title: "Low stock", rows: rows.isEmpty
            ? [DetailRow(label: "Low stock", value: "None below reorder point")]
            : rows.map {
                DetailRow(
                    label: $0.name + ($0.severity.map { severity in " · \(severity)" } ?? ""),
                    value: "On hand \(qty($0.onHand, $0.unit)) · reorder \(qty($0.reorderPoint, $0.unit)) · min \(qty($0.minStock, $0.unit))",
                    warning: true
                )
            })
    }

    private static func shortageSection(_ rows: [ManufacturingShortagePayload]) -> DetailSection {
        DetailSection(title: "Material shortages", rows: rows.isEmpty
            ? [DetailRow(label: "Shortages", value: "No BOM shortages on open jobs")]
            : rows.flatMap { job in
                job.lines.map { line in
                    DetailRow(
                        label: "\(job.productName) · \(line.materialName)",
                        value: "Short \(qty(line.shortage, line.unit)) · need \(qty(line.required, line.unit)) · on hand \(qty(line.onHand, line.unit))",
                        warning: true
                    )
                }
            })
    }

    private static func warehouseSection(_ rows: [ManufacturingWarehousePayload]) -> DetailSection {
        DetailSection(title: "Warehouses", rows: rows.isEmpty
            ? [DetailRow(label: "Warehouses", value: notRecorded)]
            : rows.flatMap { wh -> [DetailRow] in
                let name = (wh.locationName ?? "").isEmpty ? "Unassigned" : wh.locationName!
                if wh.positions.isEmpty { return [DetailRow(label: name, value: notRecorded)] }
                return wh.positions.map { DetailRow(label: "\(name) · \($0.item)", value: qty($0.onHand, $0.unit)) }
            })
    }

    private static func costingSection(_ t: ManufacturingCostingTotalsPayload, _ currency: String?) -> DetailSection {
        DetailSection(title: "Costing", rows: [
            DetailRow(label: "Material cost", value: money(t.materialCost, currency)),
            DetailRow(label: "Linked expenses", value: money(t.expenseCost, currency)),
            DetailRow(label: "Revenue", value: money(t.revenue, currency)),
            DetailRow(label: "COGS", value: money(t.cogs, currency)),
            DetailRow(label: "Gross margin", value: money(t.grossMargin, currency)),
            DetailRow(label: "Gross margin %", value: percent(t.grossMarginPercent)),
        ])
    }

    private static func batchSection(_ rows: [ManufacturingBatchCostPayload], _ currency: String?) -> DetailSection {
        DetailSection(title: "Batch yield & cost", rows: rows.isEmpty
            ? [DetailRow(label: "Batches", value: notRecorded)]
            : rows.map {
                DetailRow(
                    label: [$0.productName, ($0.batchNumber ?? "").isEmpty ? nil : "Batch \($0.batchNumber!)"].compactMap { $0 }.joined(separator: " · "),
                    value: "Yield \(percent($0.yieldPercent)) · scrap \(percent($0.scrapRatePercent)) · unit cost \(money($0.unitCost, currency))"
                )
            })
    }

    private static func jobSection(_ rows: [ManufacturingJobPnlPayload], _ currency: String?) -> DetailSection {
        DetailSection(title: "Job P&L", rows: rows.isEmpty
            ? [DetailRow(label: "Jobs", value: notRecorded)]
            : rows.map {
                DetailRow(
                    label: [$0.title, ($0.counterpartyName ?? "").isEmpty ? nil : $0.counterpartyName].compactMap { $0 }.joined(separator: " · "),
                    value: "Quoted \(money($0.quoted, currency)) · invoiced \(money($0.invoiced, currency)) · margin \(money($0.grossMargin, currency))"
                )
            })
    }

    /// Compact board strip: counts of open quotes, low stock and shortages (nil-safe).
    static func boardChips(_ block: ManufacturingProjectionPayload?, mto: Bool) -> [String] {
        guard let block else { return [] }
        var out: [String] = []
        if mto, let q = block.quotes {
            out.append("Open quotes \(count(q.open))")
            if (q.expired ?? 0) > 0 { out.append("Expired \(q.expired!)") }
        }
        if !block.lowStock.isEmpty { out.append("Low stock \(block.lowStock.count)") }
        let short = block.shortages.reduce(0) { $0 + $1.lines.count }
        if short > 0 { out.append("Shortages \(short)") }
        if !block.warehouses.isEmpty { out.append("Warehouses \(block.warehouses.count)") }
        return out
    }

    static func boardTarget(_ chip: String) -> String {
        if chip.hasPrefix("Open quotes") || chip.hasPrefix("Expired") { return "M04" }
        if chip.hasPrefix("Warehouses") { return "M03" }
        return "L04"
    }

    // MARK: Formatting

    static func money(_ raw: String?, _ currency: String?) -> String {
        guard let value = raw?.trimmingCharacters(in: .whitespaces), !value.isEmpty else { return notRecorded }
        guard let d = decimalValue(value) else { return value }
        let f = NumberFormatter()
        f.locale = Locale(identifier: "en_US")
        f.numberStyle = .decimal
        f.minimumFractionDigits = 2
        f.maximumFractionDigits = 2
        let body = f.string(from: NSDecimalNumber(decimal: d)) ?? value
        let symbol = (currency ?? "INR").uppercased() == "INR" ? "₹" : "\((currency ?? "").uppercased()) "
        return symbol + body
    }

    static func qty(_ value: Double?, _ unit: String?) -> String {
        guard let value else { return dash }
        return [plain(value), (unit ?? "").isEmpty ? nil : unit].compactMap { $0 }.joined(separator: " ")
    }

    static func percent(_ value: Double?) -> String {
        guard let value else { return dash }
        let rounded = (Decimal(value) * 10).rounded0 / 10
        return "\(plain(rounded))%"
    }

    static func count(_ value: Int?) -> String { value.map(String.init) ?? dash }

    static func decimal(_ raw: String?) -> String? { decimalValue(raw ?? "").map { d in plain(d) } }

    static func decimalValue(_ raw: String) -> Decimal? {
        let t = raw.replacingOccurrences(of: ",", with: "").replacingOccurrences(of: "₹", with: "").trimmingCharacters(in: .whitespaces)
        guard !t.isEmpty, Double(t) != nil else { return nil }
        return Decimal(string: t, locale: Locale(identifier: "en_US_POSIX"))
    }

    static func plain(_ value: Double) -> String {
        plain(Decimal(string: String(format: "%.4f", value), locale: Locale(identifier: "en_US_POSIX")) ?? Decimal(value))
    }

    static func plain(_ value: Decimal) -> String {
        var v = value
        var rounded = Decimal()
        NSDecimalRound(&rounded, &v, 4, .plain)
        let s = NSDecimalNumber(decimal: rounded).stringValue
        return s == "-0" ? "0" : s
    }

    private static func money2(_ value: Decimal) -> String {
        var v = value
        var rounded = Decimal()
        NSDecimalRound(&rounded, &v, 2, .plain)
        let f = NumberFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.minimumFractionDigits = 2
        f.maximumFractionDigits = 2
        f.usesGroupingSeparator = false
        return f.string(from: NSDecimalNumber(decimal: rounded)) ?? "\(rounded)"
    }

    private static func scalar(_ raw: Any?) -> String {
        switch raw {
        case let s as String: return s.trimmingCharacters(in: .whitespaces)
        case let n as NSNumber: return plain(n.doubleValue)
        default: return ""
        }
    }

    private static func plainNumber(_ raw: Any?) -> String {
        switch raw {
        case nil: return ""
        case let s as String:
            let t = s.trimmingCharacters(in: .whitespaces)
            return decimalValue(t).map { d in plain(d) } ?? t
        case let n as NSNumber: return plain(n.doubleValue)
        default: return ""
        }
    }

    private static func text(_ s: String) -> String? {
        let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}

private extension Decimal {
    /// Half-up to a whole number (used for one-decimal percentages).
    var rounded0: Decimal {
        var v = self
        var r = Decimal()
        NSDecimalRound(&r, &v, 0, .plain)
        return r
    }
}

/// P1 board strip: open quotes (MTO), low stock, shortages, warehouses from `projection.manufacturing`.
/// Each chip opens its View-all (M04 quotes, L04 operations, M03 warehouses). No data → nothing shown.
struct ManufacturingBoardStrip: View {
    let model: OperatingProjectionPayload
    let onViewAll: (String) -> Void

    private var chips: [String] {
        ManufacturingP1.boardChips(model.manufacturing, mto: ManufacturingCapture.isMto(model.subtype))
    }

    var body: some View {
        if !chips.isEmpty {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(chips, id: \.self) { chip in
                        let alert = chip.hasPrefix("Low stock") || chip.hasPrefix("Shortages") || chip.hasPrefix("Expired")
                        Button {
                            onViewAll(ManufacturingP1.boardTarget(chip))
                        } label: {
                            Text(chip)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(alert ? ManufacturingPalette.warning : ManufacturingPalette.ink)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .background(ManufacturingPalette.inset)
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                                .overlay(RoundedRectangle(cornerRadius: 10).stroke(ManufacturingPalette.border, lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }
}
