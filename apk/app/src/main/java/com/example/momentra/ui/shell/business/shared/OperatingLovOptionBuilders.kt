package com.example.momentra.ui.shell.business.shared

import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.ui.shell.business.marketing.MarketingTaxonomy
import java.math.BigDecimal

/** Table rows first, then projection rows that are not already present by id. */
fun mergeOperatingMasters(
    table: List<OperatingMasterDto>,
    projected: List<OperatingMasterDto>,
): List<OperatingMasterDto> {
    val seen = table.mapNotNull { it.id.takeIf { id -> id.isNotBlank() } }.toSet()
    return table + projected.filter { it.id.isBlank() || it.id !in seen }
}

/** Build live DST/TRD picker rows from the operating projection (+ optional live table masters). */
fun buildOperatingLovOptions(
    kind: String,
    model: OperatingProjectionDto,
    channels: List<String>,
    local: List<OperatingLovOption>,
    mode: String = "",
    openAmount: String? = null,
    productSell: String? = null,
    productBuy: String? = null,
    productMrp: String? = null,
    onHandQty: String? = null,
    currencySymbol: String = "₹",
    returnDirection: String = "",
    deliveryDirection: String = "",
    /** Fresh `GET operating-masters` rows — merged for LOCATION (and other master-backed kinds). */
    tableMasters: List<OperatingMasterDto> = emptyList(),
): List<OperatingLovOption> {
    val picker = kind.uppercase()
    val masters = mergeOperatingMasters(tableMasters, model.masters.orEmpty())
    return when (picker) {
        OperatingLovKind.OPEN_INVOICES -> obligationRows(model, receivable = true)
        OperatingLovKind.OPEN_PAYABLES -> obligationRows(model, receivable = false)
        OperatingLovKind.OBLIGATION -> obligationLovOptionsForMode(mode, model)
        OperatingLovKind.OPEN_ORDERS, OperatingLovKind.SALES_ORDER, OperatingLovKind.PURCHASE_ORDER ->
            openOrderRows(model, picker)
        OperatingLovKind.PENDING_DELIVERIES -> pendingDeliveryRows(model, deliveryDirection)
        OperatingLovKind.RETURNABLE -> returnableRows(model, returnDirection)
        OperatingLovKind.PENDING_REQUESTS -> pendingRequestRows(model)
        OperatingLovKind.LINKED_SOURCE -> linkedSourceRows(model)
        OperatingLovKind.PAYMENT_METHOD -> OperatingLovSeeds.paymentMethods
        OperatingLovKind.PAYMENT_TERMS -> OperatingLovSeeds.paymentTerms
        OperatingLovKind.CARRIER -> carrierRows(masters) + OperatingLovSeeds.carriers
        OperatingLovKind.STOCK_REASON -> OperatingLovSeeds.stockReasons
        OperatingLovKind.RETURN_REASON -> OperatingLovSeeds.returnReasons
        OperatingLovKind.REASON -> OperatingLovSeeds.reasons
        OperatingLovKind.NOTE -> OperatingLovSeeds.notes
        OperatingLovKind.EXPENSE_TYPE, OperatingLovKind.EXPENSE_CATEGORY ->
            expenseTypeRows(masters) + OperatingLovSeeds.expenseTypes
        OperatingLovKind.EXPENSE_PAYEE -> expensePayeeRows(model)
        OperatingLovKind.AMOUNT_NOW, OperatingLovKind.DOCUMENT_AMOUNT ->
            OperatingLovSeeds.amountPresets(picker, openAmount, currencySymbol)
        OperatingLovKind.LINE_QTY -> OperatingLovSeeds.lineQtys
        OperatingLovKind.STOCK_QTY -> OperatingLovSeeds.stockQtyPresets(onHandQty)
        OperatingLovKind.PRICE -> OperatingLovSeeds.pricePresets(productMrp ?: productSell, productSell, productBuy, currencySymbol)
        OperatingLovKind.GST_RATE -> OperatingLovSeeds.gstRates
        OperatingLovKind.DECISION -> OperatingLovSeeds.decisions
        OperatingLovKind.BILL_KIND -> OperatingLovSeeds.billKinds
        OperatingLovKind.MOVEMENT_TYPE -> OperatingLovSeeds.movementTypes
        OperatingLovKind.NOTIFY -> OperatingLovSeeds.notifyPresets
        OperatingLovKind.DATE_VALUE -> OperatingLovSeeds.dateValues
        else -> masterBackedLovOptions(picker, masters, channels, local)
    }.distinctBy { it.name.trim().lowercase() }
}

