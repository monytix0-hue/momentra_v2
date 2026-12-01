import Foundation

/// Per-line delivery remaining for Trading / Distribution SHIPMENT capture (R10).
enum TradingDeliveryPrefillPolicy {
    static func deliveredQtyByItem(parentId: String, activity: [OperatingActivityPayload]) -> [String: Decimal] {
        var map: [String: Decimal] = [:]
        for row in activity where row.parentEventId == parentId {
            let type = row.eventType.uppercased()
            guard type == "SHIPMENT" || type == "DELIVERY" else { continue }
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

    static func remainingLines(parent: OperatingActivityPayload, activity: [OperatingActivityPayload]) -> [TradingCaptureLine] {
        guard let parentLines = parent.lines, !parentLines.isEmpty else { return [] }
        let delivered = deliveredQtyByItem(parentId: parent.id, activity: activity)
        return parentLines.compactMap { line in
            let key = line.itemName.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
            guard let orderedRaw = line.quantity, let ordered = Decimal(string: BusinessSetupAmountFormatting.plainAmount(orderedRaw)), ordered > 0 else { return nil }
            let moved = delivered[key] ?? 0
            let rem = max(0, ordered - moved)
            guard rem > 0 else { return nil }
            return TradingCaptureLine(
                itemName: line.itemName,
                quantity: NSDecimalNumber(decimal: rem).stringValue,
                unit: line.unit ?? "pc",
                unitPrice: line.unitPrice ?? "0",
                masterId: line.masterId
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