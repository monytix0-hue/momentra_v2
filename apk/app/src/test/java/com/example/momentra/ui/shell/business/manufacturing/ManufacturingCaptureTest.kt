package com.example.momentra.ui.shell.business.manufacturing

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingDocumentJobCardDto
import com.example.momentra.data.api.TradingStoryChartDto
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.shared.OperatingQaState
import com.example.momentra.ui.shell.business.shared.OperatingQaStates
import com.example.momentra.ui.shell.business.shared.StoryFlavor
import com.example.momentra.ui.shell.business.shared.StoryRingChartModel
import com.example.momentra.ui.shell.business.trading.toTrading
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ManufacturingCaptureTest {

    private fun row(
        id: String,
        type: String,
        title: String = type,
        quotationStatus: String? = null,
        status: String? = null,
        badge: String? = null,
        holdStatus: String? = null,
        productionStatus: String? = null,
    ) = OperatingActivityDto(
        id = id,
        title = title,
        eventType = type,
        quotationStatus = quotationStatus,
        status = status,
        badge = badge,
        holdStatus = holdStatus,
        productionStatus = productionStatus,
    )

    @Test
    fun standardAndMtoQuickAddModesStayDistinct() {
        val standardModes = listOf(
            "SALE", "PURCHASE", "COLLECTION", "PAYMENT", "SPEND", "STOCK", "ORDER",
            "PRODUCTION", "BUDGET", "ISSUE", "RETURN", "DELIVERY", "APPROVAL", "REWORK",
        )
        val mtoExtra = listOf("QUOTATION", "CONFIRM", "OPEN_JOB", "QUOTE_REVISE", "JOB_STATUS")
        assertEquals(14, standardModes.size)
        assertEquals(18, (standardModes - "ORDER" + mtoExtra).toSet().size)
        assertTrue(ManufacturingCapture.isStandard("STANDARD_PRODUCTION"))
        assertTrue(ManufacturingCapture.isMto("MADE_TO_ORDER"))
        assertFalse(ManufacturingCapture.isMto("STANDARD_PRODUCTION"))
        assertFalse(ManufacturingCapture.isStandard("TRADING_WHOLESALE"))
    }

    @Test
    fun mtoProductionRequiresConfirmedCustomerOrder() {
        val errors = ManufacturingCapture.validate(
            mode = "PRODUCTION",
            subtype = "MADE_TO_ORDER",
            parentId = "",
        )
        assertEquals(ManufacturingCapture.PARENT_REQUIRED_MTO, errors[ManufacturingCapture.FIELD_PARENT])

        val draft = row("ord-1", "CUSTOMER_ORDER", quotationStatus = "ACCEPTED")
        assertTrue(ManufacturingCapture.isConfirmedJob(draft))
        val rejected = row("ord-2", "CUSTOMER_ORDER", quotationStatus = "REJECTED")
        assertFalse(ManufacturingCapture.isConfirmedJob(rejected))
        val expired = row("ord-3", "CUSTOMER_ORDER", quotationStatus = "EXPIRED")
        assertFalse(ManufacturingCapture.isConfirmedJob(expired))
        val parents = ManufacturingCapture.productionParents(
            listOf(draft, rejected, expired, row("wo-1", "ORDER")),
            "MADE_TO_ORDER",
        )
        assertEquals(listOf("ord-1"), parents.map { it.id })
        assertTrue(
            ManufacturingCapture.validate(
                mode = "PRODUCTION",
                subtype = "MADE_TO_ORDER",
                parentId = "ord-1",
                parent = draft,
            ).isEmpty(),
        )
    }

    @Test
    fun standardProductionNeverListsQuotations() {
        val rows = listOf(
            row("q-1", "CUSTOMER_ORDER", quotationStatus = "SENT"),
            row("legacy-1", "ORDER"),
            row("wo-1", "CUSTOMER_ORDER"),
            row("run-1", "PRODUCTION"),
        )
        val parents = ManufacturingCapture.productionParents(rows, "STANDARD_PRODUCTION")
        assertEquals(listOf("wo-1", "run-1"), parents.map { it.id })
        val blocked = ManufacturingCapture.validate(
            mode = "ORDER",
            subtype = "STANDARD_PRODUCTION",
            parentId = "q-1",
            quotationAttempt = true,
        )
        assertEquals(ManufacturingCapture.STANDARD_QUOTATION_BLOCKED, blocked[ManufacturingCapture.FIELD_QUOTATION])
    }

    @Test
    fun qa14DispositionCodesCoverReworkScrapJobWorkReserveRelease() {
        assertEquals("REWORK", ManufacturingCapture.dispositionCode("Rework"))
        assertEquals("SCRAP", ManufacturingCapture.dispositionCode("Scrap"))
        assertEquals("JOB_WORK", ManufacturingCapture.dispositionCode("Job work out"))
        assertEquals("RESERVE", ManufacturingCapture.dispositionCode("Reserve"))
        assertEquals("RELEASE", ManufacturingCapture.dispositionCode("Release"))
        val missing = ManufacturingCapture.validate(
            mode = "REWORK",
            subtype = "STANDARD_PRODUCTION",
            parentId = "run-1",
            dispositionChoice = "",
        )
        assertEquals(
            "Choose rework, scrap, job work, reserve, or release.",
            missing[ManufacturingCapture.FIELD_DISPOSITION],
        )
        assertEquals(5, ManufacturingCapture.DISPOSITION_CHOICES.size)
    }

    @Test
    fun holdBlocksWritesOnHeldParentAndUsesPlantOrJobCopy() {
        assertEquals(
            "Paused WO · no stock move, no cost posting",
            ManufacturingCapture.holdCopy("STANDARD_PRODUCTION"),
        )
        assertEquals(
            "Paused job · no production or cost posting while held",
            ManufacturingCapture.holdCopy("MADE_TO_ORDER"),
        )
        assertEquals("HELD", ManufacturingCapture.holdStatus("Hold"))
        assertEquals("RELEASED", ManufacturingCapture.holdStatus("Release"))
        val held = row("wo-1", "ORDER", badge = "On hold", holdStatus = "HELD")
        assertTrue(ManufacturingCapture.isOnHold(held))
        val errors = ManufacturingCapture.validate(
            mode = "PRODUCTION",
            subtype = "STANDARD_PRODUCTION",
            parentId = "wo-1",
            parent = held,
        )
        assertTrue(errors[ManufacturingCapture.FIELD_HOLD_STATUS]!!.contains("Work order is on hold"))
        val jobHeld = ManufacturingCapture.validate(
            mode = "STOCK",
            subtype = "MADE_TO_ORDER",
            parentId = "job-1",
            parent = row("job-1", "CUSTOMER_ORDER", productionStatus = "ON_HOLD"),
        )
        assertTrue(jobHeld[ManufacturingCapture.FIELD_HOLD_STATUS]!!.contains("Job is on hold"))
        val contract = ManufacturingCapture.holdContract("HELD", "Tooling wait")
        assertEquals("HELD", contract.holdStatus)
        assertEquals("ON_HOLD", contract.productionStatus)
        assertEquals("Tooling wait", contract.holdReason)
    }

    @Test
    fun transferRequiresTwoSidesAndIsNeverRevenue() {
        val errors = ManufacturingCapture.validate(
            mode = "TRANSFER",
            subtype = "STANDARD_PRODUCTION",
            parentId = "",
            transferFromName = "",
            transferToName = "",
        )
        assertTrue(errors.containsKey(ManufacturingCapture.FIELD_TRANSFER_FROM))
        assertTrue(errors.containsKey(ManufacturingCapture.FIELD_TRANSFER_TO))
        val same = ManufacturingCapture.validate(
            mode = "TRANSFER",
            subtype = "MADE_TO_ORDER",
            parentId = "",
            transferFromName = "Line 1",
            transferToName = "Line 1",
        )
        assertEquals("From and to must be different.", same[ManufacturingCapture.FIELD_TRANSFER_TO])
        assertTrue(
            ManufacturingCapture.validate(
                mode = "TRANSFER",
                subtype = "STANDARD_PRODUCTION",
                parentId = "",
                transferFromName = "WIP A",
                transferToName = "FG store",
            ).isEmpty(),
        )
    }

    @Test
    fun reprintJobCardUsesRealReturnedFieldsAndSameNumber() {
        val invoiceSources = ManufacturingCapture.reprintSources(
            listOf(row("s-1", "SALE"), row("p-1", "PRODUCTION"), row("j-1", "CUSTOMER_ORDER")),
            "INVOICE",
        )
        assertEquals(listOf("s-1"), invoiceSources.map { it.id })
        val jobSources = ManufacturingCapture.reprintSources(
            listOf(row("s-1", "SALE"), row("p-1", "PRODUCTION"), row("j-1", "CUSTOMER_ORDER")),
            "JOB_CARD",
        )
        assertEquals(listOf("p-1", "j-1"), jobSources.map { it.id })
        assertEquals("JOB_CARD", ManufacturingCapture.reprintKind("Job Card"))
        assertEquals("INVOICE", ManufacturingCapture.reprintKind("Invoice"))
        val doc = OperatingDocumentDto(
            kind = "JOB_CARD",
            documentNumber = "JC-1044",
            jobCard = OperatingDocumentJobCardDto(
                jobOrWorkOrderId = "JOB-12",
                productName = "Zinc ring",
                produced = "20",
                accepted = "18",
                rejected = "2",
                productionStatus = "COMPLETED",
            ),
        )
        val lines = ManufacturingCapture.jobCardLines(doc)
        assertTrue(lines.any { it.contains("JC-1044") })
        assertTrue(lines.any { it.contains("JOB-12") })
        assertTrue(lines.any { it.contains("Accepted 18") })
        assertEquals("ON_HOLD", ManufacturingCapture.productionStatus("On hold"))
    }

    @Test
    fun viewAllEighteenByTwoHidesGstWhenOffAndUsesPlantOrJobCopy() {
        val standard = ManufacturingWidgets.visibleIds("YES")
        assertEquals(18, standard.size)
        assertTrue("P06" in standard)
        val hidden = ManufacturingWidgets.visibleIds("NO")
        assertEquals(17, hidden.size)
        assertFalse("P06" in hidden)
        assertTrue(ManufacturingWidgets.isHiddenGst("GST", "NO"))
        assertFalse(ManufacturingWidgets.isHiddenGst("P06", "YES"))
        assertEquals("Current Production", ManufacturingWidgets.title("L01", "STANDARD_PRODUCTION"))
        assertEquals("Current Jobs", ManufacturingWidgets.title("L1", "MADE_TO_ORDER"))
        assertEquals("Production Operations", ManufacturingWidgets.title("L04", "STANDARD_PRODUCTION"))
        assertEquals("Job Operations", ManufacturingWidgets.title("L4", "MADE_TO_ORDER"))
        assertEquals("GST Position", ManufacturingWidgets.title("P06", "STANDARD_PRODUCTION"))
        assertEquals("P01", ManufacturingWidgets.canonicalId("TARGET_BUDGET"))
        assertEquals("P06", ManufacturingWidgets.canonicalId("GST"))
        assertEquals("H01", ManufacturingWidgets.canonicalId("ME01"))
        assertEquals("H03", ManufacturingWidgets.canonicalId("fulfilment"))
        assertEquals("M03", ManufacturingWidgets.canonicalId("network"))
        val empty = ManufacturingWidgets.emptyMessage("L01", "STANDARD_PRODUCTION")
        assertTrue(empty.contains("Current Production"))
        assertTrue(empty.contains("won’t show zeros") || empty.contains("won't show zeros"))
        assertFalse(empty.contains("Forge"))
        assertFalse(ManufacturingWidgets.title("P01", "MADE_TO_ORDER").contains("Forge"))
    }

    @Test
    fun issueAndIdempotencyTravelOnTheManufacturingDraft() {
        val draft = OperatingCaptureDraft(
            eventType = "ISSUE",
            title = "Tooling blockage",
            amount = null,
            note = null,
            channelName = null,
            counterpartyName = "Line A",
            paymentStatus = null,
            occurredAt = null,
            contract = com.example.momentra.data.api.OperatingContractBody(updateType = "ISSUE"),
            idempotencyKey = "mfg-key-1",
            rejectedQuantity = "2",
        )
        val posted = draft.toTrading()
        assertEquals("ISSUE", posted.eventType)
        assertEquals("ISSUE", posted.contract?.updateType)
        assertEquals("mfg-key-1", posted.idempotencyKey)
        assertEquals("2", posted.rejectedQuantity)
        val retry = draft.toTrading()
        assertEquals(posted.idempotencyKey, retry.idempotencyKey)
    }

    @Test
    fun failedSaveMapsToValidationOrPermissionNeverASavedToast() {
        assertEquals(OperatingQaState.Validation, OperatingQaStates.stateForFailure("Select a confirmed customer order"))
        assertEquals(OperatingQaState.Permission, OperatingQaStates.stateForFailure("HTTP 403 Forbidden"))
        assertEquals(
            ManufacturingCapture.FIELD_PARENT,
            ManufacturingCapture.fieldForServerMessage("A confirmed customer order is required."),
        )
        assertEquals(
            ManufacturingCapture.FIELD_HOLD_STATUS,
            ManufacturingCapture.fieldForServerMessage("Job is on hold — no production or cost posting while held"),
        )
        assertEquals(OperatingQaStates.SAVED_ACTION, "View")
    }
}

