package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingWidgetDto
import com.example.momentra.ui.theme.generated.BusinessTokens
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ClientMarketingHubTest {
    @Test
    fun detectsClientSubtype() {
        assertTrue(ClientMarketingHub.isClient("CLIENT_CAMPAIGN"))
        assertTrue(ClientMarketingHub.isClient(" client_campaign "))
        assertFalse(ClientMarketingHub.isClient("OWN_BUSINESS_CAMPAIGN"))
        assertFalse(ClientMarketingHub.isClient(null))
    }

    @Test
    fun pulseOrderMatchesFigmaNeedsAttentionFirst() {
        val widgets = listOf(
            OperatingWidgetDto(widgetId = "P01", title = "Target"),
            OperatingWidgetDto(widgetId = "P04", title = "Attention"),
            OperatingWidgetDto(widgetId = "P05", title = "Activity"),
        )
        val presented = ClientMarketingHub.presentWidgets("PULSE", widgets)
        assertEquals(listOf("P04", "P01", "P05"), presented.map { it.widgetId })
        assertEquals("Needs Attention", presented.first().title)
        assertEquals("AN-P01", ClientMarketingHub.displayCode("P04", null))
        assertEquals("AN-P02", ClientMarketingHub.displayCode("P01", null))
    }

    @Test
    fun hubPaletteUsesClientIndigoSurface() {
        val palette = hubPaletteFor("CLIENT_CAMPAIGN", "MARKETING_CAMPAIGNS")
        assertEquals(BusinessTokens.Colors.MARKETINGAccent, palette.accent)
        assertEquals(BusinessTokens.Colors.MARKETINGSurface, palette.card)
    }

    @Test
    fun tabHeadingsMatchContract() {
        assertEquals("Plan, people, and channels", ClientMarketingHub.tabHeading(OperatingTab.MOMENTS))
        assertEquals("How this campaign connects", ClientMarketingHub.tabHeading(OperatingTab.LIFE))
        assertEquals("What stays on record", ClientMarketingHub.tabHeading(OperatingTab.MEMORY))
    }

    @Test
    fun utilityTilesOpenRealSheets() {
        fun tile(code: String, chromeOnly: Boolean = true, mapsTo: String? = null) =
            com.example.momentra.data.api.OperatingQuickAddHubTileDto(code = code, kind = "UTILITY", chromeOnly = chromeOnly, mapsTo = mapsTo)
        listOf("HOLD", "TRANSFER", "REPRINT").forEach { c ->
            assertEquals(
                com.example.momentra.ui.shell.business.marketing.ClientHubTarget.Utility(c),
                ClientMarketingHub.routeTile(tile(c, mapsTo = "UPDATE")),
            )
        }
    }

    @Test
    fun mastersAndCaptureTilesRoute() {
        val masters = ClientMarketingHub.routeTile(
            com.example.momentra.data.api.OperatingQuickAddHubTileDto(code = "SERVICES_RATE_CARD", kind = "MASTER", chromeOnly = true),
        )
        assertTrue(masters is com.example.momentra.ui.shell.business.marketing.ClientHubTarget.Masters)
        assertEquals(
            com.example.momentra.ui.shell.business.marketing.ClientHubTarget.Capture("SPEND"),
            ClientMarketingHub.routeTile(com.example.momentra.data.api.OperatingQuickAddHubTileDto(code = "SPEND")),
        )
        assertEquals(
            com.example.momentra.ui.shell.business.marketing.ClientHubTarget.Capture("REVISION"),
            ClientMarketingHub.routeTile(com.example.momentra.data.api.OperatingQuickAddHubTileDto(code = "BUDGET_REVISION", kind = "WRITE")),
        )
        assertTrue(
            ClientMarketingHub.routeTile(com.example.momentra.data.api.OperatingQuickAddHubTileDto(code = "MYSTERY", chromeOnly = true))
                is com.example.momentra.ui.shell.business.marketing.ClientHubTarget.Unavailable,
        )
    }

    @Test
    fun everyClientWidgetHasViewAllWithUpdatedNodeIds() {
        val ids = listOf("P01", "P02", "P03", "P04", "P05", "M01", "M02", "M03", "M04", "L01", "L02", "L03", "L04", "ME01", "ME02", "ME03", "ME04")
        ids.forEach { assertTrue(it, ClientMarketingHub.hasViewAll(it)) }
        val specs = com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll.SPECS
        assertEquals(17, specs.size)
        assertTrue(specs.none { it.figmaNodeId.startsWith("2574:") })
        assertEquals("5:34152", com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll.spec("P01")!!.figmaNodeId)
        assertEquals("5:35605", com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll.spec("me04")!!.figmaNodeId)
        assertEquals("PAYMENT", com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll.spec("P03")!!.footerAction)
        assertEquals("MEMORY", com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll.spec("ME02")!!.footerAction)
        assertFalse(ClientMarketingHub.hasViewAll("X99"))
    }

    @Test
    fun pulseGroupsAndFiltersMapToSourcesQuery() {
        val va = com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll
        assertEquals("P04", va.widgetForPulseGroup("attention"))
        assertEquals("P03", va.widgetForPulseGroup("PAYMENT_READINESS"))
        assertEquals(null, va.widgetForPulseGroup("OTHER"))
        assertEquals("this_month", va.periodQuery("This month"))
        assertEquals("last_month", va.periodQuery("Last month"))
        assertEquals("custom", va.periodQuery("Custom range ›"))
        assertEquals("overdue", va.statusQuery("Overdue"))
        assertEquals(null, va.statusQuery(null))
    }
}
