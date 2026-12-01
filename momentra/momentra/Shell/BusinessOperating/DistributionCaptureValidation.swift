import Foundation

/// DST-QA inline validation (`34:16767`, `81:16461`). Mirrors the backend trading contract so the
/// sheet blocks a doomed POST, paints the field red, and the sticky reads
/// "N fields need attention · draft kept". APK twin: `DistributionCaptureValidation.kt`.
enum DistributionCaptureValidation {

    struct Input {
        var mode: String
        var amount: String = ""
        var party: String = ""
        var paymentChoice: String = ""
        var receivedAmount: String = ""
        var parentId: String = ""
        var hasOpenSource: Bool = true
        var method: String = ""
        var reference: String = ""
        var item: String = ""
        var quantity: String = ""
        var stockAction: String = ""
        var stockReason: String = ""
        var expenseCategory: String = ""
        var returnReason: String = ""
        var channel: String = ""
        var orderStatus: String = ""
    }

    /// Field keys, in display order.
    static let fieldOrder = ["amount", "party", "received", "source", "reference", "item", "quantity", "reason", "category"]

    /// field key → message. Keys: amount, party, received, source, reference, item, quantity, reason, category.
    static func validate(_ input: Input) -> [String: String] {
        var errors: [String: String] = [:]
        let amount = DistributionQuickAddCopy.parse(input.amount)
        func blank(_ s: String) -> Bool { s.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        func needAmount(_ label: String = "Amount must be positive.") {
            if amount == nil || amount! <= 0 { errors["amount"] = label }
        }
        func choice(_ fallback: String) -> String {
            blank(input.paymentChoice) ? fallback : input.paymentChoice.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        switch input.mode.uppercased() {
        case "SALE":
            needAmount()
            let pay = choice("Received")
            if pay.caseInsensitiveCompare("Received") != .orderedSame, blank(input.party) {
                errors["party"] = DistributionQuickAddCopy.saleCustomerRequired
            }
            if pay.caseInsensitiveCompare("Part paid") == .orderedSame {
                let received = DistributionQuickAddCopy.parse(input.receivedAmount)
                if received == nil || received! <= 0 {
                    errors["received"] = "Enter the amount received now."
                } else if let amount, received! >= amount {
                    errors["received"] = "Received must be less than the total."
                }
            }
        case "PURCHASE":
            needAmount()
            if blank(input.party) { errors["party"] = "Supplier is required." }
        case "COLLECTION", "PAYMENT":
            needAmount()
            if !input.hasOpenSource || blank(input.parentId) {
                errors["source"] = "Choose the open record this settles."
            }
            if DistributionQuickAddCopy.referenceRequired(input.method), blank(input.reference) {
                errors["reference"] = DistributionQuickAddCopy.referenceMissing(input.method)
            }
        case "SPEND":
            needAmount()
            if blank(input.expenseCategory) { errors["category"] = "Expense type is required." }
            if choice("Paid").caseInsensitiveCompare("Paid") != .orderedSame, blank(input.party) {
                errors["party"] = "Payee is required when a balance remains."
            }
            if DistributionQuickAddCopy.referenceRequired(input.method), blank(input.reference) {
                errors["reference"] = DistributionQuickAddCopy.referenceMissing(input.method)
            }
        case "STOCK":
            if blank(input.item) { errors["item"] = "Item / SKU is required." }
            let qty = DistributionQuickAddCopy.parse(input.quantity)
            let isSet = input.stockAction.lowercased().hasPrefix("set")
            if qty == nil || qty! < 0 || (!isSet && qty! == 0) {
                errors["quantity"] = "Quantity is required."
            }
            if blank(input.stockReason) { errors["reason"] = "Stock reason is required." }
        case "RETURN":
            if !input.hasOpenSource || blank(input.parentId) { errors["source"] = "Choose the source sale or purchase." }
            needAmount("Credit amount is required.")
            if blank(input.returnReason) { errors["reason"] = "Return reason is required." }
        case "BUDGET", "TARGET":
            needAmount()
        case "ORDER":
            if blank(input.channel) && blank(input.party) {
                errors["channel"] = "Buyer / channel is required."
            }
            if !blank(input.orderStatus), !["PLACED", "PREPARING", "READY", "COMPLETED", "CANCELLED", "ACCEPTED", "FULFILLED", "SERVED", "DELIVERED", "CANCELED"].contains(input.orderStatus.uppercased()) {
                errors["orderStatus"] = "Choose an order status."
            }
        case "SHIPMENT", "DELIVERY":
            let qty = DistributionQuickAddCopy.parse(input.quantity)
            if qty == nil || qty! <= 0 {
                errors["quantity"] = "Quantity is required."
            }
            if !blank(input.orderStatus), !["PLACED", "IN_TRANSIT", "DELIVERED", "CANCELLED", "DISPATCHED", "FULFILLED", "RETURNED"].contains(input.orderStatus.uppercased()) {
                errors["shipmentStatus"] = "Choose a shipment status."
            }
        default:
            break
        }
        return errors
    }

    /// Messages in stable field order (for the red list under the form).
    static func orderedMessages(_ errors: [String: String]) -> [String] {
        let known = fieldOrder.compactMap { errors[$0] }
        let extra = errors.keys.filter { !fieldOrder.contains($0) }.sorted().compactMap { errors[$0] }
        return known + extra
    }
}

/// TRD-QA inline validation (`33:16306`) for Trading · Northstar and Distribution.
///
/// Client checks reuse `DistributionCaptureValidation` (both verticals share the backend trading
/// contract). This maps a server 400 message onto the same field keys so a rejected save paints
/// the exact field red. Mirrors backend `tradingFieldErrors` (`operating-trading-contract.ts`),
/// which also returns `details.fieldErrors`. Android twin: `TradingCaptureValidation.kt`.
enum TradingCaptureValidation {
    static let fieldForMessage: [(pattern: String, key: String)] = [
        ("^(UPI reference|Cheque number) is required\\.", "reference"),
        ("^Customer is required for Pay later", "party"),
        ("^A named buyer is required", "party"),
        ("^Supplier is required\\.", "party"),
        ("^Payee is required", "party"),
        ("^Buyer or channel is required\\.", "party"),
        ("^Due date is required", "dueDate"),
        ("^Part paid must be more than zero", "received"),
        ("^Paid amount cannot exceed the total\\.", "received"),
        ("^Sales channel is required\\.", "channel"),
        ("^(Add at least one item|Each item needs)", "lines"),
        ("^(Credit amount|Amount) is required\\.", "amount"),
        ("^Allocations must add up to the amount\\.", "amount"),
        ("^Return cannot exceed the remaining (open|returnable) amount\\.", "amount"),
        ("^Choose the open record this settles\\.", "source"),
        ("^Choose an open posted record\\.", "source"),
        ("^That is more than the amount still open\\.", "source"),
        ("^Choose the source sale or purchase\\.", "source"),
        ("^Choose a posted source on this moment\\.", "source"),
        ("^(Customer|Supplier) returns link to a", "source"),
        ("^Nothing remains (open|returnable) on that source\\.", "source"),
        ("^Choose an item\\.", "item"),
        ("^Quantity (received )?is required", "quantity"),
        ("^(Choose a reason|Return reason is required)\\.", "reason"),
        ("^Expense category is required\\.", "category"),
        ("^Outgoing delivery must link to a posted sale\\.", "source"),
        ("^Incoming delivery must link to a posted purchase\\.", "source"),
        ("^Nothing remains to deliver on that source\\.", "source"),
        ("^That delivery exceeds what is still (undelivered|unreceived)\\.", "quantity"),
        ("^Partial receipt applies to one line at a time", "quantity"),
    ]

    /// Field key for a server / client validation message, or nil when it is not about one field.
    static func fieldForServerMessage(_ message: String?) -> String? {
        let text = (message ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        return fieldForMessage.first { text.range(of: $0.pattern, options: .regularExpression) != nil }?.key
    }

    /// Trading runs the same client checks as Distribution (shared backend contract).
    static func validate(_ input: DistributionCaptureValidation.Input) -> [String: String] {
        DistributionCaptureValidation.validate(input)
    }
}