class ManufacturingStoryFlavorTest {

    @Test
    fun standardAndMtoFlavorsNeverFallThroughToTradingCopy() {
        val s = StoryFlavor.MANUFACTURING_STANDARD
        val m = StoryFlavor.MANUFACTURING_MTO
        val d = StoryFlavor.DEFAULT
        val own = StoryFlavor.MARKETING_OWN
        assertEquals("manufacturing_standard", s.key)
        assertEquals("manufacturing_mto", m.key)
        assertEquals("net sales", s.heroCaption)
        assertEquals("invoiced on orders", m.heroCaption)
        assertTrue(s.ringChart)
        assertTrue(m.ringChart)
        assertFalse(d.ringChart)
        val standardShare = s.shareText("Forge plant", "Oct", "₹3.8L", "Net sales")
        assertTrue(standardShare.contains("Net sales"))
        assertFalse(standardShare.contains("Invoiced on orders"))
        val mtoShare = m.shareText("Zinc shop", "Oct", "₹2.1L", "Invoiced on orders")
        assertTrue(mtoShare.contains("Invoiced on orders"))
        assertFalse(mtoShare.contains("invested"))
        assertTrue(m.footer.contains("Production alone posts no money") || m.footer.contains("Quote & order"))
        assertTrue(m.ready("Oct 2026").contains("job-order"))
        assertTrue(s.ready("Oct 2026").contains("plant story"))
        assertEquals("net sales", d.heroCaption)
        assertFalse(d.ringChart)
        assertTrue(own.heroCaption.startsWith("invested"))
        assertEquals("default", d.key)
        assertEquals("marketing_own", own.key)
    }

    @Test
    fun p3RingRendersEmDashWhenValueIsNull() {
        val standard = StoryRingChartModel.from(
            TradingStoryChartDto("RING", 40.0, 100.0, "PERCENT", "Accepted", "of 200 accepted target"),
        )!!
        assertEquals("40%", standard.center)
        assertEquals("of 200 accepted target", standard.caption)
        val missing = StoryRingChartModel.from(
            TradingStoryChartDto("RING", null, 100.0, "PERCENT", "Invoiced", "of ₹X confirmed"),
        )!!
        assertNull(missing.fraction)
        assertEquals("—", missing.center)
        val revenueTarget = StoryRingChartModel.from(
            TradingStoryChartDto("RING", 50.0, 100.0, "PERCENT", "Sales", "of ₹8L target"),
        )!!
        assertEquals("of ₹8L target", revenueTarget.caption)
        assertNotNull(StoryRingChartModel.from(TradingStoryChartDto("RING", 0.0, 100.0, "PERCENT", "x", "of ₹X confirmed")))
    }
}
