import XCTest
@testable import momentra

final class RetailCaptureTests: XCTestCase {
    func testDraftIdempotencyKeyIsPreservedUntilRotatedByCaller() {
        let key = "rtl-draft-1"
        let park = RetailCapture.parkDraft(
            title: "Parked bill",
            amount: "120",
            entryMode: "Quick amount",
            lines: nil,
            idempotencyKey: key
        )
        XCTAssertEqual(park.idempotencyKey, key)
        XCTAssertEqual(park.eventType, "HOLD")
        XCTAssertEqual(RetailCapture.preservedIdempotencyKey(key), key)
        XCTAssertNil(RetailCapture.preservedIdempotencyKey("  "))
        let next = UUID().uuidString
        let retry = RetailCapture.parkDraft(
            title: "Parked bill",
            amount: "120",
            entryMode: "QUICK",
            lines: nil,
            idempotencyKey: key
        )
        XCTAssertEqual(retry.idempotencyKey, key)
        XCTAssertNotEqual(next, key)
    }

    func testParkChargeVoidAndTransferDrafts() {
        let park = RetailCapture.parkDraft(
            title: "Hold cart",
            amount: nil,
            entryMode: "ITEMIZED",
            lines: [OperatingLineInput(itemName: "Milk", quantity: "2", unitPrice: "40", tracked: true)],
            channelName: "Counter 1"
        )
        XCTAssertEqual(park.eventType, "HOLD")
        XCTAssertEqual(park.contract?.holdStatus, "HELD")
        XCTAssertEqual(park.contract?.parkedBillStatus, "PARKED")
        XCTAssertEqual(park.contract?.entryMode, "ITEMIZED")
        XCTAssertEqual(park.contract?.paymentState, "NONE")
        XCTAssertEqual(park.lines?.first?.tracked, true)

        let charge = RetailCapture.chargeDraft(
            eventId: "evt-parked",
            paymentState: "RECEIVED",
            channelName: "Counter 1",
            counterpartyName: nil,
            entryMode: "ITEMIZED",
            idempotencyKey: "k2"
        )
        XCTAssertEqual(charge.eventType, "SALE")
        XCTAssertEqual(charge.revisesEventId, "evt-parked")
        XCTAssertEqual(charge.contract?.parkedBillStatus, "CHARGED")
        XCTAssertEqual(charge.contract?.holdStatus, "RELEASED")
        XCTAssertEqual(charge.contract?.paymentState, "RECEIVED")
        XCTAssertNil(charge.amount)
        XCTAssertEqual(charge.idempotencyKey, "k2")

        let voided = RetailCapture.voidDraft(eventId: "evt-parked")
        XCTAssertEqual(voided.eventType, "SALE")
        XCTAssertEqual(voided.revisesEventId, "evt-parked")
        XCTAssertEqual(voided.contract?.parkedBillStatus, "VOIDED")
        XCTAssertNil(voided.amount)

        let transfer = RetailCapture.transferDraft(
            title: "Move rice",
            quantity: "5",
            unit: "kg",
            transferFromName: "Front",
            transferToName: "Back",
            itemName: "Rice"
        )
        XCTAssertEqual(transfer.eventType, "TRANSFER")
        XCTAssertNil(transfer.amount)
        XCTAssertEqual(transfer.quantity, "5")
        XCTAssertEqual(transfer.contract?.stockAction, "TRANSFER")
        XCTAssertEqual(transfer.contract?.transferFromName, "Front")
        XCTAssertEqual(transfer.contract?.transferToName, "Back")
        XCTAssertEqual(RetailCapture.validateTransfer(.init(transferFromName: "Front", transferToName: "Front", quantity: "5")).isEmpty, false)
        XCTAssertTrue(RetailCapture.validateTransfer(.init(transferFromName: "Front", transferToName: "Back", quantity: "5")).isEmpty)
        XCTAssertEqual(RetailCapture.reprintKind, "INVOICE")
    }

