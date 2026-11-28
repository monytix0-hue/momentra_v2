package com.example.momentra.ui.shell.business.manufacturing

import com.example.momentra.data.api.ApiResultException
import com.example.momentra.data.api.ManufacturingProjectionDto
import com.example.momentra.data.api.ManufacturingStockDto
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingConsumptionLineBody
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.WidgetSourcesDto
import com.example.momentra.data.api.mapHttpFailure
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.shared.manufacturingDraft
import com.google.gson.Gson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate

/** Phase 2 Batch 2 — Manufacturing P1 workflows (quotes, BOM, work orders, challan, advance, View-all). */
class ManufacturingP1Test {
    private val at = "2026-11-27T10:00:00Z"
    private val gson = Gson()

    private fun draft(
        mode: String,
        amount: String = "",
        party: String = "",
        purpose: String = "",
        note: String = "",
        choice: String = "",
        itemName: String = "",
        quantity: String = "",
        unit: String = "",
        parentId: String = "",
        entryMode: String = "",
        quotationStatus: String? = null,
        consumptionLines: List<OperatingConsumptionLineBody>? = null,
        p1: ManufacturingP1Fields = ManufacturingP1Fields(),
        parentRow: OperatingActivityDto? = null,
    ): OperatingCaptureDraft? = manufacturingDraft(
        mode = mode, eventType = mode, title = mode, amount = amount, channel = "", party = party,
        purpose = purpose, note = note, choice = choice, occurredAt = at, detail = "", link = "",
        itemName = itemName, quantity = quantity, unit = unit, parentId = parentId, entryMode = entryMode,
        receiptState = "", receivedAmount = "", quantityReceived = "", quotationStatus = quotationStatus,
        consumptionLines = consumptionLines, p1 = p1, parentRow = parentRow,
    )

    private fun row(
        id: String,
        type: String,
        quotationStatus: String? = null,
        status: String? = null,
        productionStatus: String? = null,
        jobStatus: String? = null,
        orderStatus: String? = null,
        parentEventId: String? = null,
        amount: String? = null,
        quantity: String? = null,
        entryMode: String? = null,
        quoteValidUntil: String? = null,
        supersededByEventId: String? = null,
        autoOpened: Boolean? = null,
        paymentStatus: String? = null,
    ) = OperatingActivityDto(
        id = id, title = id, eventType = type, quotationStatus = quotationStatus, status = status,
        productionStatus = productionStatus, jobStatus = jobStatus, orderStatus = orderStatus,
        parentEventId = parentEventId, amount = amount, quantity = quantity, entryMode = entryMode,
        quoteValidUntil = quoteValidUntil, supersededByEventId = supersededByEventId, autoOpened = autoOpened,
        paymentStatus = paymentStatus,
    )

    // ---- Quote lifecycle -------------------------------------------------------------------

    @Test
    fun quoteCarriesValidUntilOnCreate() {
        val d = draft("ORDER", amount = "5000", party = "Acme", quantity = "10", unit = "pcs", quotationStatus = "SENT",
            p1 = ManufacturingP1Fields(quoteValidUntil = "2026-12-15"))!!
        assertEquals("2026-12-15", d.contract?.quoteValidUntil)
        assertEquals("SENT", d.contract?.quotationStatus)
        assertNull(d.contract?.supersedesQuotationId)
    }

    @Test
    fun invalidValidUntilIsDropped() {
        val d = draft("ORDER", party = "Acme", quantity = "1", quotationStatus = "DRAFT", p1 = ManufacturingP1Fields(quoteValidUntil = "15/12/2026"))!!
        assertNull(d.contract?.quoteValidUntil)
    }

    @Test
    fun directOrderNeverSendsValidUntil() {
        val d = draft("ORDER", party = "Acme", quantity = "1", p1 = ManufacturingP1Fields(quoteValidUntil = "2026-12-15"))!!
        assertNull(d.contract?.quoteValidUntil)
        assertEquals("PLACED", d.contract?.orderStatus)
    }

