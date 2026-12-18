import Foundation

enum WeddingScreenCatalog {
    static let html = "momentra screens/group/wedding/Momentra_Group_Unified_V4_1.html"
    static let emptyCopy = "Your people, your plans"
    static let invitePathPrefix = "/j/"
    static let surfaces = ["Pulse", "Moments", "Add", "Life", "Memory"]
    static let setupSteps = ["Your wedding", "Your celebrations", "Your people", "Your game plan", "Ready to celebrate"]
    static let setupBlurbs = [
        "Tell us about the big day.",
        "Make every celebration yours.",
        "Bring families and planners together.",
        "Plan the money and the details.",
        "One shared journey.",
    ]
    static let traditions = ["Indian", "Western", "Muslim", "Sikh", "Jewish", "Buddhist", "Civil", "Multicultural", "Custom"]
    static let creators = ["Family or couple", "Wedding planner"]
    static let models = ["Family managed", "Planner assisted", "Professionally managed"]
    static let vendorStatuses = ["Prospect", "Shortlisted", "Confirmed", "Completed", "Cancelled"]
    static let momentTiles: [(String, String, [String])] = [
        ("Celebrations", "Events · Schedule", ["ceremonies", "run"]),
        ("Money", "Budget · Payments", ["budgets", "families", "expenses", "contributions", "payments", "approvals"]),
        ("Vendors", "Quotes · Contracts", ["vendors", "quotations", "contracts", "deliverables", "invoices"]),
        ("Guests", "RSVP · Seating", ["guests", "seating", "members"]),
        ("Planning", "Tasks · Checklist", ["tasks", "shopping", "reminders", "polls"]),
        ("Arrangements", "Stay · Travel", ["rooms", "transport", "documents"]),
    ]
    static let qaFamilies: [(String, String, [String])] = [
        ("Money", "Spend · Pay · Contribute", ["expenses", "contributions", "payments", "budgets"]),
        ("Vendor", "Quote · Book · Deliver", ["vendors", "quotations", "contracts", "deliverables", "invoices"]),
        ("Plan together", "Ceremony · Task · Poll", ["ceremonies", "tasks", "run", "polls", "reminders", "shopping"]),
        ("Guests", "Invite · RSVP · Seat", ["guests", "seating", "members", "families"]),
        ("Arrangements", "Rooms · Travel · Files", ["rooms", "transport", "documents"]),
        ("Capture", "Photo · Story", ["memories"]),
    ]
    static let kindTitles: [String: String] = [
        "ceremonies": "Celebrations", "families": "Family groups", "members": "Team", "guests": "Guests",
        "vendors": "Vendors", "quotations": "Quotations", "contracts": "Contracts", "deliverables": "Deliverables",
        "invoices": "Invoices", "payments": "Payments", "expenses": "Expenses", "contributions": "Contributions",
        "budgets": "Budgets", "tasks": "Tasks", "shopping": "Shopping", "rooms": "Rooms", "transport": "Transport",
        "seating": "Seating", "run": "Run sheet", "reminders": "Reminders", "documents": "Documents",
        "memories": "Memories", "approvals": "Approvals", "polls": "Polls", "business": "Business",
    ]
    static let failClosed: [String: String] = [
        "Live maps": "Live maps and GPS share are not available. Saved venues stay on this wedding.",
        "Live AI": "Rules from saved records, not a live AI service.",
        "Guest portal": "Public guest RSVP is not available in the team app. Team invites stay /j/{code}.",
        "Ownership simulation": "Family owner acceptance stays on the live membership record. Simulated acceptance is not used.",
        "Role preview": "Role preview is not used. Live membership decides what this wedding shows.",
    ]
}

enum WeddingLive {
    static func prefs(_ bundle: GroupWeddingBundle) -> [String: Any] {
        let root = GroupLive.setupRoot(bundle.base)
        return (root["setupPreferences"] as? [String: Any]) ?? root
    }

