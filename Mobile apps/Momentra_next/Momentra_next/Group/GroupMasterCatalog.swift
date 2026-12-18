import Foundation

enum GroupMasterCatalog {
    static let html = "momentra screens/Momentra_Master_Unified_V1_6.html"
    static let emptyKicker = "Your people, your plans"
    static let chooseMoment = "Choose a group moment"
    static let selectorTitle = "Your group moments"
    static let newMoment = "＋ New group moment"
    static let createMoment = "＋ Create a Group Moment"
    static let joinInvite = "Join with invite code / QR"
    static let openMoment = "Open a Group Moment"
    static let createAnother = "Create another Moment"
    static let chooseAnother = "Choose another Group Moment"
    static let findKind = "Find your kind of moment"
    static let availableAfter = "Available after activation"
    static let nothingMissing = "Nothing is missing. Start with a Group Moment."
    static let noActivity = "No group activity yet"
    static let noMemories = "No shared memories yet"
    static let savedSetups = "Saved setups"
    static let myCommunities = "My communities"

    struct EmptyCore {
        let heading: String
        let title: String
        let copy: String
        let art: String
    }

    static func emptyCore(_ destination: ShellDestination) -> EmptyCore {
        switch destination {
        case .moments:
            return EmptyCore(heading: "Your Group Moments", title: "No Group Moments yet.", copy: "Create a shared Moment or join one with an invitation.", art: "plan")
        case .add:
            return EmptyCore(heading: "Quick Adds", title: "Choose a Moment first.", copy: "An active Group Moment is required before recording shared expenses, tasks or contributions.", art: "purchase")
        case .life:
            return EmptyCore(heading: "Life together.", title: "Nothing to coordinate yet.", copy: "Upcoming activities, tasks and group updates appear once you create or join a Moment.", art: "plan")
        case .memory:
            return EmptyCore(heading: "Shared memories", title: "Your shared story starts here.", copy: "Create or join a Moment to collect memories and milestones together.", art: "memory")
        case .pulse:
            return EmptyCore(heading: "Better together.", title: "Make something happen together.", copy: "Create a trip, plan an event, live together or pursue a shared goal.", art: "people")
        }
    }

    static let familyTiles: [(String, String, String)] = [
        ("Shared Experiences", "trip", "Experience"),
        ("Shared Living", "living", "Living"),
        ("Shared Pursuits", "purchase", "Pursuits"),
        ("Community", "people", "Community"),
    ]

    static let addLockedRows: [(String, String)] = [
        ("Expenses", "money"),
        ("Contributions", "money"),
        ("Plans", "plan"),
        ("Memories", "Memory"),
    ]

    struct FamilyCard {
        let id: String
        let title: String
        let blurb: String
        let detail: String
        let art: String
    }

    static let createFamilies: [FamilyCard] = [
        FamilyCard(id: "Experience", title: "Experience", blurb: "Plan something together", detail: "Trip · wedding · party · offsite", art: "trip"),
        FamilyCard(id: "Living", title: "Living", blurb: "Manage everyday life together", detail: "Flatmates · family · co-living", art: "living"),
        FamilyCard(id: "Pursuits", title: "Pursuits", blurb: "Work towards something together", detail: "Buy · save · achieve", art: "purchase"),
        FamilyCard(id: "Community", title: "Community", blurb: "Bring people together", detail: "Clubs · neighbourhood · interests", art: "people"),
    ]

    struct TypeCard: Identifiable {
        let id: String
        let title: String
        let blurb: String
        let art: String
        let typeCode: String
    }

