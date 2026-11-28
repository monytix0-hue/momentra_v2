package com.example.momentra.ui.shell.business.manufacturing

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.example.momentra.data.api.ManufacturingBatchCostDto
import com.example.momentra.data.api.ManufacturingCostingTotalsDto
import com.example.momentra.data.api.ManufacturingJobPnlDto
import com.example.momentra.data.api.ManufacturingLowStockDto
import com.example.momentra.data.api.ManufacturingProjectionDto
import com.example.momentra.data.api.ManufacturingQuotesDto
import com.example.momentra.data.api.ManufacturingShortageDto
import com.example.momentra.data.api.ManufacturingWarehouseDto
import com.example.momentra.data.api.ManufacturingWidgetDetailDto
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingAllocationBody
import com.example.momentra.data.api.OperatingConsumptionLineBody
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingMasterDto
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.format.DateTimeParseException

/** One BOM / recipe line on a SKU / PRODUCT master (`payload.bom[]`). */
data class ManufacturingBomLine(
    val materialMasterId: String,
    val materialName: String,
    val qtyPerUnit: String,
    val unit: String? = null,
)

/**
 * Typed Manufacturing P1 capture fields. These replace the generic slots the production
 * sheet used to borrow (`note` for rejected qty, `receivedAmount` for scrap, `detail` for
 * the output unit) and carry the new quote / batch / location / advance facts.
 */
data class ManufacturingP1Fields(
    val outputUnit: String = "",
    val rejectedQuantity: String = "",
    val scrapQuantity: String = "",
    val batchNumber: String = "",
    val batchMasterId: String? = null,
    val locationMasterId: String? = null,
    val productMasterId: String? = null,
    val quoteValidUntil: String = "",
    val applyAdvance: Boolean = false,
    val advanceId: String? = null,
    val allocationSaleId: String? = null,
    val allocationAmount: String = "",
    /** Capture action inside a mode: "" (default), [ManufacturingP1.ACTION_WORK_ORDER] or [ManufacturingP1.ACTION_CANCEL_ORDER]. */
    val action: String = "",
)

/** Compose-observable holder for [ManufacturingP1Fields] (one per capture sheet). */
class ManufacturingFormState {
    var outputUnit by mutableStateOf("")
    var rejectedQuantity by mutableStateOf("")
    var scrapQuantity by mutableStateOf("")
    var batchNumber by mutableStateOf("")
    var batchMasterId by mutableStateOf<String?>(null)
    var locationMasterId by mutableStateOf<String?>(null)
    var productMasterId by mutableStateOf<String?>(null)
    var quoteValidUntil by mutableStateOf("")
    var applyAdvance by mutableStateOf(false)
    var advanceId by mutableStateOf<String?>(null)
    var allocationSaleId by mutableStateOf<String?>(null)
    var allocationAmount by mutableStateOf("")
    var action by mutableStateOf("")
    var parentSearch by mutableStateOf("")

    fun snapshot(): ManufacturingP1Fields = ManufacturingP1Fields(
        outputUnit = outputUnit,
        rejectedQuantity = rejectedQuantity,
        scrapQuantity = scrapQuantity,
        batchNumber = batchNumber,
        batchMasterId = batchMasterId,
        locationMasterId = locationMasterId,
        productMasterId = productMasterId,
        quoteValidUntil = quoteValidUntil,
        applyAdvance = applyAdvance,
        advanceId = advanceId,
        allocationSaleId = allocationSaleId,
        allocationAmount = allocationAmount,
        action = action,
    )
}

/** Pure Manufacturing P1 rules shared by the capture sheet, masters, reprint and View-all. */
object ManufacturingP1 {

    const val ACTION_WORK_ORDER = "WORK_ORDER"
    const val ACTION_CANCEL_ORDER = "ORDER_CANCEL"

    /** Draft mode after applying the in-sheet action (work-order quick add, order cancel). */
    fun effectiveMode(mode: String, action: String): String = when {
        action == ACTION_WORK_ORDER && mode == "ORDER" -> ACTION_WORK_ORDER
        action == ACTION_CANCEL_ORDER && mode in setOf("ORDER", "JOB_STATUS", "CONFIRM", "QUOTE_REVISE") -> ACTION_CANCEL_ORDER
        else -> mode
    }

