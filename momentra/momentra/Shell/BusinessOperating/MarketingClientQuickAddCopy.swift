import Foundation

/// Mirrored Figma MKT-QA-01…10 copy catalog (SoT with Android `MarketingClientQuickAddCopy.kt`).
enum MarketingClientQuickAddCopy {
    static let moreDetailsLabel = "More details"
    static let moreDetailsHint = "Notes · Attachment · Tags"
    static let stickyMeta = "Draft preserved if you close or open a picker"
    static let clientOnlyChip = "Client only"
    static let clientOnlyGate = "Client only · Hidden & server-rejected in Own Business mode"

    static func catalogMode(eventType: String, mode: String) -> String {
        let et = eventType.uppercased()
        let m = mode.uppercased()
        if et == "ACTIVITY" || m == "ACTIVITY" { return "ACTIVITY" }
        if et == "PROGRESS" { return "PROGRESS" }
        if et == "INVOICE" || (m == "SALE" && et == "INVOICE") { return "INVOICE" }
        if et == "REVISION" || m == "BUDGET" || m == "TARGET" || m == "REVISION" { return "BUDGET" }
        if et == "APPROVAL" || m == "APPROVAL" { return "APPROVAL" }
        if et == "UPDATE" || m == "UPDATE" || et == "ISSUE" || m == "ISSUE" { return "UPDATE" }
        if et == "RESULT" { return "RESULT" }
        if et == "SPEND" || m == "SPEND" { return "SPEND" }
        if et == "PAYMENT" || m == "PAYMENT" { return "PAYMENT" }
        if et == "COLLECTION" || m == "COLLECTION" { return "COLLECTION" }
        if m == "HOLD" || et == "HOLD" { return "HOLD" }
        if m == "TRANSFER" || et == "TRANSFER" { return "TRANSFER" }
        if m == "REPRINT" || et == "REPRINT" { return "REPRINT" }
        return m.isEmpty ? et : m
    }

    static func title(_ mode: String) -> String {
        switch mode.uppercased() {
        case "ACTIVITY": return "Add Activity"
        case "PROGRESS": return "Update Progress"
        case "SPEND": return "Record Spend"
        case "PAYMENT": return "Record Payment"
        case "INVOICE": return "Record Invoice"
        case "COLLECTION": return "Record Collection"
        case "BUDGET", "TARGET", "REVISION": return "Budget / Target Revision"
        case "APPROVAL": return "Approval / Decision"
        case "UPDATE", "ISSUE": return "Team Update / Issue"
        case "RESULT": return "Campaign Result"
        case "HOLD": return "Campaign hold"
        case "TRANSFER": return "Budget transfer"
        case "REPRINT": return "Reprint invoice"
        default: return "Quick Add"
        }
    }

    static func hubTileLabel(_ code: String) -> String {
        switch code.uppercased() {
        case "ACTIVITY": return "Activity"
        case "PROGRESS": return "Progress"
        case "SPEND": return "Spend"
        case "PAYMENT": return "Payment"
        case "INVOICE": return "Invoice"
        case "COLLECTION": return "Collection"
        case "REVISION": return "Revision"
        case "APPROVAL": return "Approval"
        case "UPDATE": return "Update"
        case "RESULT": return "Result"
        default: return title(code)
        }
    }

