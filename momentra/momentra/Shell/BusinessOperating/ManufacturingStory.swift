import SwiftUI

/// Standard Production Story (Forge & Form, `mode = manufacturing_standard`, watermark `mfgs-v3`).
enum ManufacturingStandardStory {
    static let noun = "plant"
    static let pages = ["The Business Moment", "A Business in Motion", "What the Plant Made", "Money Moving", "The Work Behind It", "The People Behind It", "What Carries Forward", "The Story So Far"]
    static let theme = OperatingSheetTheme(
        accent: Color(hex: "#F59E0B"),
        accentSoft: Color(hex: "#F59E0B"),
        canvas: Color(hex: "#090D16"),
        surface: Color(hex: "#090D16"),
        inset: Color.black.opacity(0.25),
        border: Color.white.opacity(0.08),
        ink: .white,
        body: Color(hex: "#94A3B8"),
        warning: Color(hex: "#F59E0B"),
        negative: Color(hex: "#F87171")
    )
    static let flavor = StoryFlavor.manufacturingStandard
    static let shareText = "Net sales"
    static let watermarkPrefix = "mfgs-v3"
}

/// Made-to-Order Story (Zinc & Copper, `mode = manufacturing_mto`, watermark `mto-v3`).
enum ManufacturingMtoStory {
    static let noun = "job"
    static let pages = ["The Business Moment", "A Business in Motion", "Invoiced on Confirmed Orders", "Money Moving", "The Work Behind It", "The People Behind It", "What Carries Forward", "The Story So Far"]
    static let theme = OperatingSheetTheme(
        accent: Color(hex: "#FBBF24"),
        accentSoft: Color(hex: "#F59E0B"),
        canvas: Color(hex: "#090D16"),
        surface: Color(hex: "#090D16"),
        inset: Color.black.opacity(0.25),
        border: Color.white.opacity(0.08),
        ink: .white,
        body: Color(hex: "#94A3B8"),
        warning: Color(hex: "#F59E0B"),
        negative: Color(hex: "#F87171")
    )
    static let flavor = StoryFlavor.manufacturingMto
    static let shareText = "Invoiced on orders"
    static let watermarkPrefix = "mto-v3"
    static let p1Narrative = "Quote & order ≠ revenue"
    static let p5Narrative = "Production alone posts no money"
}

extension StoryFlavor {
    static let manufacturingStandard = StoryFlavor(
        key: "manufacturing_standard",
        heroCaption: "net sales",
        readyLine: "Your plant story is ready to compose",
        composingLine: "Replaying plant output & orders…",
        emptyBody: "We found no recorded plant activity for {period}. We won’t show zeros for data we don’t have.",
        emptyRows: ["Production", "Orders", "Deliveries"],
        footer: "Every page is built from recorded plant activity. Nothing is estimated.",
        shareVerb: "Net sales",
        filterPeriods: false,
        ringChart: true
    )

    static let manufacturingMto = StoryFlavor(
        key: "manufacturing_mto",
        heroCaption: "invoiced on orders",
        readyLine: "Your job-order story is ready to compose",
        composingLine: "Replaying jobs, quotes & invoices…",
        emptyBody: "We found no recorded job activity for {period}. We won’t show zeros for data we don’t have.",
        emptyRows: ["Quotes", "Jobs", "Invoices"],
        footer: "Quote & order ≠ revenue. Production alone posts no money. Every page is built from recorded job activity.",
        shareVerb: "Invoiced on orders",
        filterPeriods: false,
        ringChart: true
    )

    var isManufacturingStandard: Bool { key == StoryFlavor.manufacturingStandard.key }
    var isManufacturingMto: Bool { key == StoryFlavor.manufacturingMto.key }
}


/// P3 RING captions. A missing target / confirmed amount renders "—" — never a fabricated zero.
enum ManufacturingStoryRing {
    static func moneyTargetCaption(_ amount: String?) -> String {
        guard let amount, !amount.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return "—" }
        return "of ₹\(amount) target"
    }

    static func acceptedTargetCaption(_ quantity: String?) -> String {
        guard let quantity, !quantity.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return "—" }
        return "of \(quantity) accepted target"
    }

    static func confirmedCaption(_ amount: String?) -> String {
        guard let amount, !amount.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return "—" }
        return "of ₹\(amount) confirmed"
    }
}
