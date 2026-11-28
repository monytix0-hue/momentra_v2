import SwiftUI

/// Story chrome (theme, noun, flavor) for the OperatingStoryConfigSheet, one lookup per vertical.
///
/// The `*Story` enums (MarketingOwnStory, ClientMarketingStory, Manufacturing*Story, RetailStory,
/// RestaurantStory, ConsumerStory) already expose exactly these three fields. This extension reads
/// them in one place instead of three parallel `if isX { … }` closures re-walking the vertical list
/// at the sheet call site. Adding a vertical touches one branch here, not three.
extension BusinessOperatingVertical {
    /// Chrome for `OperatingStoryConfigSheet`.
    var storyChrome: (theme: OperatingSheetTheme, noun: String, flavor: StoryFlavor) {
        switch self {
        case .clientCampaign:
            return (.marketingClient, ClientMarketingStory.noun, .default)
        case .ownBusinessCampaign:
            return (MarketingOwnStory.theme, MarketingOwnStory.noun, MarketingOwnStory.flavor)
        case .standardProduction:
            return (ManufacturingStandardStory.theme, ManufacturingStandardStory.noun, .manufacturingStandard)
        case .madeToOrder:
            return (ManufacturingMtoStory.theme, ManufacturingMtoStory.noun, .manufacturingMto)
        case .retailStore:
            return (.retail, RetailStory.noun, RetailStory.flavor)
        case .restaurantFood:
            return (.restaurant, RestaurantStory.noun, RestaurantStory.flavor)
        case .consumerService:
            return (ConsumerStory.theme, ConsumerStory.noun, ConsumerStory.flavor)
        case .distributionDealership:
            return (.distribution, "Distribution", .default)
        case .tradingWholesale:
            return (.trading, "Trading", .default)
        }
    }
}