    static let experienceTypes: [TypeCard] = [
        TypeCard(id: "trip", title: "Trip / vacation", blurb: "Plan a journey", art: "trip", typeCode: "TRIP"),
        TypeCard(id: "wedding", title: "Wedding", blurb: "Plan your wedding", art: "people", typeCode: "WEDDING"),
        TypeCard(id: "experience", title: "Celebration", blurb: "Celebrate together", art: "party", typeCode: "HOUSE_PARTY"),
        TypeCard(id: "office", title: "Team offsite", blurb: "Connect your team", art: "people", typeCode: "OFFICE_OUTING"),
    ]
    static let livingTypes: [TypeCard] = [
        TypeCard(id: "flatmates", title: "Flatmates", blurb: "Share daily life", art: "living", typeCode: "FLATMATES"),
        TypeCard(id: "family", title: "Family", blurb: "Share daily life", art: "living", typeCode: "FAMILY_HOUSEHOLD"),
        TypeCard(id: "coliving", title: "Co-living", blurb: "Share daily life", art: "living", typeCode: "CO_LIVING"),
        TypeCard(id: "custom-living", title: "Custom Living", blurb: "Share daily life", art: "living", typeCode: "SHARED_LIVING"),
    ]
    static let pursuitWorkspaces: [TypeCard] = [
        TypeCard(id: "group-purchase", title: "Shared Purchase", blurb: "Buy, pool money or share ownership.", art: "purchase", typeCode: "GROUP_PURCHASE"),
        TypeCard(id: "pursuit-save", title: "Shared Goals", blurb: "Save, raise funds, build or achieve.", art: "plan", typeCode: "SHARED_GOAL"),
    ]

    static let pursuitTypes: [TypeCard] = [
        TypeCard(id: "group-purchase", title: "Buy together", blurb: "Friends buying a camera", art: "purchase", typeCode: "GROUP_PURCHASE"),
        TypeCard(id: "gift-pool", title: "Gift pool", blurb: "Collect for a special gift", art: "party", typeCode: "GIFT_POOL"),
        TypeCard(id: "shared-asset", title: "Co-own an asset", blurb: "Share ownership of equipment", art: "purchase", typeCode: "SHARED_ASSET"),
        TypeCard(id: "pursuit-save", title: "Save together", blurb: "Build a shared savings target", art: "money", typeCode: "SHARED_GOAL"),
        TypeCard(id: "pursuit-project", title: "Complete a project", blurb: "Build a garden together", art: "plan", typeCode: "SHARED_GOAL"),
        TypeCard(id: "pursuit-challenge", title: "Take a challenge", blurb: "Finish 20 reading sessions", art: "games", typeCode: "SHARED_GOAL"),
        TypeCard(id: "pursuit-funds", title: "Raise funds", blurb: "Support a defined cause", art: "money", typeCode: "SHARED_GOAL"),
        TypeCard(id: "pursuit-custom", title: "Custom pursuit", blurb: "Choose your own outcome", art: "goal", typeCode: "SHARED_GOAL"),
    ]
    static let communityTypes: [TypeCard] = [
        TypeCard(id: "neighbourhood", title: "Neighbourhood", blurb: "Apartment and local groups", art: "living", typeCode: "COMMUNITY_COORDINATION"),
        TypeCard(id: "social", title: "Friends & social", blurb: "Stay connected with friends", art: "people", typeCode: "COMMUNITY_COORDINATION"),
        TypeCard(id: "sports", title: "Sports & fitness", blurb: "Tennis or running club", art: "games", typeCode: "COMMUNITY_COORDINATION"),
        TypeCard(id: "hobbies", title: "Hobbies & interests", blurb: "Reading, dance, photography", art: "music", typeCode: "COMMUNITY_COORDINATION"),
        TypeCard(id: "learning", title: "Learning", blurb: "Study group or alumni network", art: "plan", typeCode: "COMMUNITY_COORDINATION"),
        TypeCard(id: "volunteering", title: "Volunteering", blurb: "Organise local service", art: "people", typeCode: "COMMUNITY_COORDINATION"),
        TypeCard(id: "clubs", title: "Clubs & associations", blurb: "Cultural and informal groups", art: "party", typeCode: "COMMUNITY_COORDINATION"),
        TypeCard(id: "custom", title: "Custom community", blurb: "Your own ongoing group", art: "goal", typeCode: "COMMUNITY_COORDINATION"),
    ]

