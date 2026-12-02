package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingActivityLineDto
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingProjectionDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Parity with iOS `TradingDeliveryPrefillPolicyTests` + open-order cart prefill. */
class TradingDeliveryPrefillPolicyTest {

    private fun order(
        id: String = "ord-1",
        lines: List<OperatingActivityLineDto>,
        amount: String = "26390",
    ) = OperatingActivityDto(
        id = id,
        title = "Godavari order",
        eventType = "ORDER",
        occurredAt = "2026-12-01T10:00:00Z",
        amount = amount,
        counterpartyName = "Godavari grocery supply",
        status = "OPEN",
        orderSide = "SALES",
        estimatedAmount = amount,
        lines = lines,
    )

    @Test
    fun salePrefillUsesUnexecutedOrderLines() {
        val parent = order(
            lines = listOf(
                OperatingActivityLineDto("Laundry detergent", "10", "pack", "500", "m1"),
                OperatingActivityLineDto("Premium rice", "20", "bag", "1069.5", "m2"),
            ),
        )
        val remaining = TradingDeliveryPrefillPolicy.remainingLines(
            parent,
            emptyList(),
            TradingDeliveryPrefillPolicy.saleConsumingTypes,
        )
        assertEquals(2, remaining.size)
        assertEquals("Laundry detergent", remaining[0].itemName)
        assertEquals("10", remaining[0].quantity)
        assertEquals("Premium rice", remaining[1].itemName)
    }

    @Test
    fun salePrefillSubtractsPriorSales() {
        val parent = order(
            amount = "5000",
            lines = listOf(
                OperatingActivityLineDto("Laundry detergent", "10", "pack", "500", "m1"),
            ),
        )
        val priorSale = OperatingActivityDto(
            id = "sale-1",
            title = "Partial sale",
            eventType = "SALE",
            occurredAt = "2026-12-01T12:00:00Z",
            amount = "2000",
            parentEventId = "ord-1",
            lines = listOf(
                OperatingActivityLineDto("Laundry detergent", "4", "pack", "500", "m1"),
            ),
        )
        val remaining = TradingDeliveryPrefillPolicy.remainingLines(
            parent,
            listOf(priorSale),
            TradingDeliveryPrefillPolicy.saleConsumingTypes,
        )
        assertEquals(1, remaining.size)
        assertEquals("6", remaining[0].quantity)
    }

    @Test
    fun shipmentConsumersDoNotReduceSaleRemaining() {
        val parent = order(
            amount = "5000",
            lines = listOf(
                OperatingActivityLineDto("Laundry detergent", "10", "pack", "500", "m1"),
            ),
        )
        val ship = OperatingActivityDto(
            id = "ship-1",
            title = "Dispatch",
            eventType = "SHIPMENT",
            occurredAt = "2026-12-01T12:00:00Z",
            parentEventId = "ord-1",
            lines = listOf(
                OperatingActivityLineDto("Laundry detergent", "10", "pack", "500", "m1"),
            ),
        )
        val remaining = TradingDeliveryPrefillPolicy.remainingLines(
            parent,
            listOf(ship),
            TradingDeliveryPrefillPolicy.saleConsumingTypes,
        )
        assertEquals("10", remaining.single().quantity)
    }

    @Test
    fun openOrdersSelectionPrefillsSavedLines() {
        val parent = order(
            lines = listOf(
                OperatingActivityLineDto("Laundry detergent", "10", "pack", "500", "m1"),
                OperatingActivityLineDto("Premium rice", "20", "bag", "1069.5", "m2"),
            ),
        )
        val model = OperatingProjectionDto(
            subtype = "TRADING_WHOLESALE",
            activity = listOf(parent),
            masters = listOf(
                OperatingMasterDto(
                    id = "m1",
                    kind = "SKU",
                    name = "Laundry detergent",
                    hsn = "34022090",
                    gstRate = "18",
                    salePriceIncludesGst = "YES",
                    source = "MASTER",
                    sellPrice = "500",
                ),
            ),
        )
        val form = CaptureForm("", "", "pc", "PRODUCT", "Fully received", "")
        form.applyOpenOrderLinePrefill(parent, "SALE", model)
        assertEquals("Itemized", form.entryMode)
        assertEquals(2, form.savedLines.size)
        assertEquals("Laundry detergent", form.savedLines[0].itemName)
        assertEquals("10", form.savedLines[0].quantity)
        assertEquals("18", form.savedLines[0].gstRate)
        assertEquals("INCLUSIVE", form.savedLines[0].taxMode)
        assertEquals("34022090", form.hsn)
        assertTrue(form.gstRate.contains("18") || form.gstRate == "18")
    }

    @Test
    fun enrichOpenOrderLineCopiesMasterHsnGst() {
        val line = com.example.momentra.data.api.OperatingLineBody(
            itemName = "Laundry detergent",
            quantity = "10",
            unit = "pack",
            unitPrice = "500",
            masterId = "m1",
        )
        val masters = listOf(
            OperatingMasterDto(
                id = "m1",
                kind = "SKU",
                name = "Laundry detergent",
                hsn = "34022090",
                gstRate = "18",
                salePriceIncludesGst = "NO",
                source = "MASTER",
                sellPrice = "500",
            ),
        )
        val enriched = enrichOpenOrderLineFromMaster(line, "SALE", masters)
        assertEquals("18", enriched.gstRate)
        assertEquals("EXCLUSIVE", enriched.taxMode)
        assertEquals("m1", enriched.masterId)
    }
}
