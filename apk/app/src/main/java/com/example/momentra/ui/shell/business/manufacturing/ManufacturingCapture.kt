package com.example.momentra.ui.shell.business.manufacturing

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingConsumptionLineBody
import com.example.momentra.data.api.OperatingContractBody
import com.example.momentra.data.api.OperatingDocumentDto

/**
 * Pure Manufacturing / MTO capture helpers. Standard Production and Made-to-Order share
 * the commercial core but keep plant vs job copy, confirmed-job rules, and QA-14
 * dispositions distinct. No demo amounts — every label and draft field maps to a
 * real backend contract.
 */
object ManufacturingCapture {

    const val STANDARD_SUBTYPE = "STANDARD_PRODUCTION"
    const val MTO_SUBTYPE = "MADE_TO_ORDER"

    const val STANDARD_HOLD_COPY = "Paused WO · no stock move, no cost posting"
    const val MTO_HOLD_COPY = "Paused job · no production or cost posting while held"

    const val PARENT_REQUIRED_MTO = "Select a confirmed customer order before recording production."
    const val STANDARD_QUOTATION_BLOCKED = "Standard production does not use a quotation."
    const val BOM_PREVIEW_NOTE =
        "Bill of materials is a preview only — it never consumes stock. Add consumption lines to post usage."

    val FIELD_HOLD_STATUS = "holdStatus"
    val FIELD_PARENT = "parentEventId"
    val FIELD_QUOTATION = "quotationStatus"
    val FIELD_TRANSFER_FROM = "transferFromName"
    val FIELD_TRANSFER_TO = "transferToName"
    val FIELD_DISPOSITION = "stockDisposition"

    val FIELD_KEYS: Set<String> = setOf(
        FIELD_HOLD_STATUS,
        FIELD_PARENT,
        FIELD_QUOTATION,
        FIELD_TRANSFER_FROM,
        FIELD_TRANSFER_TO,
        FIELD_DISPOSITION,
    )

    val DISPOSITION_CHOICES: List<String> = listOf(
        "Rework",
        "Scrap",
        "Job work out",
        "Reserve",
        "Release",
    )

    fun isStandard(subtype: String?): Boolean =
        subtype.equals(STANDARD_SUBTYPE, ignoreCase = true)

    fun isMto(subtype: String?): Boolean =
        subtype.equals(MTO_SUBTYPE, ignoreCase = true)

    fun isManufacturing(subtype: String?): Boolean = isStandard(subtype) || isMto(subtype)

    fun holdCopy(subtype: String?): String =
        if (isMto(subtype)) MTO_HOLD_COPY else STANDARD_HOLD_COPY

    fun holdStatus(choice: String?): String = when {
        choice.equals("Release", true) || choice.equals("Released", true) ||
            choice.equals("No hold", true) -> "RELEASED"
        else -> "HELD"
    }

    fun dispositionCode(choice: String?): String? = when (choice?.trim()?.lowercase().orEmpty()) {
        "rework" -> "REWORK"
        "scrap" -> "SCRAP"
        "job work", "job work out", "job-work", "job_work" -> "JOB_WORK"
        "reserve" -> "RESERVE"
        "release" -> "RELEASE"
        else -> null
    }

    fun dispositionLabel(code: String?): String = when (code?.uppercase()) {
        "REWORK" -> "Rework"
        "SCRAP" -> "Scrap"
        "JOB_WORK" -> "Job work out"
        "RESERVE" -> "Reserve"
        "RELEASE" -> "Release"
        else -> code.orEmpty()
    }

    fun productionStatus(choice: String?): String? = when (choice?.trim()?.lowercase().orEmpty()) {
        "on hold", "held", "paused" -> "ON_HOLD"
        "planned" -> "PLANNED"
        "in progress", "running" -> "IN_PROGRESS"
        "blocked" -> "BLOCKED"
        "completed", "done", "complete" -> "COMPLETED"
        "cancelled", "canceled" -> "CANCELLED"
        "open" -> "PLANNED"
        else -> null
    }

    /** Backend `productionStatus` enum (zod) — every capture choice maps into this set. */
    val PRODUCTION_STATUSES = listOf("PLANNED", "IN_PROGRESS", "COMPLETED", "ON_HOLD", "BLOCKED", "CANCELLED")

