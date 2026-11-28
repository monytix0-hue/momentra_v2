import XCTest
@testable import momentra

final class RestaurantStoryTests: XCTestCase {
    func testSpiceRoutePagesP1ToP8AndFlavor() {
        XCTAssertEqual(RestaurantStory.pages.count, 8)
        XCTAssertEqual(RestaurantStory.pages[0], "The Business Moment")
        XCTAssertEqual(RestaurantStory.pages[1], "A Business in Motion")
        XCTAssertEqual(RestaurantStory.pages[2], "What the Business Earned")
        XCTAssertEqual(RestaurantStory.pages[3], "Money Moving")
        XCTAssertEqual(RestaurantStory.pages[4], "The Work Behind It")
        XCTAssertEqual(RestaurantStory.pages[5], "The People Behind It")
        XCTAssertEqual(RestaurantStory.pages[6], "What Carries Forward")
        XCTAssertEqual(RestaurantStory.pages[7], "The Story So Far")
        XCTAssertEqual(RestaurantStory.watermarkPrefix, "rst-v3")
        XCTAssertEqual(RestaurantStory.noun, "restaurant")
        XCTAssertEqual(RestaurantStory.shareText, "Net sales")
        XCTAssertEqual(RestaurantStory.flavor.key, "restaurant")
        XCTAssertEqual(RestaurantStory.flavor.heroCaption, "Net sales")
        XCTAssertEqual(RestaurantStory.flavor.shareVerb, "Net sales")
        XCTAssertTrue(RestaurantStory.flavor.ringChart)
        XCTAssertTrue(RestaurantStory.flavor.filterPeriods)
        XCTAssertTrue(RestaurantStory.flavor.isRestaurant)
        XCTAssertEqual(StoryFlavor.restaurant.key, "restaurant")
        let share = StoryFlavor.restaurant.shareText(name: "Spice Route", periodLabel: "Nov 2026", amount: "₹12,000", heroLabel: "Net sales")
        XCTAssertTrue(share.contains("Net sales"))
        XCTAssertFalse(share.contains("invested"))
        XCTAssertFalse(RestaurantStory.flavor.periods(StoryFlavor.periodChips, allowed: nil).contains(where: { $0.code == StoryFlavor.sinceBeginning }))
    }

    func testP3RingRendersEmDashWhenValueIsNull() {
        let missing = StoryRingChartModel.from(
            StoryRingChart(kind: "RING", value: nil, max: 100.0, unit: "PERCENT", label: "Target", caption: "of period target")
        )!
        XCTAssertNil(missing.fraction)
        XCTAssertEqual(missing.center, "—")
        let hit = StoryRingChartModel.from(
            StoryRingChart(kind: "RING", value: 62.0, max: 100.0, unit: "PERCENT", label: "Target", caption: "of period target")
        )!
        XCTAssertEqual(hit.center, "62%")
        XCTAssertNotNil(hit.fraction)
    }

    func testOtherVerticalStoriesStayUntouched() {
        XCTAssertEqual(StoryFlavor.default.key, "default")
        XCTAssertEqual(StoryFlavor.default.heroCaption, "net sales")
        XCTAssertFalse(StoryFlavor.default.ringChart)
        XCTAssertEqual(StoryFlavor.marketingOwn.key, "marketing_own")
        XCTAssertTrue(StoryFlavor.marketingOwn.heroCaption.hasPrefix("invested"))
        XCTAssertEqual(StoryFlavor.manufacturingStandard.key, "manufacturing_standard")
        XCTAssertEqual(StoryFlavor.manufacturingMto.key, "manufacturing_mto")
        XCTAssertEqual(StoryFlavor.retail.key, "retail")
        XCTAssertEqual(RetailStory.watermarkPrefix, "rtl-v3")
        XCTAssertEqual(ManufacturingStandardStory.watermarkPrefix, "mfgs-v3")
        XCTAssertEqual(ManufacturingMtoStory.watermarkPrefix, "mto-v3")
        XCTAssertNotEqual(RestaurantStory.flavor.key, StoryFlavor.default.key)
        XCTAssertNotEqual(RestaurantStory.flavor.key, StoryFlavor.retail.key)
        XCTAssertEqual(RestaurantCapture.storyMode, "restaurant")
    }
}
