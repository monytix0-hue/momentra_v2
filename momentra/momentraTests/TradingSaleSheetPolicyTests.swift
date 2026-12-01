import XCTest
@testable import momentra

final class TradingSaleSheetPolicyTests: XCTestCase {

    func testSaleLinkRowDropsOpenOrdersAndKeepsSkuAndBatch() {
        let saleLinks = TradingSaleSheetPolicy.linksBelowItem(isTradingSale: true)
        XCTAssertEqual(saleLinks, ["SKU browser", "Batch FEFO"])
        XCTAssertFalse(saleLinks.contains(TradingSaleSheetPolicy.openOrdersLabel))
        XCTAssertEqual(TradingSaleSheetPolicy.openOrdersLabel, "Open orders")
        XCTAssertEqual(saleLinks, TradingSaleSheetPolicy.linksBelowItemWithoutOpenOrders)
    }

    func testPurchaseOrderAndReturnKeepOpenOrdersInTheSharedLinkRow() {
        let otherLinks = TradingSaleSheetPolicy.linksBelowItem(isTradingSale: false)
        XCTAssertEqual(otherLinks, ["SKU browser", "Open orders", "Batch FEFO"])
        XCTAssertEqual(otherLinks, TradingSaleSheetPolicy.linksBelowItemDefault)
        XCTAssertTrue(otherLinks.contains(TradingSaleSheetPolicy.openOrdersLabel))
    }
}
