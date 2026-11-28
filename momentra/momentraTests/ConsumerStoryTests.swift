import XCTest
@testable import momentra

final class ConsumerStoryTests: XCTestCase {
    func testConsumerPagesP1ToP8AndFlavor() {
        XCTAssertEqual(ConsumerStory.pages.count, 8)
        XCTAssertEqual(ConsumerStory.pages[0], "The Business Moment")
        XCTAssertEqual(ConsumerStory.pages[1], "A Business in Motion")
        XCTAssertEqual(ConsumerStory.pages[2], "What the Business Earned")
        XCTAssertEqual(ConsumerStory.pages[3], "Money Moving")
        XCTAssertEqual(ConsumerStory.pages[4], "The Work Behind It")
        XCTAssertEqual(ConsumerStory.pages[5], "The People Behind It")
        XCTAssertEqual(ConsumerStory.pages[6], "What Carries Forward")
        XCTAssertEqual(ConsumerStory.pages[7], "The Story So Far")
        XCTAssertEqual(ConsumerStory.watermarkPrefix, "svc-v3")
        XCTAssertEqual(ConsumerStory.noun, "service")
        XCTAssertEqual(ConsumerStory.shareText, "Net sales")
        XCTAssertEqual(ConsumerStory.flavor.key, "consumer")
        XCTAssertEqual(ConsumerStory.flavor.heroCaption, "Net sales")
        XCTAssertEqual(ConsumerStory.flavor.shareVerb, "Net sales")
        XCTAssertTrue(ConsumerStory.flavor.ringChart)
        XCTAssertTrue(ConsumerStory.flavor.filterPeriods)
        XCTAssertTrue(ConsumerStory.flavor.isConsumer)
        XCTAssertEqual(StoryFlavor.consumer.key, "consumer")
        let share = StoryFlavor.consumer.shareText(name: "BrightCare", periodLabel: "Nov 2026", amount: "₹2,400", heroLabel: "Net sales")
        XCTAssertTrue(share.contains("Net sales"))
        XCTAssertFalse(share.contains("invested"))
        XCTAssertFalse(ConsumerStory.flavor.periods(StoryFlavor.periodChips, allowed: nil).contains(where: { $0.code == StoryFlavor.sinceBeginning }))
    }

    func testP3RingRendersEmDashWhenValueIsNull() {
        let missing = StoryRingChartModel.from(
            StoryRingChart(kind: "RING", value: nil, max: 100.0, unit: "PERCENT", label: "Net sales", caption: "of studio target")
        )!
        XCTAssertNil(missing.fraction)
        XCTAssertEqual(missing.center, "—")
        XCTAssertEqual(missing.label, "Net sales")
        let hit = StoryRingChartModel.from(
            StoryRingChart(kind: "RING", value: 62.0, max: 100.0, unit: "PERCENT", label: "Net sales", caption: "of studio target")
        )!
        XCTAssertEqual(hit.center, "62%")
        XCTAssertNotNil(hit.fraction)
    }

    func testOtherVerticalStoriesStayUntouched() {
        XCTAssertEqual(StoryFlavor.default.key, "default")
        XCTAssertFalse(StoryFlavor.default.ringChart)
        XCTAssertEqual(StoryFlavor.marketingOwn.key, "marketing_own")
        XCTAssertEqual(StoryFlavor.manufacturingStandard.key, "manufacturing_standard")
        XCTAssertEqual(StoryFlavor.manufacturingMto.key, "manufacturing_mto")
        XCTAssertEqual(StoryFlavor.retail.key, "retail")
        XCTAssertEqual(StoryFlavor.restaurant.key, "restaurant")
        XCTAssertEqual(RetailStory.watermarkPrefix, "rtl-v3")
        XCTAssertEqual(RestaurantStory.watermarkPrefix, "rst-v3")
        XCTAssertNotEqual(ConsumerStory.flavor.key, StoryFlavor.default.key)
        XCTAssertNotEqual(ConsumerStory.flavor.key, StoryFlavor.retail.key)
        XCTAssertNotEqual(ConsumerStory.flavor.key, StoryFlavor.restaurant.key)
        XCTAssertEqual(ConsumerCapture.storyMode, "consumer")
    }
}
