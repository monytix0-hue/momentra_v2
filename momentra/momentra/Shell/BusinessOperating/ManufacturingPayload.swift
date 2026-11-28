import Foundation

/// Exact Manufacturing write body (Batch 1 backend wire contract). `ManufacturingPayload.build`
/// produces one of these and `APIClient.recordManufacturingEvent` sends it as-is, so unit tests
/// assert the real JSON. Nil fields are omitted by the synthesized encoder.
struct ManufacturingWriteRequest: Encodable {
    var eventType: String
    var title: String
    var amount: String? = nil
    var note: String? = nil
    var counterpartyName: String? = nil
    var occurredAt: String? = nil
    var parentEventId: String? = nil
    var quantity: String? = nil
    var unit: String? = nil
    var rejectedQuantity: String? = nil
    var activityStatus: String? = nil
    var lines: [OperatingLineInput]? = nil
    var contract: OperatingContractInput? = nil
    /// Optimistic concurrency: the row version the operator opened (PATCH only).
    var expectedVersion: Int? = nil
    /// PATCH target — part of the URL, never encoded in the body.
    var revisesEventId: String? = nil

    private enum CodingKeys: String, CodingKey {
        case eventType, title, amount, note, counterpartyName, occurredAt, parentEventId, quantity, unit
        case rejectedQuantity, activityStatus, lines, contract, expectedVersion
    }
}

/// Everything the Manufacturing capture form collects, as plain values (no SwiftUI).
struct ManufacturingDraft {
    var mode: String
    var subtype: String?
    var title = ""
    var amount = ""
    var note = ""
    var counterparty = ""
    var itemName = ""
    var quantity = ""
    var acceptedQuantity = ""
    var rejectedQuantity = ""
    var scrapQuantity = ""
    var unit = ""
    var parentId = ""
    var entryChoice = ManufacturingPayload.quickOutput
    var paymentChoice = ""
    var paidNow = ""
    var receiptChoice = "Received"
    var quantityReceived = ""
    var deliveryStatusChoice = "Delivered"
    var productionStatusChoice = "In progress"
    var holdChoice = "Hold"
    var holdReason = ""
    var transferFromName = ""
    var transferFromMasterId: String? = nil
    var transferToName = ""
    var transferToMasterId: String? = nil
    var dispositionChoice = ""
    var quotationStatus = "SENT"
    var stockActionChoice = "Set"
    var stockReason = "stocktake"
    var consumptionLines: [OperatingConsumptionLineInput] = []
    var occurredAt: String? = nil
    /// Edit target (host edit) — CONFIRM / QUOTE_REVISE revise the selected quotation instead.
    var revisesEventId: String? = nil
    /// Version of the row being revised (seed row on edit, selected quotation on confirm/revise).
    var expectedVersion: Int? = nil
    /// Title / buyer of the selected parent row (confirm title, collection buyer fallback).
    var parentTitle: String? = nil
    var parentCounterparty: String? = nil
    /// Version of the selected parent row (status-only quote PATCH, order cancel).
    var parentVersion: Int? = nil
    // MARK: Manufacturing P1 typed fields
    var batchNumber = ""
    var batchMasterId: String? = nil
    var locationMasterId: String? = nil
    var productMasterId: String? = nil
    /// `yyyy-MM-dd`; sent on quotes and confirm / re-issue only.
    var quoteValidUntil = ""
    var applyAdvance = false
    var advanceId: String? = nil
    var allocationSaleId: String? = nil
    var allocationAmount = ""
    /// In-sheet action: "" | `ManufacturingP1.actionWorkOrder` | `ManufacturingP1.actionCancelOrder`.
    var action = ""
}

enum ManufacturingPayload {
    static let quickOutput = "Quick output"
    static let detailedBatch = "Detailed batch"
    static let entryChoices = [quickOutput, detailedBatch]

