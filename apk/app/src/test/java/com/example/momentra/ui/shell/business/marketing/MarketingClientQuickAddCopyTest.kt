package com.example.momentra.ui.shell.business.marketing

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class MarketingClientQuickAddCopyTest {

    @Test
    fun activityContextUsesClientCampaignPrefix() {
        val line = MarketingClientQuickAddCopy.context("ACTIVITY", "Brightline")
        assertEquals(
            "Brightline · Client Campaign · Plan item · no money",
            line,
        )
    }

    @Test
    fun blankBrandFallsBackToCampaign() {
        assertEquals(
            "Campaign · Client Campaign · Spend ≠ payment · creates payable",
            MarketingClientQuickAddCopy.context("SPEND", "  "),
        )
    }

    @Test
    fun catalogModeMapsInvoiceAndActivityEventTypes() {
        assertEquals("INVOICE", MarketingClientQuickAddCopy.catalogMode("INVOICE", "SALE"))
        assertEquals("ACTIVITY", MarketingClientQuickAddCopy.catalogMode("ACTIVITY", "UPDATE"))
        assertEquals("PROGRESS", MarketingClientQuickAddCopy.catalogMode("PROGRESS", "RESULT"))
        assertEquals("APPROVAL", MarketingClientQuickAddCopy.catalogMode("APPROVAL", "UPDATE"))
        assertEquals("BUDGET", MarketingClientQuickAddCopy.catalogMode("REVISION", "BUDGET"))
    }

    @Test
    fun whyBodiesMatchFigmaAppendix() {
        assertEquals(
            "An activity is a plan item — it carries no money. Spend and results are recorded against it later.",
            MarketingClientQuickAddCopy.why("ACTIVITY"),
        )
        assertEquals(
            "Spend ≠ payment. Recording spend creates a payable; cash leaves only when you record a Payment.",
            MarketingClientQuickAddCopy.why("SPEND"),
        )
        assertEquals(
            "Approval ≠ disbursement — paying is a separate Payment. You cannot approve your own controlled action.",
            MarketingClientQuickAddCopy.why("APPROVAL"),
        )
        assertEquals(
            "Empty ≠ zero: leave blank when not measured. ROAS is not profit; attributed sales ≠ booked revenue.",
            MarketingClientQuickAddCopy.why("RESULT"),
        )
    }

    @Test
    fun ctasMatchFigmaAppendix() {
        assertEquals("Save activity", MarketingClientQuickAddCopy.cta("ACTIVITY"))
        assertEquals("Save progress", MarketingClientQuickAddCopy.cta("PROGRESS"))
        assertEquals("Save spend", MarketingClientQuickAddCopy.cta("SPEND"))
        assertEquals("Save payment", MarketingClientQuickAddCopy.cta("PAYMENT"))
        assertEquals("Save invoice", MarketingClientQuickAddCopy.cta("INVOICE"))
        assertEquals("Save collection", MarketingClientQuickAddCopy.cta("COLLECTION"))
        assertEquals("Save revision v2", MarketingClientQuickAddCopy.cta("BUDGET", budgetVersion = 2))
        assertEquals("Save decision", MarketingClientQuickAddCopy.cta("APPROVAL"))
        assertEquals("Post update", MarketingClientQuickAddCopy.cta("UPDATE"))
        assertEquals("Save result", MarketingClientQuickAddCopy.cta("RESULT"))
        assertEquals("Reprint · duplicate copy", MarketingClientQuickAddCopy.cta("REPRINT"))
    }

    @Test
    fun holdTransferReprintWhyAreMarketingSpecific() {
        assertTrue(MarketingClientQuickAddCopy.why("HOLD").contains("Hold pauses a campaign"))
        assertTrue(MarketingClientQuickAddCopy.why("TRANSFER").contains("planned budget between channels"))
        assertTrue(MarketingClientQuickAddCopy.why("REPRINT").contains("same number"))
    }

    @Test
    fun hubTileLabelsMatchCreateCatalog() {
        assertEquals("Activity", MarketingClientQuickAddCopy.hubTileLabel("ACTIVITY"))
        assertEquals("Invoice", MarketingClientQuickAddCopy.hubTileLabel("INVOICE"))
        assertEquals("Collection", MarketingClientQuickAddCopy.hubTileLabel("COLLECTION"))
        assertEquals("Update", MarketingClientQuickAddCopy.hubTileLabel("UPDATE"))
        assertEquals("Result", MarketingClientQuickAddCopy.hubTileLabel("RESULT"))
    }

    @Test
    fun moreDetailsAndStickyMetaMatchFigma() {
        assertEquals("More details", MarketingClientQuickAddCopy.MORE_DETAILS_LABEL)
        assertEquals("Notes · Attachment · Tags", MarketingClientQuickAddCopy.MORE_DETAILS_HINT)
        assertEquals(
            "Draft preserved if you close or open a picker",
            MarketingClientQuickAddCopy.STICKY_META,
        )
        assertTrue(MarketingClientQuickAddCopy.CLIENT_ONLY_GATE.contains("Client only"))
        assertEquals("Client only", MarketingClientQuickAddCopy.CLIENT_ONLY_CHIP)
    }

    @Test
    fun updateCtaFollowsType() {
        assertEquals("Post update", MarketingClientQuickAddCopy.updateCta("Update"))
        assertEquals("Post risk", MarketingClientQuickAddCopy.updateCta("Risk"))
        assertEquals("Post issue", MarketingClientQuickAddCopy.updateCta("Issue"))
    }

    @Test
    fun metricUnitsAndAttribution() {
        assertEquals("count", MarketingClientQuickAddCopy.metricUnit("LEADS"))
        assertEquals("%", MarketingClientQuickAddCopy.metricUnit("ctr"))
        assertEquals("x", MarketingClientQuickAddCopy.metricUnit("ROAS"))
        assertEquals("INR", MarketingClientQuickAddCopy.metricUnit("CPL"))
        assertTrue(MarketingClientQuickAddCopy.needsAttribution("ROAS"))
        assertTrue(!MarketingClientQuickAddCopy.needsAttribution("LEADS"))
    }

    @Test
    fun emptyStatesAndUtilityCtas() {
        assertEquals("Nothing to settle · no open AP", MarketingClientQuickAddCopy.PAYMENT_EMPTY)
        assertEquals("Nothing to collect · no open AR", MarketingClientQuickAddCopy.COLLECTION_EMPTY)
        assertEquals("Nothing to allocate", MarketingClientQuickAddCopy.NOTHING_TO_ALLOCATE)
        assertEquals("Hold campaign · CH-2", MarketingClientQuickAddCopy.holdCta("CH-2"))
        assertEquals("Resume campaign", MarketingClientQuickAddCopy.resumeCta(null))
        assertEquals("Confirm transfer · ₹5,000", MarketingClientQuickAddCopy.transferCta("₹5,000"))
        assertEquals("Auto · INV-0042", MarketingClientQuickAddCopy.autoInvoiceLabel("INV-0042"))
    }

    @Test
    fun dateConflictCopy() {
        assertEquals("Review collection date", MarketingClientQuickAddCopy.dateConflictTitle("COLLECTION"))
        assertEquals(
            "Paid on is 20 Nov, but another supplied paid-on date is 18 Nov. Confirm one before saving.",
            MarketingClientQuickAddCopy.dateConflictBody("PAYMENT", "20 Nov", "18 Nov"),
        )
        assertEquals(
            "Effective from is 1 Dec, but another supplied effective date is 5 Dec. Confirm one for version 3.",
            MarketingClientQuickAddCopy.dateConflictBody("REVISION", "1 Dec", "5 Dec", version = 3),
        )
    }

    @Test
    fun draftHelpersFormatInrAndDiffs() {
        assertEquals("₹2,50,000", MarketingClientDrafts.formatInr("250000"))
        assertEquals("250000", MarketingClientDrafts.cleanAmount("₹2,50,000"))
        val diff = MarketingClientDrafts.revisionDiff("100000", "120000")!!
        assertEquals(0, diff.first.compareTo(java.math.BigDecimal("20000")))
        assertEquals(0, diff.second!!.compareTo(java.math.BigDecimal("20.0")))
        assertEquals(0, MarketingClientDrafts.progressAfter("INCREMENTAL", "40", "20")!!.compareTo(java.math.BigDecimal(60)))
        assertEquals(0, MarketingClientDrafts.progressAfter("CUMULATIVE", "40", "70")!!.compareTo(java.math.BigDecimal(70)))
    }
}
