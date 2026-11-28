package com.example.momentra.ui.shell.business.manufacturing

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingConsumptionLineBody
import com.example.momentra.data.api.RecordOperatingEventBody
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.shared.manufacturingDraft
import com.google.gson.Gson
import com.google.gson.JsonParser
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

/** Exact send-payload assertions for Manufacturing writes (Batch 1 backend wire contract). */
class ManufacturingPayloadTest {
    private val at = "2026-11-27T10:00:00Z"
    private val gson = Gson()

    private fun draft(
        mode: String,
        title: String = mode.lowercase().replaceFirstChar { it.uppercase() },
        amount: String = "",
        party: String = "",
        purpose: String = "",
        note: String = "",
        choice: String = "",
        detail: String = "",
        itemName: String = "",
        quantity: String = "",
        unit: String = "",
        parentId: String = "",
        entryMode: String = "",
        receiptState: String = "",
        receivedAmount: String = "",
        quantityReceived: String = "",
        quotationStatus: String? = null,
        scrapQuantity: String? = null,
        consumptionLines: List<OperatingConsumptionLineBody>? = null,
        p1: ManufacturingP1Fields = ManufacturingP1Fields(),
        parentRow: OperatingActivityDto? = null,
    ): OperatingCaptureDraft = manufacturingDraft(
        mode = mode,
        eventType = mode,
        title = title,
        amount = amount,
        channel = "",
        party = party,
        purpose = purpose,
        note = note,
        choice = choice,
        occurredAt = at,
        detail = detail,
        link = "",
        itemName = itemName,
        quantity = quantity,
        unit = unit,
        parentId = parentId,
        entryMode = entryMode,
        receiptState = receiptState,
        receivedAmount = receivedAmount,
        quantityReceived = quantityReceived,
        quotationStatus = quotationStatus,
        scrapQuantity = scrapQuantity,
        consumptionLines = consumptionLines,
        p1 = p1,
        parentRow = parentRow,
    )!!

    /** The same fields `recordTradingDraft` forwards into `RecordOperatingEventBody`. */
    private fun body(d: OperatingCaptureDraft) = gson.toJsonTree(
        RecordOperatingEventBody(
            eventType = d.eventType,
            title = d.title,
            note = d.note,
            amount = d.amount,
            counterpartyName = d.counterpartyName,
            channelName = d.channelName,
            paymentStatus = d.paymentStatus,
            occurredAt = d.occurredAt,
            parentEventId = d.parentEventId,
            quantity = d.quantity,
            unit = d.unit,
            lines = d.lines,
            contract = d.contract,
            rejectedQuantity = d.rejectedQuantity,
        ),
    ).asJsonObject

    private fun assertBody(expected: String, d: OperatingCaptureDraft) {
        assertEquals(JsonParser.parseString(expected), body(d))
    }

    private fun row(id: String, type: String, quotationStatus: String? = null, status: String? = null, approvalStatus: String? = null) =
        OperatingActivityDto(id = id, title = id, eventType = type, quotationStatus = quotationStatus, status = status, approvalStatus = approvalStatus)

    @Test
    fun detailedBatchSendsItemizedAcceptedRejectedScrapConsumption() {
        val d = draft(
            "PRODUCTION",
            amount = "100",
            purpose = "Bracket",
            choice = "Blocked",
            quantity = "95",
            parentId = "wo-1",
            entryMode = "Detailed batch",
            // Typed fields — no longer borrowed from note / receivedAmount / detail.
            p1 = ManufacturingP1Fields(outputUnit = "pcs", rejectedQuantity = "3", scrapQuantity = "2"),
            consumptionLines = listOf(OperatingConsumptionLineBody("Steel", "20", "kg")),
        )
        assertBody(
            """{"eventType":"PRODUCTION","title":"Bracket","occurredAt":"$at","parentEventId":"wo-1",
               "quantity":"100","unit":"pcs","rejectedQuantity":"3",
               "contract":{"entryMode":"ITEMIZED","acceptedQuantity":"95","productionStatus":"BLOCKED","scrapQuantity":"2",
                 "consumptionLines":[{"itemName":"Steel","quantity":"20","unit":"kg"}]}}""",
            d,
        )
    }