    static let salePaymentChoices = ["Received", "Part paid", "Pay later"]
    static let purchasePaymentChoices = ["Paid", "Part paid", "Pay later"]
    static let receiptChoices = ["Received", "Part received", "Awaiting"]
    static let deliveryStatusChoices = ["Planned", "Dispatched", "Delivered", "Accepted", "Returned"]
    static let productionStatusChoices = ["Planned", "In progress", "On hold", "Blocked", "Completed", "Cancelled"]
    static let productionStatusCodes = ["PLANNED", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "BLOCKED", "CANCELLED"]
    static let stockDispositionCodes = ["SCRAP", "REWORK", "JOB_WORK", "RESERVE", "RELEASE"]
    static let stockActionChoices = ["Set", "Add", "Reduce"]
    static let stockReasons = ["opening", "stocktake", "damage", "waste", "return", "correction", "loss", "expiry"]
    static let quoteReviseStatuses = ["SENT", "EXPIRED", "REJECTED"]
    static let reprintKinds = ["INVOICE", "JOB_CARD", "CHALLAN"]

    static let versionConflictMessage = "This record changed since you opened it. Refresh and try again."

    static let fieldTitle = "title"
    static let fieldQuantity = "quantity"
    static let fieldAccepted = "acceptedQuantity"
    static let fieldAmount = "amount"
    static let fieldCounterparty = "counterparty"
    static let fieldPaidNow = "receivedAmount"
    static let fieldQuantityReceived = "quantityReceived"

    static func defaultPaymentChoice(mode: String) -> String {
        mode.uppercased() == "SALE" ? "Received" : "Paid"
    }

    static func salePaymentState(_ choice: String) -> String {
        switch norm(choice) {
        case "part paid", "partial", "part_paid": return "PART_PAID"
        case "pay later", "unpaid", "credit", "pay_later": return "PAY_LATER"
        default: return "RECEIVED"
        }
    }

    static func purchasePaymentState(_ choice: String) -> String {
        switch norm(choice) {
        case "part paid", "partial", "part_paid": return "PART_PAID"
        case "pay later", "unpaid", "credit", "pay_later": return "PAY_LATER"
        default: return "PAID"
        }
    }

    static func receiptState(_ choice: String) -> String {
        switch norm(choice) {
        case "part received", "partial", "part_received": return "PART_RECEIVED"
        case "awaiting", "not received", "pending": return "AWAITING"
        default: return "RECEIVED"
        }
    }

    static func deliveryStatus(_ choice: String) -> String {
        let code = norm(choice).uppercased().replacingOccurrences(of: " ", with: "_")
        return ["PLANNED", "DISPATCHED", "DELIVERED", "ACCEPTED", "RETURNED"].contains(code) ? code : "DELIVERED"
    }

    static func stockAction(_ choice: String) -> String {
        switch norm(choice) {
        case "add", "in": return "ADD"
        case "reduce", "out", "remove": return "REDUCE"
        default: return "SET"
        }
    }

    /// Detailed batch needs a named product and an explicit accepted quantity.
    static func isDetailed(_ draft: ManufacturingDraft) -> Bool {
        draft.entryChoice == detailedBatch
    }