fun masterBackedLovOptions(
    kind: String,
    masters: List<OperatingMasterDto>,
    channels: List<String>,
    local: List<OperatingLovOption>,
): List<OperatingLovOption> {
    val picker = kind.uppercase()
    val fromMasters = masters
        .filter { OperatingLovKindMatch.masterMatchesLovKind(picker, it.kind) }
        .map { master ->
            val unitLabel = if (picker == OperatingLovKind.PRODUCT || picker == OperatingLovKind.UOM) {
                OperatingSeedUoms.canonical(master.unit ?: if (picker == OperatingLovKind.UOM) master.name else null)
                    .ifBlank { null }
            } else {
                master.unit
            }
            val subtitle = when (picker) {
                OperatingLovKind.PRODUCT -> listOfNotNull(
                    unitLabel?.let { "Base unit: $it" },
                    master.code?.takeIf { it.isNotBlank() },
                    if (master.kind.equals("BATCH", true)) fefoFactLabel(master) else null,
                ).joinToString(" · ").ifBlank { null }
                OperatingLovKind.BUYER, OperatingLovKind.CUSTOMER, OperatingLovKind.SUPPLIER,
                OperatingLovKind.PAYEE, OperatingLovKind.STAFF,
                -> listOfNotNull(
                    master.kind.takeIf { it.isNotBlank() },
                    master.gstin?.takeIf { it.isNotBlank() }?.let { "GSTIN on file" },
                    master.code?.takeIf { it.isNotBlank() },
                ).joinToString(" · ").ifBlank { null }
                OperatingLovKind.LOCATION -> listOfNotNull(
                    master.code?.takeIf { it.isNotBlank() },
                    master.gstin?.takeIf { it.isNotBlank() }?.let { "GSTIN $it" },
                ).joinToString(" · ").ifBlank { "Stock location" }
                OperatingLovKind.CHANNEL -> master.code?.takeIf { it.isNotBlank() } ?: "Channel"
                else -> null
            }
            OperatingLovOption(
                id = master.id,
                name = master.name,
                kind = picker,
                unit = unitLabel,
                subtitle = subtitle,
                conversionToBase = master.conversionToBase,
                category = master.category ?: "All",
                sellPrice = master.sellPrice,
                purchasePrice = master.purchasePrice,
                mrp = master.mrp,
                hsn = master.hsn,
                gstRate = master.gstRate,
                salePriceIncludesGst = master.salePriceIncludesGst,
                purchasePriceIncludesGst = master.purchasePriceIncludesGst,
            )
        }
    val seeds = when (picker) {
        OperatingLovKind.UOM -> OperatingSeedUoms.all
        OperatingLovKind.CHANNEL -> channels.map {
            OperatingLovOption(id = "seed-channel-$it", name = it, kind = OperatingLovKind.CHANNEL, category = "All")
        }
        OperatingLovKind.LOCATION -> {
            // Prefer warehouse masters; seed from projection location via callers when empty.
            emptyList()
        }
        else -> emptyList()
    }
    return fromMasters + local.filter { it.kind.equals(picker, true) } + seeds
}

