package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingMasterDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OperatingLovCatalogTest {
    @Test
    fun pricePresetsOmitsEmptyListAndZeroConfirmRow() {
        val rows = OperatingLovSeeds.pricePresets(null, null, null)
        assertEquals(listOf("seed-price-custom"), rows.map { it.id })
        assertFalse(rows.any { it.id == "seed-price-open" })
        assertFalse(rows.any { it.name.contains("To be confirmed", ignoreCase = true) })
    }

    @Test
    fun pricePresetsHidesZeroListPrice() {
        val rows = OperatingLovSeeds.pricePresets("0", "₹0", "0.00")
        assertEquals(listOf("seed-price-custom"), rows.map { it.id })
    }

    @Test
    fun pricePresetsShowsMasterListPrice() {
        val rows = OperatingLovSeeds.pricePresets("120.00", "110", null)
        assertEquals(listOf("seed-price-list", "seed-price-trading", "seed-price-custom"), rows.map { it.id })
        assertEquals("List price", rows[0].name)
        assertEquals("120.00", rows[0].detailAmount)
    }

    @Test
    fun lovChipCategoriesDropsDuplicateAll() {
        val options = listOf(
            OperatingLovOption(id = "a", name = "List price", kind = OperatingLovKind.PRICE, category = "All"),
            OperatingLovOption(id = "b", name = "Custom price", kind = OperatingLovKind.PRICE, category = "All"),
        )
        assertTrue(OperatingLovSeeds.lovChipCategories(options).isEmpty())
    }

    @Test
    fun lovChipCategoriesListsAllOnceThenExtras() {
        val options = listOf(
            OperatingLovOption(id = "a", name = "Kg", kind = "UOM", category = "Weight"),
            OperatingLovOption(id = "b", name = "Pc", kind = "UOM", category = "Count"),
            OperatingLovOption(id = "c", name = "Custom", kind = "UOM", category = "All"),
        )
        assertEquals(listOf("All", "Count", "Weight"), OperatingLovSeeds.lovChipCategories(options))
    }

    @Test
    fun mergeProductLovCommercialAppendsTableSkus() {
        val options = listOf(
            OperatingLovOption(id = "proj-1", name = "Existing oil", kind = "PRODUCT"),
        )
        val products = listOf(
            OperatingMasterDto(id = "proj-1", kind = "PRODUCT", name = "Existing oil", sellPrice = "80"),
            OperatingMasterDto(id = "new-1", kind = "SKU", name = "virgin coconut oils", sellPrice = "199"),
        )
        val merged = mergeProductLovCommercial(options, products)
        assertEquals(2, merged.size)
        assertEquals("80", merged[0].sellPrice)
        assertTrue(merged.any { it.id == "new-1" && it.name == "virgin coconut oils" && it.sellPrice == "199" })
    }

    @Test
    fun mergeProductLovCommercialDoesNotDuplicateByName() {
        val options = listOf(
            OperatingLovOption(id = "event-1", name = "Virgin Coconut Oils", kind = "PRODUCT"),
        )
        val products = listOf(
            OperatingMasterDto(id = "table-1", kind = "SKU", name = "virgin coconut oils", sellPrice = "199"),
        )
        val merged = mergeProductLovCommercial(options, products)
        assertEquals(1, merged.size)
        assertEquals("199", merged[0].sellPrice)
    }

    @Test
    fun resolveProductMasterForPrefillPrefersCatalogueHsnOverPricedEventDuplicate() {
        val option = OperatingLovOption(id = "event-1", name = "Coconut Oil", kind = "PRODUCT", sellPrice = "80")
        val masters = listOf(
            OperatingMasterDto(
                id = "event-1",
                source = "EVENT",
                kind = "PRODUCT",
                name = "Coconut Oil",
                sellPrice = "80",
                mrp = "99",
            ),
            OperatingMasterDto(
                id = "table-1",
                source = "MASTER",
                kind = "SKU",
                name = "Coconut Oil",
                purchasePrice = "60",
                hsn = "1513",
                gstRate = "5",
            ),
        )
        val resolved = resolveProductMasterForPrefill(option, masters)
        assertEquals("table-1", resolved?.id)
        assertEquals("1513", resolved?.hsn)
        assertEquals("5", resolved?.gstRate)
    }

    @Test
    fun mergeProductLovCommercialOverlaysHsnFromTable() {
        val options = listOf(
            OperatingLovOption(id = "proj-1", name = "Coconut Oil", kind = "PRODUCT", sellPrice = "80"),
        )
        val products = listOf(
            OperatingMasterDto(
                id = "proj-1",
                source = "MASTER",
                kind = "SKU",
                name = "Coconut Oil",
                sellPrice = "80",
                hsn = "1513",
                gstRate = "5",
            ),
        )
        val merged = mergeProductLovCommercial(options, products)
        assertEquals("1513", merged[0].hsn)
        assertEquals("5", merged[0].gstRate)
    }
}
