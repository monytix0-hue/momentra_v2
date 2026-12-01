import XCTest
@testable import momentra

final class OperatingOpenOrderFilterTests: XCTestCase {

    func testOpenOrdersAndSalesOrderExcludePurchaseSide() {
        XCTAssertTrue(openOrderMatchesPicker(rowOrderSide: "SALES", pickerKind: OperatingLovKind.openOrders))
        XCTAssertTrue(openOrderMatchesPicker(rowOrderSide: nil, pickerKind: OperatingLovKind.salesOrder))
        XCTAssertFalse(openOrderMatchesPicker(rowOrderSide: "PURCHASE", pickerKind: OperatingLovKind.openOrders))
        XCTAssertFalse(openOrderMatchesPicker(rowOrderSide: "PURCHASE", pickerKind: OperatingLovKind.salesOrder))
    }

    func testPurchaseOrderPickerKeepsPurchaseSideOnly() {
        XCTAssertTrue(openOrderMatchesPicker(rowOrderSide: "PURCHASE", pickerKind: OperatingLovKind.purchaseOrder))
        XCTAssertFalse(openOrderMatchesPicker(rowOrderSide: "SALES", pickerKind: OperatingLovKind.purchaseOrder))
        XCTAssertFalse(openOrderMatchesPicker(rowOrderSide: nil, pickerKind: OperatingLovKind.purchaseOrder))
    }
}