    const val NOT_RECORDED = "Not recorded"
    const val DASH = "—"
    const val EXPIRED = "EXPIRED"
    const val SUPERSEDED = "SUPERSEDED"
    const val SEARCH_THRESHOLD = 6

    const val FIELD_QUOTE_VALID_UNTIL = "quoteValidUntil"
    const val FIELD_PRODUCTION_STATUS = "productionStatus"
    const val FIELD_ORDER_STATUS = "orderStatus"
    const val FIELD_ALLOCATIONS = "allocations"
    const val FIELD_BOM = "bom"
    const val FIELD_REORDER_POINT = "reorderPoint"
    const val FIELD_MIN_STOCK = "minStock"

    const val EXPIRED_QUOTE_HINT = "This quote has expired — revise it (new valid-until date or value) before confirming."
    const val ORDER_CANCEL_HINT = "Cancelling closes the order. It is refused while live invoices or deliveries hang off it."

    // ---- Masters (kinds, BOM, reorder point) ---------------------------------------------

    val MASTER_KINDS: List<String> = listOf("SKU", "PRODUCT", "MATERIAL", "CONSUMABLE")
    val BOM_KINDS: Set<String> = setOf("SKU", "PRODUCT")
    val MATERIAL_KINDS: Set<String> = setOf("MATERIAL", "CONSUMABLE")

    fun kindLabel(kind: String): String = when (kind.uppercase()) {
        "SKU" -> "SKU"
        "PRODUCT" -> "Product"
        "MATERIAL" -> "Material"
        "CONSUMABLE" -> "Consumable"
        else -> kind
    }

    fun materialMasters(masters: List<OperatingMasterDto>): List<OperatingMasterDto> =
        masters.filter { it.kind.uppercase() in MATERIAL_KINDS && !it.status.equals("INACTIVE", true) }

    fun productMasters(masters: List<OperatingMasterDto>): List<OperatingMasterDto> =
        masters.filter { it.kind.uppercase() in BOM_KINDS && !it.status.equals("INACTIVE", true) }

    /** Reads `payload.bom` (numbers or strings) back into editable lines. */
    fun bomFromPayload(payload: Map<String, Any?>?): List<ManufacturingBomLine> {
        val raw = payload?.get("bom") as? List<*> ?: return emptyList()
        return raw.mapNotNull { entry ->
            val map = entry as? Map<*, *> ?: return@mapNotNull null
            val id = map["materialMasterId"]?.toString()?.trim().orEmpty()
            if (id.isEmpty()) return@mapNotNull null
            ManufacturingBomLine(
                materialMasterId = id,
                materialName = map["materialName"]?.toString().orEmpty(),
                qtyPerUnit = plainNumber(map["qtyPerUnit"]),
                unit = map["unit"]?.toString()?.takeIf { it.isNotBlank() },
            )
        }
    }

    fun bomPayload(lines: List<ManufacturingBomLine>): List<Map<String, Any?>> =
        lines.filter { it.materialMasterId.isNotBlank() }.map { line ->
            linkedMapOf<String, Any?>(
                "materialMasterId" to line.materialMasterId,
                "materialName" to line.materialName.trim().ifBlank { null },
                "qtyPerUnit" to decimal(line.qtyPerUnit),
                "unit" to line.unit?.trim()?.ifBlank { null },
            ).filterValues { it != null }
        }

    fun readPayloadDecimal(payload: Map<String, Any?>?, key: String): String = plainNumber(payload?.get(key))

    /**
     * Master payload extras merged over the stored payload. Blank / null values clear their key
     * (see `DistributionMasterCopy.mergePayload`). BOM only rides on SKU / PRODUCT.
     */
    fun masterPayloadExtras(
        kind: String,
        reorderPoint: String,
        minStock: String,
        bom: List<ManufacturingBomLine>,
    ): Map<String, Any?> = linkedMapOf(
        "reorderPoint" to decimal(reorderPoint),
        "minStock" to decimal(minStock),
        "bom" to if (kind.uppercase() in BOM_KINDS && bom.any { it.materialMasterId.isNotBlank() }) bomPayload(bom) else null,
    )

