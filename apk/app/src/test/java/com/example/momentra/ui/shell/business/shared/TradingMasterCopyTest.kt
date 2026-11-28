package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** TRD-FORM master extras: `5:17995` party, `5:18086` godown, `5:18165` SKU, `5:18290` price list. */
class TradingMasterCopyTest {

    @Test
    fun formTitlesAndCtasMatchFigma() {
        assertEquals("New supplier / buyer", TradingMasterCopy.formTitle(OperatingMasterTab.Principals, null))
        assertEquals("Add godown / branch", TradingMasterCopy.formTitle(OperatingMasterTab.Locations, null))
        assertEquals("Create SKU", TradingMasterCopy.formTitle(OperatingMasterTab.Catalogue, null))
        assertEquals("Create price list", TradingMasterCopy.formTitle(OperatingMasterTab.PriceLists, null))
        assertEquals("Save party", TradingMasterCopy.saveCta(OperatingMasterTab.Principals))
        assertEquals("Save godown / branch", TradingMasterCopy.saveCta(OperatingMasterTab.Locations))
        assertEquals("Save SKU", TradingMasterCopy.saveCta(OperatingMasterTab.Catalogue))
        assertEquals("Save price list", TradingMasterCopy.saveCta(OperatingMasterTab.PriceLists))
        assertEquals("Party saved · available in PO / SO", TradingMasterCopy.saveFootnote(OperatingMasterTab.Principals))
        assertEquals("Saved · beat ready", TradingMasterCopy.saveFootnote(OperatingMasterTab.Locations))
    }

    @Test
    fun partyStatusPreferredIsActivePlusFlag() {
        assertEquals("ACTIVE" to true, TradingMasterCopy.partyStatusWire("PREFERRED"))
        assertEquals("INACTIVE" to false, TradingMasterCopy.partyStatusWire("INACTIVE"))
        assertEquals("ACTIVE" to false, TradingMasterCopy.partyStatusWire("ACTIVE"))
        assertEquals("PREFERRED", TradingMasterCopy.partyStatusChip("ACTIVE", true))
        assertEquals("INACTIVE", TradingMasterCopy.partyStatusChip("INACTIVE", true))
    }

    @Test
    fun gstRegularIsRegisteredOnTheWire() {
        assertEquals("REGISTERED", TradingMasterCopy.gstRegistrations.first { it.first == "Regular" }.second)
        assertEquals("INACTIVE", TradingMasterCopy.locationStatuses.first { it.first == "Paused" }.second)
    }

    @Test
    fun holdsStockToggleAndPayloadList() {
        val one = TradingMasterCopy.toggle(emptyList(), "Staples")
        assertEquals(listOf("Staples"), one)
        assertEquals(emptyList<String>(), TradingMasterCopy.toggle(one, "staples"))
        assertEquals(listOf("Snacks", "Staples"), TradingMasterCopy.payloadList(mapOf("holdsCategories" to listOf("Snacks", "", "Staples")), "holdsCategories"))
        assertEquals(emptyList<String>(), TradingMasterCopy.payloadList(null, "holdsCategories"))
    }

    @Test
    fun onlyTradingWholesaleGetsTradingExtras() {
        assertTrue(TradingMasterCopy.isTrading("TRADING_WHOLESALE"))
        assertFalse(TradingMasterCopy.isTrading("DISTRIBUTION_DEALERSHIP"))
        assertFalse(TradingMasterCopy.isTrading(null))
    }
}
