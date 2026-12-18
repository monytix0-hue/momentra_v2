package com.example.momentra.ui.business

import com.example.momentra.data.api.BizObligationDto
import com.example.momentra.data.api.BizPartyDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TradingProjectionResolverTest {
    @Test
    fun distributionCapabilityGatingFollowsDistributeAndDealership() {
        assertFalse(
            TradingCapabilityResolver.resolveDistributionCapability(
                enabledCapabilities = listOf("BUY_RESELL", "WHOLESALE"),
                setupConfig = mapOf("capabilities" to listOf("BUY_RESELL")),
                operatingModel = "OWN_STOCK",
            ),
        )
        assertTrue(
            TradingCapabilityResolver.resolveDistributionCapability(
                enabledCapabilities = listOf("DISTRIBUTE"),
                setupConfig = null,
                operatingModel = "OWN_STOCK",
            ),
        )
        assertTrue(
            TradingCapabilityResolver.resolveDistributionCapability(
                enabledCapabilities = emptyList(),
                setupConfig = mapOf("capabilities" to listOf("DEALERSHIP")),
                operatingModel = "OWN_STOCK",
            ),
        )
    }

    @Test
    fun taxCapabilityGatingRespectsExplicitTaxConfig() {
        assertFalse(
            TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities = listOf("BUY_RESELL"),
                setupConfig = mapOf("taxNote" to "None"),
            ),
        )
        assertTrue(
            TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities = listOf("SETUP_GST"),
                setupConfig = null,
            ),
        )
        assertTrue(
            TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities = emptyList(),
                setupConfig = mapOf("gstTracking" to "YES"),
            ),
        )
        assertTrue(
            TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities = emptyList(),
                setupConfig = mapOf("taxNote" to "GST registered regular"),
            ),
        )
    }

    @Test
    fun obligationAggregationNeverInventsNumbersWhenUnavailableOrEmpty() {
        val unavailable = TradingCapabilityResolver.aggregateObligations(null, "RECEIVABLE")
        assertEquals(ProjectionAvailability.PROJECTION_UNAVAILABLE, unavailable.availability)
        assertNull(unavailable.totalOutstanding)

        val restricted = TradingCapabilityResolver.aggregateObligations(emptyList(), "PAYABLE", restricted = true)
        assertEquals(ProjectionAvailability.RESTRICTED, restricted.availability)

        val empty = TradingCapabilityResolver.aggregateObligations(emptyList(), "RECEIVABLE")
        assertEquals(ProjectionAvailability.INSUFFICIENT_DATA, empty.availability)
        assertEquals(0, empty.openCount)
        assertNull(empty.totalOutstanding)

        val live = TradingCapabilityResolver.aggregateObligations(
            listOf(
                BizObligationDto("o1", obligationKind = "RECEIVABLE", outstandingAmount = "12500.50", status = "OPEN", dueOn = "2026-12-30"),
                BizObligationDto("o2", obligationKind = "RECEIVABLE", outstandingAmount = "2499.50", status = "PARTIALLY_SETTLED"),
                BizObligationDto("o3", obligationKind = "RECEIVABLE", outstandingAmount = "9999", status = "SETTLED"),
                BizObligationDto("o4", obligationKind = "PAYABLE", outstandingAmount = "4000", status = "OPEN"),
            ),
            "RECEIVABLE",
        )
        assertEquals(ProjectionAvailability.LIVE, live.availability)
        assertEquals(2, live.openCount)
        assertEquals("15000", live.totalOutstanding)
        assertTrue(live.hasDueDates)
    }

    @Test
    fun storyEntryContractOpensLivePreviewWhilePersistencePending() {
        val snapshot = TradingProjectionSnapshot(
            companyId = "c-1",
            momentId = "m-1",
            momentName = "North Trade",
            lifecycleStatus = "ACTIVE",
            operatingModel = "OWN_STOCK",
            currencyCode = "INR",
        )
        val contract = snapshot.storyContract(TradingReportingPeriod.THIS_QUARTER)
        assertEquals(8, contract.pageCount)
        assertTrue(contract.available)
        assertEquals("Eight pages · live preview", contract.subtitle)
        assertTrue(contract.unavailableReason.contains("persistence", ignoreCase = true))
        assertEquals(TradingReportingPeriod.THIS_QUARTER, contract.period)
    }

    @Test
    fun v5QuickAddLabelsPreserveCommandTypeMapping() {
        assertEquals("Sell something", BizQuickAddAction.RECORD_SALE.title)
        assertEquals("RecordSale", BizQuickAddAction.RECORD_SALE.commandType)
        assertEquals("Buy something", BizQuickAddAction.RECORD_PURCHASE.title)
        assertEquals("RecordPurchase", BizQuickAddAction.RECORD_PURCHASE.commandType)
        assertEquals("Add expense", BizQuickAddAction.RECORD_EXPENSE.title)
        assertEquals("RecordExpense", BizQuickAddAction.RECORD_EXPENSE.commandType)
        assertTrue(BizQuickAddAction.RECORD_SALE.executable)
        assertTrue(BizQuickAddAction.RECORD_EXPENSE.executable)
    }

    @Test
    fun dealerFilterMatchesDealerRolesOnly() {
        val parties = listOf(
            BizPartyDto("p1", displayName = "Apex Dealers", roles = listOf("DEALER")),
            BizPartyDto("p2", displayName = "Metro Retail", roles = listOf("CUSTOMER")),
            BizPartyDto("p3", displayName = "North Stockist", roles = listOf("STOCKIST")),
        )
        assertEquals(listOf("p1", "p3"), TradingCapabilityResolver.filterDealers(parties).map { it.partyId })
    }
}