    fun validateMasterExtras(
        kind: String,
        reorderPoint: String,
        minStock: String,
        bom: List<ManufacturingBomLine>,
    ): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        if (reorderPoint.isNotBlank() && nonNegative(reorderPoint) == null) {
            errors[FIELD_REORDER_POINT] = "Reorder point must be zero or more."
        }
        if (minStock.isNotBlank() && nonNegative(minStock) == null) {
            errors[FIELD_MIN_STOCK] = "Minimum stock must be zero or more."
        }
        val used = bom.filter { it.materialMasterId.isNotBlank() || it.qtyPerUnit.isNotBlank() }
        if (used.isNotEmpty() && kind.uppercase() !in BOM_KINDS) {
            errors[FIELD_BOM] = "Only a SKU or product carries a BOM / recipe."
        } else if (used.any { it.materialMasterId.isBlank() }) {
            errors[FIELD_BOM] = "Pick a material or consumable for every BOM line."
        } else if (used.any { (decimalBd(it.qtyPerUnit) ?: BigDecimal.ZERO) <= BigDecimal.ZERO }) {
            errors[FIELD_BOM] = "Each BOM line needs a quantity per unit above zero."
        } else if (used.map { it.materialMasterId }.toSet().size != used.size) {
            errors[FIELD_BOM] = "A material appears twice in the BOM."
        }
        return errors
    }

    /** BOM of the chosen product master (by id, else by exact name). */
    fun bomForProduct(masters: List<OperatingMasterDto>, productMasterId: String?, productName: String?): List<ManufacturingBomLine> {
        val product = masters.firstOrNull { !productMasterId.isNullOrBlank() && it.id == productMasterId }
            ?: masters.firstOrNull {
                it.kind.uppercase() in BOM_KINDS && !productName.isNullOrBlank() && it.name.equals(productName.trim(), true)
            }
        return bomFromPayload(product?.payload)
    }

    /** Detailed batch pre-fill: BOM qty-per-unit × output quantity, keyed to the material master. */
    fun prefillConsumption(bom: List<ManufacturingBomLine>, outputQuantity: String): List<OperatingConsumptionLineBody> {
        val output = decimalBd(outputQuantity)?.takeIf { it > BigDecimal.ZERO } ?: return emptyList()
        return bom.mapNotNull { line ->
            val per = decimalBd(line.qtyPerUnit)?.takeIf { it > BigDecimal.ZERO } ?: return@mapNotNull null
            OperatingConsumptionLineBody(
                itemName = line.materialName.ifBlank { line.materialMasterId },
                quantity = plain(per.multiply(output)),
                unit = line.unit,
                masterId = line.materialMasterId,
            )
        }
    }

    // ---- Shortages ------------------------------------------------------------------------

    fun onHand(projection: ManufacturingProjectionDto?, masterId: String?, itemName: String?): Double? {
        val stock = projection?.stock.orEmpty()
        return stock.firstOrNull { !masterId.isNullOrBlank() && it.masterId == masterId }?.onHand
            ?: stock.firstOrNull { !itemName.isNullOrBlank() && it.item.equals(itemName.trim(), true) }?.onHand
    }

    /**
     * Pre-save shortage warnings: the job's server-computed shortages plus each consumption line
     * whose required quantity exceeds recorded on-hand. Unknown on-hand never reads as zero.
     */
    fun shortageWarnings(
        projection: ManufacturingProjectionDto?,
        lines: List<OperatingConsumptionLineBody>,
        parentId: String? = null,
    ): List<String> {
        val out = linkedSetOf<String>()
        if (!parentId.isNullOrBlank()) {
            projection?.shortages.orEmpty()
                .filter { it.jobId == parentId || it.orderId == parentId }
                .forEach { job ->
                    job.lines.filter { (it.shortage ?: 0.0) > 0.0 }.forEach { line ->
                        out += "${line.materialName}: short ${qty(line.shortage, line.unit)} (need ${qty(line.required, line.unit)}, on hand ${qty(line.onHand, line.unit)})"
                    }
                }
        }
        lines.forEach { line ->
            val required = decimalBd(line.quantity)?.toDouble() ?: return@forEach
            if (required <= 0.0) return@forEach
            val have = onHand(projection, line.masterId, line.itemName) ?: return@forEach
            if (required - have > 0.00005) {
                out += "${line.itemName}: short ${qty(required - have, line.unit)} (need ${qty(required, line.unit)}, on hand ${qty(have, line.unit)})"
            }
        }
        return out.toList()
    }

    // ---- Quotes ---------------------------------------------------------------------------

    fun validDate(raw: String): String? {
        val t = raw.trim()
        if (!Regex("""\d{4}-\d{2}-\d{2}""").matches(t)) return null
        return try {
            LocalDate.parse(t).toString()
        } catch (_: DateTimeParseException) {
            null
        }
    }

    fun isQuote(row: OperatingActivityDto): Boolean =
        row.eventType.equals("CUSTOMER_ORDER", true) &&
            row.quotationStatus?.uppercase() in setOf("DRAFT", "SENT", EXPIRED)

    fun isSuperseded(row: OperatingActivityDto): Boolean =
        !row.supersededByEventId.isNullOrBlank() || row.quotationStatus.equals(SUPERSEDED, true)

    /** EXPIRED is a read-time state: the server flag, or an open quote past its valid-until day. */
    fun isQuoteExpired(row: OperatingActivityDto, today: LocalDate = LocalDate.now()): Boolean {
        if (row.quotationStatus.equals(EXPIRED, true)) return true
        if (row.quotationStatus?.uppercase() !in setOf("DRAFT", "SENT")) return false
        val until = row.quoteValidUntil?.take(10)?.let { validDate(it) } ?: return false
        return LocalDate.parse(until).isBefore(today)
    }

    /** Badge text for a quote row: EXPIRED / SUPERSEDED win over the stored status. */
    fun quoteBadge(row: OperatingActivityDto, today: LocalDate = LocalDate.now()): String? = when {
        !row.eventType.equals("CUSTOMER_ORDER", true) -> null
        isSuperseded(row) -> SUPERSEDED
        isQuoteExpired(row, today) -> EXPIRED
        else -> row.quotationStatus?.uppercase()
    }

    /** Quotes still open for confirm / revise (expired ones stay listed with their badge). */
    fun openQuotes(rows: List<OperatingActivityDto>): List<OperatingActivityDto> =
        rows.filter { isQuote(it) && !isSuperseded(it) && !ManufacturingCapture.isCancelled(it) && !isClosedOrder(it) }

    // ---- Orders, jobs, work orders --------------------------------------------------------

    private val CLOSED_ORDER = setOf("CANCELLED", "CANCELED", "COMPLETED", "CLOSED", "FULFILLED")

    fun isClosedOrder(row: OperatingActivityDto): Boolean = row.orderStatus?.uppercase() in CLOSED_ORDER

    /** Current job status (server `jobStatus`, else the row's own productionStatus). */
    fun jobStatus(row: OperatingActivityDto?): String =
        (row?.jobStatus ?: row?.productionStatus)?.uppercase()?.takeIf { it.isNotBlank() } ?: "PLANNED"

    fun isTerminalJob(row: OperatingActivityDto): Boolean {
        val raw = (row.jobStatus ?: row.productionStatus)?.uppercase() ?: return false
        return raw == "COMPLETED" || raw == "CANCELLED"
    }

    /**
     * UPDATE rows that open a job / work order: written PLANNED (a STATUS change can never move
     * back to PLANNED) or auto-opened by the server on confirm.
     */
    fun isWorkOrder(row: OperatingActivityDto): Boolean =
        row.eventType.equals("UPDATE", true) &&
            (row.productionStatus.equals("PLANNED", true) || row.autoOpened == true)

    fun isOpenRecord(row: OperatingActivityDto): Boolean =
        !ManufacturingCapture.isCancelled(row) && !isSuperseded(row) && !isClosedOrder(row) && !isTerminalJob(row)

    /** Confirmed, still-open customer orders (cancel, delivery, sale and open-job pickers). */
    fun openOrders(rows: List<OperatingActivityDto>): List<OperatingActivityDto> =
        rows.filter { ManufacturingCapture.isConfirmedJob(it) && isOpenRecord(it) }

    fun openWorkOrders(rows: List<OperatingActivityDto>): List<OperatingActivityDto> =
        rows.filter { isWorkOrder(it) && isOpenRecord(it) }

    /** Job-status targets: open orders plus open jobs / work orders. */
    fun jobStatusTargets(rows: List<OperatingActivityDto>): List<OperatingActivityDto> =
        (openOrders(rows) + openWorkOrders(rows)).distinctBy { it.id }

    /** Production parents: the existing picker set plus UPDATE work orders, open records only. */
    fun openProductionParents(rows: List<OperatingActivityDto>, subtype: String?): List<OperatingActivityDto> =
        (ManufacturingCapture.productionParents(rows, subtype) + rows.filter { isWorkOrder(it) })
            .distinctBy { it.id }
            .filter { isOpenRecord(it) }

    fun openDeliveryParents(rows: List<OperatingActivityDto>): List<OperatingActivityDto> =
        (openOrders(rows) + rows.filter { it.eventType.equals("SALE", true) && isOpenRecord(it) }).distinctBy { it.id }

    /** Search box filter for long pickers (title, buyer, status, id prefix). */
    fun search(rows: List<OperatingActivityDto>, query: String): List<OperatingActivityDto> {
        val q = query.trim().lowercase()
        if (q.isEmpty()) return rows
        return rows.filter { row ->
            listOfNotNull(row.title, row.counterpartyName, row.quotationStatus, row.jobStatus, row.batchNumber, row.id.take(8))
                .any { it.lowercase().contains(q) }
        }
    }

    fun showSearch(rows: List<OperatingActivityDto>): Boolean = rows.size > SEARCH_THRESHOLD

    // ---- Job status transitions -----------------------------------------------------------

    val JOB_TRANSITIONS: Map<String, List<String>> = mapOf(
        "PLANNED" to listOf("IN_PROGRESS", "ON_HOLD", "BLOCKED", "CANCELLED"),
        "IN_PROGRESS" to listOf("COMPLETED", "ON_HOLD", "BLOCKED", "CANCELLED"),
        "ON_HOLD" to listOf("IN_PROGRESS", "BLOCKED", "CANCELLED"),
        "BLOCKED" to listOf("IN_PROGRESS", "ON_HOLD", "CANCELLED"),
        "COMPLETED" to emptyList(),
        "CANCELLED" to emptyList(),
    )

    fun allowedNextStatuses(current: String?): List<String> =
        JOB_TRANSITIONS[current?.uppercase()?.takeIf { it.isNotBlank() } ?: "PLANNED"].orEmpty()

    fun statusLabel(code: String): String = when (code.uppercase()) {
        "PLANNED" -> "Planned"
        "IN_PROGRESS" -> "In progress"
        "ON_HOLD" -> "On hold"
        "BLOCKED" -> "Blocked"
        "COMPLETED" -> "Completed"
        "CANCELLED" -> "Cancelled"
        else -> code
    }

    /** Choice labels for the job-status picker — only moves the server will accept. */
    fun allowedStatusChoices(target: OperatingActivityDto?): List<String> =
        allowedNextStatuses(jobStatus(target)).map { statusLabel(it) }

    // ---- Advance application ---------------------------------------------------------------

    /** Live advances (a collection on no parent or on an order) with an unapplied balance. */
    fun advanceSources(rows: List<OperatingActivityDto>): List<OperatingActivityDto> =
        rows.filter { row ->
            if (!row.eventType.equals("COLLECTION", true) || ManufacturingCapture.isCancelled(row)) return@filter false
            val parent = row.parentEventId?.let { id -> rows.firstOrNull { it.id == id } }
            val advance = row.parentEventId.isNullOrBlank() || parent?.eventType.equals("CUSTOMER_ORDER", true)
            advance && (unappliedAdvance(row, rows) ?: BigDecimal.ZERO) > BigDecimal.ZERO
        }

    fun unappliedAdvance(advance: OperatingActivityDto, rows: List<OperatingActivityDto>): BigDecimal? {
        val total = decimalBd(advance.amount) ?: return null
        val applied = rows.filter {
            it.eventType.equals("COLLECTION", true) && it.parentEventId == advance.id && !ManufacturingCapture.isCancelled(it)
        }.fold(BigDecimal.ZERO) { acc, row -> acc + (decimalBd(row.amount) ?: BigDecimal.ZERO) }
        return total - applied
    }

    /** Invoices an advance can settle (posted, not fully collected). */
    fun openInvoices(rows: List<OperatingActivityDto>): List<OperatingActivityDto> =
        rows.filter {
            (it.eventType.equals("SALE", true) || it.eventType.equals("INVOICE", true)) &&
                ManufacturingCapture.isPosted(it) &&
                it.paymentStatus?.uppercase() !in setOf("COLLECTED", "SETTLED", "PAID")
        }

    fun allocations(saleId: String?, amount: String): List<OperatingAllocationBody>? {
        val id = saleId?.trim()?.takeIf { it.isNotEmpty() } ?: return null
        val value = decimalBd(amount)?.takeIf { it > BigDecimal.ZERO } ?: return null
        return listOf(OperatingAllocationBody(sourceId = id, amount = value.setScale(2, RoundingMode.HALF_UP).toPlainString()))
    }

    // ---- Challan reprint -------------------------------------------------------------------

    val REPRINT_KINDS: List<String> = listOf("INVOICE", "JOB_CARD", "CHALLAN")
    val REPRINT_LABELS: List<String> = listOf("Invoice", "Job Card", "Challan")

    fun reprintKind(label: String?): String =
        if (label?.trim()?.lowercase() == "challan") "CHALLAN" else ManufacturingCapture.reprintKind(label)

    fun reprintLabel(kind: String?): String = when (kind?.uppercase()) {
        "JOB_CARD" -> "Job Card"
        "CHALLAN" -> "Challan"
        else -> "Invoice"
    }

    /** Challan reprints exist only for itemized (quantity-bearing) live deliveries. */
    fun challanSources(rows: List<OperatingActivityDto>): List<OperatingActivityDto> =
        rows.filter {
            it.eventType.equals("DELIVERY", true) && !ManufacturingCapture.isCancelled(it) &&
                (it.entryMode.equals("ITEMIZED", true) || (it.entryMode.isNullOrBlank() && !it.quantity.isNullOrBlank()))
        }

    fun reprintSources(rows: List<OperatingActivityDto>, kind: String?): List<OperatingActivityDto> =
        if (kind.equals("CHALLAN", true)) challanSources(rows) else ManufacturingCapture.reprintSources(rows, kind)

    fun challanLines(doc: OperatingDocumentDto): List<String> {
        val challan = doc.challan ?: return emptyList()
        return buildList {
            doc.documentNumber.takeIf { it.isNotBlank() }?.let { add("Challan $it") }
            challan.customerName?.takeIf { it.isNotBlank() }?.let { add("To $it") }
            challan.deliveryStatus?.takeIf { it.isNotBlank() }?.let { add("Status $it") }
            if (challan.batchNumbers.isNotEmpty()) add("Batches ${challan.batchNumbers.joinToString(", ")}")
            doc.lines.forEach { line ->
                add(
                    listOfNotNull(
                        line.itemName.ifBlank { null },
                        line.quantity?.let { q -> listOfNotNull(q, line.unit).joinToString(" ") },
                        line.batchNumber?.takeIf { it.isNotBlank() }?.let { "Batch $it" },
                    ).joinToString(" · "),
                )
            }
        }
    }

    // ---- View-all / board detail ------------------------------------------------------------

    data class DetailRow(val label: String, val value: String, val warning: Boolean = false)
    data class DetailSection(val title: String, val rows: List<DetailRow>)

    /** Which P1 facts each widget carries — mirrors the server `manufacturingWidgetDetail`. */
    fun detailFromProjection(widgetId: String, block: ManufacturingProjectionDto?): ManufacturingWidgetDetailDto? {
        block ?: return null
        val totals = block.costing?.totals
        return when (ManufacturingWidgets.canonicalId(widgetId)) {
            "L01" -> ManufacturingWidgetDetailDto(warehouses = block.warehouses, costing = totals)
            "L04" -> ManufacturingWidgetDetailDto(lowStock = block.lowStock, shortages = block.shortages, batches = block.costing?.batches)
            "P02" -> ManufacturingWidgetDetailDto(costing = totals, jobs = block.costing?.jobs)
            "P04" -> ManufacturingWidgetDetailDto(lowStock = block.lowStock, shortages = block.shortages)
            "M03" -> ManufacturingWidgetDetailDto(warehouses = block.warehouses)
            "M04" -> ManufacturingWidgetDetailDto(quotes = block.quotes, jobs = block.costing?.jobs)
            else -> null
        }
    }

    fun detailSections(detail: ManufacturingWidgetDetailDto?, currency: String?): List<DetailSection> {
        detail ?: return emptyList()
        return buildList {
            detail.quotes?.let { add(quotesSection(it, currency)) }
            detail.lowStock?.let { add(lowStockSection(it)) }
            detail.shortages?.let { add(shortageSection(it)) }
            detail.warehouses?.let { add(warehouseSection(it)) }
            if (detail.costing != null) add(costingSection(detail.costing, currency))
            detail.batches?.let { add(batchSection(it, currency)) }
            detail.jobs?.let { add(jobSection(it, currency)) }
        }
    }

    private fun quotesSection(q: ManufacturingQuotesDto, currency: String?) = DetailSection(
        "Quotes",
        listOf(
            DetailRow("Open quotes", count(q.open)),
            DetailRow("Open quote value", money(q.openValue, currency)),
            DetailRow("Expired", count(q.expired), warning = (q.expired ?: 0) > 0),
            DetailRow("Superseded", count(q.superseded)),
            DetailRow("Default validity", q.validityDays?.let { "$it days" } ?: NOT_RECORDED),
        ),
    )

    private fun lowStockSection(rows: List<ManufacturingLowStockDto>) = DetailSection(
        "Low stock",
        if (rows.isEmpty()) listOf(DetailRow("Low stock", "None below reorder point")) else rows.map {
            DetailRow(
                "${it.name}${it.severity?.let { s -> " · $s" } ?: ""}",
                "On hand ${qty(it.onHand, it.unit)} · reorder ${qty(it.reorderPoint, it.unit)} · min ${qty(it.minStock, it.unit)}",
                warning = true,
            )
        },
    )

    private fun shortageSection(rows: List<ManufacturingShortageDto>) = DetailSection(
        "Material shortages",
        if (rows.isEmpty()) listOf(DetailRow("Shortages", "No BOM shortages on open jobs")) else rows.flatMap { job ->
            job.lines.map { line ->
                DetailRow(
                    "${job.productName} · ${line.materialName}",
                    "Short ${qty(line.shortage, line.unit)} · need ${qty(line.required, line.unit)} · on hand ${qty(line.onHand, line.unit)}",
                    warning = true,
                )
            }
        },
    )

    private fun warehouseSection(rows: List<ManufacturingWarehouseDto>) = DetailSection(
        "Warehouses",
        if (rows.isEmpty()) listOf(DetailRow("Warehouses", NOT_RECORDED)) else rows.flatMap { wh ->
            val name = wh.locationName?.takeIf { it.isNotBlank() } ?: "Unassigned"
            if (wh.positions.isEmpty()) listOf(DetailRow(name, NOT_RECORDED))
            else wh.positions.map { DetailRow("$name · ${it.item}", qty(it.onHand, it.unit)) }
        },
    )

    private fun costingSection(t: ManufacturingCostingTotalsDto, currency: String?) = DetailSection(
        "Costing",
        listOf(
            DetailRow("Material cost", money(t.materialCost, currency)),
            DetailRow("Linked expenses", money(t.expenseCost, currency)),
            DetailRow("Revenue", money(t.revenue, currency)),
            DetailRow("COGS", money(t.cogs, currency)),
            DetailRow("Gross margin", money(t.grossMargin, currency)),
            DetailRow("Gross margin %", percent(t.grossMarginPercent)),
        ),
    )

    private fun batchSection(rows: List<ManufacturingBatchCostDto>, currency: String?) = DetailSection(
        "Batch yield & cost",
        if (rows.isEmpty()) listOf(DetailRow("Batches", NOT_RECORDED)) else rows.map {
            DetailRow(
                listOfNotNull(it.productName, it.batchNumber?.takeIf { b -> b.isNotBlank() }?.let { b -> "Batch $b" }).joinToString(" · "),
                "Yield ${percent(it.yieldPercent)} · scrap ${percent(it.scrapRatePercent)} · unit cost ${money(it.unitCost, currency)}",
            )
        },
    )

    private fun jobSection(rows: List<ManufacturingJobPnlDto>, currency: String?) = DetailSection(
        "Job P&L",
        if (rows.isEmpty()) listOf(DetailRow("Jobs", NOT_RECORDED)) else rows.map {
            DetailRow(
                listOfNotNull(it.title, it.counterpartyName?.takeIf { c -> c.isNotBlank() }).joinToString(" · "),
                "Quoted ${money(it.quoted, currency)} · invoiced ${money(it.invoiced, currency)} · margin ${money(it.grossMargin, currency)}",
            )
        },
    )

    /** Compact board strip: counts of open quotes, low stock and shortages (null-safe). */
    fun boardChips(block: ManufacturingProjectionDto?, mto: Boolean): List<String> {
        block ?: return emptyList()
        return buildList {
            if (mto) block.quotes?.let { q ->
                add("Open quotes ${count(q.open)}")
                if ((q.expired ?: 0) > 0) add("Expired ${q.expired}")
            }
            if (block.lowStock.isNotEmpty()) add("Low stock ${block.lowStock.size}")
            val short = block.shortages.sumOf { it.lines.size }
            if (short > 0) add("Shortages $short")
            if (block.warehouses.isNotEmpty()) add("Warehouses ${block.warehouses.size}")
        }
    }

    // ---- Formatting -------------------------------------------------------------------------

    fun money(raw: String?, currency: String?): String {
        val value = raw?.trim()?.takeIf { it.isNotEmpty() } ?: return NOT_RECORDED
        val bd = value.toBigDecimalOrNull() ?: return value
        val text = java.text.NumberFormat.getNumberInstance(java.util.Locale.ENGLISH).apply {
            minimumFractionDigits = 2
            maximumFractionDigits = 2
        }.format(bd)
        return if (currency.isNullOrBlank() || currency.equals("INR", true)) "₹$text" else "$text $currency"
    }

    fun qty(value: Double?, unit: String?): String {
        value ?: return DASH
        val text = plain(BigDecimal.valueOf(value))
        return listOfNotNull(text, unit?.takeIf { it.isNotBlank() }).joinToString(" ")
    }

    fun percent(value: Double?): String = value?.let { "${plain(BigDecimal.valueOf(it).setScale(1, RoundingMode.HALF_UP))}%" } ?: DASH

    fun count(value: Int?): String = value?.toString() ?: DASH

    fun decimal(raw: String?): String? = decimalBd(raw)?.let { plain(it) }

    private fun nonNegative(raw: String): BigDecimal? = decimalBd(raw)?.takeIf { it >= BigDecimal.ZERO }

    internal fun decimalBd(raw: String?): BigDecimal? =
        raw?.replace(",", "")?.replace("₹", "")?.trim()?.takeIf { it.isNotEmpty() }?.toBigDecimalOrNull()

    private fun plain(value: BigDecimal): String {
        val scaled = if (value.scale() > 4) value.setScale(4, RoundingMode.HALF_UP) else value
        val stripped = scaled.stripTrailingZeros()
        return (if (stripped.scale() < 0) stripped.setScale(0) else stripped).toPlainString()
    }

    private fun plainNumber(raw: Any?): String = when (raw) {
        null -> ""
        is Number -> plain(BigDecimal(raw.toString()))
        else -> raw.toString().trim().let { s -> s.toBigDecimalOrNull()?.let { plain(it) } ?: s }
    }
}