    @Test
    fun reviseReissueSupersedesWithNewValidity() {
        val d = draft("QUOTE_REVISE", party = "Acme", quantity = "10", parentId = "q-1", quotationStatus = "SENT",
            p1 = ManufacturingP1Fields(quoteValidUntil = "2027-01-10"))!!
        assertEquals("CUSTOMER_ORDER", d.eventType)
        assertNull(d.revisesEventId)
        assertNull(d.parentEventId)
        assertEquals("q-1", d.contract?.supersedesQuotationId)
        assertEquals("2027-01-10", d.contract?.quoteValidUntil)
    }

    @Test
    fun rejectOrExpireIsAnInPlaceStatusPatch() {
        val parent = row("q-1", "CUSTOMER_ORDER", quotationStatus = "SENT").copy(title = "Quote · Acme")
        val d = draft("QUOTE_REVISE", party = "Acme", quantity = "10", parentId = "q-1", quotationStatus = "REJECTED", parentRow = parent,
            p1 = ManufacturingP1Fields(quoteValidUntil = "2027-01-10"))!!
        assertEquals("q-1", d.revisesEventId)
        assertEquals("Quote · Acme", d.title)
        assertNull(d.contract?.supersedesQuotationId)
        assertNull(d.contract?.quoteValidUntil)
        assertNull(d.contract?.orderStatus)
    }

    @Test
    fun expiredBadgeIsReadTime() {
        val today = LocalDate.parse("2026-11-27")
        val past = row("q-1", "CUSTOMER_ORDER", quotationStatus = "SENT", quoteValidUntil = "2026-11-20")
        val future = row("q-2", "CUSTOMER_ORDER", quotationStatus = "SENT", quoteValidUntil = "2026-12-20")
        val flagged = row("q-3", "CUSTOMER_ORDER", quotationStatus = "EXPIRED")
        val superseded = row("q-4", "CUSTOMER_ORDER", quotationStatus = "SENT", supersededByEventId = "q-5")
        assertEquals("EXPIRED", ManufacturingP1.quoteBadge(past, today))
        assertEquals("SENT", ManufacturingP1.quoteBadge(future, today))
        assertEquals("EXPIRED", ManufacturingP1.quoteBadge(flagged, today))
        assertEquals("SUPERSEDED", ManufacturingP1.quoteBadge(superseded, today))
        assertNull(ManufacturingP1.quoteBadge(row("s", "SALE"), today))
        assertEquals(listOf("q-1", "q-2", "q-3"), ManufacturingP1.openQuotes(listOf(past, future, flagged, superseded)).map { it.id })
    }

    // ---- BOM / recipe ----------------------------------------------------------------------

    @Test
    fun bomPayloadRoundTripsAndOnlyRidesOnSkuOrProduct() {
        val bom = listOf(ManufacturingBomLine("m-1", "Steel", "2.50", "kg"), ManufacturingBomLine("m-2", "Paint", "0.1", "l"))
        val extras = ManufacturingP1.masterPayloadExtras("PRODUCT", "10", "4", bom)
        assertEquals("10", extras["reorderPoint"])
        assertEquals("4", extras["minStock"])
        @Suppress("UNCHECKED_CAST")
        val sent = extras["bom"] as List<Map<String, Any?>>
        assertEquals(mapOf("materialMasterId" to "m-1", "materialName" to "Steel", "qtyPerUnit" to "2.5", "unit" to "kg"), sent[0])
        assertNull(ManufacturingP1.masterPayloadExtras("MATERIAL", "", "", bom)["bom"])
        assertNull(ManufacturingP1.masterPayloadExtras("SKU", "", "", emptyList())["reorderPoint"])
        // Server returns numbers — read back as editable lines.
        val stored = mapOf<String, Any?>("bom" to listOf(mapOf("materialMasterId" to "m-1", "materialName" to "Steel", "qtyPerUnit" to 2.5, "unit" to "kg")), "reorderPoint" to 10.0)
        assertEquals(listOf(ManufacturingBomLine("m-1", "Steel", "2.5", "kg")), ManufacturingP1.bomFromPayload(stored))
        assertEquals("10", ManufacturingP1.readPayloadDecimal(stored, "reorderPoint"))
    }

