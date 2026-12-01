package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DistributionQuickAddCopyTest {

    @Test
    fun purchaseContextContainsStockOnlyWhenReceived() {
        val line = DistributionQuickAddCopy.context("PURCHASE", "Metro")
        assertEquals(
            "Metro Distribution · Purchase ≠ payment · stock only when received",
            line,
        )
        assertTrue(line.contains("stock only when received"))
    }

    @Test
    fun blankBrandFallsBackToDistribution() {
        assertEquals(
            "Distribution Distribution · Sale ≠ receipt · stock only on dispatch",
            DistributionQuickAddCopy.context("SALE", "  "),
        )
    }

    @Test
    fun contextSuffixesMatchFigmaTable() {
        val expected = mapOf(
            "SALE" to "Sale ≠ receipt · stock only on dispatch",
            "PURCHASE" to "Purchase ≠ payment · stock only when received",
            "COLLECTION" to "Never posts a new sale · allocates to open AR",
            "PAYMENT" to "Never posts a new purchase · allocates to open AP",
            "SPEND" to "Expense ≠ payment · payable if unpaid",
            "STOCK" to "Reconciliation/adjustment — not a purchase",
            "RETURN" to "Reversal only · stock changes need explicit goods movement",
            "BUDGET" to "Versioned plan · never mutates past actuals",
            "UPDATE" to "Operational only — never money or stock by inference",
            "APPROVAL" to "Approval ≠ disbursement · maker-checker aware",
            "ORDER" to "Commitment only — no sale, purchase, stock, or money",
            "SHIPMENT" to "Physical movement only — not a new sale or purchase",
            "HOLD" to "Freeze open order or dispatch",
            "TRANSFER" to "Move qty between locations",
            "REPRINT" to "Read only · never posts",
        )
        expected.forEach { (mode, suffix) ->
            assertEquals(mode, suffix, DistributionQuickAddCopy.contextSuffix(mode))
        }
    }

    @Test
    fun holdTransferReprintWhyAreDistributionSpecific() {
        assertTrue(DistributionQuickAddCopy.why("HOLD").contains("Hold pauses a delivery order"))
        assertTrue(DistributionQuickAddCopy.why("TRANSFER").contains("warehouses at cost"))
        assertTrue(DistributionQuickAddCopy.why("REPRINT").contains("same number"))
    }

    @Test
    fun approvalCtaIsConfirmAction() {
        assertEquals("Confirm action", DistributionQuickAddCopy.cta("APPROVAL"))
    }

    @Test
    fun moreDetailsLabelMatchesFigma() {
        assertEquals("More details · notes, attachments, tags", DistributionQuickAddCopy.MORE_DETAILS_LABEL)
    }

    @Test
    fun emptyStatesMatchFigma() {
        assertEquals("NOTHING TO COLLECT", DistributionQuickAddCopy.emptyTitle("COLLECTION"))
        assertEquals("NOTHING TO PAY", DistributionQuickAddCopy.emptyTitle("PAYMENT"))
        assertEquals("NOTHING TO RETURN", DistributionQuickAddCopy.emptyTitle("RETURN"))
        assertEquals("NOTHING TO DELIVER", DistributionQuickAddCopy.emptyTitle("DELIVERY"))
        assertEquals(
            "Dealer B has no unpaid or part-paid sales. Record a sale first, or pick another customer. Collection never creates a sale.",
            DistributionQuickAddCopy.emptyBody("COLLECTION", "Dealer B"),
        )
        assertTrue(DistributionQuickAddCopy.emptyBody("PAYMENT").contains("Payment never creates a purchase"))
        assertTrue(DistributionQuickAddCopy.emptyBody("RETURN").contains("no posted sale with returnable"))
        assertTrue(DistributionQuickAddCopy.emptyBody("RETURN").contains("no free-standing credit note"))
        assertTrue(DistributionQuickAddCopy.emptyBody("RETURN", returnDirection = "Supplier return").contains("no posted purchase with returnable"))
        assertTrue(DistributionQuickAddCopy.emptyBody("RETURN", returnDirection = "Supplier return").contains("no free-standing debit note"))
        assertEquals("Nothing to allocate", DistributionQuickAddCopy.stickyEmpty("COLLECTION"))
        assertEquals("Nothing to record", DistributionQuickAddCopy.stickyEmpty("PAYMENT"))
    }

    @Test
    fun reimburseCtaAndSticky() {
        assertEquals("Continue to Record Payment", DistributionQuickAddCopy.cta("APPROVAL", "Reimburse"))
        assertEquals("Confirm action", DistributionQuickAddCopy.cta("APPROVAL", "Approve"))
        assertEquals("Approval ≠ payment · posts in Record Payment", DistributionQuickAddCopy.stickyApproval("Reimburse"))
    }

    @Test
    fun purchaseWhySplitsQuickVsItemized() {
        assertTrue(DistributionQuickAddCopy.why("PURCHASE", "Quick cost").contains("no goods state and no stock"))
        assertTrue(DistributionQuickAddCopy.why("PURCHASE", "Itemized").startsWith("Part received adds stock"))
        assertEquals(DistributionQuickAddCopy.why("SALE"), DistributionQuickAddCopy.why("SALE", "Itemized"))
    }

    @Test
    fun saleFootersMatchFigma() {
        assertEquals("Part paid · ₹90,000 stays in AR", DistributionQuickAddCopy.saleFooter("Part paid", "120000", "30000"))
        assertEquals("Received · ₹1,20,000 settled · no AR", DistributionQuickAddCopy.saleFooter("Received", "1,20,000", null))
        assertEquals("Pay later · full amount stays in AR", DistributionQuickAddCopy.saleFooter("Pay later", "120000", null))
        assertEquals("2 fields need attention · draft kept", DistributionQuickAddCopy.validationFooter(2))
        assertEquals("1 field needs attention · draft kept", DistributionQuickAddCopy.validationFooter(1))
    }

    @Test
    fun stockFooterShowsPriorDeltaResult() {
        assertEquals("Prior 184 → +16 → 200 pc", DistributionQuickAddCopy.stockFooter("Set current", "184", "200", "pc"))
        assertEquals("Prior 184 → −4 → 180 pc", DistributionQuickAddCopy.stockFooter("Reduce", "184", "4", ""))
        assertEquals(null, DistributionQuickAddCopy.stockFooter("Add", null, "4", "pc"))
    }

    @Test
    fun budgetPreviewAndReturnFooters() {
        assertEquals("PREVIEW · V2 → V3 · OCT 2026", DistributionQuickAddCopy.budgetPreviewTitle(2, "Oct 2026"))
        assertEquals("+₹2,00,000 (+20%)", DistributionQuickAddCopy.budgetDelta("1000000", "1200000"))
        assertEquals("v3 replaces v2 · prior kept", DistributionQuickAddCopy.budgetFootnote(2))
        assertEquals("Debit ₹12,000 · +10 pc to stock", DistributionQuickAddCopy.supplierReturnFooter("12000", "10", "pc", toStock = true))
        assertEquals("Debit ₹12,000", DistributionQuickAddCopy.supplierReturnFooter("12000", "10", "pc", toStock = false))
    }

    @Test
    fun paymentMethodReferenceRules() {
        assertEquals("UPI", DistributionQuickAddCopy.paymentMethodCode("UPI"))
        assertEquals("BANK", DistributionQuickAddCopy.paymentMethodCode("Bank transfer"))
        assertEquals("CHEQUE", DistributionQuickAddCopy.paymentMethodCode("Cheque"))
        assertEquals(null, DistributionQuickAddCopy.paymentMethodCode(""))
        assertTrue(DistributionQuickAddCopy.referenceRequired("UPI"))
        assertTrue(DistributionQuickAddCopy.referenceRequired("Cheque"))
        assertTrue(!DistributionQuickAddCopy.referenceRequired("Cash"))
        assertEquals("Cheque no. (M)", DistributionQuickAddCopy.referenceLabel("Cheque"))
    }

    @Test
    fun inrUsesIndianGrouping() {
        assertEquals("₹1,20,000", DistributionQuickAddCopy.inr(java.math.BigDecimal("120000")))
        assertEquals("₹12,34,56,789.50", DistributionQuickAddCopy.inr(java.math.BigDecimal("123456789.5")))
        assertEquals("₹999", DistributionQuickAddCopy.inr(java.math.BigDecimal("999")))
    }

    @Test
    fun stockReasonsIncludeLossAndExpiry() {
        assertEquals("loss", OperatingStockReasons.reasonCode("Loss / theft"))
        assertEquals("expiry", OperatingStockReasons.reasonCode("Expiry"))
        assertEquals("opening", OperatingStockReasons.reasonCode("Opening stock"))
        assertTrue(OperatingStockReasons.accepted.containsAll(listOf("loss", "expiry")))
    }
}
