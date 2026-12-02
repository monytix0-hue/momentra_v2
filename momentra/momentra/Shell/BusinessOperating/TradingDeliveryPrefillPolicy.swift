import Foundation

/// Per-line remaining qty when executing an ORDER (sale / purchase / dispatch).
enum TradingDeliveryPrefillPolicy {
    /// Child rows that consume commitment lines for outward goods moves.
    static let shipmentConsumingTypes: Set<String> = ["SHIPMENT", "DELIVERY"]
    /// Child rows that consume commitment lines for a Record Sale.
    static let saleConsumingTypes: Set<String> = ["SALE"]
    /// Child rows that consume commitment lines for a Record Purchase.
    static let purchaseConsumingTypes: Set<String> = ["PURCHASE", "VENDOR"]

    static func consumingTypes(forCaptureMode mode: String) -> Set<String> {
        switch mode.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "SALE": return saleConsumingTypes
        case "PURCHASE": return purchaseConsumingTypes
        case "SHIPMENT", "DELIVERY": return shipmentConsumingTypes
        default: return []
        }
    }

    static func consumedQtyByItem(
        parentId: String,
        activity: [OperatingActivityPayload],
        consumingEventTypes: Set<String>
    ) -> [String: Decimal] {
        var map: [String: Decimal] = [:]
        let types = Set(consumingEventTypes.map { $0.uppercased() })
        for row in activity where row.parentEventId == parentId {
            let type = row.eventType.uppercased()
            guard types.contains(type) else { continue }
            if (row.status ?? "").uppercased() == "CANCELLED" { continue }
            if let lines = row.lines, !lines.isEmpty {
                for line in lines {
                    let key = line.itemName.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                    guard !key.isEmpty, let raw = line.quantity, let qty = Decimal(string: BusinessSetupAmountFormatting.plainAmount(raw)) else { continue }
                    map[key, default: 0] += qty
                }
            } else {
                let key = row.title.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
                guard !key.isEmpty, let raw = row.quantity, let qty = Decimal(string: BusinessSetupAmountFormatting.plainAmount(raw)) else { continue }
                map[key, default: 0] += qty
            }
        }
        return map
    }

    /// Backward-compatible alias used by SHIPMENT capture.
    static func deliveredQtyByItem(parentId: String, activity: [OperatingActivityPayload]) -> [String: Decimal] {
        consumedQtyByItem(parentId: parentId, activity: activity, consumingEventTypes: shipmentConsumingTypes)
    }

    static func remainingLines(
        parent: OperatingActivityPayload,
        activity: [OperatingActivityPayload],
        consumingEventTypes: Set<String> = shipmentConsumingTypes
    ) -> [TradingCaptureLine] {
        guard let parentLines = parent.lines, !parentLines.isEmpty else { return [] }
        let consumed = consumedQtyByItem(parentId: parent.id, activity: activity, consumingEventTypes: consumingEventTypes)
        return parentLines.compactMap { line in
            let key = line.itemName.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            guard let orderedRaw = line.quantity, let ordered = Decimal(string: BusinessSetupAmountFormatting.plainAmount(orderedRaw)), ordered > 0 else { return nil }
            let moved = consumed[key] ?? 0
            let rem = max(0, ordered - moved)
            guard rem > 0 else { return nil }
            return TradingCaptureLine(
                itemName: line.itemName,
                quantity: NSDecimalNumber(decimal: rem).stringValue,
                unit: line.unit ?? "pc",
                unitPrice: line.unitPrice ?? "0",
                masterId: line.masterId,
                gstRate: line.gstRate
            )
        }
    }

    static func sumLineQty(_ lines: [TradingCaptureLine]) -> String {
        let sum = lines.reduce(Decimal.zero) { partial, line in
            guard let qty = Decimal(string: BusinessSetupAmountFormatting.plainAmount(line.quantity)), qty > 0 else { return partial }
            return partial + qty
        }
        guard sum > 0 else { return "" }
        return NSDecimalNumber(decimal: sum).stringValue
    }
}
