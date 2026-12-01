import XCTest
@testable import momentra

final class TradingSaleSheetPolicyTests: XCTestCase {

    func testSaleLinkRowDropsOpenOrdersAndKeepsSkuAndBatch() {
        XCTAssertEqual(
            TradingSaleSheetPolicy.linksBelowItem(isTradingSale: true),
            ["SKU browser", "Batch FEFO"]
        )
        XCTAssertFalse(TradingSaleSheetPolicy.linksBelowItem(isTradingSale: true).contains("Open orders"))
        XCTAssertEqual(TradingSaleSheetPolicy.openOrdersLabel, "Open orders")
    }

    func testPurchaseOrderAndReturnKeepOpenOrdersInTheSharedLinkRow() {
        XCTAssertEqual(
            TradingSaleSheetPolicy.linksBelowItem(isTradingSale: false),
            ["SKU browser", "Open orders", "Batch FEFO"]
        )
    }
}
