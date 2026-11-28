import Foundation

/// Mirrored Figma MKT-OWN-QA-01…04 / 07…10 (+ Hold / Transfer) copy catalog.
/// SoT with APK `MarketingOwnQuickAddCopy.kt`. Invoice / Collection / Reprint are Client-only and
/// are never part of the Own surface (v5.1 AT-11).
enum MarketingOwnQuickAddCopy {
    static let moreDetailsLabel = "More details"
    static let moreDetailsHint = "Notes · Attachment · Tags"
    static let stickyMeta = "Draft preserved if you close or open a picker"
    static let inviteWhy = "Invite grants a role and its access. Joining ≠ approval ≠ payment."

    /// Context prefix on Own sheets (Figma `Own Business · …`).
    static let ownPrefix = "Own Business"

    // QA-03 Record Spend (`5:39127`) — field order amount → category → vendor → activity (O) → dates → channel.
    static let spendActivityLabel = "Activity / booking (O)"
    static let spendVendorLabel = "Vendor / partner (C · vendor expense)"
    static let spendVendorOptionalLabel = "Vendor / partner (O)"
    static let spendChannelLabel = "Channel / allocation (O)"
    static let spendAmountHelper = "Incurred cost · payment state: Unpaid"
    static let vendorCreate = "Vendor not listed? Add vendor or creator"

    // QA-04 Record Payment (`5:39202`) + empty state (`57:15992`).
    static let paymentEmpty = "Nothing to settle · no open AP"
    static let paymentEmptyTitle = "No open payable"
    static let paymentEmptyBody =
        "Nothing in this campaign is waiting to be paid. Record a Spend first — a payment only settles an open payable."
    static let paymentEmptyFigma = "57:15992"
    static let nothingToAllocate = "Nothing to allocate"

    // QA-10 Campaign Result (`5:39474`).
    static let resultOrdersSnapshot = "Orders · count (read only) · cumulative snapshot"
    static let resultAttributedNote = "Attributed sales are observed only — they never post a sale or stock."

    // Hold (`5:41750`) / Transfer (`5:41933`) — real writes on Own; no SAC / GST lines.
    static let holdSubtitle = "Paused campaign · no spend while held"
    static let holdSticky = "No spend while held"
    static let holdReasonHint = "Creative re-shoot"
    static let holdNotify = ["Owner", "Team"]
    static let holdFigma = "5:41750"
    static let transferSubtitle = "Move budget between channels · no spend"
    static let transferSticky = "Transfer never posts spend"
    static let transferFigma = "5:41933"

    /// Own QA Figma frames (MKT-OWN-QA-01…04, 07…10).
    static func figmaNode(_ mode: String) -> String {
        switch mode.uppercased() {
        case "ACTIVITY": return "5:38980"
        case "PROGRESS": return "5:39056"
        case "SPEND": return "5:39127"
        case "PAYMENT": return "5:39202"
        case "REVISION", "BUDGET", "TARGET": return "5:39273"
        case "APPROVAL": return "5:39340"
        case "UPDATE", "ISSUE": return "5:39406"
        case "RESULT": return "5:39474"
        default: return ""
        }
    }

    /// `{brand} · Own Business Campaign · {suffix}` (blank brand → "Campaign"); Progress / Payment standalone.
    static func context(_ mode: String, brand: String?, period: String? = nil, apAmount: String? = nil) -> String {
        let trimmed = (brand ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        let prefix = trimmed.isEmpty ? "Campaign" : trimmed
        let key = mode.uppercased()
        switch key {
        case "PROGRESS": return "Pick an open activity in this Moment"
        case "PAYMENT":
            if let ap = apAmount, !ap.isEmpty, ap != "—", ap != "₹0" { return "Settle an open payable · AP \(ap)" }
            return "Settle an open payable · AP"
        default: break
        }
        let suffix = contextSuffix(key)
        let periodBit = (period ?? "").isEmpty ? nil : period
        if key == "ACTIVITY", let periodBit { return "\(prefix) · Own Business Campaign · \(periodBit)" }
        switch (suffix, periodBit) {
        case let (s?, p?): return "\(prefix) · Own Business Campaign · \(p) · \(s)"
        case let (s?, nil): return "\(prefix) · Own Business Campaign · \(s)"
        case let (nil, p?): return "\(prefix) · Own Business Campaign · \(p)"
        default: return "\(prefix) · Own Business Campaign"
        }
    }

    static func contextSuffix(_ mode: String) -> String? {
        switch mode.uppercased() {
        case "ACTIVITY": return nil
        case "PROGRESS": return "Pick an open activity in this Moment"
        case "SPEND": return "Spend ≠ payment · creates payable"
        case "PAYMENT": return "Settle an open payable · AP"
        case "BUDGET", "TARGET", "REVISION": return "Versioned plan · effective-dated"
        case "APPROVAL": return "Decision only · no disbursement"
        case "UPDATE", "ISSUE": return "Visible to team"
        case "RESULT": return "Record a measured outcome"
        case "HOLD": return "Pause campaign · no spend while held"
        case "TRANSFER": return "Move planned budget between channels"
        default: return nil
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
        case "BUDGET", "TARGET", "REVISION":
            return "Revisions are versioned and effective-dated. Past achievement keeps its original denominator."
        case "APPROVAL":
            return "Approval ≠ disbursement — paying is a separate Payment. You cannot approve your own controlled action."
        case "UPDATE", "ISSUE":
            return "Issues and risks raise alerts on Pulse; plain updates do not."
        case "RESULT":
            return "Empty ≠ zero: leave blank when not measured. ROAS is not profit; attributed sales ≠ booked revenue."
        case "HOLD":
            return "Hold pauses the campaign — no spend while held. Activities, approvals and results still save; resume continues the same campaign."
        case "TRANSFER":
            return "Transfer moves planned budget between channels: − from, + to on confirm. No revenue, no AP and no GST — spend posts only on vendor bill."
        default:
            return "One capture posts one event. Nothing here rewrites an approved record."
        }
    }

    static func cta(_ mode: String, budgetVersion: Int? = nil) -> String {
        switch mode.uppercased() {
        case "ACTIVITY": return "Save activity"
        case "PROGRESS": return "Save progress"
        case "SPEND": return "Save spend"
        case "PAYMENT": return "Save payment"
        case "BUDGET", "TARGET", "REVISION": return "Save revision\(budgetVersion.map { " v\($0)" } ?? "")"
        case "APPROVAL": return "Save decision"
        case "UPDATE", "ISSUE": return "Post update"
        case "RESULT": return "Save result"
        case "HOLD": return "Hold campaign"
        case "TRANSFER": return "Confirm transfer"
        default: return "Save"
        }
    }

    static func title(_ mode: String) -> String {
        switch mode.uppercased() {
        case "ACTIVITY": return "Add Activity"
        case "PROGRESS": return "Update Progress"
        case "SPEND": return "Record Spend"
        case "PAYMENT": return "Record Payment"
        case "BUDGET", "TARGET", "REVISION": return "Budget / Target Revision"
        case "APPROVAL": return "Approval / Decision"
        case "UPDATE", "ISSUE": return "Team Update / Issue"
        case "RESULT": return "Campaign Result"
        case "HOLD": return "Campaign hold"
        case "TRANSFER": return "Budget transfer"
        default: return "Quick Add"
        }
    }

    /// QA-03 vendor row label (required only for vendor-billed categories).
    static func spendVendorRowLabel(category: String?) -> String {
        MarketingVariantRules.spendNeedsVendor(.own, category: category) ? spendVendorLabel : spendVendorOptionalLabel
    }
}
