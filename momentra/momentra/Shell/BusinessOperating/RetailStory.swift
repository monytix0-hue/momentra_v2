import SwiftUI

/// Harbor Mart Retail Story (`mode = retail`, watermark `rtl-v3`).
/// Rose `#F43F5E` on canvas `#0B0A1F`. Share / hero is **"Net sales"**.
/// P3 RING renders "—" when the server value is null. Other vertical Stories stay untouched.
enum RetailStory {
    static let noun = "retail"
    static let pages = RetailCapture.storyPages
    static let watermarkPrefix = RetailCapture.watermarkPrefix
    static let shareText = "Net sales"
    static let theme = OperatingSheetTheme.retail
    static let flavor = StoryFlavor.retail
}

extension StoryFlavor {
    static let retail = StoryFlavor(
        key: "retail",
        heroCaption: "Net sales",
        readyLine: "Your {period} retail story is ready to compose",
        composingLine: "Replaying stock, sales & collections…",
        emptyBody: "We found no recorded store activity for {period}. We won’t show zeros for data we don’t have.",
        emptyRows: ["Sales", "Stock", "Collections"],
        footer: "Every page is built from recorded store activity. Nothing is estimated.",
        shareVerb: "Net sales",
        filterPeriods: false,
        ringChart: true
    )

    var isRetail: Bool { key == StoryFlavor.retail.key }
}
