import Foundation

/// Spice Route (`RESTAURANT_FOOD`) capture helpers — POS lanes, KOT send/fire/reprint,
/// order-status aliases, and the 18 View-all titles (Figma `5:91345`–`5:93015`).
///
/// Trading, Distribution, Manufacturing, Marketing, Retail, and Consumer Service
/// capture stacks must not call this type.
enum RestaurantCapture {
    static let subtype = "RESTAURANT_FOOD"
    static let watermarkPrefix = "rst-v3"
    static let reprintKind = "KOT"
    static let storyMode = "restaurant"
    static let shareLabel = "Net sales"

    static let fieldServiceCharge = "serviceCharge"
    static let fieldKotId = "kotId"
    static let fieldHeldLines = "heldLines"
    static let fieldCounterparty = "counterpartyName"
    static let fieldChannel = "channelName"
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
        "M01": "My Restaurant",
        "M02": "People",
        "M03": "Business Network",
        "M04": "Open Commitments",
        "L01": "Current Service",
        "L02": "Sales & Orders",
        "L03": "Money Moving",
        "L04": "Operations / Stock",
        "ME01": "Monthly Memory",
        "ME02": "Money Memory",
        "ME03": "People & Activity",
        "ME04": "Patterns & Decisions",
    ]

    static var allWidgetIds: [String] { allWidgetIdsOrdered }

    static func isRestaurant(_ subtype: String?) -> Bool {
        (subtype ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() == RestaurantCapture.subtype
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
        case "M03", "M3", "NETWORK": return "M03"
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

    /// Figma floor labels → canonical Food statuses.
    static func normalizeOrderStatus(_ raw: String?) -> String? {
        switch (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "", "NULL": return nil
        case "PLACED", "ACCEPTED": return "PLACED"
        case "PREPARING": return "PREPARING"
        case "READY": return "READY"
        case "CONFIRMED": return "CONFIRMED"
        case "COMPLETED", "FULFILLED", "SERVED": return "COMPLETED"
        case "CANCELLED", "CANCELED": return "CANCELLED"
        default: return nil
        }
    }

    static func salesOrderStatuses() -> [String] { ["Accepted", "Preparing", "Ready", "Fulfilled", "Cancelled"] }
    static func purchaseOrderStatuses() -> [String] { ["Placed", "Confirmed", "Completed", "Cancelled"] }

    static func isPurchaseOrder(mode: String?, sideLabel: String?) -> Bool {
        if (mode ?? "").uppercased() == "PURCHASE_ORDER" { return true }
        return (sideLabel ?? "").lowercased().hasPrefix("purchase")
    }

    static func isItemized(_ entryMode: String?) -> Bool {
        (entryMode ?? "").localizedCaseInsensitiveContains("item")
    }

    static func isQuickAmount(_ entryMode: String?) -> Bool {
        !isItemized(entryMode)
    }

    struct PosInput {
        var lane: String
        var entryMode: String
        var amount: String?
        var lines: [OperatingLineInput]
        var channelName: String?
        var paymentState: String?
        var counterpartyName: String? = nil
        var tableName: String? = nil
        var covers: String? = nil
        var serviceCharge: String? = nil
        var platformOrderId: String? = nil
        var packaging: String? = nil
        var idempotencyKey: String? = nil
    }

    static func validatePos(_ input: PosInput) -> [String: String] {
        var errors: [String: String] = [:]
        let itemized = isItemized(input.entryMode)
        if itemized && input.lines.isEmpty {
            errors["lines"] = "Add at least one item, or switch to a quick amount."
        }
        if !itemized && blankToNil(input.amount) == nil {
            errors["amount"] = "Enter a quick amount. A quick amount never moves stock."
        }
        let lane = input.lane.trimmingCharacters(in: .whitespacesAndNewlines)
        if lane.caseInsensitiveCompare("In-dining") == .orderedSame || lane.caseInsensitiveCompare("In dining") == .orderedSame {
            if blankToNil(input.tableName) == nil { errors["tableName"] = "Add the table name." }
        } else if lane.caseInsensitiveCompare("Cloud") == .orderedSame || lane.caseInsensitiveCompare("Aggregator") == .orderedSame {
            if blankToNil(input.platformOrderId) == nil { errors["platformOrderId"] = "Add the platform order id." }
        }
        if let charge = blankToNil(input.serviceCharge) {
            let cleaned = charge.replacingOccurrences(of: ",", with: "").replacingOccurrences(of: "₹", with: "")
            if let value = Decimal(string: cleaned), value < 0 {
                errors[fieldServiceCharge] = "Service charge cannot be negative."
            } else if Decimal(string: cleaned) == nil {
                errors[fieldServiceCharge] = "Service charge cannot be negative."
            }
        }
        let pay = (input.paymentState ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if pay.isEmpty { errors[fieldPaymentState] = "Choose received, part paid, or pay later." }
        if pay.localizedCaseInsensitiveContains("later") || pay.localizedCaseInsensitiveContains("credit") {
            if blankToNil(input.counterpartyName) == nil {
                errors[fieldCounterparty] = "A named customer is required when a balance remains."
            }
        }
        return errors
    }

    static func posSaleDraft(_ input: PosInput) -> RestaurantWriteDraft {
        let lane = input.lane.trimmingCharacters(in: .whitespacesAndNewlines)
        let inDining = lane.caseInsensitiveCompare("In-dining") == .orderedSame || lane.caseInsensitiveCompare("In dining") == .orderedSame
        let cloud = lane.caseInsensitiveCompare("Cloud") == .orderedSame || lane.caseInsensitiveCompare("Aggregator") == .orderedSame
        let table = blankToNil(input.tableName)
        var contract = OperatingContractInput()
        contract.entryMode = isItemized(input.entryMode) ? "ITEMIZED" : "QUICK"
        let pay = (input.paymentState ?? "")
        if pay.localizedCaseInsensitiveContains("part") {
            contract.paymentState = "PART_PAID"
        } else if pay.localizedCaseInsensitiveContains("later") || pay.localizedCaseInsensitiveContains("credit") {
            contract.paymentState = "PAY_LATER"
        } else {
            contract.paymentState = "RECEIVED"
        }
        contract.tableName = table
        contract.tableNumber = table
        contract.covers = blankToNil(input.covers.map { BusinessSetupAmountFormatting.plainAmount($0) })
        contract.serviceCharge = blankToNil(input.serviceCharge.map { BusinessSetupAmountFormatting.plainAmount($0) })
        contract.platformOrderId = blankToNil(input.platformOrderId)
        contract.packaging = blankToNil(input.packaging)
        let title: String
        if inDining, let table {
            title = "Table \(table)"
        } else if cloud {
            title = blankToNil(input.platformOrderId).map { "Cloud \($0)" } ?? "Cloud bill"
        } else {
            title = "Takeaway"
        }
        return RestaurantWriteDraft(
            eventType: "SALE",
            title: title,
            amount: isItemized(input.entryMode) ? nil : input.amount,
            note: cloud ? "Platform settlement is a later Collection. This bill posts revenue now." : nil,
            channelName: blankToNil(input.channelName) ?? (lane.isEmpty ? nil : lane),
            counterpartyName: blankToNil(input.counterpartyName),
            lines: input.lines.isEmpty ? nil : input.lines,
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey)
        )
    }

    struct KotSendInput {
        var tableName: String? = nil
        var covers: String? = nil
        var channelName: String?
        var heldLines: [OperatingKotHeldLineInput]
        var kotId: String? = nil
        var idempotencyKey: String? = nil
    }

    static func validateKotSend(_ input: KotSendInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blankToNil(input.channelName) == nil { errors[fieldChannel] = "Order channel is required." }
        if input.heldLines.contains(where: { $0.itemName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }) {
            errors[fieldHeldLines] = "Each KOT line needs a name."
        }
        return errors
    }

    static func kotSendDraft(_ input: KotSendInput) -> RestaurantWriteDraft {
        var contract = OperatingContractInput()
        contract.kotAction = "SEND"
        contract.kotId = blankToNil(input.kotId)
        contract.tableName = blankToNil(input.tableName)
        contract.tableNumber = blankToNil(input.tableName)
        contract.covers = blankToNil(input.covers.map { BusinessSetupAmountFormatting.plainAmount($0) })
        contract.heldLines = input.heldLines.isEmpty ? nil : input.heldLines
        contract.orderStatus = "PLACED"
        return RestaurantWriteDraft(
            eventType: "ORDER",
            title: blankToNil(input.tableName).map { "KOT Table \($0)" } ?? "KOT Send",
            amount: nil,
            channelName: blankToNil(input.channelName),
            paymentStatus: "NONE",
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey)
        )
    }

    struct KotFireInput {
        var parentEventId: String?
        var kotId: String?
        var heldLines: [OperatingKotHeldLineInput] = []
        var channelName: String? = nil
        var idempotencyKey: String? = nil
    }

    static func validateKotFire(_ input: KotFireInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blankToNil(input.parentEventId) == nil && blankToNil(input.kotId) == nil {
            errors[fieldKotId] = "Choose the kitchen ticket to fire."
        }
        return errors
    }

    static func kotFireDraft(_ input: KotFireInput) -> RestaurantWriteDraft {
        var contract = OperatingContractInput()
        contract.kotAction = "FIRE"
        contract.kotId = blankToNil(input.kotId)
        contract.heldLines = input.heldLines.isEmpty ? nil : input.heldLines
        return RestaurantWriteDraft(
            eventType: "UPDATE",
            title: "KOT Fire",
            amount: nil,
            channelName: blankToNil(input.channelName),
            paymentStatus: "NONE",
            parentEventId: blankToNil(input.parentEventId),
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey)
        )
    }

    static func isKotTicket(_ row: OperatingActivityPayload) -> Bool {
        let type = row.eventType.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        guard ["ORDER", "UPDATE", "KOT_SEND", "KOT_FIRE"].contains(type) else { return false }
        return blankToNil(row.kotId) != nil || blankToNil(row.clientKey) != nil
    }

    static func kotTicketId(_ row: OperatingActivityPayload) -> String? {
        blankToNil(row.kotId) ?? blankToNil(row.clientKey)
    }

    static func isValidKotReprint(_ document: OperatingDocumentPayload, expectedKotId: String?) -> Bool {
        guard document.kind.uppercased() == "KOT" else { return false }
        guard document.reprint == true else { return false }
        let id = document.kot?.kotId ?? document.documentNumber
        if blankToNil(expectedKotId) == nil { return !id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
        return id.caseInsensitiveCompare(expectedKotId!) == .orderedSame
    }

    static func fieldForServerMessage(_ message: String) -> String? {
        let text = message.lowercased()
        if text.contains("service charge") { return fieldServiceCharge }
        if text.contains("kitchen ticket") || (text.contains("kot") && text.contains("choose")) { return fieldKotId }
        if text.contains("held line") || text.contains("kot line") { return fieldHeldLines }
        if text.contains("named customer") || text.contains("counterparty") || text.contains("customer is required") {
            return fieldCounterparty
        }
        if text.contains("channel") { return fieldChannel }
        if text.contains("received, part paid") || text.contains("pay later") || text.contains("payment") {
            return fieldPaymentState
        }
        return nil
    }

    static func preservedIdempotencyKey(_ key: String?) -> String? {
        blankToNil(key)
    }

    static func blankToNil(_ value: String?) -> String? {
        let t = (value ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }

    private static let allWidgetIdsOrdered = [
        "P01", "P02", "P03", "P04", "P05", "P06",
        "M01", "M02", "M03", "M04",
        "L01", "L02", "L03", "L04",
        "ME01", "ME02", "ME03", "ME04",
    ]
}

struct RestaurantWriteDraft {
    var eventType: String
    var title: String
    var amount: String? = nil
    var note: String? = nil
    var channelName: String? = nil
    var counterpartyName: String? = nil
    var paymentStatus: String? = nil
    var parentEventId: String? = nil
    var lines: [OperatingLineInput]? = nil
    var contract: OperatingContractInput? = nil
    var idempotencyKey: String? = nil
}
