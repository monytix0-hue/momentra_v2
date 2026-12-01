import Foundation

/// Trading returnable-source filter (Customer return vs Supplier return).
/// Uses projection activity fields that already exist: `eventType`, `orderSide`,
/// `status` / `orderStatus` / `approvalStatus`, and `quantity` / `amount` / `estimatedAmount`.
/// When the API sends no remaining-return figure, a positive quantity or amount on a posted
/// SALE/PURCHASE is enough for the picker; the server enforces the return credit ceiling.
enum TradingReturnableSources {
    static func isCustomerReturn(_ direction: String) -> Bool {
        !direction.trimmingCharacters(in: .whitespacesAndNewlines)
            .localizedCaseInsensitiveContains("Supplier")
    }

    static func isEligible(
        eventType: String,
        orderSide: String?,
        status: String?,
        orderStatus: String?,
        approvalStatus: String?,
        quantity: String?,
        amount: String?,
        estimatedAmount: String?,
        customerReturn: Bool
    ) -> Bool {
        guard isOpenDocument(status: status, orderStatus: orderStatus, approvalStatus: approvalStatus) else {
            return false
        }
        guard matchesDirection(eventType: eventType, orderSide: orderSide, customerReturn: customerReturn) else {
            return false
        }
        return hasReturnableValue(quantity: quantity, amount: amount, estimatedAmount: estimatedAmount)
    }

    static func matchesDirection(eventType: String, orderSide: String?, customerReturn: Bool) -> Bool {
        let type = eventType.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        return customerReturn ? type == "SALE" : type == "PURCHASE"
    }

    static func isOpenDocument(status: String?, orderStatus: String?, approvalStatus: String?) -> Bool {
        if (status ?? "").uppercased() == "CANCELLED" { return false }
        if (orderStatus ?? "").uppercased() == "CANCELLED" { return false }
        if (approvalStatus ?? "").uppercased() == "REJECTED" { return false }
        return true
    }

    static func hasReturnableValue(quantity: String?, amount: String?, estimatedAmount: String?) -> Bool {
        [quantity, amount, estimatedAmount].contains { isPositiveAmount($0) }
    }

    static func isPositiveAmount(_ raw: String?) -> Bool {
        let plain = BusinessSetupAmountFormatting.plainAmount((raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines))
        guard !plain.isEmpty, let value = Decimal(string: plain) else { return false }
        return value > 0
    }
}