    @Test
    fun masterExtrasValidation() {
        assertTrue(ManufacturingP1.validateMasterExtras("SKU", "5", "2", listOf(ManufacturingBomLine("m-1", "Steel", "1", "kg"))).isEmpty())
        assertEquals(setOf("reorderPoint", "minStock"), ManufacturingP1.validateMasterExtras("SKU", "-1", "x", emptyList()).keys)
        assertTrue("bom" in ManufacturingP1.validateMasterExtras("MATERIAL", "", "", listOf(ManufacturingBomLine("m-1", "Steel", "1"))))
        assertTrue("bom" in ManufacturingP1.validateMasterExtras("SKU", "", "", listOf(ManufacturingBomLine("m-1", "Steel", "0"))))
        assertTrue("bom" in ManufacturingP1.validateMasterExtras("SKU", "", "", listOf(ManufacturingBomLine("m-1", "S", "1"), ManufacturingBomLine("m-1", "S", "2"))))
        assertEquals(listOf("SKU", "PRODUCT", "MATERIAL", "CONSUMABLE"), ManufacturingP1.MASTER_KINDS)
    }

    @Test
    fun detailedBatchPrefillsConsumptionFromBomTimesOutput() {
        val product = OperatingMasterDto(id = "p-1", kind = "PRODUCT", name = "Bracket",
            payload = mapOf("bom" to listOf(mapOf("materialMasterId" to "m-1", "materialName" to "Steel", "qtyPerUnit" to 2.5, "unit" to "kg"))))
        val bom = ManufacturingP1.bomForProduct(listOf(product), null, "bracket")
        val lines = ManufacturingP1.prefillConsumption(bom, "4")
        assertEquals(listOf(OperatingConsumptionLineBody(itemName = "Steel", quantity = "10", unit = "kg", masterId = "m-1")), lines)
        assertTrue(ManufacturingP1.prefillConsumption(bom, "0").isEmpty())
        // The pre-filled masterId rides on the PRODUCTION contract.
        val d = draft("PRODUCTION", amount = "4", purpose = "Bracket", quantity = "4", entryMode = "Detailed batch",
            consumptionLines = lines, p1 = ManufacturingP1Fields(outputUnit = "pcs", productMasterId = "p-1"))!!
        assertEquals("m-1", d.contract?.consumptionLines?.single()?.masterId)
        assertEquals("p-1", d.contract?.productMasterId)
    }

    @Test
    fun shortageWarningBeforeSave() {
        val projection = ManufacturingProjectionDto(stock = listOf(ManufacturingStockDto(item = "Steel", unit = "kg", onHand = 6.0, masterId = "m-1")))
        val lines = listOf(
            OperatingConsumptionLineBody("Steel", "10", "kg", masterId = "m-1"),
            OperatingConsumptionLineBody("Unknown", "3", "kg"),
        )
        val warnings = ManufacturingP1.shortageWarnings(projection, lines)
        assertEquals(listOf("Steel: short 4 kg (need 10 kg, on hand 6 kg)"), warnings)
        assertTrue(ManufacturingP1.shortageWarnings(projection, listOf(OperatingConsumptionLineBody("Steel", "5", "kg", masterId = "m-1"))).isEmpty())
    }

    // ---- Work orders, job status, order cancel ---------------------------------------------

    @Test
    fun standardWorkOrderIsPlannedUpdateWithOptionalParent() {
        val d = draft("ORDER", purpose = "WO-12 Brackets", quantity = "50", unit = "pcs", parentId = "ord-1",
            p1 = ManufacturingP1Fields(action = ManufacturingP1.ACTION_WORK_ORDER, productMasterId = "p-1", locationMasterId = "wh-1"))!!
        assertEquals("UPDATE", d.eventType)
        assertEquals("WO-12 Brackets", d.title)
        assertEquals("ord-1", d.parentEventId)
        assertEquals("PLANNED", d.contract?.productionStatus)
        assertNull(d.contract?.updateType)
        assertEquals("wh-1", d.contract?.locationMasterId)
        assertNull(draft("ORDER", p1 = ManufacturingP1Fields(action = ManufacturingP1.ACTION_WORK_ORDER)))
        val noParent = draft("ORDER", purpose = "WO-13", p1 = ManufacturingP1Fields(action = ManufacturingP1.ACTION_WORK_ORDER))!!
        assertNull(noParent.parentEventId)
    }

