import XCTest
@testable import momentra

final class RetailStoryTests: XCTestCase {
    func testHarborMartPagesP1ToP8AndFlavor() {
        XCTAssertEqual(RetailStory.pages.count, 8)
        XCTAssertEqual(RetailStory.pages[0], "The Business Moment")
        XCTAssertEqual(RetailStory.pages[1], "A Business in Motion")
        XCTAssertEqual(RetailStory.pages[2], "What the Business Earned")
        XCTAssertEqual(RetailStory.pages[3], "Money Moving")
        XCTAssertEqual(RetailStory.pages[4], "The Work Behind It")
        XCTAssertEqual(RetailStory.pages[5], "The People Behind It")
        XCTAssertEqual(RetailStory.pages[6], "What Carries Forward")
        XCTAssertEqual(RetailStory.pages[7], "The Story So Far")
        XCTAssertEqual(RetailStory.watermarkPrefix, "rtl-v3")
        XCTAssertEqual(RetailStory.noun, "retail")
        XCTAssertEqual(RetailStory.shareText, "Net sales")
        XCTAssertEqual(RetailStory.flavor.key, "retail")
        XCTAssertEqual(RetailStory.flavor.heroCaption, "Net sales")
        XCTAssertEqual(RetailStory.flavor.shareVerb, "Net sales")
        XCTAssertTrue(RetailStory.flavor.ringChart)
        XCTAssertTrue(RetailStory.flavor.isRetail)
        XCTAssertEqual(StoryFlavor.retail.key, "retail")
        let share = StoryFlavor.retail.shareText(name: "Harbor Mart", periodLabel: "Nov 2026", amount: "₹12,000", heroLabel: "Net sales")
        XCTAssertTrue(share.contains("Net sales"))
        XCTAssertFalse(share.contains("invested"))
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
        XCTAssertEqual(ManufacturingStandardStory.watermarkPrefix, "mfgs-v3")
        XCTAssertEqual(ManufacturingMtoStory.watermarkPrefix, "mto-v3")
        XCTAssertNotEqual(RetailStory.flavor.key, StoryFlavor.default.key)
        XCTAssertNotEqual(RetailStory.pages[2], ManufacturingStandardStory.pages[2])
        XCTAssertNotEqual(RetailStory.pages[2], ManufacturingMtoStory.pages[2])
    }
}