    @Test
    fun quickOutputSendsQuickEntryOnly() {
        val d = draft("PRODUCTION", title = "Production", amount = "40", quantity = "39", entryMode = "Quick output", p1 = ManufacturingP1Fields(outputUnit = "pcs", scrapQuantity = "1"))
        assertBody(
            """{"eventType":"PRODUCTION","title":"Production","occurredAt":"$at","quantity":"40","unit":"pcs",
               "contract":{"entryMode":"QUICK"}}""",
            d,
        )
    }

    @Test
    fun openJobPostsPlannedUpdate() {
        val d = draft("OPEN_JOB", purpose = "Open job 7", parentId = "ord-1", note = "Start Monday")
        assertBody(
            """{"eventType":"UPDATE","title":"Open job 7","note":"Start Monday","occurredAt":"$at","parentEventId":"ord-1",
               "contract":{"productionStatus":"PLANNED"}}""",
            d,
        )
    }

    @Test
    fun jobStatusMapsEveryBackendStatusIncludingBlocked() {
        val d = draft("JOB_STATUS", purpose = "Waiting on tooling", parentId = "job-1", choice = "Blocked")
        assertEquals("UPDATE", d.eventType)
        assertEquals("BLOCKED", d.contract?.productionStatus)
        assertEquals("STATUS", d.contract?.updateType)
        val mapped = listOf("Open", "In progress", "On hold", "Blocked", "Complete", "Cancelled")
            .map { ManufacturingCapture.productionStatus(it) }
        assertEquals(ManufacturingCapture.PRODUCTION_STATUSES.toSet(), mapped.toSet())
        assertEquals(
            ManufacturingCapture.STOCK_DISPOSITIONS.toSet(),
            ManufacturingCapture.DISPOSITION_CHOICES.map { ManufacturingCapture.dispositionCode(it) }.toSet(),
        )
    }

    @Test
    fun reworkPostsStockWithReworkDisposition() {
        val d = draft("REWORK", purpose = "Bracket", quantity = "5", unit = "pcs", parentId = "run-1", choice = "Rework", note = "Re-machine")
        assertBody(
            """{"eventType":"STOCK","title":"Bracket","note":"Re-machine","occurredAt":"$at","parentEventId":"run-1",
               "quantity":"5","unit":"pcs","contract":{"stockDisposition":"REWORK","ownership":"OWNED"}}""",
            d,
        )
    }

    @Test
    fun itemizedSaleSendsItemizedLinesAndPaymentState() {
        val d = draft(
            "SALE",
            title = "Invoice",
            amount = "5000",
            party = "Acme",
            choice = "Part paid",
            receivedAmount = "2000",
            itemName = "Bracket",
            quantity = "10",
            unit = "pcs",
        )
        assertBody(
            """{"eventType":"SALE","title":"Invoice","amount":"5000","counterpartyName":"Acme","occurredAt":"$at",
               "quantity":"10","unit":"pcs","lines":[{"itemName":"Bracket","quantity":"10","unit":"pcs"}],
               "contract":{"entryMode":"ITEMIZED","paymentState":"PART_PAID","receivedAmount":"2000"}}""",
            d,
        )
    }

    @Test
    fun quickSaleStaysQuickWithoutLines() {
        val d = draft("SALE", title = "Invoice", amount = "800", party = "Acme", choice = "Pay later")
        assertBody(
            """{"eventType":"SALE","title":"Invoice","amount":"800","counterpartyName":"Acme","occurredAt":"$at",
               "contract":{"entryMode":"QUICK","paymentState":"PAY_LATER"}}""",
            d,
        )
    }

    @Test
    fun purchaseSendsPaymentStateAndReceiptState() {
        val d = draft(
            "PURCHASE",
            amount = "12000",
            party = "Tata Steel",
            purpose = "Steel",
            choice = "Pay later",
            receiptState = "Part received",
            quantityReceived = "40",
        )
        assertBody(
            """{"eventType":"PURCHASE","title":"Steel","amount":"12000","counterpartyName":"Tata Steel","occurredAt":"$at",
               "contract":{"entryMode":"QUICK","paymentState":"PAY_LATER","receiptState":"PART_RECEIVED","quantityReceived":"40"}}""",
            d,
        )
    }

