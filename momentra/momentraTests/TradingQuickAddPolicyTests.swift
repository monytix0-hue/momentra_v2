import XCTest
@testable import momentra

final class TradingQuickAddPolicyTests: XCTestCase {

    func testPaymentMatrixVisibility() {
        let paid = TradingQuickAddPolicy.purchaseFields(itemized: false, paymentState: "Paid", receiptState: "AWAITING")
        XCTAssertFalse(paid.showPaidNow)
        XCTAssertFalse(paid.showPaymentDue)
        XCTAssertFalse(paid.showReceiptState)

        let part = TradingQuickAddPolicy.purchaseFields(itemized: false, paymentState: "Part paid", receiptState: "AWAITING")
        XCTAssertTrue(part.showPaidNow)
        XCTAssertTrue(part.showPaymentDue)

        let later = TradingQuickAddPolicy.purchaseFields(itemized: false, paymentState: "Pay later", receiptState: "AWAITING")
        XCTAssertFalse(later.showPaidNow)
        XCTAssertTrue(later.showPaymentDue)
    }

    func testItemizedReceiptMatrix() {
        let fully = TradingQuickAddPolicy.purchaseFields(itemized: true, paymentState: "Pay later", receiptState: "Fully received")
        XCTAssertTrue(fully.showReceiptState)
        XCTAssertFalse(fully.showReceivedQty)
        XCTAssertFalse(fully.showReceiptDue)

        let partial = TradingQuickAddPolicy.purchaseFields(itemized: true, paymentState: "Pay later", receiptState: "Partially received")
        XCTAssertTrue(partial.showReceivedQty)
        XCTAssertTrue(partial.showReceiptDue)

        let pending = TradingQuickAddPolicy.purchaseFields(itemized: true, paymentState: "Pay later", receiptState: "Receive later")
        XCTAssertFalse(pending.showReceivedQty)
        XCTAssertTrue(pending.showReceiptDue)
    }

    func testPaidExpenseClearsPayeeAndDue() {
        let norm = TradingQuickAddPolicy.normalizeExpensePayload(
            paymentLabelOrWire: "Paid",
            counterparty: "Highway Fuels",
            receivedAmount: "500",
            dueAt: "2026-12-01"
        )
        XCTAssertEqual(norm.paymentState, "PAID")
        XCTAssertNil(norm.counterpartyName)
        XCTAssertNil(norm.receivedAmount)
        XCTAssertNil(norm.dueAt)
    }

    func testPayableExpenseKeepsPayee() {
        let norm = TradingQuickAddPolicy.normalizeExpensePayload(
            paymentLabelOrWire: "Pay later",
            counterparty: "City Courier",
            receivedAmount: nil,
            dueAt: "2026-12-15"
        )
        XCTAssertEqual(norm.counterpartyName, "City Courier")
        XCTAssertEqual(norm.dueAt, "2026-12-15")
    }

    func testStripsInactiveFields() {
        let paid = TradingQuickAddPolicy.normalizePurchasePayload(
            itemized: true,
            paymentLabelOrWire: "Paid",
            receiptLabelOrWire: "Fully received",
            receivedAmount: "300",
            quantityReceived: "4",
            promisedAt: "2026-12-01"
        )
        XCTAssertNil(paid.receivedAmount)
        XCTAssertNil(paid.quantityReceived)
        XCTAssertNil(paid.promisedAt)

        let quick = TradingQuickAddPolicy.normalizePurchasePayload(
            itemized: false,
            paymentLabelOrWire: "Part paid",
            receiptLabelOrWire: "Fully received",
            receivedAmount: "100",
            quantityReceived: "2",
            promisedAt: "2026-12-01"
        )
        XCTAssertEqual(quick.receiptState, "AWAITING")
        XCTAssertEqual(quick.receivedAmount, "100")
        XCTAssertNil(quick.quantityReceived)
    }

    func testSettlementPrefill() {
        // Original 1,000 with 300 already settled → 700 open.
        XCTAssertEqual(
            TradingQuickAddPolicy.settlementPrefill(
                sourceChanged: true, current: "", previousSuggestion: nil, remaining: "700"
            ),
            "700"
        )
        XCTAssertEqual(
            TradingQuickAddPolicy.settlementPrefill(
                sourceChanged: false, current: "700", previousSuggestion: "700", remaining: "650"
            ),
            "650"
        )
        XCTAssertEqual(
            TradingQuickAddPolicy.settlementPrefill(
                sourceChanged: false, current: "200", previousSuggestion: "700", remaining: "650"
            ),
            "200"
        )
        XCTAssertEqual(
            TradingQuickAddPolicy.settlementPrefill(
                sourceChanged: true, current: "200", previousSuggestion: "700", remaining: "450"
            ),
            "450"
        )
    }

    func testWireAndLabelNormalization() {
        XCTAssertEqual(TradingQuickAddPolicy.normalizePaymentState("PART_PAID"), "PART_PAID")
        XCTAssertEqual(TradingQuickAddPolicy.normalizeReceiptState("PART_RECEIVED"), "PART_RECEIVED")
        XCTAssertEqual(TradingQuickAddPolicy.normalizeReceiptState("Received now"), "RECEIVED")
    }
}