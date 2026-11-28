import SwiftUI

/// BrightCare Consumer Services Story (`mode = consumer`, watermark `svc-v3`).
/// Teal `#0D9488` / lime `#84CC16` on canvas `#042F2E`. Share / hero is **"Net sales"**.
/// P3 RING renders "—" when the server value is null. Other vertical Stories stay untouched.
enum ConsumerStory {
    static let noun = "service"
    static let pages = ConsumerCapture.storyPages
    static let watermarkPrefix = ConsumerCapture.watermarkPrefix
    static let shareText = "Net sales"
    static let theme = OperatingSheetTheme.consumerService
    static let flavor = StoryFlavor.consumer
}

extension StoryFlavor {
    static let consumer = StoryFlavor(
        key: "consumer",
        heroCaption: "Net sales",
        readyLine: "Your {period} service story is ready to compose",
        composingLine: "Replaying bookings, charges & collections…",
        emptyBody: "We found no recorded service activity for {period}. We won’t show zeros for data we don’t have.",
        emptyRows: ["Charges", "Bookings", "Collections"],
        footer: "Every page is built from recorded service activity. Booking and completion are never revenue. Nothing is estimated.",
        shareVerb: "Net sales",
        filterPeriods: true,
        ringChart: true
    )

    var isConsumer: Bool { key == StoryFlavor.consumer.key }
}
