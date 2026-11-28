import Foundation

/// Harbor Mart (`RETAIL_STORE`) capture helpers — park / charge / void, transfer,
/// reprint, POS tracked vs quick-amount, and the 18 View-all titles.
///
/// Trading, Distribution, Manufacturing, Marketing, Restaurant, and Consumer
/// Service capture stacks must not call this type.
enum RetailCapture {
    static let subtype = "RETAIL_STORE"
    static let watermarkPrefix = "rtl-v3"
    static let reprintKind = "INVOICE"

    static let fieldHoldStatus = "holdStatus"
    static let fieldTransferFrom = "transferFromName"
    static let fieldTransferTo = "transferToName"
    static let fieldQuantity = "quantity"
    static let fieldChannel = "channelName"
    static let fieldCounterparty = "counterpartyName"
    static let fieldEntryMode = "entryMode"
    static let fieldPaymentState = "paymentState"

    static let storyPages = [
        "The Business Moment",
        "A Business in Motion",
        "What the Business Earned",
        "Money Moving",
        "The Work Behind It",
        "The People Behind It",
        "What Carries Forward",
        "The Story So Far",
    ]

    static let widgetTitles: [String: String] = [
        "P01": "Target & Budget",
        "P02": "Finance",
        "P03": "Payment Readiness",
        "P04": "Needs Attention",
        "P05": "Activity",
        "P06": "GST Position",
        "M01": "My Retail Business",
        "M02": "People",
        "M03": "Business Network",
        "M04": "Open Commitments",
        "L01": "Current Business",
        "L02": "Sales & Orders",
        "L03": "Money Moving",
        "L04": "Operations / Stock",
        "ME01": "Monthly Memory",
        "ME02": "Money Memory",
        "ME03": "People & Activity",
        "ME04": "Patterns & Decisions",
    ]

    static var allWidgetIds: [String] { Array(widgetTitles.keys).sorted { widgetOrder($0) < widgetOrder($1) } }

