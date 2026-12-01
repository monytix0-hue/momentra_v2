package com.example.momentra.ui.shell.business.marketing

import com.example.momentra.data.api.ApiResultException
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.WidgetSourceRowDto
import com.example.momentra.ui.shell.business.shared.OperatingQaState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Batch 2 — MKT Own Business (OWN_BUSINESS_CAMPAIGN) Android rules; Client stays unchanged. */
class MarketingOwnVariantTest {

    private val own = MarketingVariant.OWN
    private val client = MarketingVariant.CLIENT

    @Test
    fun variantForSubtype() {
        assertEquals(client, MarketingVariant.forSubtype("CLIENT_CAMPAIGN"))
        assertEquals(own, MarketingVariant.forSubtype("own_business_campaign"))
        assertNull(MarketingVariant.forSubtype("TRADING_WHOLESALE"))
        assertNull(MarketingVariant.forSubtype("DISTRIBUTION_DEALERSHIP"))
    }

    @Test
    fun ownNeverCapturesClientOnlyActions() {
        listOf("INVOICE", "COLLECTION", "SALE", "REPRINT").forEach {
            assertNull(it, MarketingVariantRules.captureMode(own, it))
            assertTrue(it, MarketingVariantRules.isClientOnly(it))
        }
        assertFalse(MarketingVariantRules.modes(own).contains(MarketingClientModes.INVOICE))
        assertFalse(MarketingVariantRules.modes(own).contains(MarketingClientModes.COLLECTION))
        assertEquals(MarketingClientModes.SPEND, MarketingVariantRules.captureMode(own, "SPEND"))
        assertEquals(MarketingClientModes.INVOICE, MarketingVariantRules.captureMode(client, "INVOICE"))
    }

    @Test
    fun ownUtilitiesAreHoldAndTransferOnly() {
        assertEquals(setOf("HOLD", "TRANSFER"), MarketingVariantRules.utilities(own))
        assertTrue(MarketingVariantRules.utilities(client).contains("REPRINT"))
    }

    @Test
    fun hubTargetsPerVariant() {
        assertEquals(ClientHubTarget.Utility("HOLD"), ClientHubTarget.forCode("HOLD", own))
        assertEquals(ClientHubTarget.Utility("TRANSFER"), ClientHubTarget.forCode("transfer", own))
        assertEquals(ClientHubTarget.Unavailable("REPRINT"), ClientHubTarget.forCode("REPRINT", own))
        assertEquals(ClientHubTarget.Unavailable("INVOICE"), ClientHubTarget.forCode("INVOICE", own))
        assertEquals(ClientHubTarget.Unavailable("COLLECTION"), ClientHubTarget.forCode("COLLECTION", own))
        assertEquals(ClientHubTarget.Capture(MarketingClientModes.SPEND), ClientHubTarget.forCode("SPEND", own))
        assertEquals(ClientHubTarget.Masters(MarketingMasterCopy.OWN_TAB_VENDORS), ClientHubTarget.forCode("PRINCIPALS", own))
        // Client unchanged
        assertEquals(ClientHubTarget.Utility("REPRINT"), ClientHubTarget.forCode("REPRINT"))
        assertEquals(ClientHubTarget.Capture(MarketingClientModes.INVOICE), ClientHubTarget.forCode("INVOICE"))
    }

    @Test
    fun ownMasterTabsForLegacyHubLabels() {
        assertEquals(MarketingMasterCopy.OWN_TAB_VENDORS, MarketingVariantRules.masterTabForTile(own, "Principals"))
        assertEquals(MarketingMasterCopy.OWN_TAB_RATES, MarketingVariantRules.masterTabForTile(own, "Catalogue"))
        assertEquals(MarketingMasterCopy.TAB_CHANNELS_TEAMS, MarketingVariantRules.masterTabForTile(own, "Channels"))
        assertEquals(MarketingMasterCopy.TAB_INVITE, MarketingVariantRules.masterTabForTile(own, "People"))
        assertEquals(MarketingMasterCopy.Tab.ClientsVendors, MarketingMasterCopy.tabForLabel(MarketingMasterCopy.OWN_TAB_VENDORS))
        assertEquals(MarketingMasterCopy.Tab.Services, MarketingMasterCopy.tabForLabel(MarketingMasterCopy.OWN_TAB_RATES))
    }

    @Test
    fun ownSpendActivityOptionalVendorConditional() {
        // Paid status avoids the unpaid due-date gate so this case only asserts vendor/activity rules.
        val base = MarketingClientFormValues(
            mode = MarketingClientModes.SPEND,
            amount = "5000",
            occurredOn = "2026-11-20",
            spendStatus = "Paid",
        )
        val paid = MarketingClientValidation.validate(base.copy(spendCategory = "Paid advertising"), own)
        assertFalse(paid.containsKey("parentEventId"))
        assertEquals("Choose a saved vendor.", paid["counterparty"])
        assertTrue(MarketingClientValidation.validate(base.copy(spendCategory = "Tools"), own).isEmpty())
        assertTrue(MarketingClientValidation.validate(base.copy(spendCategory = "Paid advertising", vendor = "Meta Ads"), own).isEmpty())
        // Client keeps both mandatory
        val c = MarketingClientValidation.validate(base.copy(spendCategory = "Tools"))
        assertTrue(c.keys.containsAll(listOf("parentEventId", "counterparty")))
    }

    @Test
    fun ownClientOnlyModesBlockedLocally() {
        val e = MarketingClientValidation.validate(MarketingClientFormValues(mode = MarketingClientModes.INVOICE), own)
        assertEquals(MarketingVariantRules.OWN_CLIENT_ONLY_MESSAGE, e["server"])
    }

