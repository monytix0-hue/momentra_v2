import Foundation

/// TRD-QA purchase matrix: payment × receipt field visibility and submit normalization.
/// Wire codes drive decisions; UI labels are normalized on the way in.
enum TradingQuickAddPolicy {

    struct PurchaseFieldFlags: Equatable {
        let showPaidNow: Bool
        let showPaymentDue: Bool
        let showReceiptState: Bool
        let showReceivedQty: Bool
        let showReceiptDue: Bool
    }

    struct NormalizedPurchasePayload: Equatable {
        let paymentState: String
        let receiptState: String?
        let receivedAmount: String?
        let quantityReceived: String?
        let promisedAt: String?
    }

    struct NormalizedExpensePayload: Equatable {
        let paymentState: String
        let counterpartyName: String?
        let receivedAmount: String?
        let dueAt: String?
    }

    static func normalizePaymentState(_ labelOrWire: String) -> String {
        let raw = labelOrWire.trimmingCharacters(in: .whitespacesAndNewlines)
        if raw.caseInsensitiveCompare("PAID") == .orderedSame || raw.caseInsensitiveCompare("Paid") == .orderedSame {
            return "PAID"
        }
        if raw.caseInsensitiveCompare("PART_PAID") == .orderedSame || raw.localizedCaseInsensitiveContains("part") {
            return "PART_PAID"
        }
        return "PAY_LATER"
    }

    static func normalizeReceiptState(_ labelOrWire: String?) -> String? {
        let raw = (labelOrWire ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if raw.isEmpty { return nil }
        if raw.caseInsensitiveCompare("RECEIVED") == .orderedSame { return "RECEIVED" }
        if raw.caseInsensitiveCompare("PART_RECEIVED") == .orderedSame { return "PART_RECEIVED" }
        if raw.caseInsensitiveCompare("AWAITING") == .orderedSame { return "AWAITING" }
        if raw.localizedCaseInsensitiveContains("fully") || raw.caseInsensitiveCompare("Received now") == .orderedSame {
            return "RECEIVED"
        }
        if raw.localizedCaseInsensitiveContains("part") || raw.localizedCaseInsensitiveContains("partial") {
            return "PART_RECEIVED"
        }
        if raw.localizedCaseInsensitiveContains("later") || raw.localizedCaseInsensitiveContains("await") {
            return "AWAITING"
        }
        return nil
    }

    static func purchaseFields(itemized: Bool, paymentState: String, receiptState: String) -> PurchaseFieldFlags {
        let pay = normalizePaymentState(paymentState)
        let receipt = normalizeReceiptState(receiptState) ?? "AWAITING"
        if !itemized {
            return PurchaseFieldFlags(
                showPaidNow: pay == "PART_PAID",
                showPaymentDue: pay != "PAID",
                showReceiptState: false,
                showReceivedQty: false,
                showReceiptDue: false
            )
        }
        let pendingGoods = receipt == "PART_RECEIVED" || receipt == "AWAITING"
        return PurchaseFieldFlags(
            showPaidNow: pay == "PART_PAID",
            showPaymentDue: pay != "PAID",
            showReceiptState: true,
            showReceivedQty: receipt == "PART_RECEIVED",
            showReceiptDue: pendingGoods
        )
    }

    /// Settlement amount when the user picks or refreshes an open receivable/payable.
    /// Callers clearing the source must also clear amount and counterparty on the draft.
    static func settlementPrefill(
        sourceChanged: Bool,
        current: String,
        previousSuggestion: String?,
        remaining: String
    ) -> String {
        let cur = current.trimmingCharacters(in: .whitespacesAndNewlines)
        let prev = (previousSuggestion ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if sourceChanged || cur.isEmpty || cur == prev { return remaining }
        return current
    }

    static func normalizeExpensePayload(
        paymentLabelOrWire: String,
        counterparty: String?,
        receivedAmount: String?,
        dueAt: String?
    ) -> NormalizedExpensePayload {
        let pay = normalizePaymentState(paymentLabelOrWire)
        func blankToNil(_ value: String?) -> String? {
            let trimmed = (value ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : trimmed
        }
        return NormalizedExpensePayload(
            paymentState: pay,
            counterpartyName: pay == "PAID" ? nil : blankToNil(counterparty),
            receivedAmount: pay == "PART_PAID" ? blankToNil(receivedAmount) : nil,
            dueAt: pay == "PAID" ? nil : blankToNil(dueAt)
        )
    }

    static func normalizePurchasePayload(
        itemized: Bool,
        paymentLabelOrWire: String,
        receiptLabelOrWire: String?,
        receivedAmount: String?,
        quantityReceived: String?,
        promisedAt: String?
    ) -> NormalizedPurchasePayload {
        let pay = normalizePaymentState(paymentLabelOrWire)
        let receipt = itemized ? normalizeReceiptState(receiptLabelOrWire) : "AWAITING"
        let flags = purchaseFields(itemized: itemized, paymentState: pay, receiptState: receipt ?? "AWAITING")
        func blankToNil(_ value: String?) -> String? {
            let trimmed = (value ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            return trimmed.isEmpty ? nil : trimmed
        }
        return NormalizedPurchasePayload(
            paymentState: pay,
            receiptState: itemized ? receipt : "AWAITING",
            receivedAmount: flags.showPaidNow ? blankToNil(receivedAmount) : nil,
            quantityReceived: flags.showReceivedQty ? blankToNil(quantityReceived) : nil,
            promisedAt: flags.showReceiptDue ? blankToNil(promisedAt) : nil
        )
    }
}