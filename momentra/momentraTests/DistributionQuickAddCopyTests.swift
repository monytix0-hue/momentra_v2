import XCTest
@testable import momentra

final class DistributionQuickAddCopyTests: XCTestCase {

    func testPurchaseContextContainsStockOnlyWhenReceived() {
        let line = DistributionQuickAddCopy.context(mode: "PURCHASE", brand: "Metro")
        XCTAssertEqual(
            line,
            "Metro Distribution · Purchase ≠ payment · stock only when received"
        )
        XCTAssertTrue(line.contains("stock only when received"))
    }

    func testBlankBrandFallsBackToDistribution() {
        XCTAssertEqual(
            DistributionQuickAddCopy.context(mode: "SALE", brand: "  "),
            "Distribution Distribution · Sale ≠ receipt · stock only on dispatch"
        )
    }

    func testEmptyStatesMatchFigma() {
        XCTAssertEqual(DistributionQuickAddCopy.emptyTitle(mode: "PAYMENT"), "NOTHING TO PAY")
        XCTAssertEqual(DistributionQuickAddCopy.emptyTitle(mode: "RETURN"), "NOTHING TO RETURN")
        XCTAssertEqual(DistributionQuickAddCopy.emptyTitle(mode: "DELIVERY"), "NOTHING TO DELIVER")
        XCTAssertTrue(DistributionQuickAddCopy.emptyBody(mode: "PAYMENT").contains("never creates a purchase"))
        XCTAssertEqual(DistributionQuickAddCopy.stickyEmpty(mode: "PAYMENT"), "Nothing to record")
    }

    func testReimburseCtaAndSticky() {
        XCTAssertEqual(
            DistributionQuickAddCopy.cta(mode: "APPROVAL", approvalChoice: "Reimburse"),
            "Continue to Record Payment"
        )
        XCTAssertEqual(
            DistributionQuickAddCopy.stickyApproval(choice: "Reimburse"),
            "Approval ≠ payment · posts in Record Payment"
        )
    }

    func testPurchaseWhySplitsQuickVsItemized() {
        XCTAssertTrue(
            DistributionQuickAddCopy.why(mode: "PURCHASE", entryMode: "Quick cost")
                .contains("no goods state")
        )
        XCTAssertTrue(
            DistributionQuickAddCopy.why(mode: "PURCHASE", entryMode: "Itemized")
                .contains("Part received")
        )
    }

    func testHoldTransferReprintWhyAreDistributionSpecific() {
        XCTAssertTrue(DistributionQuickAddCopy.why(mode: "HOLD").contains("Hold pauses a delivery order"))
        XCTAssertTrue(DistributionQuickAddCopy.why(mode: "TRANSFER").contains("warehouses at cost"))
        XCTAssertTrue(DistributionQuickAddCopy.why(mode: "REPRINT").contains("same number"))
    }

    func testMoreDetailsLabelMatchesFigma() {
        XCTAssertEqual(
            DistributionQuickAddCopy.moreDetailsLabel,
            "More details · notes, attachments, tags"
        )
    }

    // MARK: - DST-QA footers, payment method, formatting (APK parity)

    func testSaleFooterAndValidationFooter() {
        XCTAssertEqual(DistributionQuickAddCopy.saleFooter(paymentChoice: "Part paid", amountRaw: "120000", receivedRaw: "30000"), "Part paid · ₹90,000 stays in AR")
        XCTAssertEqual(DistributionQuickAddCopy.saleFooter(paymentChoice: "Received", amountRaw: "1,20,000", receivedRaw: nil), "Received · ₹1,20,000 settled · no AR")
        XCTAssertEqual(DistributionQuickAddCopy.saleFooter(paymentChoice: "Pay later", amountRaw: "120000", receivedRaw: nil), "Pay later · full amount stays in AR")
        XCTAssertEqual(DistributionQuickAddCopy.validationFooter(count: 2), "2 fields need attention · draft kept")
        XCTAssertEqual(DistributionQuickAddCopy.validationFooter(count: 1), "1 field needs attention · draft kept")
    }

    func testStockFooterShowsPriorDeltaResult() {
        XCTAssertEqual(DistributionQuickAddCopy.stockFooter(action: "Set current", priorRaw: "184", quantityRaw: "200", unit: "pc"), "Prior 184 → +16 → 200 pc")
        XCTAssertEqual(DistributionQuickAddCopy.stockFooter(action: "Reduce", priorRaw: "184", quantityRaw: "4", unit: ""), "Prior 184 → −4 → 180 pc")
        XCTAssertNil(DistributionQuickAddCopy.stockFooter(action: "Add", priorRaw: nil, quantityRaw: "4", unit: "pc"))
    }

    func testBudgetPreviewAndReturnFooters() {
        XCTAssertEqual(DistributionQuickAddCopy.budgetPreviewTitle(fromVersion: 2, period: "Oct 2026"), "PREVIEW · V2 → V3 · OCT 2026")
        XCTAssertEqual(DistributionQuickAddCopy.budgetDelta(previousRaw: "1000000", newRaw: "1200000"), "+₹2,00,000 (+20%)")
        XCTAssertEqual(DistributionQuickAddCopy.budgetFootnote(fromVersion: 2), "v3 replaces v2 · prior kept")
        XCTAssertEqual(DistributionQuickAddCopy.supplierReturnFooter(amountRaw: "12000", quantityRaw: "10", unit: "pc", toStock: true), "Debit ₹12,000 · +10 pc to stock")
        XCTAssertEqual(DistributionQuickAddCopy.supplierReturnFooter(amountRaw: "12000", quantityRaw: "10", unit: "pc", toStock: false), "Debit ₹12,000")
        XCTAssertEqual(DistributionQuickAddCopy.customerReturnFooter(amountRaw: "400", quantityRaw: "2", unit: "box", toStock: true), "Credit ₹400 · +2 box to stock")
    }

    func testPaymentMethodCodesAndReference() {
        XCTAssertEqual(DistributionQuickAddCopy.paymentMethodCode("UPI"), "UPI")
        XCTAssertEqual(DistributionQuickAddCopy.paymentMethodCode("Bank transfer"), "BANK")
        XCTAssertEqual(DistributionQuickAddCopy.paymentMethodCode("Cheque"), "CHEQUE")
        XCTAssertNil(DistributionQuickAddCopy.paymentMethodCode(""))
        XCTAssertTrue(DistributionQuickAddCopy.referenceRequired("UPI"))
        XCTAssertTrue(DistributionQuickAddCopy.referenceRequired("Cheque"))
        XCTAssertFalse(DistributionQuickAddCopy.referenceRequired("Cash"))
        XCTAssertEqual(DistributionQuickAddCopy.referenceLabel("Cheque"), "Cheque no. (M)")
        XCTAssertEqual(DistributionQuickAddCopy.referenceMissing("Cheque"), "Cheque number is required.")
        XCTAssertEqual(DistributionQuickAddCopy.referenceMissing("UPI"), "UPI reference is required.")
    }

    func testInrUsesIndianGrouping() {
        XCTAssertEqual(DistributionQuickAddCopy.inr(Decimal(string: "120000")!), "₹1,20,000")
        XCTAssertEqual(DistributionQuickAddCopy.inr(Decimal(string: "123456789.5")!), "₹12,34,56,789.50")
        XCTAssertEqual(DistributionQuickAddCopy.inr(Decimal(string: "999")!), "₹999")
    }
}
