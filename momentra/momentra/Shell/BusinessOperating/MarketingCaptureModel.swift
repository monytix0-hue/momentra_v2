import Foundation

/// MKT Client (CLIENT_CAMPAIGN) capture model — QA-01…QA-10 values, draft building,
/// money helpers and the draft-scoped idempotency save flow.
/// Lockstep with APK `MarketingClientForm.kt` / `ClientMarketingSaveFlow.kt`. Client only.
enum MarketingClientModes {
    static let activity = "ACTIVITY"
    static let progress = "PROGRESS"
    static let spend = "SPEND"
    static let payment = "PAYMENT"
    static let invoice = "INVOICE"
    static let collection = "COLLECTION"
    static let revision = "REVISION"
    static let approval = "APPROVAL"
    static let update = "UPDATE"
    static let result = "RESULT"

    static let all = [activity, progress, spend, payment, invoice, collection, revision, approval, update, result]

    /// Hub tile / pending code → client capture mode (nil = not a capture).
    static func forCode(_ code: String?) -> String? {
        switch (code ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "ACTIVITY", "TASK": return activity
        case "PROGRESS": return progress
        case "SPEND", "VENDOR_COST", "EXPENSE": return spend
        case "PAYMENT", "PAY", "SETTLE": return payment
        case "INVOICE", "SALE", "CLIENT_INVOICE": return invoice
        case "COLLECTION", "COLLECT": return collection
        case "REVISION", "BUDGET", "TARGET", "BUDGET_REVISION": return revision
        case "APPROVAL", "DECISION": return approval
        case "UPDATE", "ISSUE", "RISK", "NOTE": return update
        case "RESULT", "RESULTS": return result
        default: return nil
        }
    }

    /// Figma frame per QA sheet.
    static func figmaNode(_ mode: String) -> String {
        switch mode {
        case activity: return "5:30680"
        case progress: return "5:30760"
        case spend: return "5:30834"
        case payment: return "5:30911"
        case invoice: return "5:30982"
        case collection: return "5:31111"
        case revision: return "5:31186"
        case approval: return "5:31253"
        case update: return "5:31319"
        case result: return "5:31387"
        default: return ""
        }
    }
}

// MARK: - Money

enum MarketingMoney {
    private static let posix = Locale(identifier: "en_US_POSIX")

