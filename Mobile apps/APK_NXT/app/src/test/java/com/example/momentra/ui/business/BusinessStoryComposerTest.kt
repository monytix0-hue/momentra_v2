package com.example.momentra.ui.business

import com.example.momentra.data.api.TradingPulseMoneyDto
import com.example.momentra.data.api.TradingPulseObligationDto
import com.example.momentra.data.api.TradingPulseProjectionDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BusinessStoryComposerTest {
    @Test
    fun tradingWithNullFinanceKeepsEightPagesAndDoesNotInventRevenue() {
        val snapshot = TradingProjectionSnapshot(
            companyId = "company-1",
            momentId = "moment-1",
            momentName = "North Trade",
            lifecycleStatus = "ACTIVE",
            operatingModel = "OWN_STOCK",
            currencyCode = "INR",
            financeProjection = null,
        )
        val document = BusinessStoryComposer.composeTrading(
            snapshot = snapshot,
            period = TradingReportingPeriod.THIS_MONTH,
            userId = null,
        )
        assertEquals(8, document.pages.size)
        assertEquals(BusinessStoryCatalog.pageTitles(BusinessStoryKind.TRADING), document.pages.map { it.title })
        assertEquals(StoryMetricCoverage.INSUFFICIENT, document.pages.first().heroMetric?.coverage)
        assertTrue(document.isLivePreview)
        assertEquals(null, document.persistedStoryId)
        val rendered = document.pages.joinToString("\n") { page ->
            buildString {
                append(page.title)
                append(' ')
                append(page.narrative)
                page.heroMetric?.let { append(' ').append(it.label).append(' ').append(it.value) }
                page.cards.forEach { append(' ').append(it.label).append(' ').append(it.value) }
                page.timeline.forEach { append(' ').append(it) }
                page.milestones.forEach { append(' ').append(it) }
            }
        }
        assertFalse(rendered.contains("₹"))
        assertFalse(rendered.contains("$"))
        assertFalse(Regex("\\d{3,}").containsMatchIn(rendered))
        assertFalse(rendered.contains("12,500"))
        assertFalse(rendered.contains("100000"))
    }

    @Test
    fun ownCampaignOmitsClientInvoiceAndReceivableMetrics() {
        val pulse = TradingPulseProjectionDto(
            sales = TradingPulseMoneyDto(availability = "live", amount = "99999"),
            collections = TradingPulseMoneyDto(availability = "live", amount = "1000"),
            receivables = TradingPulseObligationDto(availability = "live", outstandingAmount = "5000", openCount = 2),
            expenses = TradingPulseMoneyDto(availability = "live", amount = "250"),
        )
        val document = BusinessStoryComposer.composeOwnCampaign(
            companyId = "company-own",
            momentId = "moment-own",
            momentName = "Spring Push",
            currencyCode = "INR",
            period = TradingReportingPeriod.THIS_QUARTER,
            pulse = pulse,
            userId = "user-1",
        )
        assertEquals(BusinessStoryCatalog.pageTitles(BusinessStoryKind.OWN_BUSINESS_CAMPAIGN), document.pages.map { it.title })
        val metrics = document.pages.flatMap { page -> listOfNotNull(page.heroMetric) + page.cards }
        metrics.forEach { metric ->
            assertFalse(metric.label.contains("Client invoice", ignoreCase = true))
            assertFalse(metric.label.contains("Client receivable", ignoreCase = true))
            assertFalse(metric.label.contains("Invoice", ignoreCase = true))
            assertFalse(metric.label.contains("Collection", ignoreCase = true))
            assertFalse(metric.label.contains("Receivable", ignoreCase = true))
        }
        document.pages.forEach { page ->
            assertFalse(page.title.contains("Invoice", ignoreCase = true))
            assertFalse(page.title.contains("Collection", ignoreCase = true))
            assertFalse(page.title.contains("Receivable", ignoreCase = true))
        }
        val values = metrics.joinToString(" ") { it.value }
        assertFalse(values.contains("99999"))
        assertFalse(values.contains("99,999"))
        assertFalse(values.contains("5000"))
        assertFalse(values.contains("5,000"))
        assertFalse(values.contains("1000"))
        assertFalse(values.contains("1,000"))
    }

    @Test
    fun pageTitlesMatchCatalogForEveryKind() {
        val expected = mapOf(
            BusinessStoryKind.TRADING to listOf(
                "The Business Moment",
                "The Business in Motion",
                "The Sales & Order Story",
                "The Money Story",
                "Purchases, Goods & Stock",
                "People & Channels",
                "What Needs Attention",
                "The Story So Far",
            ),
            BusinessStoryKind.RETAIL to listOf(
                "The Business Moment",
                "A Business in Motion",
                "What the Business Earned",
                "Money Moving",
                "The Work Behind It",
                "The People Behind It",
                "What Carries Forward",
                "The Story So Far",
            ),
            BusinessStoryKind.MANUFACTURING to listOf(
                "The Manufacturing Moment",
                "The Period in Motion",
                "What We Made / What We Promised",
                "The Money Story",
                "Materials to Delivery",
                "People Behind Production",
                "What Still Needs Attention",
                "The Story So Far",
            ),
            BusinessStoryKind.CLIENT_CAMPAIGN to listOf(
                "The Campaign We Took On",
                "From Brief to Execution",
                "The Results We Delivered",
                "The Economics of Delivery",
                "Where the Campaign Worked",
                "The People Behind the Campaign",
                "What Remains Open",
                "The Campaign Chapter",
            ),
            BusinessStoryKind.OWN_BUSINESS_CAMPAIGN to listOf(
                "The Growth Moment We Created",
                "Turning Our Plan into Action",
                "The Response We Generated",
                "The Investment Behind Growth",
                "What Connected with Our Audience",
                "The People Who Made It Happen",
                "What Still Needs Attention",
                "What This Campaign Taught Us",
            ),
        )
        BusinessStoryKind.entries.forEach { kind ->
            assertEquals(expected.getValue(kind), BusinessStoryCatalog.pageTitles(kind))
            assertEquals(8, BusinessStoryCatalog.pageTitles(kind).size)
        }
        assertEquals(BusinessStoryKind.TRADING, BusinessStoryCatalog.resolveKind("TRADING_DISTRIBUTION", "OWN_STOCK"))
        assertEquals(BusinessStoryKind.RETAIL, BusinessStoryCatalog.resolveKind("RETAIL_STORE", "STORE"))
        assertEquals(BusinessStoryKind.MANUFACTURING, BusinessStoryCatalog.resolveKind("MANUFACTURING", "MTO"))
        assertEquals(BusinessStoryKind.CLIENT_CAMPAIGN, BusinessStoryCatalog.resolveKind("CLIENT_CAMPAIGN", "CLIENT"))
        assertEquals(
            BusinessStoryKind.OWN_BUSINESS_CAMPAIGN,
            BusinessStoryCatalog.resolveKind("OWN_BUSINESS_CAMPAIGN", "OWN_BUSINESS"),
        )
    }
}