    /// Pure pre-save checks (in addition to `ManufacturingCapture.validate`).
    static func validate(_ d: ManufacturingDraft) -> [String: String] {
        var errors: [String: String] = [:]
        let mode = ManufacturingP1.effectiveMode(d.mode.uppercased(), action: d.action)
        switch mode {
        case ManufacturingP1.actionWorkOrder:
            if blank(d.title) && blank(d.itemName) { errors[fieldTitle] = "Name the work order." }
        case ManufacturingP1.actionCancelOrder:
            if blank(d.parentId) { errors[ManufacturingCapture.fieldParent] = "Select the order to cancel." }
        case "PRODUCTION":
            if isDetailed(d) {
                if blank(d.itemName) { errors[fieldTitle] = "Name the finished product." }
                if !positive(d.acceptedQuantity) { errors[fieldAccepted] = "Enter the accepted quantity." }
            } else if !positive(d.quantity) {
                errors[fieldQuantity] = "Enter the produced quantity."
            }
        case "REWORK", "TRANSFER":
            if blank(d.itemName) && blank(d.title) { errors[fieldTitle] = "Name the item." }
            if !positive(d.quantity) { errors[fieldQuantity] = "Enter a quantity." }
        case "STOCK":
            if blank(d.itemName) { errors[fieldTitle] = "Name the item." }
            if !positive(d.quantity) { errors[fieldQuantity] = "Enter a quantity." }
        case "SALE", "PURCHASE":
            if !positive(d.amount) { errors[fieldAmount] = "Enter the amount." }
            let state = mode == "SALE" ? salePaymentState(d.paymentChoice) : purchasePaymentState(d.paymentChoice)
            if blank(d.counterparty) && (mode == "PURCHASE" || state != "RECEIVED") {
                errors[fieldCounterparty] = mode == "SALE" ? "Add the customer — a balance remains." : "Add the supplier."
            }
            if state == "PART_PAID" && !positive(d.paidNow) { errors[fieldPaidNow] = "Enter the amount paid now." }
            if mode == "PURCHASE" && receiptState(d.receiptChoice) == "PART_RECEIVED" && !positive(d.quantityReceived) {
                errors[fieldQuantityReceived] = "Enter the quantity received."
            }
        case "SPEND":
            if !positive(d.amount) { errors[fieldAmount] = "Enter the amount." }
            if purchasePaymentState(d.paymentChoice) != "PAID" && blank(d.counterparty) {
                errors[fieldCounterparty] = "Add who you owe."
            }
        case "ORDER", "QUOTATION":
            if blank(d.counterparty) { errors[fieldCounterparty] = "Add the buyer." }
        case "CONFIRM", "QUOTE_REVISE", "OPEN_JOB", "JOB_STATUS", "DELIVERY", "RETURN", "COLLECTION", "PAYMENT":
            if blank(d.parentId) && blank(d.revisesEventId ?? "") {
                errors[ManufacturingCapture.fieldParent] = "Select the linked record."
            }
            if ["COLLECTION", "PAYMENT", "RETURN"].contains(mode) && !positive(d.amount) {
                errors[fieldAmount] = "Enter the amount."
            }
            if mode == "COLLECTION" && blank(d.counterparty) && blank(d.parentCounterparty ?? "") {
                errors[fieldCounterparty] = "Add the customer."
            }
            if mode == "COLLECTION" && d.applyAdvance {
                errors.removeValue(forKey: ManufacturingCapture.fieldParent)
                if blank(d.advanceId ?? "") { errors[ManufacturingCapture.fieldParent] = "Select the advance to apply." }
                if ManufacturingP1.allocations(saleId: d.allocationSaleId, amount: blank(d.allocationAmount) ? d.amount : d.allocationAmount) == nil {
                    errors[ManufacturingP1.fieldAllocations] = "Pick the invoice this advance settles."
                }
            }
        default:
            break
        }
        return errors
    }

