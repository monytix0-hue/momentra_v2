import SwiftUI

/// Spice Route Restaurant Story (`mode = restaurant`, watermark `rst-v3`).
/// Ember `#EA580C` on canvas `#1C1917`. Share / hero is **"Net sales"**.
/// P3 RING renders "—" when the server value is null. Other vertical Stories stay untouched.
enum RestaurantStory {
    static let noun = "restaurant"
    static let pages = RestaurantCapture.storyPages
    static let watermarkPrefix = RestaurantCapture.watermarkPrefix
    static let shareText = "Net sales"
    static let theme = OperatingSheetTheme.restaurant
    static let flavor = StoryFlavor.restaurant
}

extension StoryFlavor {
    static let restaurant = StoryFlavor(
        key: "restaurant",
        heroCaption: "Net sales",
        readyLine: "Your {period} restaurant story is ready to compose",
        composingLine: "Replaying covers, tickets & collections…",
        emptyBody: "We found no recorded restaurant activity for {period}. We won’t show zeros for data we don’t have.",
        emptyRows: ["Sales", "Tickets", "Collections"],
        footer: "Every page is built from recorded restaurant activity. Nothing is estimated.",
        shareVerb: "Net sales",
        filterPeriods: true,
        ringChart: true
    )

    var isRestaurant: Bool { key == StoryFlavor.restaurant.key }
}
