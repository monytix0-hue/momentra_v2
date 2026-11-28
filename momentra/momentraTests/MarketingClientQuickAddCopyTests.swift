import XCTest
@testable import momentra

/// MKT Client Quick Add copy, utilities and money helpers (APK `MarketingClientQuickAddCopyTest` parity).
final class MarketingClientQuickAddCopyTests: XCTestCase {

    private func activity(_ id: String, _ title: String, _ type: String = "UPDATE", at: String) -> OperatingActivityPayload {
        let json = #"{"id":"\#(id)","title":"\#(title)","eventType":"\#(type)","occurredAt":"\#(at)"}"#
        return try! JSONDecoder().decode(OperatingActivityPayload.self, from: Data(json.utf8))
    }

    func testDynamicCtas() {
        XCTAssertEqual(MarketingClientQuickAddCopy.updateCta("Risk"), "Post risk")
        XCTAssertEqual(MarketingClientQuickAddCopy.updateCta("Update"), "Post update")
        XCTAssertEqual(MarketingClientQuickAddCopy.decisionCta("Delegate"), "Delegate decision")
        XCTAssertEqual(MarketingClientQuickAddCopy.revisionCta(nextVersion: 3), "Save revision v3")
        XCTAssertEqual(MarketingClientQuickAddCopy.holdCta("CH-2"), "Hold campaign · CH-2")
        XCTAssertEqual(MarketingClientQuickAddCopy.transferCta(nil), "Confirm transfer")
    }

    func testMetricUnitsAndAttribution() {
        XCTAssertEqual(MarketingClientQuickAddCopy.metricUnit("ctr"), "%")
        XCTAssertEqual(MarketingClientQuickAddCopy.metricUnit("ROAS"), "x")
        XCTAssertEqual(MarketingClientQuickAddCopy.metricUnit("CPL"), "INR")
        XCTAssertEqual(MarketingClientQuickAddCopy.metricUnit("LEADS"), "count")
        XCTAssertTrue(MarketingClientQuickAddCopy.needsAttribution("ATTRIBUTED_SALES"))
        XCTAssertFalse(MarketingClientQuickAddCopy.needsAttribution("LEADS"))
    }

    func testEmptyStateFrames() {
        XCTAssertEqual(MarketingClientQuickAddCopy.paymentEmptyFigma, "57:15846")
        XCTAssertEqual(MarketingClientQuickAddCopy.collectionEmptyFigma, "57:15917")
        XCTAssertEqual(MarketingClientQuickAddCopy.servicesBrowserFigma, "5:33019")
    }

    func testMoneyHelpers() {
        XCTAssertEqual(MarketingMoney.clean("₹2,50,000"), "250000")
        XCTAssertEqual(MarketingMoney.clean("  "), nil)
        XCTAssertEqual(MarketingMoney.formatInr(Decimal(250000)), "₹2,50,000")
    }

    func testUtilitiesHoldStateAndSlips() {
        let rows = [
            activity("1", "Campaign hold · CH-1", at: "2026-11-01T10:00:00Z"),
            activity("2", "Campaign resumed", at: "2026-11-05T10:00:00Z"),
            activity("3", "Campaign hold · CH-2", at: "2026-11-20T10:00:00Z"),
            activity("4", "Budget transfer · TRF-001 · Meta → Google", "REVISION", at: "2026-11-21T10:00:00Z"),
        ]
        XCTAssertTrue(MarketingClientUtilities.isHeld(rows))
        XCTAssertFalse(MarketingClientUtilities.isHeld(Array(rows.prefix(2))))
        XCTAssertEqual(MarketingClientUtilities.holdSlip(rows), "CH-3")
        XCTAssertEqual(MarketingClientUtilities.transferSlip(rows), "TRF-002")
        XCTAssertTrue(MarketingClientUtilities.isUtility(" reprint "))
        XCTAssertFalse(MarketingClientUtilities.isUtility("SPEND"))
    }

    func testUtilityValidationAndDrafts() {
        XCTAssertEqual(MarketingClientUtilities.validateHold(reason: " ", resume: false), ["reason": "Add a reason for the hold."])
        XCTAssertTrue(MarketingClientUtilities.validateHold(reason: "", resume: true).isEmpty)
        XCTAssertEqual(MarketingClientUtilities.validateTransfer(from: "Meta", to: "meta", amount: "100")["channelMoves"],
                       "A channel transfer must net to zero.")
        XCTAssertNotNil(MarketingClientUtilities.validateTransfer(from: "Meta", to: "Google", amount: "0")["amount"])

        let hold = MarketingClientDrafts.hold(resume: false, reason: "Client request", heldBy: "Asha", linkedActivityId: nil, slip: "CH-1", idempotencyKey: "h")
        XCTAssertEqual(hold.eventType, "UPDATE")
        XCTAssertEqual(hold.contract?.updateType, "HOLD")
        XCTAssertEqual(hold.contract?.holdStatus, "HELD")
        XCTAssertEqual(hold.title, "Campaign hold · CH-1")

        let t = MarketingClientDrafts.transfer(from: "Meta", to: "Google", amount: "5,000", note: nil, slip: "TRF-001", idempotencyKey: "t")
        XCTAssertEqual(t.eventType, "REVISION")
        XCTAssertEqual(t.revisionKind, "CHANNEL_ALLOCATION")
        XCTAssertEqual(t.contract?.channelMoves?.map(\.amount), ["-5000", "5000"])
    }
}