    static func typesFor(_ family: String) -> [TypeCard] {
        switch family {
        case "Living": return livingTypes
        case "Pursuits": return pursuitWorkspaces
        case "Community": return communityTypes
        default: return experienceTypes
        }
    }

    static func typePickerTitle(_ family: String) -> String {
        switch family {
        case "Pursuits": return "Shared Pursuits"
        case "Community": return "New community"
        default: return "Choose your \(family.lowercased())"
        }
    }

    static func typePickerKicker(_ family: String) -> String {
        switch family {
        case "Pursuits": return "GROUP · PURSUITS"
        case "Community": return "SET UP YOUR COMMUNITY"
        default: return "GROUP · \(family.uppercased())"
        }
    }

    static func typePickerHeading(_ family: String) -> String {
        switch family {
        case "Pursuits": return "What are you doing together?"
        case "Community": return "Choose community type"
        default: return "Make it yours"
        }
    }

    static func typePickerCopy(_ family: String) -> String {
        family == "Pursuits" ? "Choose purchase or goals." : "Choose a starting point."
    }

    static let celebrationTypes = ["Rooftop party", "Birthday", "Anniversary", "House party", "Watch party", "Festive celebration", "Milestone party", "Reunion", "Custom gathering"]
    static let celebrationSteps = ["What’s the occasion?", "Your people", "Make it happen"]
    static let celebrationBlurbs = ["Start with the little details.", "Bring your favorite people together.", "Keep it simple. Add more whenever you need."]
    static let celebrationArt = ["party", "people", "plan"]
    static let offsiteTypes = ["Team outing", "Corporate retreat", "Team building", "Workshop", "Annual meet", "Conference", "Strategy meet", "Company celebration", "Custom offsite"]
    static let offsiteSteps = ["Your offsite", "Your people", "Your plan"]
    static let offsiteBlurbs = ["Set the occasion and dates.", "Bring your team together.", "Choose funding and get ready."]
    static let offsiteArt = ["trip", "people", "plan"]
    static let offsiteFunds = ["Company-sponsored", "Self-funded", "Hybrid"]
    static let livingSteps = ["Your home", "Your people", "Your plan"]
    static let livingBlurbs = ["Choose the way you live.", "Add your household members.", "Keep money and tasks flexible."]
    static let livingArt = ["living", "people", "money"]
    static let pursuitModes = ["Financial", "Outcome", "Hybrid"]
    static let communitySteps = ["About", "Features", "People", "Review"]
    static let communityArt = ["people", "plan", "people", "memory"]
    static let communityFeatures = ["Activities", "Updates", "Polls", "Attendance", "Issues", "Initiatives", "Resources"]
    static let communitySchedules = ["None", "Daily", "Weekly", "Monthly"]

    static func selectorSection(_ moment: GroupMomentCard) -> String {
        switch moment.typeCode.uppercased() {
        case "TRIP", "WEDDING", "HOUSE_PARTY", "OFFICE_OUTING", "SHARED_EXPERIENCE": return "Shared Experience"
        case "FLATMATES", "FAMILY_HOUSEHOLD", "CO_LIVING", "SHARED_LIVING", "SHARED_RENTAL", "COMMUNITY_LIVING", "LIVING": return "Shared Living"
        case "GROUP_PURCHASE", "GIFT_POOL", "SHARED_ASSET", "FAMILY_PURCHASE", "COMMUNITY_PURCHASE", "SHARED_GOAL", "PURCHASE": return "Shared Pursuits"
        case "COMMUNITY_COORDINATION", "COMMUNITY": return "Community"
        default:
            switch moment.family.uppercased() {
            case "SHARED_LIVING": return "Shared Living"
            case "SHARED_PURCHASE", "SHARED_GOAL": return "Shared Pursuits"
            case "COMMUNITY_COORDINATION": return "Community"
            default: return "Shared Experience"
            }
        }
    }