    static func couple(_ bundle: GroupWeddingBundle) -> String {
        let prefs = prefs(bundle)
        let couple = (prefs["couple"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return couple.isEmpty ? (bundle.base.selected?.title ?? "Wedding") : couple
    }

    static func available(_ bundle: GroupWeddingBundle) -> String {
        let amount = MoneyFormat.number(bundle.base.budgets.first?.amount)
        let spent = MoneyFormat.number(bundle.base.budgets.first?.spent)
        return MoneyFormat.grouped(max(0, amount - spent))
    }

    static func confirmedGuests(_ bundle: GroupWeddingBundle) -> Int {
        bundle.kind("guests").filter { $0.status.localizedCaseInsensitiveContains("Confirmed") || $0.subtitle.localizedCaseInsensitiveContains("Confirmed") }.count
    }

    static func taskDone(_ bundle: GroupWeddingBundle) -> Int {
        (bundle.base.tasks + bundle.base.planning).filter { $0.status.caseInsensitiveCompare("DONE") == .orderedSame || $0.status.caseInsensitiveCompare("Done") == .orderedSame }.count
    }

    static func taskTotal(_ bundle: GroupWeddingBundle) -> Int {
        bundle.base.tasks.count + bundle.base.planning.count
    }

    static func readiness(_ bundle: GroupWeddingBundle) -> Int {
        let total = taskTotal(bundle)
        return total == 0 ? 0 : min(100, (taskDone(bundle) * 100) / total)
    }

    static func vendorsBooked(_ bundle: GroupWeddingBundle) -> Int {
        bundle.vendors.filter { $0.status.caseInsensitiveCompare("Confirmed") == .orderedSame || $0.status.caseInsensitiveCompare("Completed") == .orderedSame }.count
    }

    static func rows(_ bundle: GroupWeddingBundle, kind: String) -> [GroupNamedRow] {
        switch kind {
        case "vendors": return bundle.vendors
        case "members": return bundle.base.participants
        case "expenses": return bundle.base.expenses
        case "contributions": return bundle.base.contributions
        case "budgets":
            return bundle.base.budgets.enumerated().map { index, budget in
                GroupNamedRow(id: "budget-\(index)", title: budget.currency.isEmpty ? "Budget" : budget.currency, subtitle: MoneyFormat.grouped(budget.amount), status: MoneyFormat.grouped(budget.spent))
            }
        case "tasks": return bundle.base.tasks.isEmpty ? bundle.base.planning : bundle.base.tasks
        case "polls": return bundle.base.polls
        case "memories": return bundle.base.memories
        default: return bundle.kind(kind)
        }
    }

    static func count(_ bundle: GroupWeddingBundle, kinds: [String]) -> Int {
        kinds.reduce(0) { $0 + rows(bundle, kind: $1).count }
    }

    static func liveSetup(_ bundle: GroupWeddingBundle) -> WeddingSetupDraft {
        let root = GroupLive.setupRoot(bundle.base)
        let prefs = prefs(bundle)
        var draft = WeddingSetupDraft()
        draft.name = bundle.base.selected?.title ?? ""
        draft.couple = (prefs["couple"] as? String) ?? ""
        draft.tradition = (prefs["tradition"] as? String) ?? "Custom"
        draft.start = String(GroupLive.start(bundle.base).prefix(10))
        draft.end = String(GroupLive.end(bundle.base).prefix(10))
        draft.zone = (root["timezone"] as? String) ?? "Asia/Kolkata"
        draft.creator = (prefs["creator"] as? String) ?? "Family or couple"
        draft.ownerName = ((prefs["ownerName"] as? String)?.isEmpty == false ? prefs["ownerName"] as? String : nil) ?? (bundle.base.participants.first?.title ?? "")
        draft.model = (prefs["model"] as? String) ?? "Family managed"
        draft.currency = bundle.base.budgets.first?.currency.isEmpty == false ? (bundle.base.budgets.first?.currency ?? "INR") : ((root["budgetCurrencyCode"] as? String) ?? "INR")
        draft.budget = bundle.base.budgets.first?.amount ?? "0"
        draft.momentId = bundle.base.selected?.id
        return draft
    }
}

struct WeddingSetupDraft {
    var step = 0
    var name = ""
    var couple = ""
    var tradition = "Custom"
    var start = ""
    var end = ""
    var zone = "Asia/Kolkata"
    var creator = "Family or couple"
    var ownerName = ""
    var model = "Family managed"
    var currency = "INR"
    var budget = "0"
    var momentId: String? = nil
    var datesOk: Bool { !name.trimmingCharacters(in: .whitespaces).isEmpty && !couple.trimmingCharacters(in: .whitespaces).isEmpty && !start.isEmpty && !end.isEmpty && end >= start }
}

struct WeddingQaDraft {
    var kind = "expenses"
    var title = ""
    var amount = ""
    var currency = "INR"
    var notes = ""
    var date = ""
    var status = ""
    var extra = ""
}
