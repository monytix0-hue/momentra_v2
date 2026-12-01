package com.example.momentra.ui.shell.business.shared

import com.example.momentra.ui.shell.business.marketing.ClientMarketingSaveFlow
import com.example.momentra.ui.shell.business.marketing.MarketingChannelMove
import com.example.momentra.ui.shell.business.marketing.MarketingClientDrafts
import com.example.momentra.ui.shell.business.marketing.MarketingClientFormValues
import com.example.momentra.ui.shell.business.marketing.MarketingClientModes
import com.example.momentra.ui.shell.business.marketing.MarketingClientSubmission
import com.example.momentra.ui.shell.business.marketing.MarketingEventDraft
import com.example.momentra.ui.shell.business.marketing.MarketingMetricRow
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ClientMarketingHubSaveFlowTest {

    private fun flow(): ClientMarketingSaveFlow {
        var n = 0
        return ClientMarketingSaveFlow { "client-key-${++n}-abcdefgh" }
    }

    @Test
    fun keyIsReusedAcrossRetriesAndRotatesOnSuccess() {
        val f = flow()
        val scope = ClientMarketingSaveFlow.scope("spend", "m1")
        assertEquals("m1:SPEND", scope)
        val first = f.keyFor(scope)
        assertEquals(first, f.keyFor(scope))
        assertTrue(first.length in 8..128)
        f.onSaved(scope)
        assertNotEquals(first, f.keyFor(scope))
    }

    @Test
    fun discardRotatesKeyAndScopesAreIndependent() {
        val f = flow()
        val a = f.keyFor("m1:SPEND")
        val b = f.keyFor("m1:INVOICE")
        assertNotEquals(a, b)
        f.discard("m1:SPEND")
        assertNotEquals(a, f.keyFor("m1:SPEND"))
        assertEquals(b, f.keyFor("m1:INVOICE"))
    }

    @Test
    fun resultRowsGetSuffixedKeysUnderOneGroup() {
        val v = MarketingClientFormValues(
            mode = MarketingClientModes.RESULT,
            metricRows = listOf(
                MarketingMetricRow("LEADS", "40"),
                MarketingMetricRow("CTR", ""),
                MarketingMetricRow("CPL", "250"),
            ),
        )
        val sub = MarketingClientDrafts.build(v, "group-key-123") as MarketingClientSubmission.Record
        assertEquals(listOf("group-key-123", "group-key-123-r1"), sub.drafts.map { it.idempotencyKey })
        assertEquals(listOf("LEADS", "CPL"), sub.drafts.map { it.metricCode })
        assertEquals(listOf("count", "INR"), sub.drafts.map { it.unit })
        assertEquals("40", sub.drafts.first().quantity)
    }

    @Test
    fun partialFailureStopsAndRetryReplaysSameKeys() = runBlocking {
        val sub = MarketingClientSubmission.Record(
            listOf(draft("k"), draft("k-r1"), draft("k-r2")),
        )
        val posted = mutableListOf<String>()
        val r1 = flow().submit(sub, record = { d ->
            posted += d.idempotencyKey!!
            if (d.idempotencyKey == "k-r1") Result.failure(IllegalStateException("Each metric row needs a metric and a value."))
            else Result.success(Unit)
        }, decide = { Result.success(Unit) })
        assertTrue(r1.isFailure)
        assertEquals(listOf("k", "k-r1"), posted)
        posted.clear()
        val r2 = flow().submit(sub, record = { d -> posted += d.idempotencyKey!!; Result.success(Unit) }, decide = { Result.success(Unit) })
        assertTrue(r2.isSuccess)
        assertEquals(listOf("k", "k-r1", "k-r2"), posted)
    }

    @Test
    fun emptyRecordNeverReportsSaved() = runBlocking {
        val r = flow().submit(MarketingClientSubmission.Record(emptyList()), record = { Result.success(Unit) }, decide = { Result.success(Unit) })
        assertTrue(r.isFailure)
    }

    @Test
    fun approvalWithTargetUsesDecideEndpoint() = runBlocking {
        val v = MarketingClientFormValues(
            mode = MarketingClientModes.APPROVAL,
            parentEventId = "ev-9",
            decisionAction = "CHANGES",
            reason = "Fix the CTA",
        )
        val sub = MarketingClientDrafts.build(v, "decide-key-1")
        sub as MarketingClientSubmission.Decide
        assertEquals("CHANGES_REQUESTED", sub.decision)
        assertEquals("Fix the CTA", sub.reason)
        assertEquals("decide-key-1", sub.idempotencyKey)
        var decided = false
        flow().submit(sub, record = { Result.failure(IllegalStateException()) }, decide = { decided = true; Result.success(Unit) })
        assertTrue(decided)
        val request = MarketingClientDrafts.build(v.copy(decisionAction = "REQUEST"), "k-req-0001")
        assertTrue(request is MarketingClientSubmission.Record)
    }

    @Test
    fun holdAndTransferDrafts() {
        val hold = MarketingClientDrafts.hold(false, "Client paused", "Asha", null, "CH-1", "hold-key-1")
        assertEquals("UPDATE", hold.eventType)
        assertEquals("HOLD", hold.contract?.updateType)
        assertEquals("HELD", hold.contract?.holdStatus)
        assertEquals("RELEASED", MarketingClientDrafts.hold(true, "", null, null, "CH-1", "k-hold-2").contract?.holdStatus)

        val t = MarketingClientDrafts.transfer("Meta", "Google", "₹5,000", null, "TRF-001", "trf-key-1")
        assertEquals("REVISION", t.eventType)
        assertEquals("CHANNEL_ALLOCATION", t.revisionKind)
        val moves = t.contract!!.channelMoves!!
        assertEquals(listOf("-5000", "5000"), moves.map { it.amount })
        assertEquals(0, MarketingClientDrafts.channelMovesNet(moves.map { MarketingChannelMove(it.channelName, it.amount) }).signum())
    }

    @Test
    fun spendPaymentStateMapsUiLabelToBackendCode() {
        assertEquals("PAY_LATER", MarketingClientDrafts.spendPaymentState("Unpaid"))
        assertEquals("PART_PAID", MarketingClientDrafts.spendPaymentState("Part paid"))
        assertEquals("PAID", MarketingClientDrafts.spendPaymentState("Paid"))
    }

    @Test
    fun spendDraftRespectsSelectedPaymentStatus() {
        val v = MarketingClientFormValues(
            mode = MarketingClientModes.SPEND,
            amount = "42000",
            spendStatus = "Paid",
            occurredOn = "2026-11-29",
        )
        val sub = MarketingClientDrafts.build(v, "spend-key-1") as MarketingClientSubmission.Record
        assertEquals("PAID", sub.drafts.first().paymentState)
        assertEquals("42000", sub.drafts.first().contract?.receivedAmount)
    }

    @Test
    fun spendPartPaidEmbedsReceivedAmount() {
        val v = MarketingClientFormValues(
            mode = MarketingClientModes.SPEND,
            amount = "42000",
            spendStatus = "Part paid",
            paidAmount = "15000",
            occurredOn = "2026-11-29",
        )
        val sub = MarketingClientDrafts.build(v, "spend-pp-1") as MarketingClientSubmission.Record
        assertEquals("PART_PAID", sub.drafts.first().paymentState)
        assertEquals("15000", sub.drafts.first().contract?.receivedAmount)
    }

    @Test
    fun marketingQaCopySaysCampaign() {
        OperatingQaState.entries.forEach { s ->
            val copy = OperatingQaCopy.marketing(s)
            assertTrue("$s: ${copy.body}", copy.body.contains("campaign"))
        }
        assertEquals("Permission denied", OperatingQaCopy.marketing(OperatingQaState.Permission).title)
    }

    private fun draft(key: String) = MarketingEventDraft(
        eventType = "RESULT",
        title = "r",
        amount = null,
        note = null,
        channelName = null,
        counterpartyName = null,
        paymentStatus = null,
        idempotencyKey = key,
    )
}
