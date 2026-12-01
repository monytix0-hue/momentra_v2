package com.example.momentra.ui.shell.business.marketing

import com.example.momentra.data.api.ApiResultException
import com.example.momentra.ui.shell.business.shared.OperatingQaState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class MarketingClientValidationTest {

    @Test
    fun marketingActivityMapsToCaptureMode() {
        assertEquals(MarketingClientModes.ACTIVITY, MarketingClientModes.forCode("ACTIVITY"))
        assertEquals(MarketingClientModes.RESULT, MarketingClientModes.forCode("RESULT"))
        assertEquals(MarketingClientModes.PROGRESS, MarketingClientModes.forCode("PROGRESS"))
    }

    @Test
    fun activityNeedsDueDate() {
        val e = MarketingClientValidation.validate(MarketingClientFormValues(mode = MarketingClientModes.ACTIVITY))
        assertEquals("Due date is required.", e["dueDate"])
        assertTrue(MarketingClientValidation.validate(
            MarketingClientFormValues(mode = MarketingClientModes.ACTIVITY, dueDate = "2026-12-01"),
        ).isEmpty())
    }

    @Test
    fun progressDoneWithProofRequiredNeedsEvidence() {
        val v = MarketingClientFormValues(
            mode = MarketingClientModes.PROGRESS,
            parentEventId = "a1",
            activityStatus = "Done",
            proofRequired = true,
            occurredOn = "2026-11-20",
            percentComplete = "100",
        )
        val code = MarketingClientDrafts.activityStatusCode("Done")
        val e = MarketingClientValidation.validate(v)
        if (code == "COMPLETED") assertEquals("Add proof before marking this done.", e["evidenceUrl"])
        assertTrue(MarketingClientValidation.validate(v.copy(percentComplete = "140"))
            .containsKey("percentComplete"))
    }

    @Test
    fun spendRequiresActivityAmountVendorAndDate() {
        val e = MarketingClientValidation.validate(MarketingClientFormValues(mode = MarketingClientModes.SPEND))
        assertTrue(e.keys.containsAll(listOf("parentEventId", "amount", "counterparty", "occurredOn")))
    }

    @Test
    fun paymentOverOpenAmountIsRejected() {
        val v = MarketingClientFormValues(
            mode = MarketingClientModes.PAYMENT,
            parentEventId = "s1",
            parentOpenAmount = "10000",
            amount = "12000",
            occurredOn = "2026-11-20",
        )
        assertEquals("That is more than the amount still open.", MarketingClientValidation.validate(v)["amount"])
        assertTrue(MarketingClientValidation.validate(v.copy(amount = "9000", tdsAmount = "1000")).isEmpty())
    }

    @Test
    fun invoiceDateAfterDueIsRejected() {
        val v = MarketingClientFormValues(
            mode = MarketingClientModes.INVOICE,
            client = "Brightline",
            amount = "50000",
            invoiceDate = "2026-12-10",
            dueDate = "2026-12-01",
        )
        assertEquals("Invoice date must be on or before the due date.", MarketingClientValidation.validate(v)["invoiceDate"])
    }

    @Test
    fun channelAllocationMustNetToZero() {
        val base = MarketingClientFormValues(
            mode = MarketingClientModes.REVISION,
            revisionKind = "CHANNEL_ALLOCATION",
            reason = "Rebalance",
            effectiveFrom = "2026-12-01",
        )
        assertEquals(
            "Choose the channels for this allocation.",
            MarketingClientValidation.validate(base)["channel"],
        )
        val unbalanced = base.copy(channelMoves = listOf(
            MarketingChannelMove("Meta", "-5000"), MarketingChannelMove("Google", "4000"),
        ))
        assertEquals("A channel transfer must net to zero.", MarketingClientValidation.validate(unbalanced)["channelMoves"])
        val balanced = base.copy(channelMoves = listOf(
            MarketingChannelMove("Meta", "-5000"), MarketingChannelMove("Google", "5000"),
        ))
        assertTrue(MarketingClientValidation.validate(balanced).isEmpty())
    }

    @Test
    fun approvalRejectNeedsReasonAndDelegateNeedsPerson() {
        val reject = MarketingClientFormValues(mode = MarketingClientModes.APPROVAL, parentEventId = "x", decisionAction = "REJECT")
        assertEquals("Add a reason for this decision.", MarketingClientValidation.validate(reject)["reason"])
        val delegate = reject.copy(decisionAction = "DELEGATE")
        assertEquals("Choose who decides instead.", MarketingClientValidation.validate(delegate)["delegateTo"])
    }

    @Test
    fun riskUpdateNeedsSeverity() {
        val v = MarketingClientFormValues(mode = MarketingClientModes.UPDATE, title = "Vendor late", updateLabel = "Risk")
        assertTrue(MarketingClientValidation.validate(v).containsKey("severity"))
        assertTrue(MarketingClientValidation.validate(v.copy(severity = "HIGH")).isEmpty())
    }

    @Test
    fun resultRowsBlankIsNotMeasuredAndRoasNeedsAttribution() {
        val base = MarketingClientFormValues(
            mode = MarketingClientModes.RESULT,
            channel = "Meta",
            periodStart = "2026-11-01",
            periodEnd = "2026-11-30",
            asOf = "2026-11-30",
        )
        assertTrue(MarketingClientValidation.validate(base.copy(metricRows = listOf(MarketingMetricRow("LEADS", ""))))
            .containsKey("metricRows"))
        val dup = base.copy(metricRows = listOf(MarketingMetricRow("LEADS", "5"), MarketingMetricRow("LEADS", "6")))
        assertEquals("Each metric appears once per result.", MarketingClientValidation.validate(dup)["metricRows"])
        val roas = base.copy(metricRows = listOf(MarketingMetricRow("ROAS", "3.2")))
        assertTrue(MarketingClientValidation.validate(roas).containsKey("attributionModel"))
        assertTrue(MarketingClientValidation.validate(roas.copy(attributionModel = "LAST_CLICK")).isEmpty())
    }

    @Test
    fun serverFieldErrorsWin() {
        val f = MarketingClientValidation.failure(
            ApiResultException.Validation(message = "Bad", fieldErrors = mapOf("tdsAmount" to "TDS too high")),
        )
        assertEquals(OperatingQaState.Validation, f.state)
        assertEquals(mapOf("tdsAmount" to "TDS too high"), f.fieldErrors)
    }

    @Test
    fun messageMapsToFieldWhenServerOmitsFieldErrors() {
        val f = MarketingClientValidation.failure(ApiResultException.Validation(message = "A channel transfer must net to zero."))
        assertEquals(setOf("channelMoves"), f.fieldErrors.keys)
        assertEquals("evidenceUrl", MarketingClientValidation.fieldForMessage("Add proof before marking this done."))
        assertEquals("holdStatus", MarketingClientValidation.fieldForMessage("This campaign is already on hold."))
        assertNull(MarketingClientValidation.fieldForMessage("something else"))
    }

    @Test
    fun forbiddenIsPermission() {
        assertEquals(OperatingQaState.Permission, MarketingClientValidation.failure(ApiResultException.Forbidden()).state)
        assertEquals(OperatingQaState.Permission, MarketingClientValidation.failure(ApiResultException.Unauthenticated()).state)
    }

    @Test
    fun dateConflictCardAndConfirmation() {
        val v = MarketingClientFormValues(
            mode = MarketingClientModes.PAYMENT,
            occurredOn = "2026-11-20",
            conflictingDate = "2026-11-18",
        )
        val c = MarketingClientValidation.dateConflict(v)!!
        assertEquals("Review payment date", c.title)
        assertTrue(c.body.contains("2026-11-20") && c.body.contains("2026-11-18"))
        assertTrue(MarketingClientValidation.validate(v).containsKey("dateConflict"))
        assertNull(MarketingClientValidation.dateConflict(v.copy(conflictConfirmed = true)))
        val rev = MarketingClientValidation.dateConflict(
            MarketingClientFormValues(mode = MarketingClientModes.REVISION, effectiveFrom = "2026-12-01", conflictingDate = "2026-12-05", currentVersion = 1),
        )!!
        assertTrue(rev.body.endsWith("for version 2."))
    }

    @Test
    fun counterpartyRowDependsOnMode() {
        assertEquals("vendor", MarketingClientValidation.rowFor(MarketingClientModes.SPEND, "counterparty"))
        assertEquals("client", MarketingClientValidation.rowFor(MarketingClientModes.INVOICE, "counterparty"))
    }
}