internal fun expensePayeeRows(model: OperatingProjectionDto): List<OperatingLovOption> {
    val spendIds = model.activity
        .filter { it.eventType.equals("SPEND", ignoreCase = true) }
        .map { it.id }
        .toSet()
    val names = mutableListOf<String>()
    for (row in model.activity) {
        if (!row.eventType.equals("SPEND", ignoreCase = true)) continue
        if (row.approvalStatus.equals("REJECTED", ignoreCase = true)) continue
        val name = row.counterpartyName?.trim().orEmpty()
        if (name.isNotEmpty()) names.add(name)
    }
    for (row in model.paymentReadiness) {
        if (row.id !in spendIds) continue
        val name = row.counterpartyName?.trim().orEmpty()
        if (name.isNotEmpty()) names.add(name)
    }
    return names.distinctBy { it.lowercase() }.map { name ->
        OperatingLovOption(
            id = "expense-payee-${name.lowercase()}",
            name = name,
            kind = OperatingLovKind.EXPENSE_PAYEE,
            subtitle = "From a past expense",
            category = "All",
        )
    }
}

private fun obligationRows(model: OperatingProjectionDto, receivable: Boolean): List<OperatingLovOption> =
    model.paymentReadiness.mapNotNull { row ->
        val wanted = if (receivable) row.relevance == "RECEIVABLE" else {
            row.relevance == "PAYABLE" || row.relevance == "REIMBURSEMENT"
        }
        if (!wanted) return@mapNotNull null
        val subtitle = listOfNotNull(
            row.counterpartyName?.takeIf { it.isNotBlank() },
            row.status.takeIf { it.isNotBlank() },
            row.dueAt?.take(10)?.takeIf { it.isNotBlank() }?.let { "due $it" },
        ).joinToString(" · ")
        OperatingLovOption(
            id = row.id,
            name = row.title,
            kind = if (receivable) OperatingLovKind.OPEN_INVOICES else OperatingLovKind.OPEN_PAYABLES,
            subtitle = subtitle.ifBlank { null },
            detailAmount = row.amount,
            category = "All",
        )
    }

private fun obligationLovOptionsForMode(mode: String, model: OperatingProjectionDto): List<OperatingLovOption> =
    model.paymentReadiness.mapNotNull { row ->
        val wanted = if (mode == "COLLECTION") {
            row.relevance == "RECEIVABLE"
        } else {
            row.relevance == "PAYABLE" || row.relevance == "REIMBURSEMENT"
        }
        if (!wanted) return@mapNotNull null
        val subtitle = listOfNotNull(
            row.counterpartyName?.takeIf { it.isNotBlank() },
            row.occurredAt?.take(10)?.takeIf { it.isNotBlank() },
            row.total?.takeIf { it.isNotBlank() }?.let { "Total $it" },
            "Open ${row.amount}",
            row.dueAt?.take(10)?.takeIf { it.isNotBlank() },
        ).joinToString(" · ")
        OperatingLovOption(
            id = row.id,
            name = row.title,
            kind = OperatingLovKind.OBLIGATION,
            subtitle = subtitle.ifBlank { null },
            detailAmount = row.amount,
            category = "All",
        )
    }

internal fun openOrderMatchesPicker(rowOrderSide: String?, pickerKind: String): Boolean =
    when (pickerKind.uppercase()) {
        OperatingLovKind.PURCHASE_ORDER -> rowOrderSide == "PURCHASE"
        else -> rowOrderSide != "PURCHASE"
    }

private fun openOrderRows(model: OperatingProjectionDto, side: String): List<OperatingLovOption> {
    return model.activity.mapNotNull { row ->
        if (row.eventType != "ORDER") return@mapNotNull null
        if (row.status == "COMPLETED" || row.status == "CANCELLED") return@mapNotNull null
        if (!openOrderMatchesPicker(row.orderSide, side)) return@mapNotNull null
        val subtitle = listOfNotNull(
            row.counterpartyName?.takeIf { it.isNotBlank() },
            row.status?.takeIf { it.isNotBlank() } ?: "Open",
            row.occurredAt.take(10).takeIf { it.isNotBlank() },
        ).joinToString(" · ")
        OperatingLovOption(
            id = row.id,
            name = row.title,
            kind = side,
            subtitle = subtitle.ifBlank { null },
            detailAmount = row.estimatedAmount ?: row.amount,
            category = "All",
        )
    }
}

