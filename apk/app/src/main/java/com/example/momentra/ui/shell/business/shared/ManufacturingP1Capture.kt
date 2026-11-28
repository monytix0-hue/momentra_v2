package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingConsumptionLineBody
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture
import com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1
import com.example.momentra.ui.theme.ManufacturingAmber
import com.example.momentra.ui.theme.PlusJakartaSans

/*
 * Manufacturing P1 capture blocks (quote lifecycle, work orders, order cancel, BOM pre-fill,
 * shortages, batch / location, advance application). Colours come from the Amber-on-Zinc
 * moment palette (`ManufacturingAmber`), never hardcoded hex.
 */

private val MfgInk get() = ManufacturingAmber.textPrimary
private val MfgBody get() = ManufacturingAmber.textBody
private val MfgNegative get() = ManufacturingAmber.negative
private val MfgWarning get() = ManufacturingAmber.warning
private val MfgAccent get() = ManufacturingAmber.accent
private val MfgInset get() = ManufacturingAmber.inset
private val MfgBorder get() = ManufacturingAmber.chipBorder

@Composable
internal fun MfgFieldError(form: CaptureForm, key: String) {
    val message = form.fieldErrors[key] ?: return
    Text(message, color = MfgNegative, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Medium, fontSize = 12.sp)
}