    /** Backend `stockDisposition` enum (QA-14). */
    val STOCK_DISPOSITIONS = listOf("SCRAP", "REWORK", "JOB_WORK", "RESERVE", "RELEASE")

    /** Manufacturing documents: invoice, job card, and challan (itemized DELIVERY only — see `ManufacturingP1`). */
    val REPRINT_KINDS = listOf("INVOICE", "JOB_CARD", "CHALLAN")

    /** Voided / cancelled rows never appear in pickers. */
    fun isCancelled(row: OperatingActivityDto): Boolean {
        val status = listOfNotNull(row.status, row.badge).joinToString(" ").uppercase()
        return status.contains("CANCEL") || status.contains("VOID") || status.contains("REVERS")
    }

    /** Posted = not waiting on / refused by approval, and not voided. */
    fun isPosted(row: OperatingActivityDto): Boolean {
        val approval = row.approvalStatus?.uppercase().orEmpty()
        return approval != "PENDING" && approval != "REJECTED" && !isCancelled(row)
    }

    fun isOnHold(row: OperatingActivityDto?): Boolean {
        if (row == null) return false
        val tokens = listOfNotNull(row.holdStatus, row.productionStatus, row.status, row.badge)
            .joinToString(" ").uppercase()
        return tokens.contains("HOLD") || tokens.contains("HELD") || tokens.contains("PAUSED")
    }

    fun isConfirmedJob(row: OperatingActivityDto): Boolean {
        if (!row.eventType.equals("CUSTOMER_ORDER", true)) return false
        val quotation = row.quotationStatus?.uppercase().orEmpty()
        if (quotation in setOf("REJECTED", "EXPIRED", "DRAFT", "SENT")) return false
        val status = listOfNotNull(row.status, row.badge, row.approvalStatus).joinToString(" ").uppercase()
        if (status.contains("CANCEL") || status.contains("REJECT") || status.contains("EXPIRED")) return false
        // Accepted quotations, confirmed / open / in-progress jobs, and direct (non-cancelled) orders.
        return true
    }

    /**
     * MTO: confirmed customer orders. Standard: work orders (CUSTOMER_ORDER, never a quotation)
     * and production runs. Legacy `ORDER` rows are not manufacturing parents.
     */
    fun productionParents(rows: List<OperatingActivityDto>, subtype: String?): List<OperatingActivityDto> =
        if (isMto(subtype)) {
            rows.filter { isConfirmedJob(it) }
        } else {
            rows.filter {
                !isCancelled(it) && (
                    it.eventType.equals("PRODUCTION", true) ||
                        (it.eventType.equals("CUSTOMER_ORDER", true) && it.quotationStatus.isNullOrBlank())
                    )
            }
        }

    /** Hold targets: the job / work order, its runs, and open-job updates (no legacy `ORDER`). */
    @Suppress("UNUSED_PARAMETER")
    fun holdParents(rows: List<OperatingActivityDto>, subtype: String?): List<OperatingActivityDto> =
        rows.filter {
            !isCancelled(it) && (
                it.eventType.equals("CUSTOMER_ORDER", true) ||
                    it.eventType.equals("PRODUCTION", true) ||
                    it.eventType.equals("UPDATE", true)
                )
        }

    /** Invoice reprint lists posted sales only; job card lists jobs, runs, and job updates. */
    fun reprintSources(rows: List<OperatingActivityDto>, kind: String?): List<OperatingActivityDto> =
        if (kind.equals("JOB_CARD", true)) {
            rows.filter {
                !isCancelled(it) && (
                    it.eventType.equals("PRODUCTION", true) ||
                        it.eventType.equals("CUSTOMER_ORDER", true) ||
                        it.eventType.equals("UPDATE", true)
                    )
            }
        } else {
            rows.filter {
                (it.eventType.equals("SALE", true) || it.eventType.equals("INVOICE", true)) && isPosted(it)
            }
        }

    fun reprintKind(label: String?): String = when (label?.trim()?.lowercase().orEmpty()) {
        "job card", "job_card", "jobcard" -> "JOB_CARD"
        else -> "INVOICE"
    }