private fun pendingDeliveryRows(model: OperatingProjectionDto, deliveryDirection: String = ""): List<OperatingLovOption> =
    model.activity.mapNotNull { row ->
        val type = row.eventType.uppercase()
        if (type !in setOf("SALE", "PURCHASE")) return@mapNotNull null
        val incoming = deliveryDirection.contains("Incoming", ignoreCase = true)
        val outgoing = deliveryDirection.contains("Outgoing", ignoreCase = true)
        if (incoming && type != "PURCHASE") return@mapNotNull null
        if (outgoing && type != "SALE") return@mapNotNull null
        if (row.status.equals("COMPLETED", true) || row.status.equals("CANCELLED", true)) return@mapNotNull null
        if (row.orderStatus.equals("CANCELLED", true)) return@mapNotNull null
        val isOutgoing = type == "SALE"
        val qty = row.quantity?.takeIf { it.isNotBlank() }
        val subtitle = listOfNotNull(
            if (isOutgoing) "Outgoing" else "Incoming",
            qty?.let { "$it pending" },
            row.counterpartyName?.takeIf { it.isNotBlank() },
        ).joinToString(" · ")
        OperatingLovOption(
            id = row.id,
            name = row.title,
            kind = OperatingLovKind.PENDING_DELIVERIES,
            subtitle = subtitle.ifBlank { null },
            detailAmount = qty,
            category = "All",
        )
    }

private fun returnableRows(
    model: OperatingProjectionDto,
    returnDirection: String = "",
): List<OperatingLovOption> {
    val directed = returnDirection.isNotBlank()
    val customerReturn = TradingReturnableSources.isCustomerReturn(returnDirection)
    return model.activity.mapNotNull { row ->
        if (directed) {
            if (!TradingReturnableSources.isEligible(row, customerReturn)) return@mapNotNull null
        } else {
            val type = row.eventType.uppercase()
            if (type !in setOf("SALE", "PURCHASE")) return@mapNotNull null
            if (row.status.equals("CANCELLED", true)) return@mapNotNull null
        }
        val type = row.eventType.uppercase()
        val subtitle = listOfNotNull(
            row.counterpartyName?.takeIf { it.isNotBlank() },
            row.quantity?.takeIf { it.isNotBlank() }?.let { "$it returnable" },
            type.lowercase().replaceFirstChar { it.uppercase() },
        ).joinToString(" · ")
        OperatingLovOption(
            id = row.id,
            name = row.title,
            kind = OperatingLovKind.RETURNABLE,
            subtitle = subtitle.ifBlank { null },
            detailAmount = row.estimatedAmount ?: row.amount,
            category = "All",
        )
    }
}

private fun pendingRequestRows(model: OperatingProjectionDto): List<OperatingLovOption> {
    val fromAttention = model.attention.filter { it.kind.equals("APPROVAL", true) }.map { item ->
        OperatingLovOption(
            id = item.id,
            name = item.title,
            kind = OperatingLovKind.PENDING_REQUESTS,
            subtitle = item.counterpartyName ?: "Pending approval",
            detailAmount = item.amount,
            category = "All",
        )
    }
    val fromActivity = model.activity.mapNotNull { row ->
        if (!row.approvalStatus.equals("PENDING", true) && row.eventType.uppercase() != "APPROVAL") {
            return@mapNotNull null
        }
        OperatingLovOption(
            id = row.id,
            name = row.title,
            kind = OperatingLovKind.PENDING_REQUESTS,
            subtitle = listOfNotNull(
                row.counterpartyName?.takeIf { it.isNotBlank() },
                row.note?.takeIf { it.isNotBlank() },
            ).joinToString(" · ").ifBlank { "Pending" },
            detailAmount = row.amount,
            category = "All",
        )
    }
    return (fromAttention + fromActivity).distinctBy { it.id }
}