    static func isRetail(_ subtype: String?) -> Bool {
        (subtype ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() == RetailCapture.subtype
    }

    static func gstEnabled(_ gstTracking: String?) -> Bool {
        (gstTracking ?? "").uppercased() == "YES"
    }

    static func canonicalId(_ code: String) -> String {
        switch code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased().replacingOccurrences(of: " ", with: "_") {
        case "P01", "TARGET_BUDGET", "TARGETBUDGET", "TARGET": return "P01"
        case "P02", "FINANCE": return "P02"
        case "P03", "PAYMENT_READINESS", "PAYMENTREADINESS": return "P03"
        case "P04", "ATTENTION", "NEEDS_ATTENTION", "NEEDSATTENTION": return "P04"
        case "P05", "ACTIVITY": return "P05"
        case "P06", "GST", "GST_POSITION", "GSTPOSITION": return "P06"
        case "M01", "M1": return "M01"
        case "M02", "M2": return "M02"
        case "M03", "M3", "NETWORK", "CUSTOMERS": return "M03"
        case "M04", "M4": return "M04"
        case "L01", "L1": return "L01"
        case "L02", "L2", "SALES": return "L02"
        case "L03", "L3": return "L03"
        case "L04", "L4", "STOCK": return "L04"
        case "ME01", "ME1": return "ME01"
        case "ME02", "ME2": return "ME02"
        case "ME03", "ME3", "FULFILMENT", "FULFILLMENT": return "ME03"
        case "ME04", "ME4": return "ME04"
        default: return code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        }
    }

    static func title(_ code: String) -> String {
        let id = canonicalId(code)
        return widgetTitles[id] ?? id
    }

    static func isHiddenGst(_ code: String, gstTracking: String?) -> Bool {
        canonicalId(code) == "P06" && !gstEnabled(gstTracking)
    }

    static func visibleWidgetIds(_ gstTracking: String?) -> [String] {
        gstEnabled(gstTracking) ? allWidgetIds : allWidgetIds.filter { $0 != "P06" }
    }

    static func isParkedActivity(_ row: OperatingActivityPayload) -> Bool {
        let parked = (row.parkedBillStatus ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if parked == "CHARGED" || parked == "VOIDED" { return false }
        let type = row.eventType.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        guard ["SALE", "HOLD", "SERVICE"].contains(type) else { return false }
        return parked == "PARKED" || (row.holdStatus ?? "").uppercased() == "HELD"
    }

    static func isPostedSaleForReprint(_ row: OperatingActivityPayload) -> Bool {
        guard row.eventType.uppercased() == "SALE" else { return false }
        let parked = (row.parkedBillStatus ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if parked == "PARKED" || parked == "VOIDED" { return false }
        if (row.holdStatus ?? "").uppercased() == "HELD" { return false }
        return true
    }

    static func normalizeEntryMode(_ raw: String?) -> String? {
        let token = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !token.isEmpty else { return nil }
        let upper = token.uppercased()
        if token.localizedCaseInsensitiveContains("item") || upper == "ITEMIZED" { return "ITEMIZED" }
        if token.localizedCaseInsensitiveContains("quick") || upper == "QUICK" { return "QUICK" }
        return upper
    }

    static func isItemized(_ entryMode: String?) -> Bool { normalizeEntryMode(entryMode) == "ITEMIZED" }
    static func isQuickAmount(_ entryMode: String?) -> Bool { normalizeEntryMode(entryMode) == "QUICK" }

    static func isHoldRecall(_ entryMode: String?) -> Bool {
        let token = (entryMode ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return token.localizedCaseInsensitiveContains("hold")
            || token.localizedCaseInsensitiveContains("recall")
            || token.localizedCaseInsensitiveContains("park")
    }

    static func creditRequiresCustomer(_ paymentState: String?) -> Bool {
        let token = (paymentState ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if ["PAY_LATER", "CREDIT", "PART_PAID", "PARTIAL", "UNPAID", "PENDING"].contains(token) { return true }
        return token.contains("LATER") || token.contains("CREDIT") || token.contains("PART")
    }

    static func shouldTrackLine(_ line: OperatingLineInput, masters: [OperatingMasterPayload], itemized: Bool) -> Bool {
        guard itemized else { return false }
        if line.tracked == true { return true }
        guard let id = line.masterId, !id.isEmpty else { return false }
        return masters.contains { $0.id == id && $0.tracked == true }
    }

    static func applyTracked(_ lines: [OperatingLineInput], masters: [OperatingMasterPayload], itemized: Bool) -> [OperatingLineInput] {
        lines.map { line in
            var copy = line
            copy.tracked = shouldTrackLine(line, masters: masters, itemized: itemized) ? true : nil
            return copy
        }
    }

    struct PosInput {
        var entryMode: String
        var amount: String? = nil
        var lines: [OperatingLineInput] = []
        var paymentState: String? = nil
        var counterpartyName: String? = nil
        var channelName: String? = nil
        var masters: [OperatingMasterPayload] = []
    }

    static func validatePos(_ input: PosInput) -> [String: String] {
        var errors: [String: String] = [:]
        let itemized = isItemized(input.entryMode)
        let quick = isQuickAmount(input.entryMode)
        if !itemized && !quick && !isHoldRecall(input.entryMode) {
            errors[fieldEntryMode] = "Choose Itemized or Quick amount."
        }
        if itemized && input.lines.isEmpty {
            errors["lines"] = "Add at least one line to the cart."
        }
        if quick {
            if positiveDecimal(input.amount) == nil {
                errors["amount"] = "Enter a quick amount greater than zero."
            }
            if input.lines.contains(where: { $0.tracked == true }) {
                errors["lines"] = "A quick amount never moves stock."
            }
        }
        if (input.channelName ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors[fieldChannel] = "Choose a channel or counter."
        }
        if creditRequiresCustomer(input.paymentState) && (input.counterpartyName ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors[fieldCounterparty] = "Credit and unpaid balances need a named customer."
        }
        if (input.paymentState ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !quick && !itemized {
            errors[fieldPaymentState] = "Choose how this bill is paid."
        }
        return errors
    }

    struct TransferInput {
        var transferFromName: String = ""
        var transferToName: String = ""
        var quantity: String = ""
    }

    static func validateTransfer(_ input: TransferInput) -> [String: String] {
        var errors: [String: String] = [:]
        if input.transferFromName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors[fieldTransferFrom] = "Choose the source location."
        }
        if input.transferToName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors[fieldTransferTo] = "Choose the destination location."
        }
        if !input.transferFromName.isEmpty && input.transferFromName == input.transferToName {
            errors[fieldTransferTo] = "From and To must be different locations."
        }
        if positiveDecimal(input.quantity) == nil {
            errors[fieldQuantity] = "Enter a quantity greater than zero."
        }
        return errors
    }

    struct ParkInput {
        var entryMode: String? = nil
        var amount: String? = nil
        var lines: [OperatingLineInput] = []
        var parentId: String = ""
        var action: String = "PARK"
        var paymentState: String? = nil
        var channelName: String? = nil
        var counterpartyName: String? = nil
        var balanceRemains: Bool = false
    }

    static func validatePark(_ input: ParkInput) -> [String: String] {
        var errors: [String: String] = [:]
        let action = input.action.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if action == "VOID" {
            if input.parentId.isEmpty { errors[fieldHoldStatus] = "Pick a parked bill to void." }
            return errors
        }
        if action == "CHARGE" {
            if input.parentId.isEmpty { errors[fieldHoldStatus] = "Pick a parked bill to charge." }
            if (input.paymentState ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                errors[fieldPaymentState] = "Choose how this bill is paid."
            }
            if (input.channelName ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                errors[fieldChannel] = "Choose a channel or counter."
            }
            if input.balanceRemains && (input.counterpartyName ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                errors[fieldCounterparty] = "A named customer is required when a balance remains."
            }
            return errors
        }
        if normalizeEntryMode(input.entryMode) == nil {
            errors[fieldEntryMode] = "Choose Itemized or Quick amount."
        }
        let amountOk = positiveDecimal(input.amount) != nil
        if !amountOk && input.lines.isEmpty {
            errors["amount"] = "Park a cart or a quick amount."
        }
        return errors
    }

    static func validate(
        mode: String,
        entryMode: String = "",
        amount: String? = nil,
        lines: [OperatingLineInput] = [],
        paymentState: String? = nil,
        counterpartyName: String? = nil,
        channelName: String? = nil,
        transferFromName: String = "",
        transferToName: String = "",
        quantity: String = "",
        parentId: String = "",
        holdAction: String = "PARK",
        balanceRemains: Bool = false,
        reprintSourceId: String = "",
        masters: [OperatingMasterPayload] = []
    ) -> [String: String] {
        switch mode.uppercased() {
        case "SALE":
            return validatePos(PosInput(
                entryMode: entryMode, amount: amount, lines: lines,
                paymentState: paymentState, counterpartyName: counterpartyName,
                channelName: channelName, masters: masters
            ))
        case "HOLD":
            return validatePark(ParkInput(
                entryMode: entryMode, amount: amount, lines: lines,
                parentId: parentId, action: holdAction, paymentState: paymentState,
                channelName: channelName, counterpartyName: counterpartyName,
                balanceRemains: balanceRemains
            ))
        case "TRANSFER":
            return validateTransfer(TransferInput(
                transferFromName: transferFromName, transferToName: transferToName, quantity: quantity
            ))
        case "REPRINT":
            return reprintSourceId.isEmpty ? ["reprintSourceId": "Pick a posted sale to reprint."] : [:]
        default:
            return [:]
        }
    }

    static func fieldForServerMessage(_ message: String?) -> String? {
        let m = (message ?? "").lowercased()
        guard !m.isEmpty else { return nil }
        if m.contains("holdstatus") || m.contains("hold status") || (m.contains("parked") && m.contains("status")) { return fieldHoldStatus }
        if m.contains("transferfrom") || m.contains("from location") || m.contains("source location") { return fieldTransferFrom }
        if m.contains("transferto") || m.contains("to location") || m.contains("destination") { return fieldTransferTo }
        if m.contains("quantity") { return fieldQuantity }
        if m.contains("channel") || m.contains("counter") { return fieldChannel }
        if m.contains("counterparty") || m.contains("customer") || m.contains("named") { return fieldCounterparty }
        if m.contains("entrymode") || m.contains("entry mode") || m.contains("itemized") || m.contains("quick amount") { return fieldEntryMode }
        if m.contains("paymentstate") || m.contains("payment state") || m.contains("payment") { return fieldPaymentState }
        return nil
    }

    static func parkContract(entryMode: String?) -> OperatingContractInput {
        var c = OperatingContractInput()
        c.holdStatus = "HELD"
        c.parkedBillStatus = "PARKED"
        c.entryMode = normalizeEntryMode(entryMode)
        c.paymentState = "NONE"
        return c
    }

    static func chargeContract(entryMode: String?, paymentState: String?, channelName: String? = nil) -> OperatingContractInput {
        var c = OperatingContractInput()
        c.parkedBillStatus = "CHARGED"
        c.holdStatus = "RELEASED"
        c.entryMode = normalizeEntryMode(entryMode)
        let pay = (paymentState ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        c.paymentState = pay.isEmpty ? nil : pay
        _ = channelName
        return c
    }

    static func voidContract() -> OperatingContractInput {
        var c = OperatingContractInput()
        c.parkedBillStatus = "VOIDED"
        return c
    }

    static func transferContract(from: String, to: String, fromId: String? = nil, toId: String? = nil) -> OperatingContractInput {
        var c = OperatingContractInput()
        c.stockAction = "TRANSFER"
        c.stockReason = "TRANSFER"
        c.transferFromName = blankToNil(from)
        c.transferToName = blankToNil(to)
        c.transferFromMasterId = blankToNil(fromId)
        c.transferToMasterId = blankToNil(toId)
        return c
    }

    static func salesOrderStatuses() -> [String] { ["Placed", "Confirmed", "Completed", "Cancelled"] }
    static func purchaseOrderStatuses() -> [String] { ["Placed", "Confirmed", "Completed", "Cancelled"] }

    static func orderStatusWire(_ label: String?) -> String? {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "confirmed": return "CONFIRMED"
        case "placed", "open", "draft": return "PLACED"
        case "completed", "fulfilled", "done": return "COMPLETED"
        case "cancelled", "canceled": return "CANCELLED"
        default:
            let t = (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            return t.isEmpty ? nil : t.uppercased()
        }
    }

    static func isPurchaseOrder(mode: String?, orderSideLabel: String?) -> Bool {
        if (mode ?? "").uppercased() == "PURCHASE_ORDER" { return true }
        let label = (orderSideLabel ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return label.lowercased().hasPrefix("purchase") || label.uppercased() == "PURCHASE"
    }

    static func orderSideWire(mode: String?, orderSideLabel: String?) -> String {
        // Wire enum is ['SALES', 'PURCHASE'] — 'SALE' 400s at the zod contract schema.
        isPurchaseOrder(mode: mode, orderSideLabel: orderSideLabel) ? "PURCHASE" : "SALES"
    }

    struct ParkedRecall {
        var eventId: String
        var amount: String?
        var channelName: String?
        var counterpartyName: String?
        var entryMode: String?
        var lines: [OperatingLineInput]
    }

    static func recall(_ row: OperatingActivityPayload) -> ParkedRecall {
        ParkedRecall(
            eventId: row.id,
            amount: row.amount,
            channelName: row.channelName,
            counterpartyName: row.counterpartyName,
            entryMode: row.entryMode,
            lines: (row.lines ?? []).map {
                OperatingLineInput(
                    itemName: $0.itemName,
                    quantity: $0.quantity,
                    unit: $0.unit,
                    unitPrice: $0.unitPrice,
                    masterId: $0.masterId,
                    tracked: $0.tracked
                )
            }
        )
    }

    /// Draft-scoped key used by Retail capture; a retry must reuse this value.
    static func preservedIdempotencyKey(_ key: String?) -> String? {
        let t = (key ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }

    static func positiveDecimal(_ raw: String?) -> Decimal? {
        let cleaned = (raw ?? "")
            .replacingOccurrences(of: ",", with: "")
            .replacingOccurrences(of: "₹", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        guard let value = Decimal(string: cleaned), value > 0 else { return nil }
        return value
    }

    static func blankToNil(_ value: String?) -> String? {
        let t = (value ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }

    private static func widgetOrder(_ id: String) -> Int {
        allWidgetIdsOrdered.firstIndex(of: id) ?? 99
    }

    private static let allWidgetIdsOrdered = [
        "P01", "P02", "P03", "P04", "P05", "P06",
        "M01", "M02", "M03", "M04",
        "L01", "L02", "L03", "L04",
        "ME01", "ME02", "ME03", "ME04",
    ]
}


/// Payload shape used by Retail capture tests and the form's write path.
struct RetailWriteDraft {
    var eventType: String
    var title: String
    var amount: String? = nil
    var channelName: String? = nil
    var counterpartyName: String? = nil
    var paymentStatus: String? = nil
    var revisesEventId: String? = nil
    var quantity: String? = nil
    var unit: String? = nil
    var itemName: String? = nil
    var contract: OperatingContractInput? = nil
    var lines: [OperatingLineInput]? = nil
    var idempotencyKey: String? = nil
}

extension RetailCapture {
    static func parkDraft(
        title: String,
        amount: String?,
        entryMode: String?,
        lines: [OperatingLineInput]?,
        channelName: String? = nil,
        counterpartyName: String? = nil,
        idempotencyKey: String? = nil
    ) -> RetailWriteDraft {
        RetailWriteDraft(
            eventType: "HOLD",
            title: title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Parked bill" : title,
            amount: amount,
            channelName: blankToNil(channelName),
            counterpartyName: blankToNil(counterpartyName),
            paymentStatus: "NONE",
            contract: parkContract(entryMode: entryMode),
            lines: (lines?.isEmpty == false) ? lines : nil,
            idempotencyKey: preservedIdempotencyKey(idempotencyKey)
        )
    }

    static func chargeDraft(
        eventId: String,
        paymentState: String?,
        channelName: String?,
        counterpartyName: String?,
        entryMode: String?,
        idempotencyKey: String? = nil
    ) -> RetailWriteDraft {
        RetailWriteDraft(
            eventType: "SALE",
            title: "Charge parked bill",
            amount: nil,
            channelName: blankToNil(channelName),
            counterpartyName: blankToNil(counterpartyName),
            revisesEventId: eventId,
            contract: chargeContract(entryMode: entryMode, paymentState: paymentState, channelName: channelName),
            idempotencyKey: preservedIdempotencyKey(idempotencyKey)
        )
    }

    static func voidDraft(eventId: String, idempotencyKey: String? = nil) -> RetailWriteDraft {
        RetailWriteDraft(
            eventType: "SALE",
            title: "Void parked bill",
            amount: nil,
            paymentStatus: "NONE",
            revisesEventId: eventId,
            contract: voidContract(),
            idempotencyKey: preservedIdempotencyKey(idempotencyKey)
        )
    }

    static func transferDraft(
        title: String,
        quantity: String,
        unit: String?,
        transferFromName: String,
        transferToName: String,
        transferFromMasterId: String? = nil,
        transferToMasterId: String? = nil,
        itemName: String? = nil,
        idempotencyKey: String? = nil
    ) -> RetailWriteDraft {
        RetailWriteDraft(
            eventType: "TRANSFER",
            title: title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Stock transfer" : title,
            amount: nil,
            paymentStatus: "NONE",
            quantity: quantity,
            unit: blankToNil(unit),
            itemName: blankToNil(itemName),
            contract: transferContract(from: transferFromName, to: transferToName, fromId: transferFromMasterId, toId: transferToMasterId),
            idempotencyKey: preservedIdempotencyKey(idempotencyKey)
        )
    }
}
