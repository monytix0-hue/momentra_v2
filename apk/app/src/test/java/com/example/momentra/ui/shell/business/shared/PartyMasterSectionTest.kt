package com.example.momentra.ui.shell.business.shared

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PartyMasterSectionTest {
    @Test
    fun sectionsSplitKindsAndCreateRole() {
        assertEquals(setOf("SUPPLIER", "PRINCIPAL", "VENDOR"), PartyMasterSection.SUPPLIERS.kinds())
        assertEquals(setOf("BUYER", "CUSTOMER", "DEALER"), PartyMasterSection.BUYERS.kinds())
        assertTrue(PartyMasterSection.SUPPLIER_KINDS.intersect(PartyMasterSection.BUYER_KINDS).isEmpty())
        assertEquals("SUPPLIER", PartyMasterSection.SUPPLIERS.createKind(distribution = false))
        assertEquals("BUYER", PartyMasterSection.BUYERS.createKind(distribution = false))
        assertEquals("PRINCIPAL", PartyMasterSection.SUPPLIERS.createKind(distribution = true))
        assertEquals("DEALER", PartyMasterSection.BUYERS.createKind(distribution = true))
        assertEquals("+ New buyer", PartyMasterSection.BUYERS.newCta(distribution = false))
        assertEquals("+ New supplier", PartyMasterSection.SUPPLIERS.newCta(distribution = false))
        assertEquals("New supplier", PartyMasterSection.SUPPLIERS.formTitle(distribution = false, editingName = null))
        assertEquals("New buyer", PartyMasterSection.BUYERS.formTitle(distribution = false, editingName = null))
        assertEquals("Save supplier", PartyMasterSection.SUPPLIERS.saveCta(distribution = false))
        assertEquals("Save buyer", PartyMasterSection.BUYERS.saveCta(distribution = false))
        assertEquals("Buyers", PartyMasterSection.BUYERS.title(distribution = false))
        assertEquals("Dealers", PartyMasterSection.BUYERS.title(distribution = true))
    }

    @Test
    fun fromKindMapsBuyerAndSupplierKindsWithoutUsingDisplayName() {
        for (kind in listOf("BUYER", "CUSTOMER", "DEALER", "buyer")) {
            assertEquals(PartyMasterSection.BUYERS, PartyMasterSection.fromKind(kind))
        }
        for (kind in listOf("SUPPLIER", "PRINCIPAL", "VENDOR", "vendor")) {
            assertEquals(PartyMasterSection.SUPPLIERS, PartyMasterSection.fromKind(kind))
        }
        // Section resolution is kind-only; a shared display label would not change the bucket.
        assertEquals(
            PartyMasterSection.BUYERS,
            PartyMasterSection.fromKind("BUYER"),
        )
        assertEquals(
            PartyMasterSection.SUPPLIERS,
            PartyMasterSection.fromKind("SUPPLIER"),
        )
    }

    @Test
    fun salesPickersExcludeSuppliersAndPurchasePickersExcludeBuyers() {
        assertTrue(OperatingLovKindMatch.masterMatchesLovKind("BUYER", "BUYER"))
        assertTrue(OperatingLovKindMatch.masterMatchesLovKind("BUYER", "CUSTOMER"))
        assertTrue(OperatingLovKindMatch.masterMatchesLovKind("BUYER", "DEALER"))
        assertFalse(OperatingLovKindMatch.masterMatchesLovKind("BUYER", "SUPPLIER"))
        assertFalse(OperatingLovKindMatch.masterMatchesLovKind("BUYER", "PRINCIPAL"))
        assertTrue(OperatingLovKindMatch.masterMatchesLovKind("SUPPLIER", "SUPPLIER"))
        assertTrue(OperatingLovKindMatch.masterMatchesLovKind("SUPPLIER", "PRINCIPAL"))
        assertFalse(OperatingLovKindMatch.masterMatchesLovKind("SUPPLIER", "BUYER"))
        assertFalse(OperatingLovKindMatch.masterMatchesLovKind("SUPPLIER", "DEALER"))
        assertFalse(OperatingLovKindMatch.masterMatchesLovKind("SUPPLIER", "CUSTOMER"))
    }
}
