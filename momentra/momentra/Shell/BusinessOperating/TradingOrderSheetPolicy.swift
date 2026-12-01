import Foundation

/// Trading Order / plan sheet (TRD-QA-11): Customer and Supplier order only.
/// Delivery is a separate Quick Add (`SHIPMENT`); leftover Delivery state falls back to Customer order.
enum TradingOrderSheetPolicy {
    static let modeChips = ["Customer order", "Supplier order"]

    /// Maps a saved or default side onto the two remaining chips. "Delivery" and unknown values become Customer order.
    static func resolvedOrderSide(_ raw: String) -> String {
        let t = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if t.localizedCaseInsensitiveContains("Supplier") || t.localizedCaseInsensitiveContains("Purchase") {
            return "Supplier order"
        }
        return "Customer order"
    }

    /// Sales-side party on itemized order capture; Distribution uses dealer / principal terminology.
    static func partyLabel(purchaseSide: Bool, distribution: Bool) -> String {
        if purchaseSide {
            return distribution ? "Principal (M · purchase order)" : "Supplier (M · purchase order)"
        }
        return distribution ? "Dealer (M · sales order)" : "Customer (M · sales order)"
    }

    /// Qty × unit price, plus optional saved line totals, rounded to 4 fraction digits.
    /// A blank qty with a unit price is treated as 1. Does not call `money()`.
    static func commitmentPrefill(
        quantity: String,
        unitPrice: String,
        extraLineTotals: [Decimal] = []
    ) -> String? {
        var totals = extraLineTotals
        let qty = BusinessSetupAmountFormatting.plainAmount(
            quantity.trimmingCharacters(in: .whitespacesAndNewlines)
        )
        let price = BusinessSetupAmountFormatting.plainAmount(
            unitPrice.trimmingCharacters(in: .whitespacesAndNewlines)
        )
        if !price.isEmpty {
            let q = qty.isEmpty ? "1" : qty
            if let qd = Decimal(string: q), let pd = Decimal(string: price), qd > 0 {
                totals.append(qd * pd)
            }
        }
        guard !totals.isEmpty else { return nil }
        let sum = totals.reduce(0, +)
        var rounded = Decimal()
        var mutable = sum
        NSDecimalRound(&rounded, &mutable, 4, .plain)
        return NSDecimalNumber(decimal: rounded).stringValue
    }

    static func isBlankAmount(_ raw: String) -> Bool {
        let p = BusinessSetupAmountFormatting.plainAmount(raw)
        if p.isEmpty { return true }
        if let d = Decimal(string: p), d == 0 { return true }
        return false
    }

    /// Prefill when the field is empty or still equal to the last computed value. A typed amount is kept.
    static func nextAmount(
        current: String,
        previousPrefill: String?,
        newPrefill: String?,
        touched: Bool
    ) -> String? {
        guard let newPrefill else { return nil }
        if !touched || isBlankAmount(current) { return newPrefill }
        let cur = BusinessSetupAmountFormatting.plainAmount(current)
        let prev = BusinessSetupAmountFormatting.plainAmount(previousPrefill ?? "")
        if cur == prev { return newPrefill }
        return nil
    }
}