    func testPosTrackedVsQuickAmountAndNamedCredit() {
        let tracked = OperatingLineInput(itemName: "SKU-1", quantity: "1", unitPrice: "50", masterId: "m1", tracked: true)
        let itemized = RetailCapture.validatePos(.init(
            entryMode: "ITEMIZED",
            lines: [tracked],
            paymentState: "RECEIVED",
            channelName: "Counter"
        ))
        XCTAssertTrue(itemized.isEmpty)
        XCTAssertTrue(RetailCapture.shouldTrackLine(tracked, masters: [], itemized: true))
        XCTAssertFalse(RetailCapture.shouldTrackLine(tracked, masters: [], itemized: false))

        let quickTracked = RetailCapture.validatePos(.init(
            entryMode: "QUICK",
            amount: "100",
            lines: [tracked],
            paymentState: "RECEIVED",
            channelName: "Counter"
        ))
        XCTAssertEqual(quickTracked["lines"], "A quick amount never moves stock.")

        let quickOk = RetailCapture.validatePos(.init(
            entryMode: "Quick amount",
            amount: "100",
            paymentState: "RECEIVED",
            channelName: "Counter"
        ))
        XCTAssertTrue(quickOk.isEmpty)
        XCTAssertTrue(RetailCapture.applyTracked([tracked], masters: [], itemized: false).allSatisfy { $0.tracked == nil })

        let credit = RetailCapture.validatePos(.init(
            entryMode: "ITEMIZED",
            lines: [tracked],
            paymentState: "PAY_LATER",
            channelName: "Counter"
        ))
        XCTAssertEqual(credit[RetailCapture.fieldCounterparty], "Credit and unpaid balances need a named customer.")

        let named = RetailCapture.validatePos(.init(
            entryMode: "ITEMIZED",
            lines: [tracked],
            paymentState: "PAY_LATER",
            counterpartyName: "Priya",
            channelName: "Counter"
        ))
        XCTAssertTrue(named.isEmpty)
        XCTAssertEqual(RetailCapture.orderStatusWire("Confirmed"), "CONFIRMED")
        XCTAssertTrue(RetailCapture.isPurchaseOrder(mode: "PURCHASE_ORDER", orderSideLabel: nil))
        XCTAssertEqual(RetailCapture.orderSideWire(mode: "PURCHASE_ORDER", orderSideLabel: nil), "PURCHASE")
        XCTAssertEqual(RetailCapture.orderSideWire(mode: "ORDER", orderSideLabel: "Sales"), "SALE")
    }

    func testEighteenHarborMartTitlesAndP06GstToggle() {
        let titles = RetailCapture.widgetTitles
        XCTAssertEqual(titles.count, 18)
        XCTAssertEqual(titles["P01"], "Target & Budget")
        XCTAssertEqual(titles["P02"], "Finance")
        XCTAssertEqual(titles["P03"], "Payment Readiness")
        XCTAssertEqual(titles["P04"], "Needs Attention")
        XCTAssertEqual(titles["P05"], "Activity")
        XCTAssertEqual(titles["P06"], "GST Position")
        XCTAssertEqual(titles["M01"], "My Retail Business")
        XCTAssertEqual(titles["M02"], "People")
        XCTAssertEqual(titles["M03"], "Business Network")
        XCTAssertEqual(titles["M04"], "Open Commitments")
        XCTAssertEqual(titles["L01"], "Current Business")
        XCTAssertEqual(titles["L02"], "Sales & Orders")
        XCTAssertEqual(titles["L03"], "Money Moving")
        XCTAssertEqual(titles["L04"], "Operations / Stock")
        XCTAssertEqual(titles["ME01"], "Monthly Memory")
        XCTAssertEqual(titles["ME02"], "Money Memory")
        XCTAssertEqual(titles["ME03"], "People & Activity")
        XCTAssertEqual(titles["ME04"], "Patterns & Decisions")
        XCTAssertFalse(titles.values.contains("Dealers & Channels"))
        XCTAssertFalse(titles.values.contains("Fulfilment"))
        XCTAssertEqual(RetailCapture.title("M2"), "People")
        XCTAssertEqual(RetailCapture.title("L2"), "Sales & Orders")
        XCTAssertEqual(RetailCapture.canonicalId("fulfilment"), "ME03")
        XCTAssertEqual(RetailCapture.title("ME3"), "People & Activity")
        XCTAssertTrue(RetailCapture.isHiddenGst("P06", gstTracking: "NO"))
        XCTAssertFalse(RetailCapture.isHiddenGst("P06", gstTracking: "YES"))
        XCTAssertEqual(RetailCapture.visibleWidgetIds("YES").count, 18)
        XCTAssertEqual(RetailCapture.visibleWidgetIds("NO").count, 17)
        XCTAssertFalse(RetailCapture.visibleWidgetIds("NO").contains("P06"))
        XCTAssertEqual(RetailQuickAddCopy.title("SALE"), "POS Sale")
        XCTAssertEqual(RetailQuickAddCopy.title("HOLD"), "Park bill")
        XCTAssertEqual(RetailQuickAddCopy.title("TRANSFER"), "Transfer stock")
        XCTAssertEqual(RetailQuickAddCopy.title("REPRINT"), "Reprint receipt")
        XCTAssertEqual(RetailQuickAddCopy.title("PURCHASE_ORDER"), "Purchase Order")
        XCTAssertEqual(RetailQuickAddCopy.title("ORDER"), "Sales Order")
        XCTAssertTrue(RetailCapture.isRetail("RETAIL_STORE"))
        XCTAssertFalse(RetailCapture.isRetail("TRADING_WHOLESALE"))
    }