    /** Clean operator copy for a failed Manufacturing save / void (409 version conflict, void child block). */
    fun saveFailureMessage(error: Throwable): String {
        val raw = error.message?.trim().orEmpty()
        val versionCode = (error as? com.example.momentra.data.api.ApiResultException.Conflict)?.code == "VERSION_CONFLICT"
        return when {
            raw.isEmpty() || raw == "VERSION_CONFLICT" -> VERSION_CONFLICT_MESSAGE
            versionCode && raw.equals("Conflict", true) -> VERSION_CONFLICT_MESSAGE
            else -> raw
        }
    }

    const val VERSION_CONFLICT_MESSAGE = "This record changed since you opened it. Refresh and try again."

    /** Inline field errors painted before the write is posted. */
    fun validate(
        mode: String,
        subtype: String?,
        parentId: String,
        parent: OperatingActivityDto? = null,
        transferFromName: String = "",
        transferToName: String = "",
        dispositionChoice: String = "",
        quotationAttempt: Boolean = false,
        consumptionLines: List<OperatingConsumptionLineBody> = emptyList(),
    ): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val manufacturing = isManufacturing(subtype)
        if (!manufacturing) return emptyMap()
        if (isStandard(subtype) && quotationAttempt) {
            errors[FIELD_QUOTATION] = STANDARD_QUOTATION_BLOCKED
        }
        if (mode == "PRODUCTION" && isMto(subtype) && parentId.isBlank()) {
            errors[FIELD_PARENT] = PARENT_REQUIRED_MTO
        }
        if (mode in setOf("PRODUCTION", "STOCK", "SPEND", "PURCHASE", "REWORK") && isOnHold(parent)) {
            errors[FIELD_HOLD_STATUS] = if (isMto(subtype)) {
                "Job is on hold — no production or cost posting while held"
            } else {
                "Work order is on hold — no production or cost posting while held"
            }
        }
        if (mode == "TRANSFER") {
            if (transferFromName.isBlank()) errors[FIELD_TRANSFER_FROM] = "Choose the from location or store."
            if (transferToName.isBlank()) errors[FIELD_TRANSFER_TO] = "Choose the to location or store."
            if (transferFromName.isNotBlank() && transferFromName == transferToName) {
                errors[FIELD_TRANSFER_TO] = "From and to must be different."
            }
        }
        if (mode == "REWORK" && dispositionCode(dispositionChoice) == null) {
            errors[FIELD_DISPOSITION] = "Choose rework, scrap, job work, reserve, or release."
        }
        // consumptionLines are optional; bomLines are never validated as a write.
        consumptionLines.forEach { line ->
            if (line.itemName.isBlank()) {
                errors[FIELD_DISPOSITION] = "Consumption lines need an item name."
            }
        }
        return errors
    }

    fun fieldForServerMessage(message: String?): String? {
        val text = message?.lowercase().orEmpty()
        if (text.isEmpty()) return null
        return when {
            "on hold" in text || "while held" in text || "hold status" in text -> FIELD_HOLD_STATUS
            "confirmed" in text && ("order" in text || "job" in text) || "parent event" in text ||
                "customer order" in text && "required" in text -> FIELD_PARENT
            "does not use a quotation" in text || "quotation" in text && "standard" in text -> FIELD_QUOTATION
            "transfer from" in text || "from location" in text || "from store" in text -> FIELD_TRANSFER_FROM
            "transfer to" in text || "to location" in text || "to store" in text -> FIELD_TRANSFER_TO
            "disposition" in text || "rework" in text || "job work" in text -> FIELD_DISPOSITION
            else -> null
        }
    }

    fun jobCardLines(doc: OperatingDocumentDto): List<String> {
        val card = doc.jobCard ?: return emptyList()
        return listOfNotNull(
            doc.documentNumber.takeIf { it.isNotBlank() }?.let { "Job card $it" },
            card.jobOrWorkOrderId?.takeIf { it.isNotBlank() }?.let { "Job / WO $it" },
            card.productName?.takeIf { it.isNotBlank() },
            card.produced?.takeIf { it.isNotBlank() }?.let { "Produced $it" },
            card.accepted?.takeIf { it.isNotBlank() }?.let { "Accepted $it" },
            card.rejected?.takeIf { it.isNotBlank() }?.let { "Rejected $it" },
            card.productionStatus?.takeIf { it.isNotBlank() }?.let { "Status $it" },
        )
    }

    fun holdContract(status: String, reason: String?, productionStatus: String? = null): OperatingContractBody =
        OperatingContractBody(
            holdStatus = status,
            holdReason = reason,
            productionStatus = productionStatus ?: if (status == "HELD") "ON_HOLD" else null,
        )
}

