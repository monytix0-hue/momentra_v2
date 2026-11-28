import XCTest
@testable import momentra

/// TRD-QA inline validation (`33:16306`) — client checks + server message → field mapping
/// (mirrors backend `tradingFieldErrors`). APK twin: `TradingCaptureValidationTest.kt`.
final class TradingCaptureValidationTests: XCTestCase {

    func testServerMessagesMapToFields() {
        let cases: [String: String] = [
            "UPI reference is required.": "reference",
            "Cheque number is required.": "reference",
            "Customer is required for Pay later or Part paid.": "party",
            "A named buyer is required when a balance remains.": "party",
            "Supplier is required.": "party",
            "Due date is required when a balance remains.": "dueDate",
            "Paid amount cannot exceed the total.": "received",
            "Sales channel is required.": "channel",
            "Add at least one item.": "lines",
            "Each item needs a name, quantity, unit, and price.": "lines",
            "Amount is required.": "amount",
            "Choose the open record this settles.": "source",
            "Supplier returns link to a purchase.": "source",
            "Choose an item.": "item",
            "Quantity received is required.": "quantity",
            "Return reason is required.": "reason",
            "Expense category is required.": "category",
        ]
        for (message, key) in cases {
            XCTAssertEqual(TradingCaptureValidation.fieldForServerMessage(message), key, message)
        }
    }

    func testUnrelatedMessagesDoNotMap() {
        XCTAssertNil(TradingCaptureValidation.fieldForServerMessage(nil))
        XCTAssertNil(TradingCaptureValidation.fieldForServerMessage("  "))
        XCTAssertNil(TradingCaptureValidation.fieldForServerMessage("The request timed out."))
    }

    func testPaymentNeedsSourceAndChequeNumber() {
        let empty = TradingCaptureValidation.validate(.init(mode: "PAYMENT", amount: "5000", hasOpenSource: false))
        XCTAssertEqual(empty["source"], "Choose the open record this settles.")
        let cheque = TradingCaptureValidation.validate(.init(mode: "PAYMENT", amount: "5000", parentId: "pur-1", method: "Cheque"))
        XCTAssertEqual(Set(cheque.keys), ["reference"])
        XCTAssertTrue(TradingCaptureValidation.validate(.init(mode: "PAYMENT", amount: "5000", parentId: "pur-1", method: "Cheque", reference: "000123")).isEmpty)
    }

    func testExpenseUpiNeedsReference() {
        let errors = TradingCaptureValidation.validate(.init(mode: "SPEND", amount: "1200", method: "UPI", expenseCategory: "Freight"))
        XCTAssertEqual(errors["reference"], "UPI reference is required.")
    }

    func testReturnNeedsSourceAmountReason() {
        let errors = TradingCaptureValidation.validate(.init(mode: "RETURN", hasOpenSource: false))
        XCTAssertEqual(Set(errors.keys), ["source", "amount", "reason"])
        XCTAssertEqual(DistributionQuickAddCopy.validationFooter(count: errors.count), "3 fields need attention · draft kept")
    }

    func testPayLaterSaleNeedsCustomer() {
        let errors = TradingCaptureValidation.validate(.init(mode: "SALE", amount: "9000", paymentChoice: "Pay later"))
        XCTAssertEqual(errors["party"], DistributionQuickAddCopy.saleCustomerRequired)
    }
}
