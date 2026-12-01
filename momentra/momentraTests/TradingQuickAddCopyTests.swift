import XCTest
@testable import momentra

/// TRD-QA copy (Trading · Northstar) + the shared save-state copy Trading now reuses:
/// empty sources (`39:15741`, `44:15726`, `44:15784`), sticky footers, budget V2→V3 preview,
/// validation footer (`33:16306`), UPI / cheque reference (`43:16820`). APK twin: `TradingQuickAddCopyTest.kt`.
final class TradingQuickAddCopyTests: XCTestCase {

    func testContextAndBlankBrandFallback() {
        XCTAssertEqual(TradingQuickAddCopy.context(mode: "SALE", brand: "Northstar"), "Northstar Trading · Sale ≠ receipt · stock only on dispatch")
        XCTAssertEqual(TradingQuickAddCopy.context(mode: "PURCHASE", brand: "  "), "Trading Trading · Purchase ≠ payment · stock only when received")
        XCTAssertEqual(TradingQuickAddCopy.context(mode: "UNKNOWN", brand: nil), "Trading Trading")
    }

    func testCtasMatchFigma() {
        XCTAssertEqual(TradingQuickAddCopy.cta(mode: "SALE"), "Save sale")
        XCTAssertEqual(TradingQuickAddCopy.cta(mode: "PAYMENT"), "Save payment")
        XCTAssertEqual(TradingQuickAddCopy.cta(mode: "SPEND"), "Save expense")
        XCTAssertEqual(TradingQuickAddCopy.cta(mode: "STOCK"), "Save stock update")
        XCTAssertEqual(TradingQuickAddCopy.cta(mode: "BUDGET"), "Save revision")
    }

    func testPurchaseStickyKeepsTradingMeta() {
        XCTAssertEqual(
            TradingQuickAddCopy.stickyMeta(mode: "PURCHASE", amountRaw: "50000", paymentChoice: "Pay later", receiptState: "Received now"),
            "₹50,000 payable · goods received now"
        )
        XCTAssertEqual(TradingQuickAddCopy.stickyMeta(mode: "APPROVAL", approvalChoice: "Approve"), "Decision only · money is separate")
    }

    func testEmptySourceCardsForCollectionPaymentReturn() {
        XCTAssertEqual(DistributionQuickAddCopy.emptyTitle(mode: "COLLECTION"), "NOTHING TO COLLECT")
        XCTAssertEqual(DistributionQuickAddCopy.emptyTitle(mode: "PAYMENT"), "NOTHING TO PAY")
        XCTAssertEqual(DistributionQuickAddCopy.emptyTitle(mode: "RETURN"), "NOTHING TO RETURN")
        XCTAssertNil(DistributionQuickAddCopy.emptyTitle(mode: "SALE"))
        XCTAssertTrue(DistributionQuickAddCopy.emptyBody(mode: "PAYMENT", party: "Shree Agencies").hasPrefix("Shree Agencies has no unpaid"))
        XCTAssertTrue(DistributionQuickAddCopy.emptyBody(mode: "RETURN").contains("no posted sale with returnable"))
        XCTAssertTrue(DistributionQuickAddCopy.emptyBody(mode: "RETURN").contains("no free-standing credit note"))
        XCTAssertTrue(DistributionQuickAddCopy.emptyBody(mode: "RETURN", returnDirection: "Supplier return").contains("no posted purchase with returnable"))
        XCTAssertTrue(DistributionQuickAddCopy.emptyBody(mode: "RETURN", returnDirection: "Supplier return").contains("no free-standing debit note"))
        XCTAssertEqual(DistributionQuickAddCopy.stickyEmpty(mode: "COLLECTION"), "Nothing to allocate")
        XCTAssertEqual(DistributionQuickAddCopy.stickyEmpty(mode: "RETURN"), "Nothing to record")
    }

    func testTradingStickyFooters() {
        XCTAssertEqual(DistributionQuickAddCopy.saleFooter(paymentChoice: "Part paid", amountRaw: "10000", receivedRaw: "4000"), "Part paid · ₹6,000 stays in AR")
        XCTAssertEqual(DistributionQuickAddCopy.stockFooter(action: "Set current", priorRaw: "40", quantityRaw: "36", unit: "bag"), "Prior 40 → −4 → 36 bag")
        XCTAssertEqual(DistributionQuickAddCopy.customerReturnFooter(amountRaw: "2500", quantityRaw: "5", unit: "pc", toStock: true), "Credit ₹2,500 · +5 pc to stock")
        XCTAssertEqual(DistributionQuickAddCopy.supplierReturnFooter(amountRaw: "2500", quantityRaw: "5", unit: "pc", toStock: false), "Debit ₹2,500")
    }

    func testBudgetPreviewV2ToV3() {
        XCTAssertEqual(DistributionQuickAddCopy.budgetPreviewTitle(fromVersion: 2, period: "Nov 2026"), "PREVIEW · V2 → V3 · NOV 2026")
        XCTAssertEqual(DistributionQuickAddCopy.budgetFootnote(fromVersion: 2), "v3 replaces v2 · prior kept")
        XCTAssertEqual(DistributionQuickAddCopy.budgetDelta(previousRaw: "500000", newRaw: "450000"), "−₹50,000 (−10%)")
    }

    func testValidationFooterAndReferenceCopy() {
        XCTAssertEqual(DistributionQuickAddCopy.validationFooter(count: 3), "3 fields need attention · draft kept")
        XCTAssertTrue(DistributionQuickAddCopy.referenceRequired("UPI"))
        XCTAssertTrue(DistributionQuickAddCopy.referenceRequired("Cheque"))
        XCTAssertFalse(DistributionQuickAddCopy.referenceRequired("Cash"))
        XCTAssertEqual(DistributionQuickAddCopy.referenceMissing("UPI"), "UPI reference is required.")
    }

    func testSavedToastIsTopFourPointTwoSeconds() {
        XCTAssertEqual(OperatingQaStates.savedToastSeconds, 4.2, accuracy: 0.0001)
        XCTAssertEqual(OperatingQaStates.savedTitle, "Saved · posted once")
    }
}
