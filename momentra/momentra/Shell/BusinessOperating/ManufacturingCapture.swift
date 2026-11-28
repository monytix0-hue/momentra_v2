import Foundation

/// Pure Manufacturing / MTO capture helpers. Standard Production and Made-to-Order share
/// the commercial core but keep plant vs job copy, confirmed-job rules, and QA-14
/// dispositions distinct. No demo amounts — every label and draft field maps to a
/// real backend contract (APK `ManufacturingCapture`).
enum ManufacturingCapture {
    static let standardSubtype = "STANDARD_PRODUCTION"
    static let mtoSubtype = "MADE_TO_ORDER"

    static let standardHoldCopy = "Paused WO · no stock move, no cost posting"
    static let mtoHoldCopy = "Paused job · no production or cost posting while held"

    static let parentRequiredMto = "Select a confirmed customer order before recording production."
    static let standardQuotationBlocked = "Standard production does not use a quotation."
    static let bomPreviewNote =
        "Bill of materials is a preview only — it never consumes stock. Add consumption lines to post usage."

    static let fieldHoldStatus = "holdStatus"
    static let fieldParent = "parentEventId"
    static let fieldQuotation = "quotationStatus"
    static let fieldTransferFrom = "transferFromName"
    static let fieldTransferTo = "transferToName"
    static let fieldDisposition = "stockDisposition"

    static let fieldKeys: Set<String> = [
        fieldHoldStatus, fieldParent, fieldQuotation, fieldTransferFrom, fieldTransferTo, fieldDisposition,
    ]

    static let dispositionChoices = ["Rework", "Scrap", "Job work out", "Reserve", "Release"]

    static func isStandard(_ subtype: String?) -> Bool {
        (subtype ?? "").uppercased() == standardSubtype
    }

    static func isMto(_ subtype: String?) -> Bool {
        (subtype ?? "").uppercased() == mtoSubtype
    }

    static func isManufacturing(_ subtype: String?) -> Bool {
        isStandard(subtype) || isMto(subtype)
    }

    static func holdCopy(_ subtype: String?) -> String {
        isMto(subtype) ? mtoHoldCopy : standardHoldCopy
    }

    static func holdStatus(_ choice: String?) -> String {
        let c = (choice ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if c == "release" || c == "released" || c == "no hold" { return "RELEASED" }
        return "HELD"
    }

    static func dispositionCode(_ choice: String?) -> String? {
        switch (choice ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "rework": return "REWORK"
        case "scrap": return "SCRAP"
        case "job work", "job work out", "job-work", "job_work": return "JOB_WORK"
        case "reserve": return "RESERVE"
        case "release": return "RELEASE"
        default: return nil
        }
    }

    static func productionStatus(_ choice: String?) -> String? {
        switch (choice ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "on hold", "held", "paused": return "ON_HOLD"
        case "planned": return "PLANNED"
        case "in progress", "running": return "IN_PROGRESS"
        case "blocked": return "BLOCKED"
        case "completed", "done": return "COMPLETED"
        case "cancelled": return "CANCELLED"
        default: return nil
        }
    }

    static func isOnHold(_ row: OperatingActivityPayload?) -> Bool {
        guard let row else { return false }
        let tokens = [row.holdStatus, row.productionStatus, row.status, row.badge]
            .compactMap { $0 }.joined(separator: " ").uppercased()
        return tokens.contains("HOLD") || tokens.contains("HELD") || tokens.contains("PAUSED")
    }

    static func isConfirmedJob(_ row: OperatingActivityPayload) -> Bool {
        guard row.eventType.uppercased() == "CUSTOMER_ORDER" else { return false }
        let quotation = (row.quotationStatus ?? "").uppercased()
        if ["REJECTED", "EXPIRED", "DRAFT", "SENT"].contains(quotation) { return false }
        let status = [row.status, row.badge, row.approvalStatus].compactMap { $0 }.joined(separator: " ").uppercased()
        if status.contains("CANCEL") || status.contains("REJECT") || status.contains("EXPIRED") { return false }
        return true
    }

    /// Voided / cancelled rows never appear in pickers.
    static func isCancelled(_ row: OperatingActivityPayload) -> Bool {
        let status = [row.status, row.badge].compactMap { $0 }.joined(separator: " ").uppercased()
        return status.contains("CANCEL") || status.contains("VOID") || status.contains("REVERS")
    }

    /// Posted = not waiting on / refused by approval.
    static func isPosted(_ row: OperatingActivityPayload) -> Bool {
        let approval = (row.approvalStatus ?? "").uppercased()
        return approval != "PENDING" && approval != "REJECTED" && !isCancelled(row)
    }

    /// MTO: confirmed customer orders. Standard: work orders (CUSTOMER_ORDER, never a quotation)
    /// and production runs. Legacy `ORDER` rows are not manufacturing parents.
    static func productionParents(_ rows: [OperatingActivityPayload], subtype: String?) -> [OperatingActivityPayload] {
        if isMto(subtype) {
            return rows.filter { isConfirmedJob($0) }
        }
        return rows.filter {
            if isCancelled($0) { return false }
            let t = $0.eventType.uppercased()
            if t == "PRODUCTION" { return true }
            return t == "CUSTOMER_ORDER" && ($0.quotationStatus ?? "").isEmpty
        }
    }

    /// Hold targets: the job / work order, its runs, and open-job updates (no legacy `ORDER`).
    static func holdParents(_ rows: [OperatingActivityPayload], subtype: String?) -> [OperatingActivityPayload] {
        rows.filter {
            if isCancelled($0) { return false }
            let t = $0.eventType.uppercased()
            return t == "CUSTOMER_ORDER" || t == "PRODUCTION" || t == "UPDATE"
        }
    }

    /// Invoice reprint lists posted sales only; job card lists jobs, runs, and job updates.
    static func reprintSources(_ rows: [OperatingActivityPayload], kind: String?) -> [OperatingActivityPayload] {
        if (kind ?? "").uppercased() == "JOB_CARD" {
            return rows.filter {
                if isCancelled($0) { return false }
                let t = $0.eventType.uppercased()
                return t == "PRODUCTION" || t == "CUSTOMER_ORDER" || t == "UPDATE"
            }
        }
        return rows.filter {
            let t = $0.eventType.uppercased()
            return (t == "SALE" || t == "INVOICE") && isPosted($0)
        }
    }

    /// Manufacturing documents: INVOICE and JOB_CARD only (no challan).
    static func reprintKind(_ label: String?) -> String {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "job card", "job_card", "jobcard": return "JOB_CARD"
        default: return "INVOICE"
        }
    }

