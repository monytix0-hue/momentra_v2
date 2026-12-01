import XCTest
@testable import momentra

final class TradingOrderSheetPolicyTests: XCTestCase {

    func testModeChipsDropDeliveryAndKeepBothOrderSides() {
        XCTAssertEqual(TradingOrderSheetPolicy.modeChips, ["Customer order", "Supplier order"])
        XCTAssertFalse(TradingOrderSheetPolicy.modeChips.contains("Delivery"))
    }

    func testOrderPartyLabelsUseDealerAndPrincipalOnDistribution() {
        XCTAssertEqual(
            TradingOrderSheetPolicy.partyLabel(purchaseSide: false, distribution: true),
            "Dealer (M · sales order)"
        )
        XCTAssertEqual(
            TradingOrderSheetPolicy.partyLabel(purchaseSide: true, distribution: true),
            "Principal (M · purchase order)"
        )
        XCTAssertEqual(
            TradingOrderSheetPolicy.partyLabel(purchaseSide: false, distribution: false),
            "Customer (M · sales order)"
        )
        XCTAssertEqual(
            TradingOrderSheetPolicy.partyLabel(purchaseSide: true, distribution: false),
            "Supplier (M · purchase order)"
        )
    }

    func testResolvedOrderSideFallsBackFromDeliveryAndUnknown() {
        XCTAssertEqual(TradingOrderSheetPolicy.resolvedOrderSide("Delivery"), "Customer order")
        XCTAssertEqual(TradingOrderSheetPolicy.resolvedOrderSide("delivery"), "Customer order")
        XCTAssertEqual(TradingOrderSheetPolicy.resolvedOrderSide(""), "Customer order")
        XCTAssertEqual(TradingOrderSheetPolicy.resolvedOrderSide("Sales order"), "Customer order")
        XCTAssertEqual(TradingOrderSheetPolicy.resolvedOrderSide("Customer order"), "Customer order")
        XCTAssertEqual(TradingOrderSheetPolicy.resolvedOrderSide("Supplier order"), "Supplier order")
        XCTAssertEqual(TradingOrderSheetPolicy.resolvedOrderSide("Purchase order"), "Supplier order")
        XCTAssertEqual(TradingOrderSheetPolicy.resolvedOrderSide("supplier"), "Supplier order")
    }

    func testCommitmentPrefillIsQtyTimesUnitPrice() {
        XCTAssertEqual(TradingOrderSheetPolicy.commitmentPrefill(quantity: "2", unitPrice: "10.50"), "21")
        XCTAssertEqual(TradingOrderSheetPolicy.commitmentPrefill(quantity: "", unitPrice: "100"), "100")
        XCTAssertNil(TradingOrderSheetPolicy.commitmentPrefill(quantity: "5", unitPrice: ""))
        XCTAssertNil(TradingOrderSheetPolicy.commitmentPrefill(quantity: "", unitPrice: ""))
        XCTAssertEqual(
            TradingOrderSheetPolicy.commitmentPrefill(
                quantity: "1",
                unitPrice: "10",
                extraLineTotals: [Decimal(string: "25")!]
            ),
            "35"
        )
        XCTAssertEqual(
            TradingOrderSheetPolicy.commitmentPrefill(quantity: "2,000", unitPrice: "1.5"),
            "3000"
        )
        XCTAssertEqual(TradingOrderSheetPolicy.commitmentPrefill(quantity: "2", unitPrice: "125"), "250")
        XCTAssertEqual(
            TradingOrderSheetPolicy.commitmentPrefill(
                quantity: "2",
                unitPrice: "125",
                extraLineTotals: [Decimal(string: "50")!]
            ),
            "300"
        )
    }

    func testNextAmountKeepsATypedValueAndReplacesAnUntouchedPrefill() {
        XCTAssertEqual(
            TradingOrderSheetPolicy.nextAmount(current: "", previousPrefill: nil, newPrefill: "21", touched: false),
            "21"
        )
        XCTAssertEqual(
            TradingOrderSheetPolicy.nextAmount(current: "0.00", previousPrefill: nil, newPrefill: "21", touched: false),
            "21"
        )
        XCTAssertEqual(
            TradingOrderSheetPolicy.nextAmount(current: "21", previousPrefill: "21", newPrefill: "42", touched: false),
            "42"
        )
        XCTAssertNil(
            TradingOrderSheetPolicy.nextAmount(current: "99", previousPrefill: "21", newPrefill: "42", touched: true)
        )
        XCTAssertEqual(
            TradingOrderSheetPolicy.nextAmount(current: "21", previousPrefill: "21", newPrefill: "42", touched: true),
            "42"
        )
        XCTAssertNil(
            TradingOrderSheetPolicy.nextAmount(current: "275", previousPrefill: "250", newPrefill: "300", touched: true)
        )
    }
}
