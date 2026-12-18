import Foundation

/// Thin adapters for remaining Group verticals. Copy follows last V9 + V8.9.
struct GroupVerticalAdapter {
    let family: String
    let heading: String
    let kicker: String
    let pulseCopy: String
    let collectionTitle: String?
    let momentsTiles: [(String, String)]
    let addFamilies: [(String, String, [String])]
    let lifeChips: [String]
    let memoryChips: [String]
    let recordKinds: [String]
    let failClosed: [String: String]
    var agreementOwnerOnly: Bool = false
}

enum GroupVerticalCatalog {
    static let html = "momentra screens/group/commnunity/Momentra_Group_Unified_V9_0_Community_V2_3_Roles.html"
    static let surfaces = "Pulse · Moments · Add · Life · Memory"
    static let lifeTab = "Life"
    static let liveMaps = "Live maps and GPS share are not available. Saved venues stay on this moment."
    static let liveAi = "Rules from saved records, not a live AI service."
    static let guestPortal = GroupRoles.guestPortal
    static let rolePreview = "Demo actor preview is not authentication. Live membership is the authority."
    static let payments = "Money is recorded, never transferred."
    static let pendingMoney = "Pending member reports stay out of posted totals."
    static let moneyCircle = ["Breakdown", "Balances", "Members"]
    static let sharedQa = ["Money", "Plan together", "People", "Shared memories"]

    private static let commonFail: [String: String] = [
        "Live maps": liveMaps,
        "Live AI": liveAi,
        "Guest portal": guestPortal,
        "Role preview": rolePreview,
        "Payments": payments,
    ]

    static func adapter(_ moment: GroupMomentCard) -> GroupVerticalAdapter {
        switch moment.typeCode.uppercased() {
        case "HOUSE_PARTY":
            return experience("celebration", "CELEBRATION", "Together for the occasion", ["agenda", "guests", "rsvp", "menu", "games", "documents"])
        case "OFFICE_OUTING":
            return experience("offsite", "TEAM OFFSITE", "Keep the team moving", ["sessions", "registration", "rooms", "claims", "rsvp", "documents"])
        case "FLATMATES", "FAMILY_HOUSEHOLD", "CO_LIVING", "SHARED_LIVING", "SHARED_RENTAL", "COMMUNITY_LIVING":
            return living(moment)
        case "SHARED_GOAL":
            return pursuits("goals", "SHARED GOALS", "Work towards the outcome", ["milestones", "checkins", "evidence", "documents"], true)
        case "GROUP_PURCHASE", "GIFT_POOL", "SHARED_ASSET", "FAMILY_PURCHASE", "COMMUNITY_PURCHASE", "PURCHASE", "SHARED_PURCHASE":
            return pursuits("purchase", "SHARED PURCHASE", "Buy and own together", ["options", "quotations", "delivery", "documents"], true)
        // Community is an explicit vertical: all 8 community type cards map to
        // COMMUNITY_COORDINATION and share this adapter (do not rely on the
        // catch-all below to route Community). Mirrors APK_NXT GroupVerticalCatalog.
        case "COMMUNITY_COORDINATION":
            return community()
        default:
            return community()
        }
    }

    static func community() -> GroupVerticalAdapter {
        GroupVerticalAdapter(
            family: "community",
            heading: "Community",
            kicker: "GROUP · COMMUNITY",
            pulseCopy: "Next activity, members, open issues, and optional money.",
            collectionTitle: GroupMasterCatalog.myCommunities,
            momentsTiles: [("Activities", "plan"), ("Money", "money"), ("People", "people"), ("Coordinate", "plan"), ("Memories", "memory"), ("Issues", "goal")],
            addFamilies: [
                ("Money", "Expenses · contributions · settlement", ["Expense", "Contribute", "Settle up", "Fund", "Fee", "Claim"]),
                ("Activity", "Activities · RSVP · attendance", ["Activity", "RSVP", "Attendance"]),
                ("People", "Help · shifts · committees", ["Help", "Shift", "Committee", "Update"]),
                ("Shared memories", "Photos · feedback · milestones", ["Memory", "Feedback", "Milestone"]),
            ],
            lifeChips: ["Current", "Upcoming", "Attendance", "Overview"],
            memoryChips: ["All", "Saved stories", "Gallery", "Feedback"],
            recordKinds: ["activities", "rsvp", "issues", "initiatives", "resources", "reservations", "shifts", "committees", "funds", "fees", "claims", "help", "feedback", "linkedMoments", "documents"],
            failClosed: commonFail.merging(["Pending money": pendingMoney]) { _, new in new }
        )
    }

    private static func living(_ moment: GroupMomentCard) -> GroupVerticalAdapter {
        GroupVerticalAdapter(
            family: "living",
            heading: GroupMasterCatalog.typeLabel(moment),
            kicker: "GROUP · LIVING",
            pulseCopy: "Household Pulse, bills, chores, residents, and living-rules.",
            collectionTitle: nil,
            momentsTiles: [("Bills", "money"), ("Chores", "plan"), ("Residents", "people"), ("Rules", "plan"), ("Rooms", "living"), ("Memories", "memory")],
            addFamilies: [
                ("Money", "Bills · expenses · settlement", ["Bill", "Expense", "Contribute", "Settle up"]),
                ("Plan together", "Chores · maintenance · rules", ["Chore", "Maintenance", "Rule", "Task"]),
                ("People", "Residents · rooms · updates", ["Resident", "Room", "Update"]),
                ("Shared memories", "Photos · milestones", ["Memory", "Milestone"]),
            ],
            lifeChips: ["Overview", "Money", "People", "Household"],
            memoryChips: ["All", "Saved stories", "Gallery", "Milestones"],
            recordKinds: ["chores", "bills", "residents", "rooms", "maintenance", "documents"],
            failClosed: commonFail
        )
    }