/**
 * 18-widget View-all catalog (P01–P06, M01–M04, L01–L04, H01–H04). P06 is hidden when
 * GST tracking is not YES. H01–H04 are aliases of ME01–ME04 and are the ids the plant /
 * job View-alls request.
 */
object ManufacturingWidgets {
    val CORE_IDS: List<String> = listOf(
        "P01", "P02", "P03", "P04", "P05", "P06",
        "M01", "M02", "M03", "M04",
        "L01", "L02", "L03", "L04",
        "H01", "H02", "H03", "H04",
    )

    private val STANDARD_TITLES: Map<String, String> = mapOf(
        "P01" to "Target & Budget",
        "P02" to "Finance",
        "P03" to "Payment Readiness",
        "P04" to "Needs Attention",
        "P05" to "Activity",
        "P06" to "GST Position",
        "M01" to "My Manufacturing Business",
        "M02" to "People",
        "M03" to "Business Network",
        "M04" to "Open Commitments",
        "L01" to "Current Production",
        "L02" to "Orders / Buyers",
        "L03" to "Money Moving",
        "L04" to "Production Operations",
        "H01" to "Monthly History",
        "H02" to "Money History",
        "H03" to "People & Activity",
        "H04" to "Patterns & Decisions",
        "ME01" to "Monthly History",
        "ME02" to "Money History",
        "ME03" to "People & Activity",
        "ME04" to "Patterns & Decisions",
    )

    private val MTO_OVERRIDES: Map<String, String> = mapOf(
        "L01" to "Current Jobs",
        "L04" to "Job Operations",
    )

    fun gstEnabled(gstTracking: String?): Boolean = gstTracking.equals("YES", ignoreCase = true)

    fun visibleIds(gstTracking: String?): List<String> =
        CORE_IDS.filter { it != "P06" || gstEnabled(gstTracking) }

    fun title(widgetId: String, subtype: String?): String {
        val id = canonicalId(widgetId)
        val base = STANDARD_TITLES[id] ?: STANDARD_TITLES[widgetId] ?: widgetId
        return if (ManufacturingCapture.isMto(subtype)) MTO_OVERRIDES[id] ?: base else base
    }

    fun emptyMessage(widgetId: String, subtype: String?): String {
        val label = title(widgetId, subtype)
        return "No recorded rows for $label. We won’t show zeros for data we don’t have."
    }

    fun canonicalId(code: String): String {
        val c = code.trim().uppercase()
        return when (c) {
            "TARGET_BUDGET", "P01", "P1" -> "P01"
            "FINANCE", "P02", "P2" -> "P02"
            "PAYMENT_READINESS", "P03", "P3" -> "P03"
            "ATTENTION", "P04", "P4" -> "P04"
            "ACTIVITY", "P05", "P5" -> "P05"
            "GST", "P06", "P6" -> "P06"
            "M1", "M01" -> "M01"
            "M2", "M02" -> "M02"
            "M3", "M03", "NETWORK" -> "M03"
            "M4", "M04" -> "M04"
            "L1", "L01", "PRODUCTION" -> "L01"
            "L2", "L02", "ORDERS" -> "L02"
            "L3", "L03" -> "L03"
            "L4", "L04" -> "L04"
            "ME1", "ME01", "H01", "H1" -> "H01"
            "ME2", "ME02", "H02", "H2" -> "H02"
            "ME3", "ME03", "H03", "H3", "FULFILMENT" -> "H03"
            "ME4", "ME04", "H04", "H4" -> "H04"
            else -> c
        }
    }

    fun isHiddenGst(widgetId: String, gstTracking: String?): Boolean =
        canonicalId(widgetId) == "P06" && !gstEnabled(gstTracking)
}