    /// Maps a draft to the exact backend body for its Quick Add mode.
    static func build(_ d: ManufacturingDraft) -> ManufacturingWriteRequest {
        let mode = ManufacturingP1.effectiveMode(d.mode.uppercased(), action: d.action)
        let defaultTitle = ManufacturingQuickAddCopy.title(d.mode.uppercased(), subtype: d.subtype)
        var req = ManufacturingWriteRequest(eventType: mode, title: text(d.title) ?? defaultTitle)
        var contract = OperatingContractInput()
        req.note = text(d.note)
        req.occurredAt = d.occurredAt
        req.parentEventId = text(d.parentId)
        req.revisesEventId = text(d.revisesEventId ?? "")

        switch mode {
        case "PRODUCTION":
            // The finished product is the row title (backend ITEMIZED/QUICK both read it).
            req.title = text(d.itemName) ?? text(d.title) ?? defaultTitle
            req.unit = text(d.unit)
            contract.productionStatus = ManufacturingCapture.productionStatus(d.productionStatusChoice)
            if isDetailed(d) {
                contract.entryMode = "ITEMIZED"
                req.quantity = qty(d.quantity)
                contract.acceptedQuantity = qty(d.acceptedQuantity)
                req.rejectedQuantity = qty(d.rejectedQuantity)
                contract.scrapQuantity = qty(d.scrapQuantity)
                let lines = d.consumptionLines.compactMap { line -> OperatingConsumptionLineInput? in
                    guard let name = text(line.itemName) else { return nil }
                    return OperatingConsumptionLineInput(
                        itemName: name,
                        quantity: qty(line.quantity ?? ""),
                        unit: text(line.unit ?? ""),
                        masterId: text(line.masterId ?? "")
                    )
                }
                if !lines.isEmpty { contract.consumptionLines = lines }
            } else {
                contract.entryMode = "QUICK"
                req.quantity = qty(d.quantity)
            }
            applyBatchLocation(&contract, d)
            contract.productMasterId = text(d.productMasterId ?? "")
        case "REWORK":
            req.eventType = "STOCK"
            req.title = text(d.itemName) ?? text(d.title) ?? defaultTitle
            req.quantity = qty(d.quantity)
            req.unit = text(d.unit)
            contract.stockDisposition = ManufacturingCapture.dispositionCode(d.dispositionChoice)
        case "TRANSFER":
            req.eventType = "STOCK"
            req.title = text(d.itemName) ?? text(d.title) ?? defaultTitle
            req.quantity = qty(d.quantity)
            req.unit = text(d.unit)
            contract.stockAction = "TRANSFER"
            contract.transferFromName = text(d.transferFromName)
            contract.transferToName = text(d.transferToName)
            contract.transferFromMasterId = d.transferFromMasterId
            contract.transferToMasterId = d.transferToMasterId
        case "STOCK":
            req.title = text(d.itemName) ?? text(d.title) ?? defaultTitle
            req.quantity = qty(d.quantity)
            req.unit = text(d.unit)
            contract.stockAction = stockAction(d.stockActionChoice)
            contract.stockReason = text(d.stockReason) ?? "stocktake"
        case "ORDER", "QUOTATION":
            // Standard "Work order" and MTO quotation are both customer orders.
            req.eventType = "CUSTOMER_ORDER"
            req.amount = money(d.amount)
            req.counterpartyName = text(d.counterparty)
            req.quantity = qty(d.quantity)
            req.unit = text(d.unit)
            req.parentEventId = nil
            if mode == "QUOTATION" {
                contract.quotationStatus = text(d.quotationStatus) ?? "SENT"
                contract.quoteValidUntil = ManufacturingP1.validDate(d.quoteValidUntil)
            }
        case "CONFIRM", "QUOTE_REVISE":
            req.eventType = "CUSTOMER_ORDER"
            req.parentEventId = nil
            req.title = text(d.title) ?? text(d.parentTitle ?? "") ?? defaultTitle
            req.amount = money(d.amount)
            let status = mode == "CONFIRM" ? "ACCEPTED" : (text(d.quotationStatus) ?? "SENT").uppercased()
            // REJECTED / EXPIRED is a status mark on the same quote (PATCH in place, opened version).
            let statusOnly = mode == "QUOTE_REVISE" && (status == "REJECTED" || status == "EXPIRED")
            if statusOnly || text(d.revisesEventId ?? "") != nil {
                req.revisesEventId = text(d.revisesEventId ?? "") ?? text(d.parentId)
                req.occurredAt = nil
                if d.expectedVersion == nil { req.expectedVersion = d.parentVersion }
                contract.quotationStatus = status
            } else {
                // Confirm / re-issue writes a NEW customer order that supersedes the quote.
                req.revisesEventId = nil
                req.counterpartyName = text(d.counterparty) ?? text(d.parentCounterparty ?? "")
                req.quantity = qty(d.quantity)
                req.unit = text(d.unit)
                contract.quotationStatus = mode == "CONFIRM" ? "ACCEPTED" : (["DRAFT", "SENT"].contains(status) ? status : "SENT")
                contract.supersedesQuotationId = text(d.parentId)
                contract.quoteValidUntil = ManufacturingP1.validDate(d.quoteValidUntil)
                contract.productMasterId = text(d.productMasterId ?? "")
            }
        case ManufacturingP1.actionWorkOrder:
            // Standard work-order quick add: an UPDATE that opens a PLANNED job (optional parent order).
            req.eventType = "UPDATE"
            req.title = text(d.title) ?? text(d.itemName) ?? "Work order"
            req.quantity = qty(d.quantity)
            req.unit = text(d.unit)
            contract.productionStatus = "PLANNED"
            contract.productMasterId = text(d.productMasterId ?? "")
            contract.locationMasterId = text(d.locationMasterId ?? "")
        case ManufacturingP1.actionCancelOrder:
            // Cancel the order in place; the server refuses (409 ORDER_HAS_DEPENDENTS) while dependents live.
            req.eventType = "CUSTOMER_ORDER"
            req.revisesEventId = text(d.parentId)
            req.parentEventId = nil
            req.occurredAt = nil
            req.title = text(d.parentTitle ?? "") ?? "Customer order"
            if d.expectedVersion == nil { req.expectedVersion = d.parentVersion }
            contract.orderStatus = "CANCELLED"
        case "OPEN_JOB":
            req.eventType = "UPDATE"
            req.quantity = qty(d.quantity)
            req.unit = text(d.unit)
            contract.productionStatus = "PLANNED"
        case "JOB_STATUS":
            req.eventType = "UPDATE"
            contract.productionStatus = ManufacturingCapture.productionStatus(d.productionStatusChoice)
            contract.updateType = "STATUS"
        case "HOLD":
            let status = ManufacturingCapture.holdStatus(d.holdChoice)
            contract.holdStatus = status
            contract.holdReason = text(d.holdReason)
            contract.productionStatus = status == "HELD" ? "ON_HOLD" : nil
        case "ISSUE":
            contract.updateType = "ISSUE"
        case "SALE":
            req.amount = money(d.amount)
            req.counterpartyName = text(d.counterparty)
            let state = salePaymentState(d.paymentChoice)
            contract.paymentState = state
            if state == "PART_PAID" { contract.receivedAmount = money(d.paidNow) }
            applyEntry(&req, &contract, d)
            applyBatchLocation(&contract, d)
            if var lines = req.lines, !lines.isEmpty {
                lines[0].batchNumber = text(d.batchNumber)
                lines[0].batchMasterId = text(d.batchMasterId ?? "")
                req.lines = lines
            }
        case "PURCHASE":
            req.amount = money(d.amount)
            req.counterpartyName = text(d.counterparty)
            let state = purchasePaymentState(d.paymentChoice)
            contract.paymentState = state
            if state == "PART_PAID" { contract.receivedAmount = money(d.paidNow) }
            let receipt = receiptState(d.receiptChoice)
            contract.receiptState = receipt
            if receipt == "PART_RECEIVED" { contract.quantityReceived = qty(d.quantityReceived) }
            applyEntry(&req, &contract, d)
        case "SPEND":
            req.amount = money(d.amount)
            req.counterpartyName = text(d.counterparty)
            let state = purchasePaymentState(d.paymentChoice)
            contract.paymentState = state
            if state == "PART_PAID" { contract.receivedAmount = money(d.paidNow) }
        case "DELIVERY":
            req.title = text(d.title) ?? defaultTitle
            req.counterpartyName = text(d.counterparty)
            contract.deliveryStatus = deliveryStatus(d.deliveryStatusChoice)
            if let q = qty(d.quantity), positive(q) {
                contract.entryMode = "ITEMIZED"
                req.quantity = q
                req.unit = text(d.unit)
                contract.batchNumber = text(d.batchNumber)
                contract.batchMasterId = text(d.batchMasterId ?? "")
            } else {
                contract.entryMode = "QUICK"
            }
            contract.locationMasterId = text(d.locationMasterId ?? "")
        case "RETURN":
            req.amount = money(d.amount)
            req.counterpartyName = text(d.counterparty)
            req.quantity = qty(d.quantity)
            req.unit = text(d.unit)
        case "COLLECTION", "PAYMENT":
            req.amount = money(d.amount)
            req.counterpartyName = text(d.counterparty) ?? text(d.parentCounterparty ?? "")
            if mode == "COLLECTION" && d.applyAdvance {
                // Apply an advance: parent = the advance, allocations = the invoice it settles.
                req.title = text(d.title) ?? "Advance applied"
                req.parentEventId = text(d.advanceId ?? "")
                contract.advanceApplied = true
                contract.allocations = ManufacturingP1.allocations(
                    saleId: d.allocationSaleId,
                    amount: blank(d.allocationAmount) ? d.amount : d.allocationAmount
                )
            }
        default:
            req.amount = money(d.amount)
            req.counterpartyName = text(d.counterparty)
        }
        if req.revisesEventId != nil {
            req.expectedVersion = d.expectedVersion ?? req.expectedVersion
            // A revision never re-parents onto itself.
            if req.parentEventId == req.revisesEventId { req.parentEventId = nil }
        }
        req.contract = isEmpty(contract) ? nil : contract
        return req
    }