    private static func pursuits(_ family: String, _ kicker: String, _ copy: String, _ kinds: [String], _ ownerOnly: Bool) -> GroupVerticalAdapter {
        let goals = family == "goals"
        return GroupVerticalAdapter(
            family: family,
            heading: goals ? "Shared Goals" : "Shared Purchase",
            kicker: "GROUP · \(kicker)",
            pulseCopy: copy,
            collectionTitle: nil,
            momentsTiles: goals
                ? [("Milestones", "goal"), ("Check-ins", "plan"), ("Evidence", "plan"), ("Money", "money"), ("People", "people"), ("Memories", "memory")]
                : [("Options", "purchase"), ("Quotations", "money"), ("Delivery", "plan"), ("Ownership", "people"), ("Money", "money"), ("Memories", "memory")],
            addFamilies: goals
                ? [
                    ("Money", "Contributions · settlement", ["Contribute", "Expense", "Settle up"]),
                    ("Plan together", "Milestones · check-ins · evidence", ["Milestone", "Check-in", "Evidence", "Task"]),
                    ("People", "Members · updates", ["Update", "Attendance"]),
                    ("Shared memories", "Photos · stories", ["Memory", "Document"]),
                ]
                : [
                    ("Money", "Pool · expenses · settlement", ["Expense", "Contribute", "Settle up", "Budget"]),
                    ("Plan together", "Options · quotes · delivery", ["Option", "Quotation", "Delivery", "Task"]),
                    ("People", "Ownership · updates", ["Ownership", "Update"]),
                    ("Shared memories", "Photos · documents", ["Memory", "Document"]),
                ],
            lifeChips: ["Overview", "Money", "People", goals ? "Progress" : "Purchase"],
            memoryChips: ["All", "Saved stories", "Gallery", "Milestones"],
            recordKinds: kinds,
            failClosed: commonFail,
            agreementOwnerOnly: ownerOnly
        )
    }

    private static func experience(_ family: String, _ kicker: String, _ copy: String, _ kinds: [String]) -> GroupVerticalAdapter {
        let celebration = family == "celebration"
        return GroupVerticalAdapter(
            family: family,
            heading: celebration ? "Celebration" : "Team offsite",
            kicker: "GROUP · \(kicker)",
            pulseCopy: copy,
            collectionTitle: nil,
            momentsTiles: celebration
                ? [("Guests", "people"), ("Agenda", "plan"), ("Menu", "party"), ("Games", "games"), ("Money", "money"), ("Memories", "memory")]
                : [("Registration", "people"), ("Sessions", "plan"), ("Rooms", "trip"), ("Claims", "money"), ("Money", "money"), ("Memories", "memory")],
            addFamilies: celebration
                ? [
                    ("Money", "Expenses · contributions", ["Expense", "Contribute", "Settle up"]),
                    ("Plan together", "Agenda · menu · games", ["Agenda", "Menu", "Games", "Task"]),
                    ("People", "Guests · RSVP · attendance", ["Guest", "RSVP", "Attendance"]),
                    ("Shared memories", "Photos · milestones", ["Memory", "Milestone"]),
                ]
                : [
                    ("Money", "Claims · expenses · settlement", ["Expense", "Contribute", "Settle up", "Claim"]),
                    ("Plan together", "Sessions · rooms · documents", ["Session", "Room", "Document", "Task"]),
                    ("People", "Registration · RSVP · attendance", ["Registration", "RSVP", "Attendance"]),
                    ("Shared memories", "Photos · milestones", ["Memory", "Milestone"]),
                ],
            lifeChips: ["Overview", "Money", "People", celebration ? "Party" : "Offsite"],
            memoryChips: ["All", "Saved stories", "Gallery", "Milestones"],
            recordKinds: kinds,
            failClosed: commonFail
        )
    }

    static func recordKind(_ action: String) -> String {
        switch action {
        case "Activity": return "activities"
        case "RSVP": return "rsvp"
        case "Issue": return "issues"
        case "Initiative": return "initiatives"
        case "Resource": return "resources"
        case "Reservation": return "reservations"
        case "Shift": return "shifts"
        case "Committee": return "committees"
        case "Fund": return "funds"
        case "Fee": return "fees"
        case "Claim": return "claims"
        case "Help": return "help"
        case "Feedback": return "feedback"
        case "Agenda": return "agenda"
        case "Guest": return "guests"
        case "Menu": return "menu"
        case "Games": return "games"
        case "Session": return "sessions"
        case "Registration": return "registration"
        case "Room": return "rooms"
        case "Chore": return "chores"
        case "Bill": return "bills"
        case "Resident": return "residents"
        case "Maintenance": return "maintenance"
        case "Option": return "options"
        case "Quotation": return "quotations"
        case "Delivery": return "delivery"
        case "Milestone": return "milestones"
        case "Check-in": return "checkins"
        case "Evidence": return "evidence"
        case "Document": return "documents"
        default: return ""
        }
    }

    static func usesGroupRecord(_ action: String) -> Bool { !recordKind(action).isEmpty }
}