    /// `₹2,50,000` / ` 1,200.50 ` → `250000` / `1200.5`. Nil for blank / garbage.
    static func clean(_ raw: String?) -> String? {
        var t = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if t.hasPrefix("₹") { t.removeFirst() }
        t = t.replacingOccurrences(of: ",", with: "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !t.isEmpty,
              t.range(of: #"^-?\d+(\.\d+)?$"#, options: .regularExpression) != nil,
              let d = Decimal(string: t, locale: posix)
        else { return nil }
        return plain(d)
    }

    static func decimal(_ raw: String?) -> Decimal? {
        clean(raw).flatMap { Decimal(string: $0, locale: posix) }
    }

    static func plain(_ d: Decimal) -> String {
        NSDecimalNumber(decimal: d).stringValue
    }

    static func rounded(_ d: Decimal, scale: Int) -> Decimal {
        var input = d
        var out = Decimal()
        NSDecimalRound(&out, &input, scale, .plain)
        return out
    }

    /// `₹2,50,000` — Indian lakh/crore grouping, up to 2 decimals; negatives keep a `−` sign.
    static func formatInr(_ value: Decimal?) -> String {
        guard let value else { return "—" }
        let negative = value < 0
        let abs = negative ? -value : value
        let text = plain(rounded(abs, scale: 2))
        let parts = text.split(separator: ".", omittingEmptySubsequences: false)
        let intPart = String(parts[0])
        let frac = parts.count > 1 ? String(parts[1]) : ""
        var grouped = intPart
        if intPart.count > 3 {
            let last3 = String(intPart.suffix(3))
            var head = String(intPart.dropLast(3))
            var chunks: [String] = []
            while head.count > 2 {
                chunks.insert(String(head.suffix(2)), at: 0)
                head = String(head.dropLast(2))
            }
            if !head.isEmpty { chunks.insert(head, at: 0) }
            grouped = chunks.joined(separator: ",") + "," + last3
        }
        return "\(negative ? "−" : "")₹\(grouped)\(frac.isEmpty ? "" : ".\(frac)")"
    }

    static func formatInr(_ raw: String?) -> String { formatInr(decimal(raw)) }
}

// MARK: - Values

struct MarketingMetricRow: Equatable, Identifiable {
    var id = UUID()
    var metricCode: String = "LEADS"
    /// Blank = not measured (never 0).
    var value: String = ""
    var unit: String { MarketingClientQuickAddCopy.metricUnit(metricCode) }

    static func == (a: MarketingMetricRow, b: MarketingMetricRow) -> Bool {
        a.metricCode == b.metricCode && a.value == b.value
    }
}

struct MarketingInvoiceLine: Equatable, Identifiable {
    var id = UUID()
    var name: String
    var amount: String
    var quantity: String = "1"
    var masterId: String? = nil
    var sac: String? = nil
    var gstRate: String? = nil

    static func == (a: MarketingInvoiceLine, b: MarketingInvoiceLine) -> Bool {
        a.name == b.name && a.amount == b.amount && a.quantity == b.quantity && a.masterId == b.masterId
    }
}

struct MarketingChannelMove: Equatable, Identifiable {
    var id = UUID()
    var channelName: String
    var amount: String

    static func == (a: MarketingChannelMove, b: MarketingChannelMove) -> Bool {
        a.channelName == b.channelName && a.amount == b.amount
    }
}

struct MarketingClientFormValues: Equatable {
    var mode: String
    var title: String = ""
    var amount: String = ""
    var note: String = ""
    // QA-01 (v6 lifecycle)
    var lifecycleStage: String = MarketingTaxonomy.lifecycleStages[0]
    var activityScope: String = MarketingTaxonomy.activityScopes[0]
    var channelFamily: String = ""
    var suggestionName: String = ""
    /// Operational action (Creative/Publish/…) — independent of lifecycle stage.
    var activityType: String = MarketingTaxonomy.operationalActions[0]
    var milestone: String = ""
    var dueDate: String = ""
    var ownerName: String = ""
    var channel: String = ""
    var plannedStart: String = ""
    var dependsOn: String = ""
    var creativeVersion: String = ""
    // QA-02 / shared parent pick
    var parentEventId: String? = nil
    var parentLabel: String = ""
    var parentOpenAmount: String? = nil
    var parentInvoiceTotal: String? = nil
    var parentCounterparty: String? = nil
    var reportingMode: String = "INCREMENTAL"
    var activityStatus: String = "In progress"
    var percentComplete: String = ""
    var priorPercent: String? = nil
    var proofRequired: Bool = false
    var evidenceUrl: String = ""
    var occurredOn: String = ""
    // QA-03
    var spendStatus: String = "Unpaid"
    var paidAmount: String = ""
    var spendCategory: String = MarketingClientQuickAddCopy.spendCategories[0]
    var vendor: String = ""
    // QA-04 / QA-06
    var settleMode: String = "Partial"
    var method: String = MarketingClientQuickAddCopy.paymentMethods[0]
    var reference: String = ""
    var tdsAmount: String = ""
    // QA-05
    var client: String = ""
    var invoiceKind: String = MarketingClientQuickAddCopy.invoiceKinds[0]
    var invoiceLines: [MarketingInvoiceLine] = []
    var invoiceNumber: String = ""
    var invoiceDate: String = ""
    var taxMode: String = "EXCLUSIVE"
    var gstRate: String = "18"
    // QA-07
    var revisionKind: String = "BUDGET"
    var reason: String = ""
    var approver: String = ""
    var effectiveFrom: String = ""
    var currentValue: String? = nil
    var currentVersion: Int = 1
    var channelMoves: [MarketingChannelMove] = []
    // QA-08
    var decisionAction: String = "APPROVE"
    var requestedBy: String = ""
    var delegateTo: String = ""
    var decideBy: String = ""
    // QA-09
    var updateLabel: String = "Update"
    var severity: String = ""
    var assignee: String = ""
    // QA-10
    var metricRows: [MarketingMetricRow] = [MarketingMetricRow()]
    var resultSource: String = ""
    var periodStart: String = ""
    var periodEnd: String = ""
    var asOf: String = ""
    var attributionWindow: String = ""
    var attributionModel: String = ""
    // Date-conflict card (QA-04 / QA-06 / QA-07)
    var conflictingDate: String? = nil
    var conflictConfirmed: Bool = false
    var revisesEventId: String? = nil
    var expectedVersion: Int? = nil
}

// MARK: - Drafts

struct MarketingDraftLine: Equatable {
    var itemName: String
    var quantity: String?
    var unit: String?
    var unitPrice: String?
    var masterId: String?
    var taxMode: String?
    var gstRate: String?
}

/// One operating-event POST (mirrors `APIClient.recordOperatingEvent` parameters).
struct MarketingEventDraft {
    var eventType: String
    var title: String
    var amount: String? = nil
    var note: String? = nil
    var channelName: String? = nil
    var counterpartyName: String? = nil
    var paymentStatus: String? = nil
    var occurredAt: String? = nil
    var quantity: String? = nil
    var unit: String? = nil
    var parentEventId: String? = nil
    var dueAt: String? = nil
    var contract: OperatingContractInput? = nil
    var reportingMode: String? = nil
    var metricCode: String? = nil
    var budgetCategory: String? = nil
    var activityStatus: String? = nil
    var attributedSales: String? = nil
    var revisionKind: String? = nil
    var costBasis: String? = nil
    var creativeVersion: String? = nil
    var resultSource: String? = nil
    var paymentState: String? = nil
    var idempotencyKey: String
    var effectiveFrom: String? = nil
    var periodStart: String? = nil
    var periodEnd: String? = nil
    var lines: [MarketingDraftLine]? = nil
    var evidenceUrl: String? = nil
    var revisesEventId: String? = nil
    var expectedVersion: Int? = nil
}

enum MarketingClientSubmission {
    case record([MarketingEventDraft])
    case decide(eventId: String, decision: String, reason: String?, idempotencyKey: String)

    var drafts: [MarketingEventDraft] {
        if case let .record(d) = self { return d }
        return []
    }
}

enum MarketingClientDrafts {
    private static func blank(_ s: String?) -> String? { s?.nilIfBlankMkt }

    /// `yyyy-MM-dd` only (garbage → nil). The API client turns days into offset datetimes.
    static func day(_ raw: String?) -> String? {
        guard let t = raw?.trimmingCharacters(in: .whitespacesAndNewlines),
              t.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil
        else { return nil }
        return t
    }

    static func activityStatusCode(_ label: String) -> String {
        switch label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "not started", "open": return "OPEN"
        case "blocked": return "BLOCKED"
        case "done", "completed", "complete": return "COMPLETED"
        case "cancelled", "canceled": return "CANCELLED"
        default: return "IN_PROGRESS"
        }
    }

    static func updateTypeCode(_ label: String) -> String {
        let t = label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return MarketingClientQuickAddCopy.updateTypes.first { $0.label.lowercased() == t }?.code ?? "NOTE"
    }

    static func spendPaymentState(_ label: String) -> String? {
        switch label.lowercased() {
        case "paid": return "PAID"
        case "part paid": return "PART_PAID"
        case "unpaid": return "PAY_LATER"
        default: return nil
        }
    }

    static func invoiceGstSummary(taxable: Decimal, rate: Decimal, exclusive: Bool) -> (taxable: Decimal, gst: Decimal, total: Decimal) {
        guard rate > 0 else { return (taxable, 0, taxable) }
        if exclusive {
            let gst = MarketingMoney.rounded(taxable * rate / 100, scale: 2)
            return (taxable, gst, taxable + gst)
        }
        let divisor = 1 + rate / 100
        let base = MarketingMoney.rounded(taxable / divisor, scale: 2)
        return (base, taxable - base, taxable)
    }

    /// QA-02: incremental adds to the prior %, cumulative is the new total; clamped 0…100.
    static func progressAfter(mode: String, prior: String?, entered: String?) -> Decimal? {
        guard let e = MarketingMoney.decimal(entered) else { return nil }
        let p = MarketingMoney.decimal(prior) ?? 0
        let next = mode.uppercased() == "CUMULATIVE" ? e : p + e
        return min(max(next, 0), 100)
    }

    static func invoiceTotal(_ lines: [MarketingInvoiceLine]) -> Decimal? {
        guard !lines.isEmpty else { return nil }
        return lines.reduce(Decimal(0)) { acc, l in
            acc + (MarketingMoney.decimal(l.amount) ?? 0) * (MarketingMoney.decimal(l.quantity) ?? 1)
        }
    }

    /// QA-04 / QA-06 remaining after this settlement — open − (amount + TDS); nil without an open record.
    static func remainingAfter(open: String?, amount: String?, tds: String? = nil) -> Decimal? {
        guard let o = MarketingMoney.decimal(open) else { return nil }
        return o - (MarketingMoney.decimal(amount) ?? 0) - (MarketingMoney.decimal(tds) ?? 0)
    }

    /// QA-07 v1 → v2: (delta, percent rounded to 0.1) or nil when a side is missing.
    static func revisionDiff(current: String?, next: String?) -> (delta: Decimal, percent: Decimal?)? {
        guard let c = MarketingMoney.decimal(current), let n = MarketingMoney.decimal(next) else { return nil }
        let delta = n - c
        let pct: Decimal? = c == 0 ? nil : MarketingMoney.rounded(delta * 100 / c, scale: 1)
        return (delta, pct)
    }

    static func transferTotal(_ moves: [MarketingChannelMove]) -> Decimal {
        moves.compactMap { MarketingMoney.decimal($0.amount) }.filter { $0 > 0 }.reduce(0, +)
    }

    static func channelMovesNet(_ moves: [MarketingChannelMove]) -> Decimal {
        moves.compactMap { MarketingMoney.decimal($0.amount) }.reduce(0, +)
    }

    /// Row 0 keeps the group key; later rows get `<group>-r<i>` so a retry never duplicates a row.
    static func rowKey(_ group: String, _ index: Int) -> String {
        index == 0 ? group : "\(group)-r\(index)"
    }

    private static func joinNote(_ parts: [String?]) -> String? {
        let j = parts.compactMap { $0?.nilIfBlankMkt }.joined(separator: " · ")
        return j.isEmpty ? nil : j
    }

    /// Builds the save. [idempotencyKey] is the draft-scoped key reused on every retry.
    static func build(_ v: MarketingClientFormValues, idempotencyKey: String) -> MarketingClientSubmission {
        let note = blank(v.note)
        let base = MarketingEventDraft(
            eventType: v.mode,
            title: v.title.trimmingCharacters(in: .whitespacesAndNewlines),
            note: note,
            channelName: blank(v.channel),
            idempotencyKey: idempotencyKey,
            revisesEventId: v.revisesEventId,
            expectedVersion: v.expectedVersion
        )
        switch v.mode {
        case MarketingClientModes.activity:
            let scope = MarketingTaxonomy.scopeCode(v.activityScope)
            let channelName = scope == "CHANNEL" ? blank(v.channel) : nil
            var d = base
            d.title = blank(v.title) ?? blank(v.suggestionName) ?? "\(v.lifecycleStage) activity"
            d.channelName = channelName
            d.occurredAt = day(v.plannedStart)
            d.dueAt = day(v.dueDate)
            d.activityStatus = "OPEN"
            d.creativeVersion = blank(v.creativeVersion)
            d.parentEventId = v.parentEventId
            d.note = joinNote([
                v.parentEventId == nil ? blank(v.dependsOn).map { "Blocked by \($0)" } : nil,
                note,
            ])
            var c = OperatingContractInput()
            c.lifecycleStage = MarketingTaxonomy.stageCode(v.lifecycleStage)
            c.activityScope = scope
            c.channelFamily = scope == "CHANNEL" ? MarketingTaxonomy.familyCode(v.channelFamily) : nil
            c.activityType = v.activityType.uppercased()
            c.milestone = blank(v.milestone)
            c.ownerName = blank(v.ownerName)
            c.assigneeName = blank(v.ownerName)
            c.proofRequired = v.proofRequired ? true : nil
            d.contract = c
            return .record([d])

        case MarketingClientModes.progress:
            let pct = MarketingMoney.clean(v.percentComplete)
            let after = progressAfter(mode: v.reportingMode, prior: v.priorPercent, entered: v.percentComplete)
            var d = base
            d.title = blank(v.parentLabel) ?? blank(v.title) ?? "Progress update"
            d.parentEventId = v.parentEventId
            d.reportingMode = v.reportingMode.uppercased()
            d.activityStatus = activityStatusCode(v.activityStatus)
            d.quantity = pct
            d.unit = pct == nil ? nil : "%"
            d.occurredAt = day(v.occurredOn)
            d.evidenceUrl = blank(v.evidenceUrl)
            var c = OperatingContractInput()
            c.percentComplete = after.map { NSDecimalNumber(decimal: $0).doubleValue }
            c.proofRequired = v.proofRequired ? true : nil
            d.contract = c
            return .record([d])

        case MarketingClientModes.spend:
            let payState = spendPaymentState(v.spendStatus)
            let received: String? = {
                switch payState {
                case "PAID": return MarketingMoney.clean(v.amount)
                case "PART_PAID": return MarketingMoney.clean(v.paidAmount)
                default: return "0"
                }
            }()
            var d = base
            d.title = blank(v.title) ?? blank(v.parentLabel) ?? "\(v.spendCategory) spend"
            d.amount = MarketingMoney.clean(v.amount)
            d.counterpartyName = blank(v.vendor)
            d.budgetCategory = blank(v.spendCategory)?.uppercased().replacingOccurrences(of: " ", with: "_")
            d.paymentState = payState
            d.parentEventId = v.parentEventId
            d.occurredAt = day(v.occurredOn)
            d.dueAt = payState == "PAID" ? nil : day(v.dueDate)
            var c = OperatingContractInput()
            c.receivedAmount = received
            d.contract = c
            return .record([d])

        case MarketingClientModes.payment, MarketingClientModes.collection:
            let isPayment = v.mode == MarketingClientModes.payment
            var d = base
            d.title = blank(v.parentLabel) ?? (isPayment ? "Payment" : "Collection")
            d.amount = MarketingMoney.clean(v.amount)
            d.parentEventId = v.parentEventId
            // Server uses the party already on the settled record; never guess it client-side.
            d.counterpartyName = blank(v.parentCounterparty)
            d.paymentStatus = isPayment ? "PAID" : "COLLECTED"
            d.occurredAt = day(v.occurredOn)
            d.note = joinNote([blank(v.method), blank(v.reference).map { "Ref \($0)" }, note])
            if !isPayment, let tds = MarketingMoney.clean(v.tdsAmount) {
                var c = OperatingContractInput()
                c.tdsAmount = tds
                d.contract = c
            }
            return .record([d])

        case MarketingClientModes.invoice:
            let total = invoiceTotal(v.invoiceLines).flatMap { $0 > 0 ? $0 : nil }
            var d = base
            let fallbackTitle = "\(v.invoiceKind) invoice · \(v.client.trimmingCharacters(in: .whitespaces))"
                .trimmingCharacters(in: CharacterSet(charactersIn: "· "))
            d.title = blank(v.title) ?? fallbackTitle
            d.amount = MarketingMoney.clean(v.amount) ?? total.map(MarketingMoney.plain)
            d.counterpartyName = blank(v.client)
            d.paymentStatus = "PENDING"
            d.occurredAt = day(v.invoiceDate)
            d.dueAt = day(v.dueDate)
            d.costBasis = v.invoiceKind.lowercased() == "pass-through" ? "REIMBURSABLE" : nil
            if !v.invoiceLines.isEmpty {
                d.lines = v.invoiceLines.map { l in
                    MarketingDraftLine(
                        itemName: l.name,
                        quantity: MarketingMoney.clean(l.quantity) ?? "1",
                        unit: "service",
                        unitPrice: MarketingMoney.clean(l.amount),
                        masterId: l.masterId,
                        taxMode: l.gstRate == nil ? nil : v.taxMode,
                        gstRate: MarketingMoney.clean(l.gstRate)
                    )
                }
            }
            var c = OperatingContractInput()
            c.invoiceNumber = blank(v.invoiceNumber)
            c.invoiceDate = day(v.invoiceDate)
            c.taxMode = blank(v.taxMode)?.uppercased()
            c.gstRate = MarketingMoney.clean(v.gstRate)
            c.taxJurisdiction = "INTRA"
            d.contract = c
            return .record([d])

        case MarketingClientModes.revision:
            let kind = v.revisionKind.uppercased()
            let moves = v.channelMoves.filter { !$0.channelName.trimmingCharacters(in: .whitespaces).isEmpty && MarketingMoney.clean($0.amount) != nil }
            let allocation = kind == "CHANNEL_ALLOCATION"
            var d = base
            let label = MarketingClientQuickAddCopy.revisionKinds.first { $0.code == kind }?.label ?? "Budget"
            d.title = blank(v.title) ?? "\(label) v\(v.currentVersion + 1)"
            d.eventType = MarketingClientModes.revision
            if allocation {
                let t = transferTotal(moves)
                d.amount = t > 0 ? MarketingMoney.plain(t) : nil
            } else {
                d.amount = MarketingMoney.clean(v.amount)
            }
            d.revisionKind = kind
            d.effectiveFrom = day(v.effectiveFrom)
            d.note = joinNote([blank(v.reason), blank(v.approver).map { "Approver \($0)" }, note])
            if allocation {
                var c = OperatingContractInput()
                c.channelMoves = moves.map {
                    OperatingChannelMoveInput(channelName: $0.channelName.trimmingCharacters(in: .whitespaces), amount: MarketingMoney.clean($0.amount)!)
                }
                d.contract = c
            }
            return .record([d])

        case MarketingClientModes.approval:
            let action = v.decisionAction.uppercased()
            let decision: String? = {
                switch action {
                case "APPROVE": return "APPROVED"
                case "REJECT": return "REJECTED"
                case "CHANGES": return "CHANGES_REQUESTED"
                default: return nil
                }
            }()
            let target = blank(v.parentEventId)
            if let decision, let target {
                return .decide(eventId: target, decision: decision, reason: blank(v.reason), idempotencyKey: idempotencyKey)
            }
            var d = base
            d.title = blank(v.parentLabel) ?? blank(v.title) ?? "Approval request"
            d.parentEventId = target
            d.dueAt = day(v.decideBy)
            d.note = blank(v.reason) ?? note
            var c = OperatingContractInput()
            c.decisionAction = action
            c.delegateTo = blank(v.delegateTo)
            c.decideBy = blank(v.decideBy)
            c.assigneeName = blank(v.requestedBy)
            d.contract = c
            return .record([d])

        case MarketingClientModes.update:
            let type = updateTypeCode(v.updateLabel)
            let needsSeverity = type == "ISSUE" || type == "RISK"
            var d = base
            d.title = blank(v.title) ?? v.updateLabel
            d.parentEventId = v.parentEventId
            d.dueAt = day(v.dueDate)
            var c = OperatingContractInput()
            c.updateType = type
            c.severity = needsSeverity ? blank(v.severity)?.uppercased() : nil
            c.assigneeName = blank(v.assignee)
            d.contract = c
            return .record([d])

        case MarketingClientModes.result:
            // One RESULT per measured row, all under the same draft-scoped key group.
            let rows = v.metricRows.filter { MarketingMoney.clean($0.value) != nil }
            let drafts = rows.enumerated().map { i, row -> MarketingEventDraft in
                let value = MarketingMoney.clean(row.value)!
                let code = row.metricCode.uppercased()
                let attributed = MarketingClientQuickAddCopy.needsAttribution(code)
                var d = base
                d.title = blank(v.title) ?? MarketingClientQuickAddCopy.metricLabel(code)
                d.parentEventId = v.parentEventId
                d.metricCode = code
                d.quantity = value
                d.unit = row.unit
                d.attributedSales = code == "ATTRIBUTED_SALES" ? value : nil
                d.reportingMode = v.reportingMode.uppercased()
                d.resultSource = blank(v.resultSource)
                d.periodStart = day(v.periodStart)
                d.periodEnd = day(v.periodEnd)
                d.occurredAt = day(v.asOf)
                d.idempotencyKey = rowKey(idempotencyKey, i)
                var c = OperatingContractInput()
                c.asOf = day(v.asOf)
                c.attributionWindow = attributed ? blank(v.attributionWindow) : nil
                c.attributionModel = attributed ? blank(v.attributionModel) : nil
                c.metricRows = [OperatingMetricRowInput(metricCode: code, value: value, unit: row.unit)]
                d.contract = c
                return d
            }
            return .record(drafts)

        default:
            var d = base
            d.amount = MarketingMoney.clean(v.amount)
            return .record([d])
        }
    }

    // MARK: Utilities (Hold `5:32661` · Transfer `5:32839`)

    /// Campaign hold / resume → UPDATE{updateType HOLD, holdStatus HELD|RELEASED}.
    static func hold(resume: Bool, reason: String, heldBy: String?, linkedActivityId: String?, slip: String?, idempotencyKey: String) -> MarketingEventDraft {
        let slipBit = slip.map { " · \($0)" } ?? ""
        var c = OperatingContractInput()
        c.updateType = "HOLD"
        c.holdStatus = resume ? "RELEASED" : "HELD"
        c.holdReason = reason.nilIfBlankMkt
        c.assigneeName = heldBy?.nilIfBlankMkt
        return MarketingEventDraft(
            eventType: "UPDATE",
            title: resume ? "Campaign resumed\(slipBit)" : "Campaign hold\(slipBit)",
            note: reason.nilIfBlankMkt,
            parentEventId: linkedActivityId,
            contract: c,
            idempotencyKey: idempotencyKey
        )
    }

    /// Budget transfer → REVISION{CHANNEL_ALLOCATION} with signed moves (− from, + to). Zero spend.
    static func transfer(from: String, to: String, amount: String, note: String?, slip: String?, idempotencyKey: String) -> MarketingEventDraft {
        let a = MarketingMoney.clean(amount) ?? "0"
        let f = from.trimmingCharacters(in: .whitespaces)
        let t = to.trimmingCharacters(in: .whitespaces)
        var c = OperatingContractInput()
        c.transferFromName = f
        c.transferToName = t
        c.channelMoves = [OperatingChannelMoveInput(channelName: f, amount: "-\(a)"), OperatingChannelMoveInput(channelName: t, amount: a)]
        return MarketingEventDraft(
            eventType: "REVISION",
            title: "Budget transfer\(slip.map { " · \($0)" } ?? "") · \(f) → \(t)",
            amount: a,
            note: note?.nilIfBlankMkt,
            channelName: t.nilIfBlankMkt,
            contract: c,
            revisionKind: "CHANNEL_ALLOCATION",
            idempotencyKey: idempotencyKey
        )
    }
}

// MARK: - Save flow

enum MarketingSaveError: LocalizedError, Equatable {
    case nothingToSave
    var errorDescription: String? { "Nothing to save yet." }
}

/// One draft-scoped idempotency key per open sheet, reused on every retry and rotated only
/// after a confirmed save or a discard. Multi-row results post sequentially; a retry after a
/// partial failure re-sends posted rows with their original keys (server replays), so nothing
/// is ever posted twice.
final class ClientMarketingSaveFlow {
    private var keys: [String: String] = [:]
    private let newKey: () -> String

