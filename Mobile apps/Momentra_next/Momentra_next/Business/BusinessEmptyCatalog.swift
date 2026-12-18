import SwiftUI

/// Pack authority: momentra_business_empty_states_v3.html (Implementation Pack 02_workspace).
/// Master V1.6 embedded Global V1.3 bizEmpty copy is cross-check only — pack v3 wins on wording.
enum BusinessEmptyScenario {
    case noCompany
    case noActiveMoment
    case momentsUnselected
}

struct BusinessEmptyTabCopy {
    let eyebrow: String
    let pageTitle: String
    let headline: String
    let body: String
    let primaryCta: String
    let art: String
}

struct BusinessMomentKind: Identifiable {
    let id: String
    let name: String
    let shortName: String
    let title: String
    let headline: String
    let accent: Color
    let icon: String
    let tasks: [String]
    let actions: [String]
}

struct BusinessEmptyMoment: Identifiable {
    let id: String
    let title: String
    let detail: String
}

enum BusinessEmptyCatalog {
    static let kinds: [BusinessMomentKind] = [
        BusinessMomentKind(
            id: "trading_distribution",
            name: "Trading & Distribution",
            shortName: "Trading",
            title: "Buy. Sell. Grow.",
            headline: "Your next big deal starts here.",
            accent: Color(hex: 0x79E9BC),
            icon: "truck",
            tasks: ["Add your first product", "Add a customer or supplier", "Record your first sale"],
            actions: ["Record a sale", "Buy something", "Add product", "Collect money", "Pay someone", "Record expense"]
        ),
        BusinessMomentKind(
            id: "manufacturing_mto",
            name: "Manufacturing & MTO",
            shortName: "Manufacturing",
            title: "Make something great.",
            headline: "Great things are made here.",
            accent: Color(hex: 0xFFCF71),
            icon: "factory",
            tasks: ["Add your materials", "Add a finished product", "Plan your first production"],
            actions: ["Plan production", "Start production", "Add material", "Add product", "Record sale", "Record expense"]
        ),
        BusinessMomentKind(
            id: "retail_store",
            name: "Retail Store",
            shortName: "Retail",
            title: "Open for business.",
            headline: "Ready for your first customer?",
            accent: Color(hex: 0x76D9FA),
            icon: "store",
            tasks: ["Add your products", "Set your opening stock", "Make your first sale"],
            actions: ["Make a sale", "Add product", "Buy stock", "Update stock", "Return goods", "Record expense"]
        ),
        BusinessMomentKind(
            id: "marketing_campaigns",
            name: "Marketing & Campaigns",
            shortName: "Marketing",
            title: "Make an impact.",
            headline: "Turn ideas into impact.",
            accent: Color(hex: 0xBCA8FA),
            icon: "megaphone",
            tasks: ["Set your campaign goals", "Plan your first creative", "Record your first result"],
            actions: ["Add campaign activity", "Plan creative", "Record result", "Add expense", "Add contact", "Set goals"]
        ),
    ]

    static let pulseNoCompanyTiles = ["Money", "Operations", "Growth"]
    static let pulseTileArts = ["money", "purchase", "goal"]

    static func pageTitle(_ destination: ShellDestination) -> String {
        destination == .add ? "Quick Adds" : destination.rawValue
    }

    static func noCompanyCopy(_ destination: ShellDestination) -> BusinessEmptyTabCopy {
        switch destination {
        case .pulse:
            return BusinessEmptyTabCopy(
                eyebrow: "YOUR BUSINESS. YOUR NEXT CHAPTER.",
                pageTitle: "Pulse",
                headline: "Big things start small.",
                body: "From your first sale to your next big milestone. Bring your business together, one Moment at a time.",
                primaryCta: "Let’s get started →",
                art: "growth"
            )
        case .moments:
            return BusinessEmptyTabCopy(
                eyebrow: "BUSINESS · DAY ONE",
                pageTitle: "Moments",
                headline: "Your next big thing starts here.",
                body: "Create a company to give your business activities a home.",
                primaryCta: "Create your company →",
                art: "layers"
            )
        case .add:
            return BusinessEmptyTabCopy(
                eyebrow: "BUSINESS · DAY ONE",
                pageTitle: "Quick Adds",
                headline: "Small actions. Big progress.",
                body: "Set up your company before recording sales, expenses or other activities.",
                primaryCta: "Set up your business →",
                art: "plus"
            )
        case .life:
            return BusinessEmptyTabCopy(
                eyebrow: "BUSINESS · DAY ONE",
                pageTitle: "Life",
                headline: "Make every day count.",
                body: "Your daily business activity will appear here once you start.",
                primaryCta: "Set up your business →",
                art: "life"
            )
        case .memory:
            return BusinessEmptyTabCopy(
                eyebrow: "BUSINESS · DAY ONE",
                pageTitle: "Memory",
                headline: "Every business has a story.",
                body: "Keep your first sale, milestones and big wins together.",
                primaryCta: "Start your story →",
                art: "memory"
            )
        }
    }