    /// Void (reverse) a Manufacturing row: CANCELLED revision carrying the opened version.
    static func voidRequest(_ row: OperatingActivityPayload) -> ManufacturingWriteRequest {
        var req = ManufacturingWriteRequest(eventType: row.eventType.isEmpty ? "UPDATE" : row.eventType, title: row.title.isEmpty ? "Reversed" : row.title)
        req.amount = "0"
        req.note = "Reversed from activity"
        req.activityStatus = "CANCELLED"
        req.revisesEventId = row.id
        req.expectedVersion = row.version
        return req
    }

    /// Clean operator copy for a failed save / void (409 version conflict, void child block).
    static func saveFailureMessage(_ error: Error) -> String {
        if let kind = error as? APIErrorKind {
            switch kind {
            case .conflict(let message), .validation(let message):
                let m = message.trimmingCharacters(in: .whitespacesAndNewlines)
                if m.isEmpty || m == "VERSION_CONFLICT" {
                    return versionConflictMessage
                }
                return m
            default:
                break
            }
        }
        return error.localizedDescription
    }

    private static func applyEntry(_ req: inout ManufacturingWriteRequest, _ contract: inout OperatingContractInput, _ d: ManufacturingDraft) {
        if let name = text(d.itemName), let q = qty(d.quantity), positive(q) {
            contract.entryMode = "ITEMIZED"
            // No unit price: the backend keeps the typed amount as the total when lines carry none.
            req.lines = [OperatingLineInput(itemName: name, quantity: q, unit: text(d.unit))]
        } else {
            contract.entryMode = "QUICK"
        }
    }

    private static func applyBatchLocation(_ contract: inout OperatingContractInput, _ d: ManufacturingDraft) {
        contract.batchNumber = text(d.batchNumber)
        contract.batchMasterId = text(d.batchMasterId ?? "")
        contract.locationMasterId = text(d.locationMasterId ?? "")
    }

    private static func isEmpty(_ c: OperatingContractInput) -> Bool {
        guard let data = try? JSONEncoder().encode(c), let s = String(data: data, encoding: .utf8) else { return true }
        return s == "{}"
    }

    private static func norm(_ s: String) -> String {
        s.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    }

    private static func blank(_ s: String) -> Bool { text(s) == nil }

    static func text(_ s: String) -> String? {
        let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }

    static func money(_ s: String) -> String? {
        text(s.replacingOccurrences(of: ",", with: "").replacingOccurrences(of: "₹", with: ""))
    }

    static func qty(_ s: String) -> String? {
        text(s.replacingOccurrences(of: ",", with: ""))
    }

    static func positive(_ s: String) -> Bool {
        guard let v = qty(s), let d = Decimal(string: v) else { return false }
        return d > 0
    }
}