    @Test
    fun workOrdersAreValidProductionParents() {
        val wo = row("wo-1", "UPDATE", productionStatus = "PLANNED")
        val statusChange = row("st-1", "UPDATE", productionStatus = "IN_PROGRESS", parentEventId = "wo-1")
        val done = row("wo-2", "UPDATE", productionStatus = "PLANNED", jobStatus = "COMPLETED")
        val auto = row("wo-3", "UPDATE", productionStatus = "IN_PROGRESS", autoOpened = true)
        val parents = ManufacturingP1.openProductionParents(listOf(wo, statusChange, done, auto), "STANDARD_PRODUCTION").map { it.id }
        assertTrue("wo-1" in parents)
        assertTrue("wo-3" in parents)
        assertFalse("st-1" in parents)
        assertFalse("wo-2" in parents)
    }

    @Test
    fun jobStatusSendsStatusUpdateAndOnlyAllowedMoves() {
        val d = draft("JOB_STATUS", purpose = "Job 7 · In progress", choice = "In progress", parentId = "wo-1")!!
        assertEquals("STATUS", d.contract?.updateType)
        assertEquals("IN_PROGRESS", d.contract?.productionStatus)
        assertEquals("wo-1", d.parentEventId)
        assertEquals(listOf("In progress", "On hold", "Blocked", "Cancelled"), ManufacturingP1.allowedStatusChoices(row("wo-1", "UPDATE", productionStatus = "PLANNED")))
        assertEquals(listOf("Completed", "On hold", "Blocked", "Cancelled"), ManufacturingP1.allowedStatusChoices(row("o", "UPDATE", jobStatus = "IN_PROGRESS")))
        assertTrue(ManufacturingP1.allowedStatusChoices(row("o", "UPDATE", jobStatus = "COMPLETED")).isEmpty())
        assertFalse("PLANNED" in ManufacturingP1.allowedNextStatuses("ON_HOLD"))
    }

    @Test
    fun orderCancelPatchesOrderStatusCancelled() {
        val parent = row("ord-1", "CUSTOMER_ORDER", status = "CONFIRMED").copy(title = "Acme · 50 brackets")
        val d = draft("ORDER", parentId = "ord-1", parentRow = parent, p1 = ManufacturingP1Fields(action = ManufacturingP1.ACTION_CANCEL_ORDER))!!
        assertEquals("CUSTOMER_ORDER", d.eventType)
        assertEquals("ord-1", d.revisesEventId)
        assertEquals("Acme · 50 brackets", d.title)
        assertEquals("CANCELLED", d.contract?.orderStatus)
        assertNull(d.parentEventId)
        assertEquals("ORDER_CANCEL", ManufacturingP1.effectiveMode("JOB_STATUS", ManufacturingP1.ACTION_CANCEL_ORDER))
        assertNull(draft("ORDER", p1 = ManufacturingP1Fields(action = ManufacturingP1.ACTION_CANCEL_ORDER)))
    }

    @Test
    fun orderHasDependents409KeepsFieldErrors() {
        val failure = mapHttpFailure(409, "VALIDATION_FAILED", "Order has live dependents", mapOf("orderStatus" to "Cancel the 2 open jobs first."), "ORDER_HAS_DEPENDENTS")
        val conflict = failure as ApiResultException.Conflict
        assertEquals("ORDER_HAS_DEPENDENTS", conflict.reason)
        assertEquals("Cancel the 2 open jobs first.", conflict.fieldErrors["orderStatus"])
    }

    @Test
    fun closedOrdersLeaveTheOpenPickers() {
        val open = row("o-1", "CUSTOMER_ORDER", status = "CONFIRMED")
        val cancelled = row("o-2", "CUSTOMER_ORDER", orderStatus = "CANCELLED")
        val quote = row("o-3", "CUSTOMER_ORDER", quotationStatus = "SENT")
        assertEquals(listOf("o-1"), ManufacturingP1.openOrders(listOf(open, cancelled, quote)).map { it.id })
        val many = (1..8).map { row("o-$it", "CUSTOMER_ORDER", status = "CONFIRMED").copy(title = "Order $it", counterpartyName = if (it == 4) "Zen Ltd" else "Acme") }
        assertTrue(ManufacturingP1.showSearch(many))
        assertEquals(listOf("o-4"), ManufacturingP1.search(many, "zen").map { it.id })
    }