    static func noActiveMomentCopy(_ destination: ShellDestination) -> BusinessEmptyTabCopy {
        switch destination {
        case .pulse:
            return BusinessEmptyTabCopy(
                eyebrow: "DAY ONE",
                pageTitle: "Pulse",
                headline: "Let’s get your business moving.",
                body: "What are you working on? Pick a Moment to bring it to life.",
                primaryCta: "Create your first Moment →",
                art: "growth"
            )
        case .moments:
            return BusinessEmptyTabCopy(
                eyebrow: "BUSINESS · DAY ONE",
                pageTitle: "Moments",
                headline: "Make room for your next big thing.",
                body: "Create your first Moment to organize your business.",
                primaryCta: "Create your first Moment →",
                art: "layers"
            )
        case .add:
            return BusinessEmptyTabCopy(
                eyebrow: "BUSINESS · DAY ONE",
                pageTitle: "Quick Adds",
                headline: "Small actions. Big progress.",
                body: "Choose a business Moment to unlock relevant Quick Adds.",
                primaryCta: "Create your first Moment →",
                art: "plus"
            )
        case .life:
            return BusinessEmptyTabCopy(
                eyebrow: "BUSINESS · DAY ONE",
                pageTitle: "Life",
                headline: "A day full of possibilities.",
                body: "Your activity timeline starts with your first Moment.",
                primaryCta: "Create your first Moment →",
                art: "life"
            )
        case .memory:
            return BusinessEmptyTabCopy(
                eyebrow: "BUSINESS · DAY ONE",
                pageTitle: "Memory",
                headline: "Every business has a story.",
                body: "Your milestones will appear here as your business grows.",
                primaryCta: "Create your first Moment →",
                art: "memory"
            )
        }
    }

    static func unselectedCopy(_ destination: ShellDestination) -> BusinessEmptyTabCopy {
        BusinessEmptyTabCopy(
            eyebrow: "BUSINESS · NO MOMENT SELECTED",
            pageTitle: pageTitle(destination),
            headline: "Choose a Business Moment.",
            body: "Select an existing Moment to see its records and continue where you left off.",
            primaryCta: "Select a Moment",
            art: "layers"
        )
    }

    static func copyFor(_ destination: ShellDestination, scenario: BusinessEmptyScenario) -> BusinessEmptyTabCopy {
        switch scenario {
        case .noCompany: noCompanyCopy(destination)
        case .noActiveMoment: noActiveMomentCopy(destination)
        case .momentsUnselected: unselectedCopy(destination)
        }
    }

    /// Returns nil when a Moment is selected — active Business hub is out of scope for this pass.
    static func resolveScenario(
        hasCompany: Bool,
        moments: [BusinessEmptyMoment],
        selectedMomentId: String?
    ) -> BusinessEmptyScenario? {
        if !hasCompany { return .noCompany }
        if moments.isEmpty { return .noActiveMoment }
        if selectedMomentId == nil || selectedMomentId?.isEmpty == true
            || !moments.contains(where: { $0.id == selectedMomentId }) {
            return .momentsUnselected
        }
        return nil
    }

    static func artKind(_ art: String) -> String {
        switch art {
        case "growth": return "goal"
        case "layers": return "plan"
        case "plus": return "check"
        case "life": return "living"
        case "memory": return "memory"
        case "wallet", "money": return "money"
        case "package": return "purchase"
        case "truck": return "trip"
        case "factory": return "plan"
        case "store": return "purchase"
        case "megaphone": return "people"
        default: return "goal"
        }
    }
}
