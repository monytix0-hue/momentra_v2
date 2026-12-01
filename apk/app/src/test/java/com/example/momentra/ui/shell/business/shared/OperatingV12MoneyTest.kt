package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingBoardMetricDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OperatingV12MoneyTest {

    @Test
    fun groupedUsesIndianCommasAndTwoDecimals() {
        assertEquals("₹9,40,000", OperatingV12Money.grouped(940000.0, "INR"))
        assertEquals("₹86,000.50", OperatingV12Money.grouped(86000.5, "INR"))
        assertEquals("₹86,000.50", OperatingV12Money.grouped("86000.50", "INR"))
        assertEquals("₹9,40,000", OperatingV12Money.amount("940000.00", "INR"))
    }

    @Test
    fun tileCountSalesHasNoCurrencySymbol() {
        val metric = OperatingBoardMetricDto(key = "sales", label = "Sales", value = "3", unit = "count")
        assertEquals("3", OperatingV12Money.tile(metric, "INR"))
        assertFalse(OperatingV12Money.tile(metric, "INR").contains("₹"))
    }

    @Test
    fun tileCountBuyersChannelsSuppliersPeopleHaveNoCurrency() {
        listOf("buyers", "channels", "suppliers", "people").forEach { key ->
            val metric = OperatingBoardMetricDto(key = key, label = key, value = "12", unit = "count")
            assertEquals("12", OperatingV12Money.tile(metric, "INR"))
        }
    }

    @Test
    fun tileOnHandWithPcHasNoCurrency() {
        val metric = OperatingBoardMetricDto(key = "onHand", label = "On hand", value = "12", unit = "pc")
        assertEquals("12 pc", OperatingV12Money.tile(metric, "INR"))
    }

    @Test
    fun tileOnHandWithNullUnitStaysPlain() {
        val metric = OperatingBoardMetricDto(key = "onHand", label = "On hand", value = "12", unit = null)
        assertEquals("12", OperatingV12Money.tile(metric, "INR"))
        assertFalse(OperatingV12Money.isMoneyTile(key = "onhand", unit = ""))
    }

    @Test
    fun tileNetSalesWithNullUnitKeepsCurrency() {
        val metric = OperatingBoardMetricDto(key = "netSales", label = "Net sales", value = "940000", unit = null)
        assertEquals("₹9,40,000", OperatingV12Money.tile(metric, "INR"))
        assertTrue(OperatingV12Money.isMoneyTile(key = "netsales", unit = ""))
    }

    @Test
    fun tileAttributedSalesWithNullUnitKeepsCurrency() {
        val metric = OperatingBoardMetricDto(key = "sales", label = "Attributed sales", value = "1500.00 INR", unit = null)
        val text = OperatingV12Money.tile(metric, "INR")
        assertTrue(text.contains("₹") || text.contains("1,500"))
        assertTrue(OperatingV12Money.isMoneyTile(key = "sales", unit = ""))
    }
}
