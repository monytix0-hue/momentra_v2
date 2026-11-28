package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingBoardSectionDto
import com.example.momentra.data.api.OperatingPulseMetricGroupDto
import com.example.momentra.data.api.OperatingWidgetDto
import org.junit.Assert.assertEquals
import org.junit.Test

class OperatingHubWidgetDedupTest {

    private val client = "CLIENT_CAMPAIGN"

    private fun widget(id: String, display: String? = null) = OperatingWidgetDto(
        widgetId = id,
        screen = "PULSE",
        displayCode = display,
    )

    private fun group(code: String, display: String? = null) = OperatingPulseMetricGroupDto(
        code = code,
        displayCode = display,
    )

    private fun section(code: String, display: String? = null) = OperatingBoardSectionDto(
        code = code,
        title = "Title",
        displayCode = display,
    )

    @Test
    fun pulseKeepsSummariesWithoutARichTileAndDropsFinanceDuplicate() {
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = listOf(widget("P03"), widget("P02"), widget("P05")),
            typeCode = client,
            pulseGroups = listOf(group("TARGET_BUDGET"), group("FINANCE")),
        )
        assertEquals(listOf("P03", "P05"), visible.map { it.widgetId })
    }

    @Test
    fun pulseDoesNotTreatAnP04AsWidgetP04() {
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = listOf(widget("P02"), widget("P04")),
            typeCode = client,
            pulseGroups = listOf(group("FINANCE")),
        )
        assertEquals(listOf("P04"), visible.map { it.widgetId })
    }

    @Test
    fun momentsDropsPeopleWhenBoardAlreadyHasIt() {
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = listOf("M02", "M03", "M04", "M01").map { widget(it) },
            typeCode = client,
            boardSections = listOf(
                section("M1", "AN-M01"),
                section("M2", "AN-M02"),
            ),
        )
        assertEquals(listOf("M03", "M04"), visible.map { it.widgetId })
    }

    @Test
    fun emptyRichTilesLeaveTheWidgetListUnchanged() {
        val widgets = listOf(widget("P03"), widget("P02"), widget("P05"))
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = widgets,
            typeCode = client,
        )
        assertEquals(listOf("P03", "P02", "P05"), visible.map { it.widgetId })
    }

    @Test
    fun displayCodeMatchDoesNotRequireAKnownGroupName() {
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = listOf(widget("P02", "AN-P04"), widget("P05", "AN-P05")),
            typeCode = "UNKNOWN",
            pulseGroups = listOf(group("CUSTOM_FINANCE", "AN-P04")),
        )
        assertEquals(listOf("P05"), visible.map { it.widgetId })
    }

    private val own = "OWN_BUSINESS_CAMPAIGN"

    @Test
    fun ownPulseUsesTheSamePulseGroupMap() {
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = listOf(widget("P03"), widget("P02"), widget("P05")),
            typeCode = own,
            pulseGroups = listOf(group("TARGET_BUDGET"), group("FINANCE")),
        )
        assertEquals(listOf("P03", "P05"), visible.map { it.widgetId })
    }

    @Test
    fun ownMomentsDropsResultsWhenBoardHasResultsSection() {
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = listOf("M01", "M02", "M03", "M04", "MKT-RESULTS", "MKT-ATTRIBUTION").map { widget(it) },
            typeCode = own,
            boardSections = listOf(
                section("M1", "AN-M01"),
                section("M2", "AN-M02"),
                section("M3", "AN-M03"),
                section("M4", "AN-M04"),
                section("results"),
                section("spend"),
                section("activity"),
            ),
        )
        assertEquals(listOf("MKT-ATTRIBUTION"), visible.map { it.widgetId })
        assertEquals("MKT-RESULTS", OperatingHubWidgetDedup.widgetIdForBoardSection("results"))
        assertEquals(null, com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll.widgetForSection("MKT-RESULTS"))
    }

    @Test
    fun ownLifeL5BoardCoversPeopleTodayWidget() {
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = listOf("L01", "L02", "L03", "L04").map { widget(it) },
            typeCode = own,
            boardSections = listOf(
                section("L1", "AN-L01"),
                section("L2", "AN-L02"),
                section("L3", "AN-L03"),
                section("L5"),
            ),
        )
        assertEquals(emptyList<String>(), visible.map { it.widgetId })
    }

    @Test
    fun duplicateWidgetIdsInTheSameListAreUniqued() {
        val visible = OperatingHubWidgetDedup.withoutRichTileDuplicates(
            widgets = listOf(widget("P03"), widget("P03"), widget("P05")),
            typeCode = own,
        )
        assertEquals(listOf("P03", "P05"), visible.map { it.widgetId })
    }
}

