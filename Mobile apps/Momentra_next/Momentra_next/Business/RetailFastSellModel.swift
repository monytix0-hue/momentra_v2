import Foundation

/// Counter-first Fast Sell basket (Retail V2.3 / V6.0).
/// Posts through RecordSale with itemized lines — does not invent SKUs or barcode scanners.
struct RetailBasketLine: Equatable, Identifiable {
    var id: String { productId }
    let productId: String
    let productLabel: String
    let skuCode: String
    let uomId: String
    let uomLabel: String
    let unitPrice: Decimal
    let quantity: Decimal

    var lineTotal: Decimal {
        TradingQuickAddEngine.roundDecimal(unitPrice * quantity, scale: 2)
    }
}

enum RetailTenderMode: String, CaseIterable, Identifiable {
    case full
    case partial
    case later

    var id: String { rawValue }
    var label: String {
        switch self {
        case .full: return "Paid now"
        case .partial: return "Part paid"
        case .later: return "Pay later"
        }
    }
}

enum RetailFastSellEngine {
    static func productUnitPrice(attributes: [String: Any]?) -> Decimal? {
        guard let attrs = attributes else { return nil }
        let raw = attrs["listPrice"] ?? attrs["unitPrice"] ?? attrs["price"]
        if let n = raw as? NSNumber {
            return TradingQuickAddEngine.roundDecimal(n.decimalValue, scale: 2)
        }
        if let s = raw as? String {
            return TradingQuickAddEngine.parseDecimal(s).map { TradingQuickAddEngine.roundDecimal($0, scale: 2) }
        }
        return nil
    }

    static func upsertLine(
        basket: [String: RetailBasketLine],
        productId: String,
        productLabel: String,
        skuCode: String,
        uomId: String,
        uomLabel: String,
        unitPrice: Decimal,
        deltaQty: Decimal = 1
    ) -> [String: RetailBasketLine] {
        guard !productId.isEmpty else { return basket }
        var next = basket
        let existing = next[productId]
        let nextQty = (existing?.quantity ?? 0) + deltaQty
        if nextQty <= 0 {
            next.removeValue(forKey: productId)
            return next
        }
        next[productId] = RetailBasketLine(
            productId: productId,
            productLabel: productLabel.isEmpty ? "Product" : productLabel,
            skuCode: skuCode,
            uomId: uomId,
            uomLabel: uomLabel.isEmpty ? "pcs" : uomLabel,
            unitPrice: TradingQuickAddEngine.roundDecimal(unitPrice, scale: 2),
            quantity: TradingQuickAddEngine.roundDecimal(nextQty, scale: 3)
        )
        return next
    }

    static func setQuantity(
        basket: [String: RetailBasketLine],
        productId: String,
        quantity: Decimal
    ) -> [String: RetailBasketLine] {
        guard var existing = basket[productId] else { return basket }
        var next = basket
        if quantity <= 0 {
            next.removeValue(forKey: productId)
            return next
        }
        existing = RetailBasketLine(
            productId: existing.productId,
            productLabel: existing.productLabel,
            skuCode: existing.skuCode,
            uomId: existing.uomId,
            uomLabel: existing.uomLabel,
            unitPrice: existing.unitPrice,
            quantity: TradingQuickAddEngine.roundDecimal(quantity, scale: 3)
        )
        next[productId] = existing
        return next
    }

    static func basketTotal(_ basket: [String: RetailBasketLine]) -> Decimal {
        let sum = basket.values.reduce(Decimal(0)) { $0 + $1.lineTotal }
        return TradingQuickAddEngine.roundDecimal(sum, scale: 2)
    }

