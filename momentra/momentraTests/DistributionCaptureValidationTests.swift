import XCTest
@testable import momentra

/// DST-QA inline validation — mirrors backend `validateTradingWrite` (APK `DistributionCaptureValidationTest`).
final class DistributionCaptureValidationTests: XCTestCase {

    private func validate(_ input: DistributionCaptureValidation.Input) -> [String: String] {
        DistributionCaptureValidation.validate(input)
    }

    func testReceivedSaleNeedsOnlyAmount() {
        XCTAssertTrue(validate(.init(mode: "SALE", amount: "12000", paymentChoice: "Received")).isEmpty)
        XCTAssertEqual(validate(.init(mode: "SALE", amount: "", paymentChoice: "Received")).keys.sorted(), ["amount"])
    }

    func testPayLaterSaleNeedsCustomer() {
        let errors = validate(.init(mode: "SALE", amount: "5000", paymentChoice: "Pay later"))
        XCTAssertEqual(errors["party"], DistributionQuickAddCopy.saleCustomerRequired)
    }

    func testPartPaidReceivedMustBeBelowTotal() {
        let errors = validate(.init(mode: "SALE", amount: "5000", party: "Asha", paymentChoice: "Part paid", receivedAmount: "5000"))
        XCTAssertEqual(errors["received"], "Received must be less than the total.")
        XCTAssertTrue(validate(.init(mode: "SALE", amount: "5000", party: "Asha", paymentChoice: "Part paid", receivedAmount: "2000")).isEmpty)
    }

    func testPurchaseNeedsSupplier() {
        XCTAssertEqual(validate(.init(mode: "PURCHASE", amount: "100")).keys.sorted(), ["party"])
    }

    func testCollectionNeedsSourceAndUpiReference() {
        let errors = validate(.init(mode: "COLLECTION", amount: "100", method: "UPI"))
        XCTAssertEqual(errors["source"], "Choose the open record this settles.")
        XCTAssertEqual(errors["reference"], "UPI reference is required.")
        XCTAssertTrue(validate(.init(mode: "COLLECTION", amount: "100", parentId: "evt-1", method: "UPI", reference: "UTR123")).isEmpty)
    }

    func testPaymentChequeNeedsNumberAndEmptySourceBlocks() {
        let errors = validate(.init(mode: "PAYMENT", amount: "100", parentId: "evt-1", hasOpenSource: false, method: "Cheque"))
        XCTAssertEqual(errors["reference"], "Cheque number is required.")
        XCTAssertNotNil(errors["source"])
        XCTAssertNil(validate(.init(mode: "PAYMENT", amount: "100", parentId: "evt-1", method: "Cash"))["reference"])
    }

    func testSpendPayLaterNeedsPayee() {
        let errors = validate(.init(mode: "SPEND", amount: "900", paymentChoice: "Pay later", expenseCategory: "Rent"))
        XCTAssertEqual(errors.keys.sorted(), ["party"])
        XCTAssertEqual(validate(.init(mode: "SPEND", amount: "900", paymentChoice: "Paid", expenseCategory: "")).keys.sorted(), ["category"])
    }

    func testStockSetAllowsZeroButAddDoesNot() {
        XCTAssertTrue(validate(.init(mode: "STOCK", item: "Rice 25kg", quantity: "0", stockAction: "Set current", stockReason: "Stock count")).isEmpty)
        XCTAssertEqual(validate(.init(mode: "STOCK", item: "Rice 25kg", quantity: "0", stockAction: "Add", stockReason: "Stock count")).keys.sorted(), ["quantity"])
        XCTAssertEqual(validate(.init(mode: "STOCK", quantity: "4", stockAction: "Add", stockReason: "")).keys.sorted(), ["item", "reason"])
    }

    func testReturnNeedsSourceAmountReason() {
        XCTAssertEqual(validate(.init(mode: "RETURN")).keys.sorted(), ["amount", "reason", "source"])
        XCTAssertTrue(validate(.init(mode: "RETURN", amount: "400", parentId: "evt-9", returnReason: "Damage / defect")).isEmpty)
    }

    func testOrderedMessagesFollowFieldOrder() {
        let ordered = DistributionCaptureValidation.orderedMessages(["reason": "R", "amount": "A", "source": "S"])
        XCTAssertEqual(ordered, ["A", "S", "R"])
    }

    // MARK: - ORDER validation (DST-QA-11 / TRD-QA-11)

    func testOrderNeedsChannelOrParty() {
        let errors = validate(.init(mode: "ORDER"))
        XCTAssertEqual(errors["channel"], "Buyer / channel is required.")
        XCTAssertTrue(validate(.init(mode: "ORDER", channel: "Shop A")).isEmpty)
        XCTAssertTrue(validate(.init(mode: "ORDER", party: "Dealer X")).isEmpty)
    }

    func testOrderValidStatusAccepted() {
        XCTAssertTrue(validate(.init(mode: "ORDER", party: "Dealer", orderStatus: "PLACED")).isEmpty)
        XCTAssertTrue(validate(.init(mode: "ORDER", party: "Dealer", orderStatus: "COMPLETED")).isEmpty)
        XCTAssertTrue(validate(.init(mode: "ORDER", party: "Dealer", orderStatus: "")).isEmpty)
    }

    func testOrderInvalidStatusRejected() {
        let errors = validate(.init(mode: "ORDER", party: "Dealer", orderStatus: "UNKNOWN"))
        XCTAssertEqual(errors["orderStatus"], "Choose an order status.")
    }

    // MARK: - SHIPMENT / DELIVERY validation (DST-QA-12 / TRD-QA-12)

    func testShipmentNeedsQuantity() {
        let errors = validate(.init(mode: "SHIPMENT"))
        XCTAssertEqual(errors["quantity"], "Quantity is required.")
    }

    func testShipmentValidQuantityAccepted() {
        XCTAssertTrue(validate(.init(mode: "SHIPMENT", quantity: "10")).isEmpty)
        XCTAssertTrue(validate(.init(mode: "DELIVERY", quantity: "5", orderStatus: "DELIVERED")).isEmpty)
    }

    func testShipmentZeroQuantityRejected() {
        let errors = validate(.init(mode: "SHIPMENT", quantity: "0"))
        XCTAssertEqual(errors["quantity"], "Quantity is required.")
    }

    func testShipmentInvalidStatusRejected() {
        let errors = validate(.init(mode: "SHIPMENT", quantity: "10", orderStatus: "UNKNOWN"))
        XCTAssertEqual(errors["shipmentStatus"], "Choose a shipment status.")
    }
}