    static func why(_ mode: String) -> String {
        switch mode.uppercased() {
        case "ACTIVITY":
            return "An activity is a plan item — it carries no money. Spend and results are recorded against it later."
        case "PROGRESS":
            return "Incremental vs cumulative is explicit so updates are never double-counted."
        case "SPEND":
            return "Spend ≠ payment. Recording spend creates a payable; cash leaves only when you record a Payment."
        case "PAYMENT":
            return "A payment only settles an open payable — it never creates new spend or changes budget use."
        case "INVOICE":
            return "Invoice ≠ collection. Raising an invoice never implies cash received."
        case "COLLECTION":
            return "Collection reduces AR on an existing invoice — it never creates duplicate revenue."
        case "BUDGET", "TARGET", "REVISION":
            return "Revisions are versioned and effective-dated. Past achievement keeps its original denominator."
        case "APPROVAL":
            return "Approval ≠ disbursement — paying is a separate Payment. You cannot approve your own controlled action."
        case "UPDATE", "ISSUE":
            return "Issues and risks raise alerts on Pulse; plain updates do not."
        case "RESULT":
            return "Empty ≠ zero: leave blank when not measured. ROAS is not profit; attributed sales ≠ booked revenue."
        default:
            return "One capture posts one event. Nothing here rewrites an approved record."
        }
    }

    static func cta(_ mode: String) -> String {
        switch mode.uppercased() {
        case "ACTIVITY": return "Save activity"
        case "PROGRESS": return "Save progress"
        case "SPEND": return "Save spend"
        case "PAYMENT": return "Save payment"
        case "INVOICE": return "Save invoice"
        case "COLLECTION": return "Save collection"
        case "BUDGET", "TARGET", "REVISION": return "Save revision"
        case "APPROVAL": return "Save decision"
        case "UPDATE", "ISSUE": return "Post update"
        case "RESULT": return "Save result"
        default: return "Save"
        }
    }
}

// MARK: - QA-01…QA-10 field specs (Figma `5:30680`…`5:31387`) — lockstep APK `MarketingClientQuickAddCopy.kt`