    @Test
    fun clientOnly403IsInlineValidationNotPermission() {
        val f = MarketingClientValidation.failure(
            ApiResultException.Forbidden("GOVERNANCE_DENIED", "Own campaigns cannot invoice.", reason = "CLIENT_ONLY"),
        )
        assertEquals(OperatingQaState.Validation, f.state)
        assertEquals("Own campaigns cannot invoice.", f.fieldErrors["server"])
        val withField = MarketingClientValidation.failure(
            ApiResultException.Forbidden("GOVERNANCE_DENIED", "No clients", "CLIENT_ONLY", mapOf("partyType" to "No clients on Own")),
        )
        assertEquals("No clients on Own", withField.fieldErrors["partyType"])
        assertEquals(OperatingQaState.Permission, MarketingClientValidation.failure(ApiResultException.Forbidden()).state)
    }

    @Test
    fun ownHold400MapsToHoldStatus() {
        val f = MarketingClientValidation.failure(
            ApiResultException.Validation(message = "Activity is on hold — no spend while held"),
        )
        assertTrue(f.fieldErrors.containsKey("holdStatus"))
    }

    @Test
    fun ownHoldCopyHasNoTax() {
        val why = MarketingVariantRules.why(own, "HOLD")
        assertTrue(why.contains("no spend while held"))
        listOf(why, MarketingOwnQuickAddCopy.HOLD_SUBTITLE, MarketingOwnQuickAddCopy.HOLD_STICKY).forEach {
            assertFalse(it, it.contains("GST"))
            assertFalse(it, it.contains("SAC"))
        }
        val hold = MarketingClientDrafts.hold(false, "Creative re-shoot", null, null, "HLD-1", "k1")
        assertEquals("UPDATE", hold.eventType)
        assertEquals("HELD", hold.contract?.holdStatus)
        assertNull(hold.amount)
        val transfer = MarketingClientDrafts.transfer("Meta", "Google", "10000", null, null, "k2")
        assertEquals("CHANNEL_ALLOCATION", transfer.revisionKind)
    }

    @Test
    fun ownPartyPayloadHasPartyTypeNoClientKeys() {
        val p = MarketingMasterCopy.ownPartyPayload("Creator", "Riya", null, null, "NET 30", null, "REGISTERED")
        assertEquals("CREATOR", p["partyType"])
        listOf("clientCode", "poNumber", "retainerActive").forEach { assertFalse(it, p.containsKey(it)) }
    }

    @Test
    fun ownRateCardUsesVendorMasterId() {
        val p = MarketingMasterCopy.ownRateCardPayload("v1", null, "DELIVERABLE", "45000", null, null, "One-time")
        assertEquals("v1", p["vendorMasterId"])
        assertFalse(p.containsKey("clientMasterId"))
        assertTrue(MarketingMasterCopy.validateOwnRate("Reel", null, "45000", "2026-11-01").containsKey("vendorMasterId"))
        assertTrue(MarketingMasterCopy.validateOwnRate("Reel", "v1", "45000", "2026-11-01").isEmpty())
    }

    @Test
    fun ownStripsClientParties() {
        assertTrue(MarketingMasterCopy.isClientParty(OperatingMasterDto(id = "1", kind = "CUSTOMER", name = "Northstar")))
        assertTrue(MarketingMasterCopy.isClientParty(OperatingMasterDto(id = "2", kind = "VENDOR", name = "Zest Foods (client)")))
        assertFalse(MarketingMasterCopy.isClientParty(OperatingMasterDto(id = "3", kind = "VENDOR", name = "Meta Ads")))
    }

    @Test
    fun ownViewAllSeventeenSpecs() {
        val specs = ClientMarketingViewAll.specs(own)
        assertEquals(17, specs.size)
        assertEquals(17, specs.map { it.widgetId }.toSet().size)
        assertEquals("5:39609", ClientMarketingViewAll.spec("P01", own)?.figmaNodeId)
        assertEquals("5:41413", ClientMarketingViewAll.spec("ME04", own)?.figmaNodeId)
        assertEquals("Record payment", ClientMarketingViewAll.spec("P03", own)?.footerCta)
        assertEquals(ClientMarketingViewAll.SPECS.map { it.widgetId }.toSet(), specs.map { it.widgetId }.toSet())
        assertEquals("M01", ClientMarketingViewAll.widgetForSection("M1"))
        assertEquals("L04", ClientMarketingViewAll.widgetForSection("L5"))
        assertEquals("ME03", ClientMarketingViewAll.widgetForSection("ME3"))
        assertNull(ClientMarketingViewAll.widgetForSection("X9"))
    }

    @Test
    fun ownViewAllDropsClientBillingRows() {
        val rows = listOf("SPEND", "SALE", "INVOICE", "COLLECTION", "RESULT").map {
            WidgetSourceRowDto(sourceEventId = it, eventType = it, title = it)
        }
        assertEquals(listOf("SPEND", "RESULT"), ClientMarketingViewAll.visibleRows(rows, own).map { it.eventType })
        assertEquals(5, ClientMarketingViewAll.visibleRows(rows, client).size)
        val observed = WidgetSourceRowDto(sourceEventId = "r", eventType = "RESULT", title = "Orders", observational = true, attributedSales = "120000")
        assertTrue(ClientMarketingViewAll.ownRowCaption(observed)!!.contains("not booked revenue"))
    }

    @Test
    fun ownThemes() {
        assertEquals(OwnMarketingStoryTheme.Accent, OwnMarketingStoryTheme.sheet().accent)
        assertTrue(OwnMarketingSheetTheme.sheet().ownStickyChrome)
    }
}