    static func typeLabel(_ moment: GroupMomentCard) -> String {
        switch moment.typeCode.uppercased() {
        case "TRIP": return "Trip / Vacation"
        case "WEDDING": return "Wedding"
        case "HOUSE_PARTY": return "Celebration"
        case "OFFICE_OUTING": return "Team offsite"
        case "FLATMATES": return "Flatmates"
        case "FAMILY_HOUSEHOLD": return "Family"
        case "CO_LIVING": return "Co-living"
        case "SHARED_LIVING": return "Shared Living"
        case "GROUP_PURCHASE": return "Group purchase"
        case "GIFT_POOL": return "Gift pool"
        case "SHARED_ASSET": return "Shared asset"
        case "SHARED_GOAL": return "Shared goal"
        case "COMMUNITY_COORDINATION": return "Community"
        default: return moment.typeCode.isEmpty ? "Group moment" : moment.typeCode
        }
    }

    static func familyTemplate(_ moment: GroupMomentCard) -> String {
        switch moment.typeCode.uppercased() {
        case "WEDDING": return "wedding"
        case "HOUSE_PARTY": return "celebration"
        case "OFFICE_OUTING": return "offsite"
        case "FLATMATES": return "flatmates"
        case "FAMILY_HOUSEHOLD": return "family"
        case "CO_LIVING": return "coliving"
        case "SHARED_LIVING", "SHARED_RENTAL", "COMMUNITY_LIVING": return "customliving"
        case "GROUP_PURCHASE", "GIFT_POOL", "SHARED_ASSET", "FAMILY_PURCHASE", "COMMUNITY_PURCHASE", "PURCHASE", "SHARED_PURCHASE": return "purchase"
        case "SHARED_GOAL": return "goals"
        case "COMMUNITY_COORDINATION", "COMMUNITY": return "community"
        default: return "customliving"
        }
    }

    static func selectorArt(_ section: String) -> String {
        switch section {
        case "Shared Living": return "living"
        case "Shared Pursuits": return "purchase"
        case "Community": return "people"
        default: return "trip"
        }
    }
}

struct GroupFamilySetupDraft: Equatable {
    var family = ""
    var typeId = ""
    var typeCode = ""
    var step = 0
    var name = ""
    var subtype = ""
    var people = ""
    var location = ""
    var start = ""
    var end = ""
    var currency = "INR"
    var budget = "0"
    var objective = ""
    var extra = ""
    var mode = "Financial"
    var schedule = "None"
    var features: Set<String> = []
    var momentId: String? = nil

    var steps: [String] {
        switch family {
        case "Living": return GroupMasterCatalog.livingSteps
        case "Pursuits": return ["About your pursuit", "Progress", "People", "Review"]
        case "Community": return GroupMasterCatalog.communitySteps
        default: return typeId == "office" ? GroupMasterCatalog.offsiteSteps : GroupMasterCatalog.celebrationSteps
        }
    }

    var blurbs: [String] {
        switch family {
        case "Living": return GroupMasterCatalog.livingBlurbs
        case "Pursuits": return ["Name the shared outcome.", "Choose how progress is measured.", "Bring contributors in.", "Review and start."]
        case "Community": return ["Tell us about this community.", "Turn on only what you need.", "Invite people now or later.", "Review and start."]
        default: return typeId == "office" ? GroupMasterCatalog.offsiteBlurbs : GroupMasterCatalog.celebrationBlurbs
        }
    }

    var artKeys: [String] {
        switch family {
        case "Living": return GroupMasterCatalog.livingArt
        case "Pursuits": return ["purchase", "money", "people", "plan"]
        case "Community": return GroupMasterCatalog.communityArt
        default: return typeId == "office" ? GroupMasterCatalog.offsiteArt : GroupMasterCatalog.celebrationArt
        }
    }

    var nameOk: Bool { !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
}
