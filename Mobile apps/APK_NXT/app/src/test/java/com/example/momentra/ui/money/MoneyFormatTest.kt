package com.example.momentra.ui.money

import org.junit.Assert.assertEquals
import org.junit.Test

class MoneyFormatTest {
    @Test
    fun apiAmountDisplaysGroupedWithoutCurrencyPrefix() {
        assertEquals("80,000", formatGroupedAmount("80000.0000"))
        assertEquals("0", formatGroupedAmount("0.0000"))
        assertEquals("80,000", formatGroupedAmount("INR 80000.0000"))
        assertEquals("1,250.5", formatGroupedAmount("1250.50"))
        assertEquals("—", formatGroupedAmount("—"))
        assertEquals("Hidden", formatGroupedAmount("Hidden"))
    }
}