    // ---- Challan + advance -----------------------------------------------------------------

    @Test
    fun challanReprintListsItemizedDeliveriesOnly() {
        val itemized = row("d-1", "DELIVERY", entryMode = "ITEMIZED", quantity = "5")
        val quick = row("d-2", "DELIVERY", entryMode = "QUICK")
        val voided = row("d-3", "DELIVERY", entryMode = "ITEMIZED", quantity = "1", status = "VOIDED")
        assertEquals(listOf("d-1"), ManufacturingP1.reprintSources(listOf(itemized, quick, voided, row("s-1", "SALE")), "CHALLAN").map { it.id })
        assertEquals("CHALLAN", ManufacturingP1.reprintKind("Challan"))
        assertEquals("JOB_CARD", ManufacturingP1.reprintKind("Job Card"))
        val doc = gson.fromJson(
            """{"documentNumber":"DC-0007","lines":[{"itemName":"Bracket","quantity":"5","unit":"pcs","batchNumber":"B-11"}],
               "challan":{"deliveryStatus":"DISPATCHED","orderId":"o-1","customerName":"Acme","batchNumbers":["B-11"],"lines":[]}}""",
            OperatingDocumentDto::class.java,
        )
        val lines = ManufacturingP1.challanLines(doc)
        assertEquals("Challan DC-0007", lines[0])
        assertTrue("Batches B-11" in lines)
        assertTrue("Bracket · 5 pcs · Batch B-11" in lines)
    }

    @Test
    fun applyAdvanceSendsParentAllocationsAndFlag() {
        val d = draft("COLLECTION", amount = "2000", party = "Acme",
            p1 = ManufacturingP1Fields(applyAdvance = true, advanceId = "adv-1", allocationSaleId = "sale-9", allocationAmount = "2000"))!!
        assertEquals("adv-1", d.parentEventId)
        assertEquals(true, d.contract?.advanceApplied)
        assertEquals("sale-9", d.contract?.allocations?.single()?.sourceId)
        assertEquals("2000.00", d.contract?.allocations?.single()?.amount)
        assertNull(draft("COLLECTION", amount = "2000", party = "Acme", p1 = ManufacturingP1Fields(applyAdvance = true, advanceId = "adv-1")))
        val rows = listOf(
            row("ord-1", "CUSTOMER_ORDER", status = "CONFIRMED"),
            row("adv-1", "COLLECTION", amount = "5000", parentEventId = "ord-1"),
            row("app-1", "COLLECTION", amount = "5000", parentEventId = "adv-1"),
            row("adv-2", "COLLECTION", amount = "3000"),
            row("col-3", "COLLECTION", amount = "100", parentEventId = "sale-9"),
            row("sale-9", "SALE", amount = "9000", paymentStatus = "PENDING"),
        )
        assertEquals(listOf("adv-2"), ManufacturingP1.advanceSources(rows).map { it.id })
        assertEquals(listOf("sale-9"), ManufacturingP1.openInvoices(rows).map { it.id })
    }

    // ---- Batch / location ------------------------------------------------------------------

    @Test
    fun batchAndLocationRideOnProductionSaleAndDelivery() {
        val fields = ManufacturingP1Fields(outputUnit = "pcs", batchNumber = "B-11", batchMasterId = "bm-1", locationMasterId = "wh-1")
        val production = draft("PRODUCTION", amount = "10", p1 = fields)!!
        assertEquals("B-11", production.contract?.batchNumber)
        assertEquals("bm-1", production.contract?.batchMasterId)
        assertEquals("wh-1", production.contract?.locationMasterId)
        val sale = draft("SALE", amount = "900", party = "Acme", choice = "Received", itemName = "Bracket", quantity = "3", unit = "pcs", p1 = fields)!!
        assertEquals("B-11", sale.lines?.single()?.batchNumber)
        assertEquals("bm-1", sale.lines?.single()?.batchMasterId)
        assertEquals("wh-1", sale.contract?.locationMasterId)
        val itemized = draft("DELIVERY", parentId = "o-1", entryMode = "Itemized", quantity = "3", unit = "pcs", p1 = fields)!!
        assertEquals("B-11", itemized.contract?.batchNumber)
        val quick = draft("DELIVERY", parentId = "o-1", entryMode = "Quick", p1 = fields)!!
        assertNull(quick.contract?.batchNumber)
        assertEquals("wh-1", quick.contract?.locationMasterId)
        assertNull(draft("PRODUCTION", amount = "10"))
    }