    @Test
    fun deliveryAlwaysSendsDeliveryStatus() {
        assertBody(
            """{"eventType":"DELIVERY","title":"Delivery","occurredAt":"$at","parentEventId":"so-1",
               "contract":{"entryMode":"QUICK","deliveryStatus":"DISPATCHED"}}""",
            draft("DELIVERY", parentId = "so-1", choice = "Dispatched", entryMode = "Quick"),
        )
        assertBody(
            """{"eventType":"DELIVERY","title":"Delivery","occurredAt":"$at","parentEventId":"so-1","quantity":"10","unit":"pcs",
               "contract":{"entryMode":"ITEMIZED","deliveryStatus":"DELIVERED"}}""",
            draft("DELIVERY", parentId = "so-1", choice = "", entryMode = "Itemized", quantity = "10", unit = "pcs"),
        )
    }

    @Test
    fun confirmSupersedesQuotationWithoutSelfParent() {
        val d = draft("CONFIRM", party = "Acme", quantity = "10", parentId = "q-1", quotationStatus = "ACCEPTED")
        assertEquals("CUSTOMER_ORDER", d.eventType)
        // P1: confirming writes a new order that supersedes the quote (no in-place PATCH).
        assertNull(d.revisesEventId)
        assertEquals("q-1", d.contract?.supersedesQuotationId)
        assertNull(d.parentEventId)
        assertEquals("ACCEPTED", d.contract?.quotationStatus)
        val order = draft("ORDER", party = "Acme", quantity = "10")
        assertEquals("CUSTOMER_ORDER", order.eventType)
        assertNull(order.revisesEventId)
    }

    @Test
    fun standardParentsNeverUseLegacyOrder() {
        val rows = listOf(
            row("o-1", "ORDER"),
            row("wo-1", "CUSTOMER_ORDER"),
            row("q-1", "CUSTOMER_ORDER", quotationStatus = "SENT"),
            row("run-1", "PRODUCTION"),
            row("u-1", "UPDATE"),
            row("wo-x", "CUSTOMER_ORDER", status = "CANCELLED"),
        )
        assertEquals(listOf("wo-1", "run-1"), ManufacturingCapture.productionParents(rows, "STANDARD_PRODUCTION").map { it.id })
        assertEquals(listOf("wo-1", "q-1", "run-1", "u-1"), ManufacturingCapture.holdParents(rows, "STANDARD_PRODUCTION").map { it.id })
        assertFalse(ManufacturingCapture.holdParents(rows, "MADE_TO_ORDER").any { it.eventType == "ORDER" })
    }

    @Test
    fun reprintKindsAreInvoiceAndJobCardAndInvoiceListsPostedSalesOnly() {
        assertEquals(listOf("INVOICE", "JOB_CARD", "CHALLAN"), ManufacturingCapture.REPRINT_KINDS)
        assertEquals("INVOICE", ManufacturingCapture.reprintKind("Challan"))
        val rows = listOf(
            row("s-1", "SALE"),
            row("s-2", "SALE", approvalStatus = "PENDING"),
            row("s-3", "SALE", status = "CANCELLED"),
            row("i-1", "INVOICE"),
            row("p-1", "PURCHASE"),
            row("v-1", "SERVICE"),
            row("o-1", "ORDER"),
            row("j-1", "CUSTOMER_ORDER"),
        )
        assertEquals(listOf("s-1", "i-1"), ManufacturingCapture.reprintSources(rows, "INVOICE").map { it.id })
        assertEquals(listOf("j-1"), ManufacturingCapture.reprintSources(rows, "JOB_CARD").map { it.id })
    }

    @Test
    fun conflictMessagesStayClean() {
        val stale = com.example.momentra.data.api.ApiResultException.Conflict("VERSION_CONFLICT", "Conflict")
        assertEquals(ManufacturingCapture.VERSION_CONFLICT_MESSAGE, ManufacturingCapture.saveFailureMessage(stale))
        val block = "Void the linked receipt first — 2 live records depend on this."
        val child = com.example.momentra.data.api.ApiResultException.Conflict("VALIDATION_FAILED", block)
        assertEquals(block, ManufacturingCapture.saveFailureMessage(child))
        assertNotNull(RecordOperatingEventBody(eventType = "SALE", title = "x", expectedVersion = 3).expectedVersion)
    }
}