    static func validateCheckout(
        basket: [String: RetailBasketLine],
        partyId: String?,
        tender: RetailTenderMode,
        amountReceived: Decimal?,
        accountId: String?,
        walkInAllowed: Bool
    ) -> String? {
        if basket.isEmpty { return "Add at least one product." }
        if basket.values.contains(where: { $0.unitPrice < 0 }) { return "Unit price cannot be negative." }
        let total = basketTotal(basket)
        if total <= 0 { return "Sale total must be greater than zero." }
        let needsParty = tender != .full || !walkInAllowed
        if needsParty && (partyId?.isEmpty ?? true) {
            return "Select a customer for credit or unpaid sales."
        }
        if (partyId?.isEmpty ?? true) && !walkInAllowed {
            return "Select a customer."
        }
        switch tender {
        case .full:
            if accountId?.isEmpty ?? true {
                return "Select the till or bank account receiving payment."
            }
        case .partial:
            if accountId?.isEmpty ?? true {
                return "Select the account for the amount received."
            }
            guard let amountReceived, amountReceived > 0 else {
                return "Enter a positive amount received."
            }
            if amountReceived >= total {
                return "Part paid must be less than the sale total."
            }
        case .later:
            break
        }
        return nil
    }

    static func handoverNote(handedOver: Bool, locationId: String?) -> String? {
        if !handedOver { return "Handover deferred — stock unchanged." }
        if let loc = locationId, !loc.isEmpty {
            return "Handed over now · locationId=\(loc)"
        }
        return "Handed over now"
    }

    static func buildRecordSalePayload(
        basket: [String: RetailBasketLine],
        partyId: String,
        currencyCode: String,
        tender: RetailTenderMode,
        amountReceived: Decimal?,
        accountId: String?,
        taxTreatment: BizTaxTreatment = .notRecorded,
        taxAmount: Decimal? = nil,
        notes: String? = nil,
        handedOver: Bool = true,
        locationId: String? = nil
    ) -> [String: Any] {
        let lines = basket.values.sorted { $0.productLabel.lowercased() < $1.productLabel.lowercased() }
        let total = basketTotal(basket)
        guard let first = lines.first else { return [:] }
        let trimmedLoc = locationId?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let loc: String? = trimmedLoc.isEmpty ? nil : trimmedLoc
        var payload: [String: Any] = [
            "partyId": partyId,
            "amount": TradingQuickAddEngine.formatMoney(total),
            "currencyCode": currencyCode.isEmpty ? "INR" : currencyCode.uppercased(),
            "taxTreatment": taxTreatment.apiCode,
            "lines": lines.map { line -> [String: Any] in
                var row: [String: Any] = [
                    "productId": line.productId,
                    "productLabel": line.productLabel,
                    "quantity": TradingQuickAddEngine.formatQty(line.quantity),
                    "unitPrice": TradingQuickAddEngine.formatMoney(line.unitPrice),
                    "lineTotal": TradingQuickAddEngine.formatMoney(line.lineTotal),
                ]
                if !line.uomId.isEmpty { row["uomId"] = line.uomId }
                if !line.uomLabel.isEmpty { row["uomLabel"] = line.uomLabel }
                return row
            },
            "productId": first.productId,
            "quantity": TradingQuickAddEngine.formatQty(first.quantity),
        ]
        if !first.uomId.isEmpty { payload["uomId"] = first.uomId }
        if taxTreatment.requiresExplicitTaxAmount {
            payload["taxAmount"] = TradingQuickAddEngine.formatMoney(taxAmount ?? 0)
        }
        switch tender {
        case .full:
            payload["amountReceivedNow"] = TradingQuickAddEngine.formatMoney(total)
            if let accountId { payload["settlementCompanyAccountId"] = accountId }
        case .partial:
            payload["amountReceivedNow"] = TradingQuickAddEngine.formatMoney(amountReceived ?? 0)
            if let accountId { payload["settlementCompanyAccountId"] = accountId }
        case .later:
            break
        }
        let doHandover = handedOver && loc != nil
        payload["physicalHandover"] = doHandover
        if doHandover, let loc {
            payload["locationId"] = loc
            payload["unknownCostAcknowledged"] = true
        }
        let trimmedNotes = notes?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        let noteParts = [
            trimmedNotes.isEmpty ? nil : trimmedNotes,
            handoverNote(handedOver: handedOver, locationId: loc),
        ].compactMap { $0 }
        if !noteParts.isEmpty { payload["notes"] = noteParts.joined(separator: " · ") }
        return payload
    }
}
