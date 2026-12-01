import XCTest
@testable import momentra

final class TradingReturnableSourcesTests: XCTestCase {

    func testCustomerReturnAllowsPostedSalesOnly() {
        XCTAssertTrue(TradingReturnableSources.isCustomerReturn("Customer return"))
        XCTAssertFalse(TradingReturnableSources.isCustomerReturn("Supplier return"))

        XCTAssertTrue(eligible(eventType: "SALE", customerReturn: true))
        XCTAssertFalse(eligible(eventType: "PURCHASE", customerReturn: true))
        XCTAssertFalse(eligible(eventType: "ORDER", orderSide: "SALES", customerReturn: true))
        XCTAssertFalse(eligible(eventType: "CUSTOMER_ORDER", orderSide: "SALES", customerReturn: true))
        XCTAssertFalse(eligible(eventType: "ORDER", orderSide: "PURCHASE", customerReturn: true))
    }

    func testSupplierReturnAllowsPostedPurchasesOnly() {
        XCTAssertTrue(eligible(eventType: "PURCHASE", customerReturn: false))
        XCTAssertFalse(eligible(eventType: "SALE", customerReturn: false))
        XCTAssertFalse(eligible(eventType: "ORDER", orderSide: "PURCHASE", customerReturn: false))
        XCTAssertFalse(eligible(eventType: "ORDER", orderSide: "SALES", customerReturn: false))
    }

    func testCancelledRejectedAndZeroValueAreExcluded() {
        XCTAssertFalse(eligible(eventType: "SALE", status: "CANCELLED", customerReturn: true))
        XCTAssertFalse(eligible(eventType: "SALE", approvalStatus: "REJECTED", customerReturn: true))
        XCTAssertFalse(eligible(eventType: "SALE", quantity: "0", amount: "0", customerReturn: true))
        XCTAssertFalse(eligible(eventType: "SALE", quantity: nil, amount: nil, estimatedAmount: nil, customerReturn: true))
        XCTAssertTrue(eligible(eventType: "SALE", estimatedAmount: "1,200", customerReturn: true))
    }

    private func eligible(
        eventType: String,
        orderSide: String? = nil,
        status: String? = nil,
        orderStatus: String? = nil,
        approvalStatus: String? = nil,
        quantity: String? = "1",
        amount: String? = "100",
        estimatedAmount: String? = nil,
        customerReturn: Bool
    ) -> Bool {
        TradingReturnableSources.isEligible(
            eventType: eventType,
            orderSide: orderSide,
            status: status,
            orderStatus: orderStatus,
            approvalStatus: approvalStatus,
            quantity: quantity,
            amount: amount,
            estimatedAmount: estimatedAmount,
            customerReturn: customerReturn
        )
    }
}