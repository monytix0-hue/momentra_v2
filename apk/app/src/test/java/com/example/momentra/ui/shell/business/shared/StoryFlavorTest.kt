package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.TradingStoryChartDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class StoryFlavorTest {

    @Test
    fun defaultFlavorKeepsTradingCopy() {
        val d = StoryFlavor.DEFAULT
        assertEquals("net sales", d.heroCaption)
        assertEquals("Your Oct 2026 story is ready to compose", d.ready("Oct 2026"))
        assertEquals("Replaying stock & orders…", d.composingLine)
        assertEquals(listOf("Trades", "Revenue", "Payouts"), d.emptyRows)
        assertEquals(
            "Acme · Oct · 8 slides\n₹3.8L — Net sales\nRecorded activity only.",
            d.shareText("Acme", "Oct", "₹3.8L", "Net sales"),
        )
        // never filters chips (Trading / Dist / Client untouched)
        assertEquals(StoryFlavor.STORY_PERIOD_CHIPS, d.periods(StoryFlavor.STORY_PERIOD_CHIPS, listOf("THIS_MONTH")))
        assertFalse(d.ringChart)
    }

    @Test
    fun ownFlavorSaysInvestedNotRevenue() {
        val o = StoryFlavor.MARKETING_OWN
        assertTrue(o.heroCaption.startsWith("invested"))
        assertEquals("Your own-campaign story is ready to compose", o.ready("Oct 2026"))
        val share = o.shareText("Diwali push", "Oct 2026", "₹3.8L", "Net sales")
        assertTrue(share.contains("₹3.8L invested"))
        assertFalse(share.contains("Net sales"))
        listOf(o.heroCaption, o.composingLine, o.empty("Oct")).plus(o.emptyRows).forEach {
            assertFalse(it, it.contains("revenue", ignoreCase = true))
            assertFalse(it, it.contains("net sales", ignoreCase = true))
        }
        assertTrue(o.ringChart)
    }

    @Test
    fun ownPeriodsFollowAllowedPeriodsWithoutSinceBeginning() {
        val o = StoryFlavor.MARKETING_OWN
        val chips = StoryFlavor.STORY_PERIOD_CHIPS + ("Since beginning" to "SINCE_BEGINNING")
        val kept = o.periods(chips, listOf("THIS_MONTH", "LAST_MONTH", "SINCE_BEGINNING"))
        assertEquals(listOf("THIS_MONTH", "LAST_MONTH"), kept.map { it.second })
        val all = o.periods(chips, emptyList())
        assertFalse(all.any { it.second == "SINCE_BEGINNING" })
        assertEquals(StoryFlavor.STORY_PERIOD_CHIPS.size, all.size)
    }

    @Test
    fun ringChartModel() {
        val m = StoryRingChartModel.from(
            TradingStoryChartDto("RING", 84.4, 100.0, "PERCENT", "Budget used", "of ₹4.5L budget used"),
        )!!
        assertEquals("84%", m.center)
        assertEquals(0.844f, m.fraction!!, 0.001f)
        assertEquals("of ₹4.5L budget used", m.caption)
        val over = StoryRingChartModel.from(TradingStoryChartDto("RING", 130.0, 100.0, "PERCENT", null, null))!!
        assertEquals(1f, over.fraction!!, 0f)
        val missing = StoryRingChartModel.from(TradingStoryChartDto("RING", null, 100.0, "PERCENT", "Budget used", null))!!
        assertNull(missing.fraction)
        assertEquals("—", missing.center)
        assertNull(StoryRingChartModel.from(null))
        assertNull(StoryRingChartModel.from(TradingStoryChartDto(kind = "BAR", value = 1.0)))
    }

    @Test
    fun retailFlavorIsHarborMartP1ToP8WithNetSalesAndP3Ring() {
        val retail = StoryFlavor.RETAIL
        assertEquals("retail", retail.key)
        assertEquals("Net sales", retail.heroCaption)
        assertEquals("Net sales", retail.shareVerb)
        assertTrue(retail.ringChart)
        val share = retail.shareText("Harbor Mart", "Nov", "₹4.2L", "Net sales")
        assertTrue(share.contains("Net sales"))
        assertEquals(8, RETAIL_STORY_PAGES.size)
        assertEquals("The Business Moment", RETAIL_STORY_PAGES[0])
        assertEquals("A Business in Motion", RETAIL_STORY_PAGES[1])
        assertEquals("What the Business Earned", RETAIL_STORY_PAGES[2])
        assertEquals("Money Moving", RETAIL_STORY_PAGES[3])
        assertEquals("The Work Behind It", RETAIL_STORY_PAGES[4])
        assertEquals("The People Behind It", RETAIL_STORY_PAGES[5])
        assertEquals("What Carries Forward", RETAIL_STORY_PAGES[6])
        assertEquals("The Story So Far", RETAIL_STORY_PAGES[7])
        val missing = StoryRingChartModel.from(
            TradingStoryChartDto("RING", null, 100.0, "PERCENT", "Net sales", "of store target"),
        )!!
        assertNull(missing.fraction)
        assertEquals("—", missing.center)
        assertEquals("Net sales", missing.label)
        assertEquals("default", StoryFlavor.DEFAULT.key)
        assertEquals("marketing_own", StoryFlavor.MARKETING_OWN.key)
        assertEquals("manufacturing_standard", StoryFlavor.MANUFACTURING_STANDARD.key)
        assertEquals("manufacturing_mto", StoryFlavor.MANUFACTURING_MTO.key)
        assertFalse(StoryFlavor.DEFAULT.ringChart)
    }

    @Test
    fun restaurantFlavorIsSpiceRouteP1ToP8WithNetSalesAndP3Ring() {
        val restaurant = StoryFlavor.RESTAURANT
        assertEquals("restaurant", restaurant.key)
        assertEquals("Net sales", restaurant.heroCaption)
        assertEquals("Net sales", restaurant.shareVerb)
        assertTrue(restaurant.filterPeriods)
        assertTrue(restaurant.ringChart)
        val chips = StoryFlavor.STORY_PERIOD_CHIPS + ("Since beginning" to "SINCE_BEGINNING")
        assertFalse(restaurant.periods(chips, emptyList()).any { it.second == "SINCE_BEGINNING" })
        val share = restaurant.shareText("Spice Route", "Nov", "₹6.1L", "Net sales")
        assertTrue(share.contains("Net sales"))
        assertEquals(8, RESTAURANT_STORY_PAGES.size)
        assertEquals("The Business Moment", RESTAURANT_STORY_PAGES[0])
        assertEquals("A Business in Motion", RESTAURANT_STORY_PAGES[1])
        assertEquals("What the Business Earned", RESTAURANT_STORY_PAGES[2])
        assertEquals("Money Moving", RESTAURANT_STORY_PAGES[3])
        assertEquals("The Work Behind It", RESTAURANT_STORY_PAGES[4])
        assertEquals("The People Behind It", RESTAURANT_STORY_PAGES[5])
        assertEquals("What Carries Forward", RESTAURANT_STORY_PAGES[6])
        assertEquals("The Story So Far", RESTAURANT_STORY_PAGES[7])
        val missing = StoryRingChartModel.from(
            TradingStoryChartDto("RING", null, 100.0, "PERCENT", "Net sales", "of restaurant target"),
        )!!
        assertNull(missing.fraction)
        assertEquals("—", missing.center)
        assertEquals("Net sales", missing.label)
        assertEquals("retail", StoryFlavor.RETAIL.key)
        assertEquals("default", StoryFlavor.DEFAULT.key)
    }


    @Test
    fun consumerFlavorIsBrightCareP1ToP8WithNetSalesAndP3Ring() {
        val consumer = StoryFlavor.CONSUMER
        assertEquals("consumer", consumer.key)
        assertEquals("Net sales", consumer.heroCaption)
        assertEquals("Net sales", consumer.shareVerb)
        assertTrue(consumer.filterPeriods)
        assertTrue(consumer.ringChart)
        val chips = StoryFlavor.STORY_PERIOD_CHIPS + ("Since beginning" to "SINCE_BEGINNING")
        assertFalse(consumer.periods(chips, emptyList()).any { it.second == "SINCE_BEGINNING" })
        val share = consumer.shareText("BrightCare", "Nov", "₹2.4L", "Net sales")
        assertTrue(share.contains("Net sales"))
        assertEquals(8, CONSUMER_STORY_PAGES.size)
        assertEquals("The Business Moment", CONSUMER_STORY_PAGES[0])
        assertEquals("A Business in Motion", CONSUMER_STORY_PAGES[1])
        assertEquals("What the Business Earned", CONSUMER_STORY_PAGES[2])
        assertEquals("Money Moving", CONSUMER_STORY_PAGES[3])
        assertEquals("The Work Behind It", CONSUMER_STORY_PAGES[4])
        assertEquals("The People Behind It", CONSUMER_STORY_PAGES[5])
        assertEquals("What Carries Forward", CONSUMER_STORY_PAGES[6])
        assertEquals("The Story So Far", CONSUMER_STORY_PAGES[7])
        val missing = StoryRingChartModel.from(
            TradingStoryChartDto("RING", null, 100.0, "PERCENT", "Net sales", "of studio target"),
        )!!
        assertNull(missing.fraction)
        assertEquals("—", missing.center)
        assertEquals("Net sales", missing.label)
        // Other verticals stay untouched.
        assertEquals("restaurant", StoryFlavor.RESTAURANT.key)
        assertEquals("retail", StoryFlavor.RETAIL.key)
        assertEquals("default", StoryFlavor.DEFAULT.key)
    }
}
