import XCTest
import SwiftUI
@testable import momentra

final class ManufacturingStoryTests: XCTestCase {
    func testStandardAndMtoFlavorsNeverFallThroughToTradingCopy() {
        let s = StoryFlavor.manufacturingStandard
        let m = StoryFlavor.manufacturingMto
        let d = StoryFlavor.default
        let own = StoryFlavor.marketingOwn
        XCTAssertEqual(s.key, "manufacturing_standard")
        XCTAssertEqual(m.key, "manufacturing_mto")
        XCTAssertEqual(s.heroCaption, "net sales")
        XCTAssertEqual(m.heroCaption, "invoiced on orders")
        XCTAssertTrue(s.ringChart)
        XCTAssertTrue(m.ringChart)
        XCTAssertFalse(d.ringChart)
        let standardShare = s.shareText(name: "Forge plant", periodLabel: "Oct", amount: "₹3.8L", heroLabel: "Net sales")
        XCTAssertTrue(standardShare.contains("Net sales"))
        XCTAssertFalse(standardShare.contains("Invoiced on orders"))
        let mtoShare = m.shareText(name: "Zinc shop", periodLabel: "Oct", amount: "₹2.1L", heroLabel: "Invoiced on orders")
        XCTAssertTrue(mtoShare.contains("Invoiced on orders"))
        XCTAssertFalse(mtoShare.contains("invested"))
        XCTAssertTrue(m.footer.contains("Production alone posts no money") || m.footer.contains("Quote & order"))
        XCTAssertTrue(m.ready("Oct 2026").contains("job-order"))
        XCTAssertTrue(s.ready("Oct 2026").contains("plant story"))
        XCTAssertEqual(d.heroCaption, "net sales")
        XCTAssertFalse(d.ringChart)
        XCTAssertTrue(own.heroCaption.hasPrefix("invested"))
        XCTAssertEqual(d.key, "default")
        XCTAssertEqual(own.key, "marketing_own")
        XCTAssertEqual(ManufacturingStandardStory.watermarkPrefix, "mfgs-v3")
        XCTAssertEqual(ManufacturingMtoStory.watermarkPrefix, "mto-v3")
        XCTAssertEqual(ManufacturingStandardStory.noun, "plant")
        XCTAssertEqual(ManufacturingMtoStory.noun, "job")
        XCTAssertEqual(ManufacturingStandardStory.pages.count, 8)
        XCTAssertEqual(ManufacturingMtoStory.pages.count, 8)
        XCTAssertEqual(ManufacturingStandardStory.pages[2], "What the Plant Made")
        XCTAssertEqual(ManufacturingMtoStory.pages[2], "Invoiced on Confirmed Orders")
        XCTAssertEqual(ManufacturingMtoStory.p1Narrative, "Quote & order ≠ revenue")
        XCTAssertEqual(ManufacturingMtoStory.p5Narrative, "Production alone posts no money")
        XCTAssertEqual(ManufacturingStandardStory.theme.accent, Color(hex: "#F59E0B"))
        XCTAssertEqual(ManufacturingStandardStory.theme.canvas, Color(hex: "#090D16"))
        XCTAssertEqual(ManufacturingMtoStory.theme.accent, Color(hex: "#FBBF24"))
        XCTAssertEqual(ManufacturingMtoStory.theme.accentSoft, Color(hex: "#F59E0B"))
        XCTAssertEqual(ManufacturingMtoStory.theme.canvas, Color(hex: "#090D16"))
        XCTAssertEqual(ManufacturingStandardStory.shareText, "Net sales")
        XCTAssertEqual(ManufacturingMtoStory.shareText, "Invoiced on orders")
    }

    func testP3RingRendersEmDashWhenValueIsNull() {
        let standard = StoryRingChartModel.from(
            StoryRingChart(kind: "RING", value: 40.0, max: 100.0, unit: "PERCENT", label: "Accepted", caption: "of 200 accepted target")
        )!
        XCTAssertEqual(standard.center, "40%")
        XCTAssertEqual(standard.caption, "of 200 accepted target")
        let missing = StoryRingChartModel.from(
            StoryRingChart(kind: "RING", value: nil, max: 100.0, unit: "PERCENT", label: "Invoiced", caption: "of ₹X confirmed")
        )!
        XCTAssertNil(missing.fraction)
        XCTAssertEqual(missing.center, "—")
        let revenueTarget = StoryRingChartModel.from(
            StoryRingChart(kind: "RING", value: 50.0, max: 100.0, unit: "PERCENT", label: "Sales", caption: "of ₹8L target")
        )!
        XCTAssertEqual(revenueTarget.caption, "of ₹8L target")
        XCTAssertNotNil(StoryRingChartModel.from(
            StoryRingChart(kind: "RING", value: 0.0, max: 100.0, unit: "PERCENT", label: "x", caption: "of ₹X confirmed")
        ))
        XCTAssertEqual(ManufacturingStoryRing.moneyTargetCaption(nil), "—")
        XCTAssertEqual(ManufacturingStoryRing.acceptedTargetCaption(nil), "—")
        XCTAssertEqual(ManufacturingStoryRing.confirmedCaption(nil), "—")
        XCTAssertEqual(ManufacturingStoryRing.moneyTargetCaption("8L"), "of ₹8L target")
        XCTAssertEqual(ManufacturingStoryRing.acceptedTargetCaption("200"), "of 200 accepted target")
        XCTAssertEqual(ManufacturingStoryRing.confirmedCaption("X"), "of ₹X confirmed")
    }

    func testTradingDistributionAndMarketingStoriesStayUntouched() {
        XCTAssertEqual(StoryFlavor.default.key, "default")
        XCTAssertEqual(StoryFlavor.marketingOwn.key, "marketing_own")
        XCTAssertEqual(StoryFlavor.default.heroCaption, "net sales")
        XCTAssertFalse(StoryFlavor.default.ringChart)
        XCTAssertTrue(StoryFlavor.marketingOwn.ringChart)
        XCTAssertEqual(ClientMarketingStory.noun, "campaign")
    }
}