@Composable
internal fun MfgNote(text: String, warning: Boolean = false) {
    Text(text, color = if (warning) MfgWarning else MfgBody, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

/** Small status pill (EXPIRED / SUPERSEDED / job status). */
@Composable
internal fun MfgBadge(label: String, alert: Boolean = false) {
    Text(
        label,
        color = if (alert) MfgNegative else MfgAccent,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 10.sp,
        modifier = Modifier
            .clip(RoundedCornerShape(8.dp))
            .border(1.dp, if (alert) MfgNegative else MfgBorder, RoundedCornerShape(8.dp))
            .padding(horizontal = 6.dp, vertical = 2.dp),
    )
}

/**
 * Open / eligible parent picker with a search box once the list is long. Callers pass the
 * already-filtered open rows (cancelled, completed and superseded records never appear).
 */
@Composable
internal fun MfgParentPicker(
    form: CaptureForm,
    label: String,
    rows: List<OperatingActivityDto>,
    emptyText: String,
    errorKey: String = ManufacturingCapture.FIELD_PARENT,
    badge: (OperatingActivityDto) -> String? = { null },
    onPick: (OperatingActivityDto) -> Unit = { form.parentId = it.id },
) {
    MfgNote(label)
    if (rows.isEmpty()) {
        MfgNote(emptyText)
    } else {
        if (ManufacturingP1.showSearch(rows)) {
            EditField("Search", form.mfg.parentSearch, "Title, buyer, status") { form.mfg.parentSearch = it }
        }
        val shown = ManufacturingP1.search(rows, form.mfg.parentSearch).take(12)
        if (shown.isEmpty()) MfgNote("No open record matches “${form.mfg.parentSearch.trim()}”.")
        shown.forEach { row ->
            val on = form.parentId == row.id
            Row(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (on) MfgInset else Color.Transparent)
                    .border(1.dp, if (on) MfgAccent else MfgBorder, RoundedCornerShape(10.dp))
                    .clickable { onPick(row) }
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Column(Modifier.weight(1f)) {
                    Text(row.title.ifBlank { row.eventType }, color = MfgInk, fontFamily = PlusJakartaSans, fontSize = 13.sp)
                    val sub = listOfNotNull(row.counterpartyName?.takeIf { it.isNotBlank() }, row.quantity?.let { q -> listOfNotNull(q, row.unit).joinToString(" ") })
                    if (sub.isNotEmpty()) Text(sub.joinToString(" · "), color = MfgBody, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                }
                badge(row)?.let { MfgBadge(it, alert = it == ManufacturingP1.EXPIRED || it == ManufacturingP1.SUPERSEDED) }
            }
        }
    }
    MfgFieldError(form, errorKey)
}

/** Chip row over masters (location / batch / product). Tapping the selected chip clears it. */
@OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
@Composable
internal fun MfgMasterChips(label: String, options: List<Pair<String, String>>, selectedId: String?, onSelect: (String?) -> Unit) {
    if (options.isEmpty()) return
    MfgNote(label)
    androidx.compose.foundation.layout.FlowRow(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        options.take(16).forEach { (name, id) ->
            val on = selectedId == id
            Text(
                name,
                color = if (on) ManufacturingAmber.onAccent else MfgInk,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (on) MfgAccent else MfgInset)
                    .border(1.dp, if (on) MfgAccent else MfgBorder, RoundedCornerShape(10.dp))
                    .clickable { onSelect(if (on) null else id) }
                    .padding(horizontal = 10.dp, vertical = 6.dp),
            )
        }
    }
}

private val LOCATION_KINDS = setOf("WAREHOUSE", "LOCATION", "STORE", "LINE", "STATION", "FLOOR", "BIN")

/** Optional batch number / batch master / location on production, sale and delivery. */
@Composable
internal fun MfgBatchLocationFields(form: CaptureForm, model: OperatingProjectionDto, batch: Boolean = true) {
    val masters = model.masters.orEmpty()
    if (batch) {
        EditField("Batch number (optional)", form.mfg.batchNumber, "e.g. B-2611") { form.mfg.batchNumber = it }
        MfgMasterChips(
            "Batch master (optional)",
            masters.filter { it.kind.equals("BATCH", true) }.map { it.name to it.id },
            form.mfg.batchMasterId,
        ) { form.mfg.batchMasterId = it }
    }
    MfgMasterChips(
        "Location / warehouse (optional)",
        masters.filter { it.kind.uppercase() in LOCATION_KINDS }.map { it.name to it.id },
        form.mfg.locationMasterId,
    ) { form.mfg.locationMasterId = it }
}

/** Valid-until date for a quote (YYYY-MM-DD). */
@Composable
internal fun MfgQuoteValidUntil(form: CaptureForm) {
    val typed = form.mfg.quoteValidUntil
    val bad = typed.isNotBlank() && ManufacturingP1.validDate(typed) == null
    EditField("Valid until (optional)", typed, "YYYY-MM-DD", error = bad) { form.mfg.quoteValidUntil = it }
    if (bad) MfgNote("Use a date like 2026-12-31.", warning = true)
    MfgFieldError(form, ManufacturingP1.FIELD_QUOTE_VALID_UNTIL)
}

/** Production (Quick output / Detailed batch) with typed fields, BOM pre-fill and shortages. */
@Composable
internal fun MfgProductionCapture(form: CaptureForm, model: OperatingProjectionDto, currency: String) {
    val jobOutput = ManufacturingCapture.isMto(model.subtype)
    val parents = ManufacturingP1.openProductionParents(model.activity, model.subtype)
    val selectedParent = model.activity.firstOrNull { it.id == form.parentId }
    MfgParentPicker(
        form,
        if (jobOutput) "Confirmed customer order / job (required)" else "Work order / run (optional)",
        parents,
        if (jobOutput) "Confirm a customer order before recording production." else "No open work order is listed. You can still record a standalone run.",
        badge = { row -> row.jobStatus?.let { ManufacturingP1.statusLabel(it) } },
    )
    if (ManufacturingCapture.isOnHold(selectedParent)) {
        Text(
            if (jobOutput) "Job is on hold — no production or cost posting while held"
            else "Work order is on hold — no production or cost posting while held",
            color = MfgNegative,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        MfgFieldError(form, ManufacturingCapture.FIELD_HOLD_STATUS)
    }
    ChoiceBlock(if (jobOutput) "Job output" else "Standard output", listOf("Quick output", "Detailed batch"), form.entryMode) { form.entryMode = it }
    AmountBlock("Output quantity", currency, form.amount, "Recorded output. This is not accepted stock.") { form.amount = it }
    FieldRow {
        EditField("Unit", form.mfg.outputUnit, "Required", Modifier.weight(1f)) { form.mfg.outputUnit = it }
        ReadField("Date", form.dateText, Modifier.weight(1f)) { form.dateOpen = true }
    }
    val detailed = form.entryMode == "Detailed batch"
    EditField(if (detailed) "Finished product" else "Output context", form.purpose, "Required for a detailed batch") { form.purpose = it }
    val products = ManufacturingP1.productMasters(model.masters.orEmpty())
    MfgMasterChips("Product master (optional)", products.map { it.name to it.id }, form.mfg.productMasterId) { id ->
        form.mfg.productMasterId = id
        products.firstOrNull { it.id == id }?.let { p ->
            if (form.purpose.isBlank()) form.purpose = p.name
            if (form.mfg.outputUnit.isBlank()) p.unit?.let { u -> form.mfg.outputUnit = u }
        }
    }
    if (detailed) {
        EditField("Accepted quantity", form.quantity, "Required to add finished stock") { form.quantity = it }
        FieldRow {
            EditField("Rejected quantity", form.mfg.rejectedQuantity, "Optional", Modifier.weight(1f)) { form.mfg.rejectedQuantity = it }
            EditField("Scrap quantity", form.mfg.scrapQuantity, "Not finished stock", Modifier.weight(1f)) { form.mfg.scrapQuantity = it }
        }
        val bom = ManufacturingP1.bomForProduct(model.masters.orEmpty(), form.mfg.productMasterId, form.purpose)
        val preview = selectedParent?.bomLines.orEmpty()
        if (bom.isNotEmpty()) {
            MfgNote("BOM / recipe: " + bom.joinToString(", ") { "${it.materialName.ifBlank { "Material" }} ${it.qtyPerUnit}${it.unit?.let { u -> " $u" } ?: ""}/unit" })
            TextButton(onClick = {
                val lines = ManufacturingP1.prefillConsumption(bom, form.amount)
                if (lines.isNotEmpty()) form.consumptionLines = lines
            }) {
                Text("Pre-fill consumption from BOM × output", color = MfgAccent, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
        } else if (preview.isNotEmpty()) {
            MfgNote(ManufacturingCapture.BOM_PREVIEW_NOTE)
            preview.forEach { line -> MfgNote(listOfNotNull(line.itemName, line.quantity, line.unit).joinToString(" · ")) }
        }
        MfgNote("Consumption (explicit — posts usage)")
        form.consumptionLines.forEachIndexed { index, line ->
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    listOfNotNull(line.itemName, line.quantity, line.unit).joinToString(" · "),
                    color = MfgInk,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                    modifier = Modifier.weight(1f),
                )
                TextButton(onClick = { form.consumptionLines = form.consumptionLines.filterIndexed { i, _ -> i != index } }) {
                    Text("Remove", color = MfgBody, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
            }
        }
        val materials = ManufacturingP1.materialMasters(model.masters.orEmpty())
        MfgMasterChips("Material / consumable", materials.map { it.name to it.id }, null) { id ->
            materials.firstOrNull { it.id == id }?.let { m ->
                form.consumptionItem = m.name
                if (form.consumptionUnit.isBlank()) m.unit?.let { form.consumptionUnit = it }
            }
        }
        FieldRow {
            EditField("Consume item", form.consumptionItem, "Name", Modifier.weight(1f)) { form.consumptionItem = it }
            EditField("Qty", form.consumptionQty, "0", Modifier.weight(1f)) { form.consumptionQty = it }
            EditField("Unit", form.consumptionUnit, "pcs", Modifier.weight(1f)) { form.consumptionUnit = it }
        }
        TextButton(onClick = {
            val name = form.consumptionItem.trim()
            if (name.isNotBlank()) {
                val master = materials.firstOrNull { it.name.equals(name, true) }
                form.consumptionLines = form.consumptionLines + OperatingConsumptionLineBody(
                    itemName = name,
                    quantity = form.consumptionQty.trim().ifBlank { null },
                    unit = form.consumptionUnit.trim().ifBlank { null },
                    masterId = master?.id,
                )
                form.consumptionItem = ""
                form.consumptionQty = ""
                form.consumptionUnit = ""
            }
        }) { Text("Add consumption line", color = MfgInk, fontFamily = PlusJakartaSans) }
        val warnings = ManufacturingP1.shortageWarnings(model.manufacturing, form.consumptionLines, form.parentId)
        if (warnings.isNotEmpty()) {
            Text("Shortage before saving", color = MfgWarning, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
            warnings.forEach { MfgNote(it, warning = true) }
        }
        ChoiceBlock("Status", listOf("Planned", "In progress", "Completed", "On hold", "Blocked", "Cancelled"), form.choice) { form.choice = it }
        MfgFieldError(form, ManufacturingP1.FIELD_PRODUCTION_STATUS)
    }
    MfgBatchLocationFields(form, model)
    MfgNote(
        if (jobOutput) "Job output does not create a finished SKU. Finished stock comes only from the accepted quantity."
        else "Standard output does not create a finished SKU. Finished stock comes only from the accepted quantity.",
    )
}

/** Standard work-order quick add (UPDATE, PLANNED) — optional parent customer order. */
@Composable
internal fun MfgWorkOrderCapture(form: CaptureForm, model: OperatingProjectionDto) {
    EditField("Work order", form.purpose, "e.g. WO-114 · Steel brackets") { form.purpose = it }
    val products = ManufacturingP1.productMasters(model.masters.orEmpty())
    MfgMasterChips("Product master (optional)", products.map { it.name to it.id }, form.mfg.productMasterId) { id ->
        form.mfg.productMasterId = id
        products.firstOrNull { it.id == id }?.let { p -> if (form.unit.isBlank()) p.unit?.let { form.unit = it } }
    }
    FieldRow {
        EditField("Planned quantity", form.quantity, "Optional", Modifier.weight(1f)) { form.quantity = it }
        EditField("Unit", form.unit, "pcs", Modifier.weight(1f)) { form.unit = it }
    }
    MfgParentPicker(
        form,
        "Customer order (optional)",
        ManufacturingP1.openOrders(model.activity),
        "No open customer order — the work order stands alone.",
    )
    MfgBatchLocationFields(form, model, batch = false)
    MfgNote("Opens a PLANNED work order. It posts no output, stock or cost until production is recorded.")
}

/** Cancel an open customer order (409 ORDER_HAS_DEPENDENTS surfaces under the picker). */
@Composable
internal fun MfgOrderCancelCapture(form: CaptureForm, model: OperatingProjectionDto) {
    MfgParentPicker(
        form,
        "Open customer order",
        ManufacturingP1.openOrders(model.activity),
        "No open customer order to cancel.",
        errorKey = ManufacturingP1.FIELD_ORDER_STATUS,
        badge = { row -> row.orderStatus },
    ) { row ->
        form.parentId = row.id
        form.party = row.counterpartyName.orEmpty().ifBlank { row.title }
    }
    NoteField("Reason (optional)", form.note, "Why the order is cancelled") { form.note = it }
    MfgNote(ManufacturingP1.ORDER_CANCEL_HINT, warning = true)
}

/** Collection: optional "Apply advance" — parent = advance, allocations = the invoice it settles. */
@Composable
internal fun MfgAdvanceCapture(form: CaptureForm, model: OperatingProjectionDto, currency: String) {
    val advances = ManufacturingP1.advanceSources(model.activity)
    if (advances.isEmpty() && !form.mfg.applyAdvance) return
    ChoiceBlock("Collection type", listOf("New receipt", "Apply advance"), if (form.mfg.applyAdvance) "Apply advance" else "New receipt") {
        form.mfg.applyAdvance = it == "Apply advance"
    }
    if (!form.mfg.applyAdvance) return
    MfgNote("Advance to apply")
    advances.forEach { row ->
        val on = form.mfg.advanceId == row.id
        val left = ManufacturingP1.unappliedAdvance(row, model.activity)
        TextButton(onClick = {
            form.mfg.advanceId = row.id
            row.counterpartyName?.takeIf { it.isNotBlank() }?.let { form.party = it }
        }) {
            Text(
                (if (on) "Selected " else "") + listOfNotNull(
                    row.title.ifBlank { "Advance" },
                    row.counterpartyName,
                    left?.let { "unapplied ${ManufacturingP1.money(it.toPlainString(), currency)}" },
                ).joinToString(" · "),
                color = if (on) MfgAccent else MfgInk,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        }
    }
    val invoices = ManufacturingP1.openInvoices(model.activity)
    MfgNote("Invoice it settles")
    if (invoices.isEmpty()) MfgNote("No open invoice to allocate against.")
    invoices.take(12).forEach { row ->
        val on = form.mfg.allocationSaleId == row.id
        TextButton(onClick = { form.mfg.allocationSaleId = row.id }) {
            Text(
                (if (on) "Selected " else "") + listOfNotNull(row.title, row.counterpartyName, row.amount?.let { ManufacturingP1.money(it, currency) }).joinToString(" · "),
                color = if (on) MfgAccent else MfgInk,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        }
    }
    EditField("Allocate to invoice", form.mfg.allocationAmount, "Defaults to the amount applied") { form.mfg.allocationAmount = it }
    MfgFieldError(form, ManufacturingP1.FIELD_ALLOCATIONS)
    MfgNote("Applying an advance moves no new cash — it settles the invoice from money already received.")
}
