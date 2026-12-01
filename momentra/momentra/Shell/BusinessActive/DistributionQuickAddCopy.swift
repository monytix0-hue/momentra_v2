import SwiftUI

/// Mirrored Figma DST-QA-01…12 copy catalog (SoT with APK `DistributionQuickAddCopy.kt`).
/// Brand prefix is `{brand} Distribution · ` where blank brand falls back to `"Distribution"`.
enum DistributionQuickAddCopy {
    static let moreDetailsLabel = "More details · notes, attachments, tags"

    static func context(mode: String, brand: String?) -> String {
        let prefix = (brand?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? brand!.trimmingCharacters(in: .whitespacesAndNewlines)
            : "Distribution"
        guard let suffix = contextSuffix(mode: mode) else { return "\(prefix) Distribution" }
        return "\(prefix) Distribution · \(suffix)"
    }

    static func contextSuffix(mode: String) -> String? {
        switch mode.uppercased() {
        case "SALE": return "Sale ≠ receipt · stock only on dispatch"
        case "PURCHASE": return "Purchase ≠ payment · stock only when received"
        case "COLLECTION": return "Never posts a new sale · allocates to open AR"
        case "PAYMENT", "REIMBURSE": return "Never posts a new purchase · allocates to open AP"
        case "SPEND": return "Expense ≠ payment · payable if unpaid"
        case "STOCK": return "Reconciliation/adjustment — not a purchase"
        case "RETURN": return "Reversal only · stock changes need explicit goods movement"
        case "BUDGET", "TARGET": return "Versioned plan · never mutates past actuals"
        case "UPDATE", "ISSUE": return "Operational only — never money or stock by inference"
        case "APPROVAL": return "Approval ≠ disbursement · maker-checker aware"
        case "ORDER": return "Commitment only — no sale, purchase, stock, or money"
        case "SHIPMENT", "DELIVERY": return "Physical movement only — not a new sale or purchase"
        case "HOLD": return "Freeze open order or dispatch"
        case "TRANSFER": return "Move qty between locations"
        case "REPRINT": return "Read only · never posts"
        default: return nil
        }
    }

    static func why(mode: String) -> String {
        switch mode.uppercased() {
        case "SALE":
            return "Mode chips re-render the form — item fields hidden in Quick amount. Part paid posts one sale + linked partial receipt + remaining AR. Itemized total is read-only sum of lines."
        case "PURCHASE":
            return "Itemized + received-now adds stock; receive-later leaves goods pending for Delivery → Incoming. Payable remains until Payment allocates."
        case "COLLECTION":
            return "Single-source default; multi-allocation only when enabled. Allocations must equal collection amount — no over-allocation."
        case "PAYMENT", "REIMBURSE":
            return "Only unpaid/part-paid posted purchase/expense sources. Sum of allocations must equal payment."
        case "SPEND":
            return "Paid posts expense + linked disbursement once. Pay later requires payee and due date when policy demands."
        case "STOCK":
            return "Set current reconciles to a target qty. Never invents a purchase or sale. Amount-only sales do not move stock."
        case "RETURN":
            return "Credit cannot exceed eligible source. Stock changes only when goods movement is explicit — not inferred from credit amount."
        case "BUDGET", "TARGET":
            return "Preserves prior version. Pulse Target & Budget uses the effective version for the selected period."
        case "UPDATE", "ISSUE":
            return "Issue fields appear only for Issue mode. Creates Needs Attention + Activity entries, not financial facts."
        case "APPROVAL":
            return "Only role-authorized actions shown. Self-approval blocked when maker-checker enabled. Reimburse posts payment separately from approval."
        case "ORDER":
            return "Save creates commitment. Record Sale / Record Purchase select eligible orders and prefill unexecuted lines. Direct sale without order remains allowed."
        case "SHIPMENT", "DELIVERY":
            return "Outgoing reduces undelivered sale qty + stock once. Incoming reduces unreceived purchase qty + increases stock. Money settlement stays on Collection/Payment."
        case "HOLD":
            return "Hold pauses a delivery order. No dispatch, no stock move and no GST; resume continues the same DO."
        case "TRANSFER":
            return "Transfer moves stock between warehouses at cost: − from, + to on confirm. No revenue, no AP, and no GST within the same GSTIN (inter-state branch transfer needs an e-way bill)."
        case "REPRINT":
            return "Reprint re-renders the posted invoice with the same number and GST split (IGST for inter-state dealers). No new sale, no stock or AR change."
        default:
            return "One capture posts one event. Nothing here rewrites an approved record."
        }
    }

    static func cta(mode: String) -> String {
        switch mode.uppercased() {
        case "SALE": return "Save sale"
        case "PURCHASE": return "Save purchase"
        case "COLLECTION": return "Save collection"
        case "PAYMENT": return "Save payment"
        case "SPEND": return "Save expense"
        case "STOCK": return "Save stock update"
        case "RETURN": return "Save return"
        case "BUDGET", "TARGET": return "Save revision"
        case "UPDATE", "ISSUE": return "Post"
        case "APPROVAL": return "Confirm action"
        case "ORDER": return "Save order"
        case "SHIPMENT", "DELIVERY": return "Save delivery"
        case "HOLD": return "Hold DO"
        case "TRANSFER": return "Confirm transfer"
        case "REPRINT": return "Reprint · duplicate copy"
        default: return "Save"
        }
    }

    // MARK: - Purchase WHY split (`5:7204` Quick cost · `5:12093` Itemized)

    static let purchaseWhyQuick =
        "Quick cost records the supplier invoice and payable only — no goods state and no stock. Switch to Itemized to receive goods (now / part / later). Payable remains until Payment allocates."
    static let purchaseWhyItemized =
        "Part received adds stock only for the received qty per line; pending qty waits for Delivery → Incoming. Payable = supplier invoice total − paid, until Payment allocates."

    static func why(mode: String, entryMode: String?) -> String {
        guard mode.uppercased() == "PURCHASE" else { return why(mode: mode) }
        return (entryMode ?? "").localizedCaseInsensitiveContains("Item") ? purchaseWhyItemized : purchaseWhyQuick
    }

    // MARK: - Approval

    static func cta(mode: String, approvalChoice: String?) -> String {
        if mode.uppercased() == "APPROVAL", approvalChoice?.caseInsensitiveCompare("Reimburse") == .orderedSame {
            return "Continue to Record Payment"
        }
        return cta(mode: mode)
    }

    static func stickyApproval(choice: String?) -> String {
        switch choice?.lowercased() {
        case "reimburse": return "Approval ≠ payment · posts in Record Payment"
        case "reject": return "Reject · reason required · nothing posts"
        default: return "Decision only · maker-checker aware"
        }
    }

    // MARK: - Empty sources (`39:15815`, `44:17101`, `44:17159`)

    static func emptyTitle(mode: String) -> String? {
        switch mode.uppercased() {
        case "COLLECTION": return "NOTHING TO COLLECT"
        case "PAYMENT", "REIMBURSE": return "NOTHING TO PAY"
        case "RETURN": return "NOTHING TO RETURN"
        case "SHIPMENT", "DELIVERY": return "NOTHING TO DELIVER"
        default: return nil
        }
    }

    static func emptyBody(mode: String, party: String? = nil, returnDirection: String? = nil) -> String {
        let who = (party ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        func name(_ fallback: String) -> String { who.isEmpty ? fallback : who }
        switch mode.uppercased() {
        case "COLLECTION":
            return "\(name("This customer")) has no unpaid or part-paid sales. Record a sale first, or pick another customer. Collection never creates a sale."
        case "PAYMENT", "REIMBURSE":
            return "\(name("This supplier")) has no unpaid or part-paid purchases or expenses. Record a purchase first, or pick another supplier. Payment never creates a purchase."
        case "RETURN":
            if (returnDirection ?? "").localizedCaseInsensitiveContains("Supplier") {
                return "\(name("This party")) has no posted purchase with returnable qty or amount. A return needs an eligible source — no free-standing debit note."
            }
            return "\(name("This party")) has no posted sale with returnable qty or amount. A return needs an eligible source — no free-standing credit note."
        case "SHIPMENT", "DELIVERY":
            return "\(name("This party")) has no undelivered sale or unreceived purchase qty. Delivery never creates a sale or purchase."
        default:
            return "Nothing is open for this Quick Add."
        }
    }

    static func stickyEmpty(mode: String) -> String {
        mode.uppercased() == "COLLECTION" ? "Nothing to allocate" : "Nothing to record"
    }

    // MARK: - Sticky footers

    static let saleCustomerRequired = "Customer is required for Pay later — anonymous only for fully received sales."

    static func saleFooter(paymentChoice: String?, amountRaw: String?, receivedRaw: String?) -> String? {
        let choice = (paymentChoice ?? "").lowercased()
        let amount = parse(amountRaw)
        let received = parse(receivedRaw) ?? 0
        switch choice {
        case "part paid":
            guard let amount, amount > 0 else { return "Part paid · balance stays in AR" }
            return "Part paid · \(inr(max(amount - received, 0))) stays in AR"
        case "received", "walk-in":
            guard let amount, amount > 0 else { return "Received · settled · no AR" }
            return "Received · \(inr(amount)) settled · no AR"
        case "pay later":
            return "Pay later · full amount stays in AR"
        default:
            return nil
        }
    }

    static func validationFooter(count: Int) -> String {
        count == 1 ? "1 field needs attention · draft kept" : "\(count) fields need attention · draft kept"
    }

    /// DST-QA-06 `5:7447` — "Prior 184 → +16 → 200 pc".
    static func stockFooter(action: String?, priorRaw: String?, quantityRaw: String?, unit: String?) -> String? {
        guard let prior = parse(priorRaw), let qty = parse(quantityRaw) else { return nil }
        let key = (action ?? "").lowercased()
        let result: Decimal = key.hasPrefix("set") ? qty : (key.hasPrefix("reduce") ? prior - qty : prior + qty)
        let delta = result - prior
        let sign = delta >= 0 ? "+" : "−"
        let u = (unit ?? "").isEmpty ? "pc" : unit!
        return "Prior \(plain(prior)) → \(sign)\(plain(abs(delta))) → \(plain(result)) \(u)"
    }

    static func budgetPreviewTitle(fromVersion: Int, period: String) -> String {
        "PREVIEW · V\(fromVersion) → V\(fromVersion + 1) · \(period.uppercased())"
    }

    static func budgetDelta(previousRaw: String?, newRaw: String?) -> String? {
        guard let previous = parse(previousRaw), let next = parse(newRaw) else { return nil }
        let delta = next - previous
        let sign = delta >= 0 ? "+" : "−"
        var text = "\(sign)\(inr(abs(delta)))"
        if previous != 0 {
            var pct = abs(delta) * 100 / previous
            var rounded = Decimal()
            NSDecimalRound(&rounded, &pct, 0, .plain)
            text += " (\(sign)\(plain(rounded))%)"
        }
        return text
    }

    static func budgetFootnote(fromVersion: Int) -> String {
        "v\(fromVersion + 1) replaces v\(fromVersion) · prior kept"
    }

    /// DST-QA-07 supplier return `5:12352` — "Debit ₹12,000 · +10 pc to stock".
    static func supplierReturnFooter(amountRaw: String?, quantityRaw: String?, unit: String?, toStock: Bool) -> String? {
        guard let amount = parse(amountRaw) else { return nil }
        return "Debit \(inr(amount))" + goodsSuffix(quantityRaw, unit, toStock)
    }

    static func customerReturnFooter(amountRaw: String?, quantityRaw: String?, unit: String?, toStock: Bool) -> String? {
        guard let amount = parse(amountRaw) else { return nil }
        return "Credit \(inr(amount))" + goodsSuffix(quantityRaw, unit, toStock)
    }

    private static func goodsSuffix(_ quantityRaw: String?, _ unit: String?, _ toStock: Bool) -> String {
        guard toStock, let qty = parse(quantityRaw), qty > 0 else { return "" }
        return " · +\(plain(qty)) \((unit ?? "").isEmpty ? "pc" : unit!) to stock"
    }

    // MARK: - Payment method (`43:16820`)

    static let paymentMethods = ["Cash", "UPI", "Bank", "Cheque"]

    static func paymentMethodCode(_ label: String?) -> String? {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "": return nil
        case "cash": return "CASH"
        case "upi": return "UPI"
        case "bank", "bank transfer", "neft", "rtgs", "imps": return "BANK"
        case "cheque", "check": return "CHEQUE"
        case "card": return "CARD"
        default: return "OTHER"
        }
    }

    static func referenceRequired(_ methodLabel: String?) -> Bool {
        let code = paymentMethodCode(methodLabel)
        return code == "UPI" || code == "CHEQUE"
    }

    static func referenceLabel(_ methodLabel: String?) -> String {
        switch paymentMethodCode(methodLabel) {
        case "UPI": return "UPI reference (M)"
        case "CHEQUE": return "Cheque no. (M)"
        default: return "Reference (O)"
        }
    }

    static func referenceMissing(_ methodLabel: String?) -> String {
        paymentMethodCode(methodLabel) == "CHEQUE" ? "Cheque number is required." : "UPI reference is required."
    }

    // MARK: - Formatting

    static func parse(_ raw: String?) -> Decimal? {
        let cleaned = (raw ?? "").filter { $0.isNumber || $0 == "." || $0 == "-" }
        guard !cleaned.isEmpty else { return nil }
        return Decimal(string: cleaned, locale: Locale(identifier: "en_US_POSIX"))
    }

    private static func plain(_ value: Decimal) -> String {
        NSDecimalNumber(decimal: value).stringValue
    }

    /// ₹ with Indian grouping: 120000 → ₹1,20,000; paise only when present.
    static func inr(_ value: Decimal) -> String {
        var source = value
        var scaled = Decimal()
        NSDecimalRound(&scaled, &source, 2, .plain)
        let negative = scaled < 0
        let magnitude = abs(scaled)
        var wholePart = Decimal()
        var mag = magnitude
        NSDecimalRound(&wholePart, &mag, 0, .down)
        let paise = NSDecimalNumber(decimal: (magnitude - wholePart) * 100).intValue
        let whole = NSDecimalNumber(decimal: wholePart).stringValue
        var grouped = whole
        if whole.count > 3 {
            let head = String(whole.dropLast(3))
            let tail = String(whole.suffix(3))
            var parts: [String] = []
            var rest = head
            while rest.count > 2 {
                parts.insert(String(rest.suffix(2)), at: 0)
                rest = String(rest.dropLast(2))
            }
            if !rest.isEmpty { parts.insert(rest, at: 0) }
            grouped = parts.joined(separator: ",") + "," + tail
        }
        let paiseText = paise != 0 ? String(format: ".%02d", paise) : ""
        return (negative ? "−" : "") + "₹" + grouped + paiseText
    }
}
