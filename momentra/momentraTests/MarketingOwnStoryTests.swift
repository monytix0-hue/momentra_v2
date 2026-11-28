import XCTest
import SwiftUI
@testable import momentra

/// Own campaign story (MKTO-STORY `5:42383`–`5:43161`) — APK `StoryFlavorTest` parity.
final class MarketingOwnStoryTests: XCTestCase {
    func testOwnStoryPagesAndFrames() {
        XCTAssertEqual(MarketingOwnStory.pages.count, 8)
        XCTAssertEqual(MarketingOwnStory.pages.first, "The Business Moment")
        XCTAssertEqual(MarketingOwnStory.pages[2], "What the Business Earned")
        XCTAssertEqual(MarketingOwnStory.chapterFigma.count, 8)
        XCTAssertEqual(MarketingOwnStory.configFigma, "5:42383")
        XCTAssertEqual(MarketingOwnStory.shareFigma, "5:43161")
        XCTAssertEqual(MarketingOwnStory.noun, "campaign")
    }

    func testOwnStoryIndigoChrome() {
        let t = MarketingOwnStory.theme
        XCTAssertEqual(t.accent, Color(hex: "#6366F1"))
        XCTAssertEqual(t.canvas, Color(hex: "#0B0B1E"))
        XCTAssertEqual(t.inset, Color(hex: "#1E1B4B"))
        XCTAssertEqual(t.body, Color(hex: "#C7D2FE"))
        XCTAssertEqual(t.accentSoft, Color(hex: "#A5B4FC"))
    }

    func testOwnFlavorCopy() {
        let f = StoryFlavor.marketingOwn
        XCTAssertEqual(f.heroCaption, "invested · own campaigns")
        XCTAssertEqual(f.ready("This month"), "Your own-campaign story is ready to compose")
        XCTAssertEqual(f.composingLine, "Replaying campaigns & deliverables…")
        XCTAssertEqual(f.emptyRows, ["Spend", "Enquiries", "Vendor bills"])
        XCTAssertTrue(f.ringChart)
        XCTAssertEqual(
            f.shareText(name: "Harbor & Loom", periodLabel: "Nov 2026", amount: "₹120000", heroLabel: "Invested"),
            "Harbor & Loom · Nov 2026 · 8 slides\n₹120000 invested\nRecorded activity only."
        )
    }

    func testDefaultFlavorUnchanged() {
        let f = StoryFlavor.default
        XCTAssertEqual(f.heroCaption, "net sales")
        XCTAssertEqual(f.ready("This month"), "Your This month story is ready to compose")
        XCTAssertEqual(f.composingLine, "Replaying stock & orders…")
        XCTAssertEqual(f.emptyRows, ["Trades", "Revenue", "Payouts"])
        XCTAssertFalse(f.ringChart)
        XCTAssertEqual(
            f.shareText(name: "Acme", periodLabel: "Nov", amount: "₹10", heroLabel: "Net sales"),
            "Acme · Nov · 8 slides\n₹10 — Net sales\nRecorded activity only."
        )
        XCTAssertEqual(f.periods(StoryFlavor.periodChips, allowed: ["THIS_MONTH"]).count, 6)
    }

    func testOwnPeriodsDropSinceBeginning() {
        let chips = StoryFlavor.periodChips + [("Since beginning", "SINCE_BEGINNING")]
        let f = StoryFlavor.marketingOwn
        XCTAssertEqual(f.periods(chips, allowed: nil).map(\.code), StoryFlavor.periodChips.map(\.code))
        XCTAssertEqual(f.periods(chips, allowed: ["THIS_MONTH", "LAST_MONTH", "SINCE_BEGINNING"]).map(\.code), ["THIS_MONTH", "LAST_MONTH"])
        XCTAssertEqual(f.periods(chips, allowed: ["SINCE_BEGINNING"]).map(\.code), StoryFlavor.periodChips.map(\.code))
    }

    func testRingChartModel() {
        let half = StoryRingChartModel.from(StoryRingChart(kind: "RING", value: 62.4, max: 100, unit: "PERCENT", label: "Budget used", caption: "of ₹2L"))
        XCTAssertEqual(half?.center, "62%")
        XCTAssertEqual(half?.fraction ?? -1, 0.624, accuracy: 0.0001)
        XCTAssertEqual(half?.label, "Budget used")
        XCTAssertEqual(half?.caption, "of ₹2L")
        let over = StoryRingChartModel.from(StoryRingChart(kind: "ring", value: 130, max: 100, unit: nil, label: nil, caption: " "))
        XCTAssertEqual(over?.fraction, 1)
        XCTAssertEqual(over?.center, "130%")
        XCTAssertNil(over?.caption)
        let under = StoryRingChartModel.from(StoryRingChart(kind: "RING", value: -5, max: 100, unit: nil, label: nil, caption: nil))
        XCTAssertEqual(under?.fraction, 0)
        let none = StoryRingChartModel.from(StoryRingChart(kind: "RING", value: nil, max: 100, unit: nil, label: "Budget used", caption: nil))
        XCTAssertNil(none?.fraction)
        XCTAssertEqual(none?.center, "—")
        XCTAssertNil(StoryRingChartModel.from(StoryRingChart(kind: "BAR", value: 1, max: 2, unit: nil, label: nil, caption: nil)))
        XCTAssertNil(StoryRingChartModel.from(nil))
    }

    func testStoryPageDecodesChart() throws {
        let json = #"{"pageId":"P3","title":"What the Business Earned","chart":{"kind":"RING","value":40,"max":100,"unit":"PERCENT","label":"Budget used","caption":"of ₹5,00,000 budget"}}"#
        let page = try JSONDecoder().decode(TradingStoryPagePayload.self, from: Data(json.utf8))
        XCTAssertEqual(page.chart?.kind, "RING")
        XCTAssertEqual(StoryRingChartModel.from(page.chart)?.center, "40%")
        let noChart = try JSONDecoder().decode(TradingStoryPagePayload.self, from: Data(#"{"pageId":"P1","title":"x"}"#.utf8))
        XCTAssertNil(noChart.chart)
    }
}
