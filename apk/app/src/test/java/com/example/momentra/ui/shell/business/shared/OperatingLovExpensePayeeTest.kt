package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingPaymentDto
import com.example.momentra.data.api.OperatingProjectionDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OperatingLovExpensePayeeTest {

    private val projection = OperatingProjectionDto(
        activity = listOf(
            OperatingActivityDto(
                id = "sp-1",
                eventType = "SPEND",
                title = "Diesel",
                counterpartyName = "Highway Fuels",
            ),
            OperatingActivityDto(
                id = "sp-2",
                eventType = "SPEND",
                title = "Freight",
                counterpartyName = "  highway fuels  ",
            ),
            OperatingActivityDto(
                id = "pur-1",
                eventType = "PURCHASE",
                title = "Rice",
                counterpartyName = "Northstar Mills",
            ),
        ),
        paymentReadiness = listOf(
            OperatingPaymentDto(
                id = "sp-1",
                title = "Diesel",
                amount = "4200",
                relevance = "PAYABLE",
                counterpartyName = "Highway Fuels",
            ),
        ),
        masters = listOf(
            OperatingMasterDto(id = "m1", kind = "SUPPLIER", name = "Northstar Mills"),
            OperatingMasterDto(id = "m2", kind = "BUYER", name = "City Retail"),
        ),
    )

    @Test
    fun expensePayeeSuggestionsExcludePartyMasters() {
        val payee = expensePayeeRows(projection).map { it.name }
        assertEquals(listOf("Highway Fuels"), payee)
        assertFalse(payee.any { it.contains("Northstar", ignoreCase = true) })
        assertFalse(payee.any { it.contains("City Retail", ignoreCase = true) })
    }

    @Test
    fun payeePickerStillIncludesSuppliers() {
        val rows = masterBackedLovOptions(
            OperatingLovKind.PAYEE,
            projection.masters.orEmpty(),
            channels = emptyList(),
            local = emptyList(),
        ).map { it.name }
        assertTrue(rows.contains("Northstar Mills"))
    }

    @Test
    fun expensePayeeKindAllowsFreeTextNotMasterCreate() {
        assertTrue(OperatingLovKind.allowsFreeTextEntry(OperatingLovKind.EXPENSE_PAYEE))
        assertFalse(OperatingLovKind.canCreateMaster(OperatingLovKind.EXPENSE_PAYEE))
    }
}