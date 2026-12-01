package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingAttentionDto
import com.example.momentra.data.api.OperatingBoardMetricDto
import com.example.momentra.data.api.OperatingBoardSectionDto
import com.example.momentra.data.api.OperatingBoardsDto
import com.example.momentra.data.api.OperatingFinanceDto
import com.example.momentra.data.api.OperatingMoneyDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.OperatingPulseMetricGroupDto
import com.example.momentra.data.api.OperatingTargetDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** CM-23 · Figma "Zone — client campaign" builders: real projection values only, empty → hidden. */
class ClientMarketingFigmaModelTest {

    private val today = "2026-11-29"

    private fun group(code: String, vararg metrics: Pair<String, String>) = OperatingPulseMetricGroupDto(
        code = code,
        metrics = metrics.map { OperatingBoardMetricDto(key = it.first, label = it.first, value = it.second) },
    )

    @Test
    fun cleanDropsPlaceholders() {
        listOf(null, "", "  ", "Not recorded", "Hidden", "—", "n/a").forEach {
            assertNull(it, ClientMarketingFigmaModel.clean(it))
        }
        assertEquals("₹1.2L", ClientMarketingFigmaModel.clean(" ₹1.2L "))
    }

    @Test
    fun emptyProjectionShowsNoCards() {
        assertTrue(ClientMarketingFigmaModel.pulseCards(null).isEmpty())
        assertTrue(ClientMarketingFigmaModel.pulseCards(OperatingProjectionDto(), today).isEmpty())
        OperatingTab.values().forEach { tab ->
            assertTrue(ClientMarketingFigmaModel.boardCards(OperatingProjectionDto(), tab, today).isEmpty())
        }
        assertNull(ClientMarketingFigmaModel.heroStats(OperatingProjectionDto()))
    }

    @Test
    fun pulseCardsFollowFigmaOrderAndSkipEmptyGroups() {
        val p = OperatingProjectionDto(
            financeVisible = true,
            currency = "INR",
            target = OperatingTargetDto(metric = "LEADS", value = "200", progress = "80", configured = true),
            budget = OperatingMoneyDto(amount = "100000", spent = "25000", configured = true),
            finance = OperatingFinanceDto(payable = "40000", outstanding = "60000"),
            attention = listOf(
                OperatingAttentionDto(id = "a1", title = "Vendor bill", severity = "HIGH", amount = "5000", dueAt = "2026-11-20"),
            ),
            pulseMetrics = listOf(
                group("TARGET_BUDGET"),
                group("FINANCE"), // no finance figures beyond AR/AP → may still render
                group("PAYMENT_READINESS"),
                group("ATTENTION", "open" to "1"),
                group("ACTIVITY"), // no activity rows → hidden
                group("GST"),
            ),
        )
        val ids = ClientMarketingFigmaModel.pulseCards(p, today).map { it.id }
        assertEquals("pulse-ATTENTION", ids.first())
        assertEquals("pulse-TARGET_BUDGET", ids[1])
        assertFalse(ids.contains("pulse-ACTIVITY"))
        assertFalse(ids.contains("pulse-GST"))

        val attention = ClientMarketingFigmaModel.pulseCards(p, today).first()
        assertEquals("Alert", attention.badge)
        assertEquals("Overdue", attention.rows.single().chip)
        assertEquals(ClientMktTone.RED, attention.rows.single().tone)

        val target = ClientMarketingFigmaModel.pulseCards(p, today)[1]
        assertNotNull(target.ring)
        assertEquals("40%", target.ring!!.percent)
        assertEquals("Leads 80 of 200", target.ring!!.line)
        assertEquals("Budget use", target.stats.first().label)
        assertEquals("25%", target.stats.first().value)
    }

    @Test
    fun unconfiguredTargetHasNoRing() {
        val p = OperatingProjectionDto(
            target = OperatingTargetDto(metric = "LEADS", value = "0", progress = "0", configured = false),
            pulseMetrics = listOf(group("TARGET_BUDGET")),
        )
        assertTrue(ClientMarketingFigmaModel.pulseCards(p, today).isEmpty())
    }

    @Test
    fun financeHiddenForRedactedRoles() {
        val p = OperatingProjectionDto(
            financeVisible = false,
            finance = OperatingFinanceDto(outstanding = "60000"),
        )
        assertNull(ClientMarketingFigmaModel.heroStats(p))
    }

    @Test
    fun boardCardsUseFigmaSlotsAndPeopleTodayIsL5() {
        val row = OperatingActivityDto(id = "r1", title = "Kickoff", eventType = "UPDATE", occurredAt = today)
        val p = OperatingProjectionDto(
            boards = OperatingBoardsDto(
                life = listOf(
                    OperatingBoardSectionDto(code = "L4", title = "Execution", rows = listOf(row)),
                    OperatingBoardSectionDto(code = "L5", title = "People", rows = listOf(row)),
                    OperatingBoardSectionDto(code = "L1", title = "Current", rows = listOf(row)),
                ),
            ),
        )
        val cards = ClientMarketingFigmaModel.boardCards(p, OperatingTab.LIFE, today)
        assertEquals(listOf("AN-L01", "AN-L04"), cards.map { it.code })
        assertEquals("People Today", cards[1].title)
        assertTrue(cards.all { it.style == ClientMktCardStyle.BOARD })
    }

    @Test
    fun boardSectionWithoutDataIsHidden() {
        val p = OperatingProjectionDto(
            boards = OperatingBoardsDto(memory = listOf(OperatingBoardSectionDto(code = "ME4", title = "Patterns"))),
        )
        assertTrue(ClientMarketingFigmaModel.boardCards(p, OperatingTab.MEMORY, today).isEmpty())
    }

    @Test
    fun paceParsesServerPacing() {
        assertEquals("● On pace", ClientMarketingFigmaModel.pace("Day 12 · 40% of time · 45% of target")?.first)
        assertEquals(ClientMktTone.AMBER, ClientMarketingFigmaModel.pace("40% of time · 30% of target")?.second)
        assertNull(ClientMarketingFigmaModel.pace("Not recorded"))
    }

    @Test
    fun headerChipsAndQuickAddMeta() {
        val p = OperatingProjectionDto(title = "Skyline II", currency = "INR", startDate = "2026-11-01")
        val chips = ClientMarketingFigmaModel.contextChips(p, "Brightline")
        assertEquals(listOf("Client Campaign", "Skyline II", "Nov 2026 · INR"), chips.map { it.label })
        assertTrue(chips.first().selected)
        assertEquals(
            "Brightline · Skyline II · Client · Nov 2026 · INR",
            ClientMarketingFigmaModel.quickAddMeta(p, "Brightline"),
        )
        assertEquals("SKYLINE II · CLIENT CAMPAIGN", ClientMarketingFigmaModel.heroLabel(p, "Brightline"))
    }

    @Test
    fun hubTileTitlePrefersServerLabel() {
        assertEquals("Clients & vendors", ClientMarketingFigmaModel.hubTileTitle("CLIENTS_VENDORS", "Clients & vendors"))
    }
}