extension MarketingClientQuickAddCopy {
    /// Sheet context line under the title (`Brand · Client Campaign · …`).
    static func context(_ mode: String, brand: String?, period: String? = nil) -> String {
        let trimmed = (brand ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let prefix = trimmed.isEmpty ? "Campaign" : trimmed
        let suffix = contextSuffix(mode)
        let periodBit = (period ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        switch (suffix, periodBit.isEmpty) {
        case let (s?, false): return "\(prefix) · Client Campaign · \(periodBit) · \(s)"
        case let (s?, true): return "\(prefix) · Client Campaign · \(s)"
        case (nil, false): return "\(prefix) · Client Campaign · \(periodBit)"
        default: return "\(prefix) · Client Campaign"
        }
    }

    static func contextSuffix(_ mode: String) -> String? {
        switch mode.uppercased() {
        case "ACTIVITY": return "Plan item · no money"
        case "PROGRESS": return "Pick an open activity"
        case "SPEND": return "Spend ≠ payment · creates payable"
        case "PAYMENT": return "Settle open payable · AP"
        case "INVOICE": return "Client Campaign · raises AR"
        case "COLLECTION": return "Against open invoice · AR"
        case "BUDGET", "TARGET", "REVISION": return "Versioned plan · effective-dated"
        case "APPROVAL": return "Decision only · no disbursement"
        case "UPDATE", "ISSUE": return "Visible to team"
        case "RESULT": return "Record a measured outcome"
        case "HOLD": return "Pause campaign · no spend / billing / GST"
        case "TRANSFER": return "Move planned budget between channels"
        case "REPRINT": return "Same invoice no. · no new sale / AR"
        default: return nil
        }
    }

    /// Legacy chip labels — prefer `MarketingTaxonomy.lifecycleStages` for QA-01.
    static let activityTypes = MarketingTaxonomy.lifecycleStages
    static let activityScopes = MarketingTaxonomy.activityScopes
    static let channelFamilies = MarketingTaxonomy.channelFamilies
    static let operationalActions = MarketingTaxonomy.operationalActions
    static let activityDetailsHeader = "Activity details"
    static let activityOwnershipHeader = "Ownership & timing"
    static let activityStageHeader = "Lifecycle stage"
    static let activityScopeHeader = "Scope"
    static let activityFamilyHeader = "Channel family"

    static let progressModes = ["Incremental", "Cumulative"]
    static let progressStatuses = ["Not started", "In progress", "Blocked", "Done"]
    static let progressProofHint = "Attach evidence or paste publishing URL"

    static let spendStatuses = ["Unpaid", "Part paid", "Paid"]
    static let spendCategories = ["Paid advertising", "Production", "Influencer", "Print", "Events", "Tools", "Other"]
    static let vendorSavedOnly = "Select from saved vendors only."
    static let vendorCreate = "Vendor not listed? Create vendor"
    static let clientSavedOnly = "Select from saved clients only."
    static let clientCreate = "Client not listed? Create client"

    static let settleModes = ["Partial", "Full"]
    static let paymentMethods = ["Bank transfer", "UPI", "Cheque", "Card", "Cash"]
    static let paymentEmpty = "Nothing to settle · no open AP"
    static let collectionEmpty = "Nothing to collect · no open AR"
    static let nothingToAllocate = "Nothing to allocate"
    /// Figma empty states: Payment `57:15846`, Collection `57:15917`.
    static let paymentEmptyFigma = "57:15846"
    static let collectionEmptyFigma = "57:15917"

    static let invoiceKinds = ["Retainer", "Deliverable", "Pass-through", "Reprint"]
    static let serviceSearchHint = "Search name, category or SAC"
    static let serviceFind = "Find a service or rate card"
    static let addAnotherService = "+ Add another service"
    /// Services browser (`5:33019`).
    static let servicesBrowserFigma = "5:33019"

    /// QA-07 revision kinds → backend `revisionKind`.
    static let revisionKinds: [(label: String, code: String)] = [
        ("Budget", "BUDGET"), ("Target", "TARGET"), ("Monthly plan", "MONTHLY_PLAN"), ("Channel allocation", "CHANNEL_ALLOCATION"),
    ]
    static let revisionReasons = ["Scope change", "Client request", "Performance", "Seasonality", "Correction"]

    /// QA-08 decision chips → `decisionAction`.
    static let decisionActions: [(label: String, code: String)] = [
        ("Approve", "APPROVE"), ("Reject", "REJECT"), ("Changes", "CHANGES"), ("Request", "REQUEST"), ("Delegate", "DELEGATE"),
    ]

    /// QA-09 kinds → `updateType` (Escalation/Resolution ride as ISSUE/NOTE).
    static let updateTypes: [(label: String, code: String)] = [
        ("Update", "NOTE"), ("Issue", "ISSUE"), ("Risk", "RISK"), ("Escalation", "ISSUE"), ("Resolution", "NOTE"),
    ]
    static let severities: [(label: String, code: String)] = [
        ("Low", "LOW"), ("Medium", "MEDIUM"), ("High", "HIGH"), ("Critical", "CRITICAL"),
    ]

    /// QA-10 metric chips with locked units (server `MARKETING_METRIC_UNITS`).
    static let resultMetrics: [(label: String, code: String)] = [
        ("Leads", "LEADS"), ("Reach", "REACH"), ("Impressions", "IMPRESSIONS"), ("Clicks", "CLICKS"),
        ("CTR", "CTR"), ("Orders", "ORDERS"), ("Conversion rate", "CONVERSION_RATE"), ("CPL", "CPL"),
        ("CPA", "CPA"), ("CPC", "CPC"), ("CPM", "CPM"), ("ROAS", "ROAS"), ("Attributed sales", "ATTRIBUTED_SALES"),
    ]
    /// Figma QA-10 headline chips.
    static let resultHeadlineMetrics = ["LEADS", "REACH", "CLICKS", "ORDERS", "ATTRIBUTED_SALES"]
    static let addMetric = "+ Add metric"
    static let coverageBlank = "Blank = not measured (≠ 0)"
    static let resultSources = ["CRM", "Ads manager", "Analytics", "Manual"]
    static let attributionModels = ["Last click", "First click", "Linear", "Data-driven"]

    static func metricLabel(_ code: String) -> String {
        resultMetrics.first { $0.code == code.uppercased() }?.label ?? code
    }

    static func metricUnit(_ metricCode: String) -> String {
        switch metricCode.uppercased() {
        case "CTR", "CONVERSION_RATE": return "%"
        case "ROAS": return "x"
        case "CPL", "CPA", "CPC", "CPM", "REVENUE", "SALES", "ATTRIBUTED_SALES": return "INR"
        default: return "count"
        }
    }

    /// Sales / ROAS rows need an attribution model + window.
    static func needsAttribution(_ metricCode: String) -> Bool {
        ["ROAS", "ATTRIBUTED_SALES", "REVENUE", "SALES"].contains(metricCode.uppercased())
    }

    /// QA-09 dynamic CTA — "Post risk", "Post issue", …
    static func updateCta(_ label: String) -> String {
        let t = label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return (t.isEmpty || t == "update") ? "Post update" : "Post \(t)"
    }

    /// QA-08 CTA follows the chosen decision.
    static func decisionCta(_ label: String) -> String {
        switch label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "delegate": return "Delegate decision"
        case "request": return "Request decision"
        default: return "Save decision"
        }
    }

    /// QA-07 CTA carries the next version.
    static func revisionCta(nextVersion: Int?) -> String {
        nextVersion.map { "Save revision v\($0)" } ?? "Save revision"
    }

    static func holdCta(_ slip: String?) -> String {
        guard let slip, !slip.trimmingCharacters(in: .whitespaces).isEmpty else { return "Hold campaign" }
        return "Hold campaign · \(slip)"
    }

    static func resumeCta(_ slip: String?) -> String {
        guard let slip, !slip.trimmingCharacters(in: .whitespaces).isEmpty else { return "Resume campaign" }
        return "Resume campaign · \(slip)"
    }

    static let holdSticky = "No spend or billing while held"
    static let holdSubtitle = "Paused campaign · no spend, no billing"
    static let holdReasons = ["Client request", "Budget review", "Creative pending", "Compliance", "Other"]

    static func transferCta(_ amountLabel: String?) -> String {
        guard let amountLabel, !amountLabel.trimmingCharacters(in: .whitespaces).isEmpty else { return "Confirm transfer" }
        return "Confirm transfer · \(amountLabel)"
    }

    static let transferSticky = "Transfer never posts spend"
    static let transferSubtitle = "Move budget between channels · no revenue, no spend"
    static let transferSpendImpact = "None"
    static let reprintSticky = "Same invoice no. — never duplicates revenue"
    static let reprintSubtitle = "Re-print posted client invoice · same number"
    static let reprintReasons = ["Buyer asked for duplicate", "Lost in transit", "Correction note", "Audit copy"]

    /// Date-conflict cards (`Review payment date` / `Review collection date` / `Review effective date`).
    static func dateConflictTitle(_ mode: String) -> String {
        switch mode.uppercased() {
        case "PAYMENT": return "Review payment date"
        case "COLLECTION": return "Review collection date"
        default: return "Review effective date"
        }
    }

    static func dateConflictBody(_ mode: String, chosen: String, other: String, version: Int? = nil) -> String {
        switch mode.uppercased() {
        case "PAYMENT":
            return "Paid on is \(chosen), but another supplied paid-on date is \(other). Confirm one before saving."
        case "COLLECTION":
            return "Received on is \(chosen), but another supplied received-on date is \(other). Confirm one before saving."
        default:
            let tail = version.map { " for version \($0)" } ?? " before saving"
            return "Effective from is \(chosen), but another supplied effective date is \(other). Confirm one\(tail)."
        }
    }

    /// QA-05 auto number preview.
    static func autoInvoiceLabel(_ next: String?) -> String {
        guard let next, !next.trimmingCharacters(in: .whitespaces).isEmpty else { return "Auto · INV-xxxx" }
        return "Auto · \(next)"
    }
}