    init(newKey: @escaping () -> String = { UUID().uuidString }) {
        self.newKey = newKey
    }

    static func scope(mode: String, momentId: String?) -> String {
        "\(momentId ?? ""):\(mode.uppercased())"
    }

    func keyFor(_ scope: String) -> String {
        if let k = keys[scope] { return k }
        let k = newKey()
        keys[scope] = k
        return k
    }

    func onSaved(_ scope: String) { keys.removeValue(forKey: scope) }
    func discard(_ scope: String) { keys.removeValue(forKey: scope) }

    /// Throws the first rejected row — the caller keeps the sheet open and never shows Saved.
    func submit(
        _ submission: MarketingClientSubmission,
        record: (MarketingEventDraft) async throws -> Void,
        decide: (_ eventId: String, _ decision: String, _ reason: String?, _ key: String) async throws -> Void
    ) async throws {
        switch submission {
        case let .decide(eventId, decision, reason, key):
            try await decide(eventId, decision, reason, key)
        case let .record(drafts):
            guard !drafts.isEmpty else { throw MarketingSaveError.nothingToSave }
            for d in drafts { try await record(d) }
        }
    }
}

/// Posts one MKT Client draft through the shared operating write.
func recordMarketingClientDraft(momentId: String, draft d: MarketingEventDraft) async throws {
    _ = try await APIClient.shared.recordOperatingEvent(
        momentId: momentId,
        eventType: d.eventType,
        title: d.title,
        amount: d.amount,
        note: d.note,
        channelName: d.channelName,
        counterpartyName: d.counterpartyName,
        paymentStatus: d.paymentStatus,
        paymentState: d.paymentState,
        occurredAt: d.occurredAt,
        parentEventId: d.parentEventId,
        quantity: d.quantity,
        unit: d.unit,
        revisesEventId: d.revisesEventId,
        dueAt: d.dueAt,
        contract: d.contract,
        lineItems: d.lines?.map { ($0.itemName, $0.quantity, $0.unit, $0.unitPrice, $0.masterId, $0.taxMode, $0.gstRate) },
        reportingMode: d.reportingMode,
        metricCode: d.metricCode,
        budgetCategory: d.budgetCategory,
        activityStatus: d.activityStatus,
        attributedSales: d.attributedSales,
        revisionKind: d.revisionKind,
        costBasis: d.costBasis,
        creativeVersion: d.creativeVersion,
        resultSource: d.resultSource,
        idempotencyKey: d.idempotencyKey,
        effectiveFrom: d.effectiveFrom,
        periodStart: d.periodStart,
        periodEnd: d.periodEnd,
        evidenceUrl: d.evidenceUrl,
        expectedVersion: d.expectedVersion
    )
}