    func testParkedRecallAndPostedSaleReprintEligibility() throws {
        let parked = try decodeActivity("""
        {"id":"p1","title":"Parked cart","eventType":"SALE","occurredAt":"2026-11-26T10:00:00Z","amount":"80","channelName":"Counter 1","counterpartyName":"Asha","parkedBillStatus":"PARKED","holdStatus":"HELD","entryMode":"ITEMIZED","lines":[{"itemName":"Milk","quantity":"2","unitPrice":"40","tracked":true}]}
        """)
        XCTAssertTrue(RetailCapture.isParkedActivity(parked))
        XCTAssertFalse(RetailCapture.isPostedSaleForReprint(parked))
        let recall = RetailCapture.recall(parked)
        XCTAssertEqual(recall.eventId, "p1")
        XCTAssertEqual(recall.channelName, "Counter 1")
        XCTAssertEqual(recall.lines.first?.itemName, "Milk")
        XCTAssertEqual(recall.lines.first?.tracked, true)

        let posted = try decodeActivity("""
        {"id":"s1","title":"POS sale","eventType":"SALE","occurredAt":"2026-11-26T11:00:00Z","amount":"80","parkedBillStatus":"CHARGED","paymentState":"RECEIVED"}
        """)
        XCTAssertFalse(RetailCapture.isParkedActivity(posted))
        XCTAssertTrue(RetailCapture.isPostedSaleForReprint(posted))

        let voided = try decodeActivity("""
        {"id":"v1","title":"Voided","eventType":"SALE","occurredAt":"2026-11-26T11:00:00Z","parkedBillStatus":"VOIDED"}
        """)
        XCTAssertFalse(RetailCapture.isParkedActivity(voided))
        XCTAssertFalse(RetailCapture.isPostedSaleForReprint(voided))

        let held = try decodeActivity("""
        {"id":"h1","title":"Hold","eventType":"HOLD","occurredAt":"2026-11-26T11:00:00Z","holdStatus":"HELD"}
        """)
        XCTAssertTrue(RetailCapture.isParkedActivity(held))

        let tradingHold = try decodeActivity("""
        {"id":"t1","title":"Trading hold","eventType":"UPDATE","occurredAt":"2026-11-26T11:00:00Z","holdStatus":"HELD"}
        """)
        XCTAssertFalse(RetailCapture.isParkedActivity(tradingHold))

        XCTAssertEqual(RetailCapture.fieldForServerMessage("channelName is required"), RetailCapture.fieldChannel)
        XCTAssertEqual(RetailCapture.fieldForServerMessage("named customer required"), RetailCapture.fieldCounterparty)
    }

    private func decodeActivity(_ json: String) throws -> OperatingActivityPayload {
        try JSONDecoder().decode(OperatingActivityPayload.self, from: Data(json.utf8))
    }
}
