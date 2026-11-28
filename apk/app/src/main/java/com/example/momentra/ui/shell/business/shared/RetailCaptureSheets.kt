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
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.retail.RetailCapture
import com.example.momentra.ui.theme.PlusJakartaSans

/** Figma `5:80503` — park a POS draft, recall from real activity, Charge or Void. */
@Composable
internal fun RetailParkBillLayout(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
) {
    val parked = model.activity.filter { RetailCapture.isParkedActivity(it) }
    val action = when {
        form.choice.equals("Charge", true) -> "Charge"
        form.choice.equals("Void", true) -> "Void"
        else -> "Park"
    }
    ChoiceBlock("Action", listOf("Park", "Charge", "Void"), action) { form.choice = it }
    if (action == "Park") {
        ChoiceBlock(
            "Entry",
            listOf("Itemized", "Quick amount"),
            if (RetailCapture.isItemized(form.entryMode)) "Itemized" else "Quick amount",
        ) { form.entryMode = it }
        if (RetailCapture.isItemized(form.entryMode)) {
            Text(
                "Park the current cart. No revenue, stock, tender, or GST posts until Charge.",
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
            EditField("Item", form.itemName, "SKU or item") { form.itemName = it }
            FieldRow {
                EditField("Qty", form.quantity, "1", Modifier.weight(1f)) { form.quantity = it }
                EditField("Unit price", form.unitPrice, "0.00", Modifier.weight(1f)) { form.unitPrice = it }
            }
        } else {
            AmountBlock("Quick amount", currency, form.amount, "Parks the amount — never moves stock") { form.amount = it }
        }
        if (model.life?.channels.orEmpty().isNotEmpty()) {
            ChoiceBlock("Channel / counter", model.life!!.channels, form.channel) { form.channel = it }
        } else {
            EditField("Channel / counter", form.channel, "Optional") { form.channel = it }
        }
        EditField("Customer", form.party, "Optional until Charge") { form.party = it }
    } else {
        Text(
            if (parked.isEmpty()) "No parked bills in activity yet." else "Parked bills",
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        parked.take(12).forEach { row ->
            ParkedBillRow(form, row, selected = form.parentId == row.id)
        }
        if (action == "Charge" && form.parentId.isNotBlank()) {
            if (form.activityStatus !in setOf("RECEIVED", "PART_PAID", "PAY_LATER")) {
                form.activityStatus = "RECEIVED"
            }
            ChoiceBlock(
                "Payment state",
                listOf("Received", "Part paid", "Pay later"),
                when (form.activityStatus) {
                    "PART_PAID" -> "Part paid"
                    "PAY_LATER" -> "Pay later"
                    else -> "Received"
                },
            ) { picked ->
                form.activityStatus = when (picked) {
                    "Part paid" -> "PART_PAID"
                    "Pay later" -> "PAY_LATER"
                    else -> "RECEIVED"
                }
            }
            if (model.life?.channels.orEmpty().isNotEmpty()) {
                ChoiceBlock("Channel / counter", model.life!!.channels, form.channel) { form.channel = it }
            } else {
                EditField("Channel / counter", form.channel, "Required") { form.channel = it }
            }
            EditField("Customer", form.party, "Required when a balance remains") { form.party = it }
        }
        if (action == "Void") {
            Text(
                "Void discards the parked draft. Nothing posts to sales, stock, tender, or GST.",
                color = SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 12.sp,
            )
        }
    }
    if (action == "Park" && parked.isNotEmpty()) {
        Text("Already parked", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        parked.take(6).forEach { row ->
            ParkedBillRow(form, row, selected = false, selectable = false)
        }
    }
}

@Composable
private fun ParkedBillRow(
    form: CaptureForm,
    row: OperatingActivityDto,
    selected: Boolean,
    selectable: Boolean = true,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(if (selected) SheetHigh else Color.Transparent)
            .border(1.dp, if (selected) SheetAccent else SheetBorder, RoundedCornerShape(12.dp))
            .then(
                if (selectable) Modifier.clickable {
                    val recall = RetailCapture.recall(row)
                    form.parentId = recall.eventId
                    form.amount = recall.amount.orEmpty()
                    form.channel = recall.channelName.orEmpty()
                    form.party = recall.counterpartyName.orEmpty()
                    form.entryMode = recall.entryMode ?: form.entryMode
                    form.savedLines = recall.lines
                    form.purpose = row.title
                } else Modifier,
            )
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(row.title.ifBlank { "Parked bill" }, color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
        Text(
            listOfNotNull(
                row.channelName?.takeIf { it.isNotBlank() },
                row.counterpartyName?.takeIf { it.isNotBlank() },
                row.amount?.takeIf { it.isNotBlank() },
                row.badge?.takeIf { it.isNotBlank() } ?: "PARKED",
            ).joinToString(" · "),
            color = SheetMuted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
    }
}

/** Figma `5:80617` — TRANSFER at cost, amount always null, never revenue. */
@Composable
internal fun RetailTransferLayout(
    form: CaptureForm,
    model: OperatingProjectionDto,
) {
    LovField("Item", form.purpose, "product") { form.lovKind = "PRODUCT" }
    val locations = model.masters.orEmpty().filter {
        it.kind.equals("WAREHOUSE", true) || it.kind.equals("LOCATION", true) || it.kind.equals("ROUTE", true)
    }
    if (locations.isNotEmpty()) {
        Text("From", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        locations.take(8).forEach { loc ->
            val on = form.transferFromName == loc.name
            Text(
                loc.name,
                color = if (on) SheetInk else SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (on) SheetHigh else Color.Transparent)
                    .clickable {
                        form.transferFromName = loc.name
                        form.transferFromId = loc.id
                    }
                    .padding(8.dp),
            )
        }
        Text("To", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        locations.take(8).forEach { loc ->
            val on = form.transferToName == loc.name
            Text(
                loc.name,
                color = if (on) SheetInk else SheetMuted,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (on) SheetHigh else Color.Transparent)
                    .clickable {
                        form.transferToName = loc.name
                        form.transferToId = loc.id
                    }
                    .padding(8.dp),
            )
        }
    } else {
        EditField("From location", form.transferFromName, "Required") { form.transferFromName = it }
        EditField("To location", form.transferToName, "Required") { form.transferToName = it }
    }
    FieldRow {
        EditField("Quantity", form.quantity, "> 0", Modifier.weight(1f)) { form.quantity = it }
        EditField("Unit", form.unit, "pc", Modifier.weight(1f)) { form.unit = it }
    }
    Text(
        "A transfer moves stock between two places at cost. Amount is never posted as revenue. No GST within the same GSTIN.",
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
    SummaryCard(
        "After save",
        listOf(
            "Removes ${form.quantity.ifBlank { "the quantity" }} from ${form.transferFromName.ifBlank { "the source" }}.",
            "Adds the same quantity to ${form.transferToName.ifBlank { "the destination" }}.",
            "No sale, purchase, or money record is created.",
        ),
    )
}

/** Figma `5:80707` — reprint a posted (non-parked, non-voided) SALE invoice, same document number. */
@Composable
internal fun RetailReprintLayout(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
) {
    val repo = remember { BusinessSliceRepository() }
    var document by remember { mutableStateOf<OperatingDocumentDto?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    val momentId = OperatingChromeState.momentId
    val sources = model.activity.filter { RetailCapture.isPostedSaleForReprint(it) }
    form.reprintKind = RetailCapture.REPRINT_KIND
    Text(
        "Reprint loads the original invoice. The bill number does not change.",
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
    Text("Posted sales", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    if (sources.isEmpty()) {
        Text("No posted sale is available to reprint.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
    sources.take(12).forEach { row ->
        val on = form.reprintSourceId == row.id
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(if (on) SheetHigh else Color.Transparent)
                .border(1.dp, if (on) SheetAccent else SheetBorder, RoundedCornerShape(12.dp))
                .clickable {
                    form.reprintSourceId = row.id
                    form.purpose = row.title
                    form.amount = row.amount.orEmpty()
                    document = null
                    error = null
                }
                .padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(row.title.ifBlank { "Sale" }, color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                Text(
                    listOfNotNull(row.channelName, row.amount, row.occurredAt.take(10).ifBlank { null }).joinToString(" · "),
                    color = SheetMuted,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                )
            }
        }
    }
    val sourceId = form.reprintSourceId
    LaunchedEffect(sourceId, momentId) {
        if (sourceId.isBlank() || momentId.isNullOrBlank()) {
            document = null
            return@LaunchedEffect
        }
        repo.getOperatingDocument(momentId, sourceId, RetailCapture.REPRINT_KIND).fold(
            onSuccess = {
                document = it
                error = null
            },
            onFailure = {
                document = null
                error = it.message
            },
        )
    }
    error?.let { Text(it, color = Color(0xFFF87171), fontFamily = PlusJakartaSans, fontSize = 12.sp) }
    document?.let { doc ->
        SummaryCard(
            "Invoice ${doc.documentNumber.ifBlank { "—" }}",
            listOf(
                "Document number ${doc.documentNumber.ifBlank { "—" }}",
                if (doc.reprint) "Reprint = true · same bill number" else "Original issue",
                listOfNotNull(doc.grandTotal ?: doc.totals?.grandTotal, currency).joinToString(" · "),
            ),
        )
    }
}