    static func validate(
        mode: String,
        subtype: String?,
        parentId: String,
        parent: OperatingActivityPayload? = nil,
        transferFromName: String = "",
        transferToName: String = "",
        dispositionChoice: String = "",
        quotationAttempt: Bool = false,
        consumptionLines: [OperatingConsumptionLineInput] = []
    ) -> [String: String] {
        guard isManufacturing(subtype) else { return [:] }
        var errors: [String: String] = [:]
        if isStandard(subtype) && quotationAttempt {
            errors[fieldQuotation] = standardQuotationBlocked
        }
        if mode == "PRODUCTION" && isMto(subtype) && parentId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors[fieldParent] = parentRequiredMto
        }
        if ["PRODUCTION", "STOCK", "SPEND", "PURCHASE", "REWORK"].contains(mode), isOnHold(parent) {
            errors[fieldHoldStatus] = isMto(subtype)
                ? "Job is on hold — no production or cost posting while held"
                : "Work order is on hold — no production or cost posting while held"
        }
        if mode == "TRANSFER" {
            if transferFromName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                errors[fieldTransferFrom] = "Choose the from location or store."
            }
            if transferToName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                errors[fieldTransferTo] = "Choose the to location or store."
            }
            if !transferFromName.isEmpty, transferFromName == transferToName {
                errors[fieldTransferTo] = "From and to must be different."
            }
        }
        if mode == "REWORK", dispositionCode(dispositionChoice) == nil {
            errors[fieldDisposition] = "Choose rework, scrap, job work, reserve, or release."
        }
        if consumptionLines.contains(where: { $0.itemName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }) {
            errors[fieldDisposition] = "Consumption lines need an item name."
        }
        return errors
    }

    static func fieldForServerMessage(_ message: String?) -> String? {
        let text = (message ?? "").lowercased()
        guard !text.isEmpty else { return nil }
        if text.contains("on hold") || text.contains("while held") || text.contains("hold status") {
            return fieldHoldStatus
        }
        if (text.contains("confirmed") && (text.contains("order") || text.contains("job")))
            || text.contains("parent event")
            || (text.contains("customer order") && text.contains("required")) {
            return fieldParent
        }
        if text.contains("does not use a quotation") || (text.contains("quotation") && text.contains("standard")) {
            return fieldQuotation
        }
        if text.contains("transfer from") || text.contains("from location") || text.contains("from store") {
            return fieldTransferFrom
        }
        if text.contains("transfer to") || text.contains("to location") || text.contains("to store") {
            return fieldTransferTo
        }
        if text.contains("disposition") || text.contains("rework") || text.contains("job work") {
            return fieldDisposition
        }
        return nil
    }

    static func jobCardLines(_ doc: OperatingDocumentPayload) -> [String] {
        guard let card = doc.jobCard else { return [] }
        var lines: [String] = []
        if !doc.documentNumber.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            lines.append("Job card \(doc.documentNumber)")
        }
        if let id = card.jobOrWorkOrderId, !id.isEmpty { lines.append("Job / WO \(id)") }
        if let name = card.productName, !name.isEmpty { lines.append(name) }
        if let v = card.produced, !v.isEmpty { lines.append("Produced \(v)") }
        if let v = card.accepted, !v.isEmpty { lines.append("Accepted \(v)") }
        if let v = card.rejected, !v.isEmpty { lines.append("Rejected \(v)") }
        if let v = card.productionStatus, !v.isEmpty { lines.append("Status \(v)") }
        return lines
    }

    static func holdContract(status: String, reason: String?) -> OperatingContractInput {
        var c = OperatingContractInput()
        c.holdStatus = status
        c.holdReason = reason
        c.productionStatus = status == "HELD" ? "ON_HOLD" : nil
        return c
    }
}

