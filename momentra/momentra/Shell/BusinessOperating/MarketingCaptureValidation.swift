import Foundation

/// MKT Client (CLIENT_CAMPAIGN) capture validation — client-side required/format checks, backend
/// `details.fieldErrors` → inline red rows, and the date-conflict cards. Lockstep with APK
/// `MarketingClientValidation.kt`. Failed saves never show Saved.
enum MarketingCaptureValidation {
    struct DateConflict: Equatable {
        let title: String
        let body: String
    }

    /// How a failed save presents: which overlay, which red rows, and the raw message.
    struct Failure: Equatable {
        let state: OperatingQaState
        let fieldErrors: [String: String]
        let message: String?
    }

    /// Mirror of the server `MARKETING_FIELD_FOR_MESSAGE` table for responses without `fieldErrors`.
    private static let fieldForMessageTable: [(pattern: String, field: String)] = [
        (#"^Add proof before marking this done\."#, "evidenceUrl"),
        (#"^Choose a severity"#, "severity"),
        (#"^Add a reason for (this decision|the hold)\."#, "reason"),
        (#"^Choose who decides instead\."#, "delegateTo"),
        (#"^Choose the channels for this allocation\."#, "channel"),
        (#"^A channel transfer must net to zero\."#, "channelMoves"),
        (#"^Invoice date must be on or before the due date\."#, "invoiceDate"),
        (#"^That invoice number is already used"#, "invoiceNumber"),
        (#"^Invoice amount is required\."#, "amount"),
        (#"^Invoice the campaign client\."#, "counterparty"),
        (#"^Revision amount is required\."#, "amount"),
        (#"^Choose what this revision changes\."#, "revisionKind"),
        (#"^That is more than the amount still open\."#, "amount"),
        (#"^TDS "#, "tdsAmount"),
        (#"^(Metric unit must be|Each metric)"#, "metricRows"),
        (#"^Percent complete"#, "percentComplete"),
        (#"^Progress needs a status"#, "activityStatus"),
        (#"^Progress belongs to an open activity\."#, "parentEventId"),
        (#"^Choose the open record this settles\."#, "parentEventId"),
        (#"^Choose an open spend or invoice on this campaign\."#, "parentEventId"),
        (#"^Use the party already on that record\."#, "counterparty"),
        (#"^This campaign is (on hold|already on hold|not on hold)"#, "holdStatus"),
        (#"^Activity is on hold — no spend while held"#, "holdStatus"),
    ]

    static func fieldForMessage(_ message: String?) -> String? {
        let m = (message ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !m.isEmpty else { return nil }
        return fieldForMessageTable.first { m.range(of: $0.pattern, options: .regularExpression) != nil }?.field
    }

    /// Maps a failed write to overlay + inline errors. [serverFieldErrors] is
    /// `OperatingFieldErrorsRegistry.take(key:)` for the key that was sent.
    static func failure(_ error: Error?, serverFieldErrors: [String: String] = [:]) -> Failure {
        let message = error.map { ($0 as? LocalizedError)?.errorDescription ?? $0.localizedDescription }
        var serverFieldErrors = serverFieldErrors
        let reason = serverFieldErrors.removeValue(forKey: OperatingFieldErrorsRegistry.reasonKey)
        // v5.1 AT-11: a client-only action on Own is a 403 CLIENT_ONLY — inline Validation
        // (card + banner / field rows), not a role / permission problem.
        if case .forbidden? = error as? APIErrorKind,
           (reason ?? "").uppercased() == MarketingVariantRules.clientOnlyReason {
            let raw = (message ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let text = (raw.isEmpty || raw == "FORBIDDEN" || raw == "GOVERNANCE_DENIED") ? MarketingVariantRules.ownClientOnlyMessage : raw
            return Failure(state: .validation, fieldErrors: serverFieldErrors.isEmpty ? ["server": text] : serverFieldErrors, message: text)
        }
        if let kind = error as? APIErrorKind {
            switch kind {
            case .forbidden, .unauthenticated:
                return Failure(state: .permission, fieldErrors: [:], message: message)
            default:
                break
            }
        }
        var fields = serverFieldErrors
        if fields.isEmpty, let f = fieldForMessage(message) {
            fields = [f: message ?? ""]
        }
        return Failure(state: OperatingQaStates.stateForFailure(message), fieldErrors: fields, message: message)
    }

    private static func dec(_ raw: String?) -> Decimal? { MarketingMoney.decimal(raw) }
    private static func positive(_ raw: String?) -> Bool { (dec(raw) ?? 0) > 0 }
    private static func blank(_ raw: String?) -> Bool { (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }

    /// Client-side required / format checks. Empty map = OK to post.
    static func validate(_ v: MarketingClientFormValues, variant: MarketingVariant = .client) -> [String: String] {
        var e: [String: String] = [:]
        if variant.isOwn && MarketingVariantRules.isClientOnly(v.mode) {
            return ["server": MarketingVariantRules.ownClientOnlyMessage]
        }
        switch v.mode {
        case MarketingClientModes.activity:
            if blank(v.lifecycleStage) { e["lifecycleStage"] = "Choose a lifecycle stage." }
            if blank(v.activityScope) { e["activityScope"] = "Choose campaign or channel scope." }
            if MarketingTaxonomy.scopeCode(v.activityScope) == "CHANNEL" {
                if blank(v.channelFamily) { e["channelFamily"] = "Choose a channel family." }
                if blank(v.channel) { e["channel"] = "Pick a configured channel for channel-scoped work." }
            }
            if blank(v.activityType) { e["activityType"] = "Choose an operational action." }
            if blank(v.dueDate) { e["dueDate"] = "Due date is required." }
        case MarketingClientModes.progress:
            if blank(v.parentEventId) { e["parentEventId"] = "Progress belongs to an open activity." }
            if !blank(v.percentComplete) {
                let pct = dec(v.percentComplete)
                if pct == nil || pct! < 0 || pct! > 100 {
                    e["percentComplete"] = "Percent complete must be between 0 and 100."
                }
            }
            let done = MarketingClientDrafts.activityStatusCode(v.activityStatus) == "COMPLETED"
            if done && v.proofRequired && blank(v.evidenceUrl) {
                e["evidenceUrl"] = "Add proof before marking this done."
            }
            if blank(v.occurredOn) { e["occurredOn"] = "Updated on is required." }
        case MarketingClientModes.spend:
            if MarketingVariantRules.spendNeedsActivity(variant) && blank(v.parentEventId) {
                e["parentEventId"] = "Choose the activity this spend belongs to."
            }
            if !positive(v.amount) { e["amount"] = "Spend amount must be more than 0." }
            if blank(v.spendCategory) { e["budgetCategory"] = "Choose a spend category." }
            if MarketingVariantRules.spendNeedsVendor(variant, category: v.spendCategory) && blank(v.vendor) {
                e["counterparty"] = "Choose a saved vendor."
            }
            if blank(v.occurredOn) { e["occurredOn"] = "Spend date is required." }
            if v.spendStatus == "Part paid" {
                let total = dec(v.amount)
                let paid = dec(v.paidAmount)
                if paid == nil || total == nil || paid! <= 0 || paid! >= total! {
                    e["receivedAmount"] = "Part paid must be more than zero and less than the total."
                }
            }
            if v.spendStatus == "Unpaid" && blank(v.dueDate) { e["dueDate"] = "Pay by is required when unpaid." }
        case MarketingClientModes.payment, MarketingClientModes.collection:
            let isPayment = v.mode == MarketingClientModes.payment
            if blank(v.parentEventId) { e["parentEventId"] = "Choose the open record this settles." }
            if !positive(v.amount) {
                e["amount"] = isPayment ? "Payment amount must be more than 0." : "Collected amount must be more than 0."
            }
            if !blank(v.tdsAmount) {
                let tds = dec(v.tdsAmount)
                if tds == nil || tds! < 0 { e["tdsAmount"] = "TDS cannot be negative." }
            }
            if let remaining = MarketingClientDrafts.remainingAfter(open: v.parentOpenAmount, amount: v.amount, tds: v.tdsAmount),
               remaining < 0, e["amount"] == nil {
                e["amount"] = "That is more than the amount still open."
            }
            if blank(v.occurredOn) { e["occurredOn"] = isPayment ? "Paid on is required." : "Received on is required." }
        case MarketingClientModes.invoice:
            if blank(v.client) { e["counterparty"] = "Choose a saved client." }
            let total = MarketingClientDrafts.invoiceTotal(v.invoiceLines)
            if !positive(v.amount) && (total == nil || total! <= 0) { e["amount"] = "Invoice amount is required." }
            if blank(v.invoiceDate) { e["invoiceDate"] = "Invoice date is required." }
            if blank(v.dueDate) { e["dueDate"] = "Due date is required." }
            if !blank(v.invoiceDate), !blank(v.dueDate), v.invoiceDate > v.dueDate {
                e["invoiceDate"] = "Invoice date must be on or before the due date."
            }
        case MarketingClientModes.revision:
            let kind = v.revisionKind.uppercased()
            if blank(kind) { e["revisionKind"] = "Choose what this revision changes." }
            if kind == "CHANNEL_ALLOCATION" {
                let moves = v.channelMoves.filter { !blank($0.channelName) && dec($0.amount) != nil }
                if moves.count < 2 {
                    e["channel"] = "Choose the channels for this allocation."
                } else if MarketingClientDrafts.channelMovesNet(moves) != 0 {
                    e["channelMoves"] = "A channel transfer must net to zero."
                }
            } else if !positive(v.amount) {
                e["amount"] = "Revision amount is required."
            }
            if blank(v.reason) { e["reason"] = "Choose a reason for this revision." }
            if blank(v.effectiveFrom) { e["effectiveFrom"] = "Effective from is required." }
        case MarketingClientModes.approval:
            let action = v.decisionAction.uppercased()
            if blank(v.parentEventId) && action != "REQUEST" { e["parentEventId"] = "Choose the item to decide." }
            if (action == "REJECT" || action == "CHANGES") && blank(v.reason) { e["reason"] = "Add a reason for this decision." }
            if action == "DELEGATE" && blank(v.delegateTo) { e["delegateTo"] = "Choose who decides instead." }
        case MarketingClientModes.update:
            if blank(v.title) { e["title"] = "Write the update." }
            let type = MarketingClientDrafts.updateTypeCode(v.updateLabel)
            if (type == "ISSUE" || type == "RISK") && blank(v.severity) {
                e["severity"] = "Choose a severity for this issue or risk."
            }
        case MarketingClientModes.result:
            let measured = v.metricRows.filter { !blank($0.value) }
            if measured.isEmpty {
                e["metricRows"] = "Each metric row needs a metric and a value. Blank = not measured (≠ 0)."
            } else if measured.contains(where: { dec($0.value) == nil || dec($0.value)! < 0 }) {
                e["metricRows"] = "Each metric row needs a metric and a value."
            } else if Set(measured.map { $0.metricCode.uppercased() }).count != measured.count {
                e["metricRows"] = "Each metric appears once per result."
            }
            if blank(v.channel) { e["channel"] = "Choose a channel." }
            if blank(v.periodStart) || blank(v.periodEnd) {
                e["period"] = "Choose the result period."
            } else if v.periodStart > v.periodEnd {
                e["period"] = "Period start must be on or before the end."
            }
            if blank(v.asOf) { e["asOf"] = "As-of date is required." }
            if measured.contains(where: { MarketingClientQuickAddCopy.needsAttribution($0.metricCode) }) && blank(v.attributionModel) {
                e["attributionModel"] = "Select attribution model for sales / ROAS."
            }
        default:
            break
        }
        if let c = dateConflict(v) { e["dateConflict"] = c.body }
        return e
    }

    /// The date a mode's conflict card compares against `conflictingDate`.
    static func chosenDate(_ v: MarketingClientFormValues) -> String? {
        let raw: String?
        switch v.mode {
        case MarketingClientModes.payment, MarketingClientModes.collection: raw = v.occurredOn
        case MarketingClientModes.revision: raw = v.effectiveFrom
        default: raw = nil
        }
        guard let raw, !blank(raw) else { return nil }
        return raw
    }

    static func dateConflict(_ v: MarketingClientFormValues, format: (String) -> String = { $0 }) -> DateConflict? {
        if v.conflictConfirmed { return nil }
        guard let chosen = chosenDate(v), let other = v.conflictingDate, !blank(other), other != chosen else { return nil }
        return DateConflict(
            title: MarketingClientQuickAddCopy.dateConflictTitle(v.mode),
            body: MarketingClientQuickAddCopy.dateConflictBody(
                v.mode,
                chosen: format(chosen),
                other: format(other),
                version: v.mode == MarketingClientModes.revision ? v.currentVersion + 1 : nil
            )
        )
    }

    /// UI row a server field key paints red (vendor vs client share `counterparty`).
    static func rowFor(mode: String, key: String) -> String {
        switch key {
        case "counterparty": return mode == MarketingClientModes.spend ? "vendor" : "client"
        case "channelMoves", "channel": return mode == MarketingClientModes.revision ? "channelMoves" : "channel"
        case "budgetCategory": return "spendCategory"
        case "receivedAmount": return "receivedAmount"
        case "holdStatus": return "reason"
        default: return key
        }
    }

    /// Merges client errors and server errors into UI-row keyed errors.
    static func inlineErrors(mode: String, client: [String: String], server: [String: String]) -> [String: String] {
        var out: [String: String] = [:]
        for (k, v) in client { out[rowFor(mode: mode, key: k)] = v }
        for (k, v) in server { out[rowFor(mode: mode, key: k)] = v }
        return out
    }
}