private fun linkedSourceRows(model: OperatingProjectionDto): List<OperatingLovOption> {
    val allowed = setOf(
        "SALE", "PURCHASE", "ORDER", "CUSTOMER_ORDER", "SHIPMENT", "DELIVERY",
        "COLLECTION", "PAYMENT", "SPEND", "STOCK", "RETURN", "BUDGET",
    )
    return model.activity.mapNotNull { row ->
        val type = row.eventType.uppercase()
        if (type !in allowed) return@mapNotNull null
        val subtitle = listOfNotNull(
            type,
            row.counterpartyName?.takeIf { it.isNotBlank() },
            row.amount?.takeIf { it.isNotBlank() },
            row.occurredAt.take(10).takeIf { it.isNotBlank() },
        ).joinToString(" · ")
        OperatingLovOption(
            id = row.id,
            name = row.title.ifBlank { type },
            kind = OperatingLovKind.LINKED_SOURCE,
            subtitle = subtitle.ifBlank { null },
            category = "All",
        )
    }
}

private fun carrierRows(masters: List<OperatingMasterDto>): List<OperatingLovOption> =
    masters.filter {
        val k = it.kind.uppercase()
        k in setOf("CARRIER", "TRANSPORTER", "ROUTE", "VEHICLE")
    }.map {
        OperatingLovOption(
            id = it.id,
            name = it.name,
            kind = OperatingLovKind.CARRIER,
            subtitle = it.kind,
            category = "All",
        )
    }

private fun expenseTypeRows(masters: List<OperatingMasterDto>): List<OperatingLovOption> =
    masters.filter {
        val k = it.kind.uppercase()
        k in setOf("EXPENSE_CATEGORY", "EXPENSE_TYPE", "CATEGORY")
    }.map {
        OperatingLovOption(
            id = it.id,
            name = it.name,
            kind = OperatingLovKind.EXPENSE_TYPE,
            subtitle = it.category ?: it.kind,
            category = "All",
        )
    }

/** True when the LOV selection is a "type it yourself" sentinel. */
fun isCustomLovSentinel(option: OperatingLovOption): Boolean {
    val n = option.name.lowercase()
    return n.startsWith("custom") || n.contains("type it") || option.id.contains("-custom")
}

/**
 * MKT Client (CLIENT_CAMPAIGN) picker rows from the projection. Separate from
 * [buildOperatingLovOptions] so DST/TRD pickers keep their exact behaviour.
 */