    // ---- Projection / widget decoding + View-all -------------------------------------------

    @Test
    fun projectionAndWidgetManufacturingDecodeAndRender() {
        val model = gson.fromJson(
            """{"subtype":"STANDARD_PRODUCTION","manufacturing":{
                 "quotes":{"open":2,"openValue":"12000.00","expired":1,"superseded":0,"validityDays":15},
                 "stock":[{"item":"Steel","unit":"kg","onHand":6,"masterId":"m-1"}],
                 "lowStock":[{"masterId":"m-1","name":"Steel","unit":"kg","onHand":6,"reorderPoint":10,"minStock":null,"severity":"LOW"}],
                 "warehouses":[{"locationId":"wh-1","locationName":"Main","positions":[{"item":"Steel","unit":"kg","onHand":6}]}],
                 "shortages":[{"jobId":"wo-1","productName":"Bracket","plannedQuantity":4,"lines":[{"materialMasterId":"m-1","materialName":"Steel","unit":"kg","required":10,"onHand":6,"shortage":4}]}],
                 "costing":{"materials":[],"batches":[],"sales":[],"jobs":[],"totals":{"materialCost":"500.00","expenseCost":null,"revenue":"900.00","cogs":"500.00","grossMargin":"400.00","grossMarginPercent":44.44}}
               }}""",
            OperatingProjectionDto::class.java,
        )
        val block = model.manufacturing
        assertNotNull(block)
        assertEquals(10.0, block!!.lowStock.single().reorderPoint!!, 0.0)
        assertNull(block.lowStock.single().minStock)
        val l04 = ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("L04", block), "INR")
        assertEquals(listOf("Low stock", "Material shortages", "Batch yield & cost"), l04.map { it.title })
        assertEquals("On hand 6 kg · reorder 10 kg · min —", l04[0].rows.single().value)
        assertEquals("Not recorded", l04[2].rows.single().value)
        val l01 = ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("L01", block), "INR")
        assertEquals(listOf("Warehouses", "Costing"), l01.map { it.title })
        assertEquals("Not recorded", l01[1].rows.first { it.label == "Linked expenses" }.value)
        assertEquals("44.4%", l01[1].rows.first { it.label == "Gross margin %" }.value)
        assertEquals(listOf("Costing", "Job P&L"), ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("P02", block), "INR").map { it.title })
        assertEquals(listOf("Low stock", "Material shortages"), ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("P04", block), "INR").map { it.title })
        assertEquals(listOf("Warehouses"), ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("M03", block), "INR").map { it.title })
        assertEquals(listOf("Quotes", "Job P&L"), ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("M04", block), "INR").map { it.title })
        assertNull(ManufacturingP1.detailFromProjection("L02", block))
        assertEquals(listOf("Open quotes 2", "Expired 1", "Low stock 1", "Shortages 1", "Warehouses 1"), ManufacturingP1.boardChips(block, mto = true))
        assertEquals(listOf("Low stock 1", "Shortages 1", "Warehouses 1"), ManufacturingP1.boardChips(block, mto = false))
        assertTrue(ManufacturingP1.boardChips(null, mto = true).isEmpty())

        val sources = gson.fromJson(
            """{"widgetId":"M04","formula":"","sources":[],"manufacturing":{"quotes":{"open":0,"openValue":null,"expired":null}}}""",
            WidgetSourcesDto::class.java,
        )
        val quotes = ManufacturingP1.detailSections(sources.manufacturing, "INR").single()
        assertEquals("Not recorded", quotes.rows.first { it.label == "Open quote value" }.value)
        assertEquals("—", quotes.rows.first { it.label == "Expired" }.value)
    }
}