/// 18-widget View-all catalog (P01–P06, M01–M04, L01–L04, H01–H04).
/// P06 is hidden when GST tracking is not YES. H01–H04 alias ME01–ME04.
enum ManufacturingWidgets {
    static let coreIds = [
        "P01", "P02", "P03", "P04", "P05", "P06",
        "M01", "M02", "M03", "M04",
        "L01", "L02", "L03", "L04",
        "H01", "H02", "H03", "H04",
    ]

    private static let standardTitles: [String: String] = [
        "P01": "Target & Budget",
        "P02": "Finance",
        "P03": "Payment Readiness",
        "P04": "Needs Attention",
        "P05": "Activity",
        "P06": "GST Position",
        "M01": "My Manufacturing Business",
        "M02": "People",
        "M03": "Business Network",
        "M04": "Open Commitments",
        "L01": "Current Production",
        "L02": "Orders / Buyers",
        "L03": "Money Moving",
        "L04": "Production Operations",
        "H01": "Monthly History",
        "H02": "Money History",
        "H03": "People & Activity",
        "H04": "Patterns & Decisions",
        "ME01": "Monthly History",
        "ME02": "Money History",
        "ME03": "People & Activity",
        "ME04": "Patterns & Decisions",
    ]

    private static let mtoOverrides: [String: String] = [
        "L01": "Current Jobs",
        "L04": "Job Operations",
    ]

    static func gstEnabled(_ gstTracking: String?) -> Bool {
        (gstTracking ?? "").uppercased() == "YES"
    }

    static func visibleIds(_ gstTracking: String?) -> [String] {
        coreIds.filter { $0 != "P06" || gstEnabled(gstTracking) }
    }

    static func title(_ widgetId: String, subtype: String?) -> String {
        let id = canonicalId(widgetId)
        let base = standardTitles[id] ?? standardTitles[widgetId] ?? widgetId
        return ManufacturingCapture.isMto(subtype) ? (mtoOverrides[id] ?? base) : base
    }

    static func emptyMessage(_ widgetId: String, subtype: String?) -> String {
        let label = title(widgetId, subtype: subtype)
        return "No recorded rows for \(label). We won’t show zeros for data we don’t have."
    }

    static func canonicalId(_ code: String) -> String {
        switch code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "TARGET_BUDGET", "P01", "P1": return "P01"
        case "FINANCE", "P02", "P2": return "P02"
        case "PAYMENT_READINESS", "P03", "P3": return "P03"
        case "ATTENTION", "P04", "P4": return "P04"
        case "ACTIVITY", "P05", "P5": return "P05"
        case "GST", "P06", "P6": return "P06"
        case "M1", "M01": return "M01"
        case "M2", "M02": return "M02"
        case "M3", "M03", "NETWORK": return "M03"
        case "M4", "M04": return "M04"
        case "L1", "L01", "PRODUCTION": return "L01"
        case "L2", "L02", "ORDERS": return "L02"
        case "L3", "L03": return "L03"
        case "L4", "L04": return "L04"
        case "ME1", "ME01", "H01", "H1": return "H01"
        case "ME2", "ME02", "H02", "H2": return "H02"
        case "ME3", "ME03", "H03", "H3", "FULFILMENT": return "H03"
        case "ME4", "ME04", "H04", "H4": return "H04"
        default: return code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        }
    }

    static func isHiddenGst(_ widgetId: String, gstTracking: String?) -> Bool {
        canonicalId(widgetId) == "P06" && !gstEnabled(gstTracking)
    }
}