fun buildMarketingClientLovOptions(kind: String, model: OperatingProjectionDto): List<OperatingLovOption> {
    val k = kind.uppercase()
    val masters = model.masters.orEmpty()
    /** Prefer server `openActivities` (whole Moment); fall back to pulse `activity` for older APIs. */
    val openActivitySource = model.openActivities.ifEmpty { model.activity }
    fun mastersOf(vararg kinds: String) = masters.filter { it.kind.uppercase() in kinds.toSet() }
    /** Align with server `activityClosed` — do not treat CLOSED as terminal for marketing pickers. */
    fun closed(status: String?) = status?.uppercase() in setOf("DONE", "COMPLETED", "CANCELLED")
    val rows: List<OperatingLovOption> = when (k) {
        OperatingLovKind.CLIENT -> {
            val fromMasters = mastersOf("CUSTOMER", "BUYER", "PARTY").map {
                OperatingLovOption(id = it.id, name = it.name, kind = k, subtitle = it.code)
            }
            val campaignClient = model.partyName?.takeIf { it.isNotBlank() }?.let {
                listOf(OperatingLovOption(id = "party:$it", name = it, kind = k, subtitle = "Campaign client"))
            }.orEmpty()
            campaignClient + fromMasters
        }
        OperatingLovKind.VENDOR -> mastersOf("VENDOR", "SUPPLIER").map {
            OperatingLovOption(id = it.id, name = it.name, kind = k, subtitle = it.code)
        }
        OperatingLovKind.SERVICE -> mastersOf("SERVICE").map {
            OperatingLovOption(
                id = it.id,
                name = it.name,
                kind = k,
                subtitle = listOfNotNull(it.hsn?.let { s -> "SAC $s" }, it.gstRate?.let { g -> "GST $g%" }).joinToString(" · ").ifBlank { null },
                detailAmount = it.sellPrice,
                sellPrice = it.sellPrice,
                hsn = it.hsn,
                gstRate = it.gstRate,
            )
        }
        OperatingLovKind.OPEN_ACTIVITIES -> openActivitySource.filter {
            it.eventType.equals("ACTIVITY", true) && !closed(it.status)
        }.map {
            val stage = it.lifecycleStage?.let { s -> MarketingTaxonomy.stageLabel(s) }
            val scope = it.activityScope?.let { s ->
                if (MarketingTaxonomy.scopeCode(s) == "CHANNEL") "Channel" else "Campaign"
            }
            val family = it.channelFamily?.let { f -> MarketingTaxonomy.familyLabel(f) }
            val action = it.activityType
                ?.replace('_', ' ')
                ?.lowercase()
                ?.split(' ')
                ?.joinToString(" ") { w -> w.replaceFirstChar { c -> c.titlecase() } }
            OperatingLovOption(
                id = it.id,
                name = it.title,
                kind = k,
                subtitle = listOfNotNull(
                    stage,
                    scope,
                    family,
                    it.channelName,
                    action,
                    it.status?.replace('_', ' ')?.lowercase(),
                ).joinToString(" · ").ifBlank { null },
            )
        }
        OperatingLovKind.TEAM_MEMBER -> (model.participants + mastersOf("STAFF").map { it.name })
            .filter { it.isNotBlank() }
            .map { OperatingLovOption(id = "person:$it", name = it, kind = k) }
        OperatingLovKind.APPROVAL_ITEM -> model.activity.filter {
            it.approvalStatus.equals("PENDING", true) || it.eventType.equals("APPROVAL", true)
        }.map {
            OperatingLovOption(
                id = it.id,
                name = it.title,
                kind = k,
                subtitle = listOfNotNull(it.counterpartyName, it.eventType.lowercase()).joinToString(" · "),
                detailAmount = it.amount,
            )
        }
        OperatingLovKind.POSTED_INVOICE -> model.activity.filter { it.eventType.equals("INVOICE", true) }.map {
            OperatingLovOption(
                id = it.id,
                name = it.title,
                kind = k,
                subtitle = listOfNotNull(it.counterpartyName, it.occurredAt.take(10)).joinToString(" · "),
                detailAmount = it.amount,
            )
        }
        OperatingLovKind.METRIC -> listOf(
            "LEADS" to "Leads", "REACH" to "Reach", "IMPRESSIONS" to "Impressions", "CLICKS" to "Clicks",
            "CTR" to "CTR", "ORDERS" to "Orders", "CONVERSION_RATE" to "Conversion rate", "CPL" to "CPL",
            "CPA" to "CPA", "CPC" to "CPC", "CPM" to "CPM", "ROAS" to "ROAS", "ATTRIBUTED_SALES" to "Attributed sales",
        ).map { (code, label) -> OperatingLovOption(id = code, name = label, kind = k) }
        OperatingLovKind.ATTRIBUTION_MODEL -> listOf("Last click", "First click", "Linear", "Data-driven")
            .map { OperatingLovOption(id = it, name = it, kind = k) }
        OperatingLovKind.MARKETING_SPEND_CATEGORY ->
            (listOf("Paid advertising", "Production", "Influencer", "Print", "Events", "Tools", "Other") +
                mastersOf("BUDGET_CATEGORY", "EXPENSE_CATEGORY").map { it.name })
                .map { OperatingLovOption(id = it, name = it, kind = k) }
        OperatingLovKind.CHANNEL -> (model.life?.channels.orEmpty() + mastersOf("CHANNEL").map { it.name })
            .filter { it.isNotBlank() }
            .map { OperatingLovOption(id = "channel:$it", name = it, kind = k) }
        OperatingLovKind.OPEN_PAYABLES, OperatingLovKind.OPEN_INVOICES ->
            buildOperatingLovOptions(k, model, model.life?.channels.orEmpty(), emptyList())
        else -> emptyList()
    }
    val documentRows = k in setOf(
        OperatingLovKind.OPEN_PAYABLES, OperatingLovKind.OPEN_INVOICES, OperatingLovKind.OPEN_ACTIVITIES,
        OperatingLovKind.APPROVAL_ITEM, OperatingLovKind.POSTED_INVOICE,
    )
    return if (documentRows) rows.distinctBy { it.id } else rows.distinctBy { it.name.trim().lowercase() }
}
