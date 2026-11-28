package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.service.ConsumerCapture
import com.example.momentra.ui.shell.business.service.ConsumerP1
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.ServicesTeal

/** Figma SVC mode chips — selected = teal fill + lime border + dark ink. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ServiceModeChips(
    options: List<String>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    if (options.isEmpty()) return
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        options.forEach { option ->
            val on = option == selected
            Text(
                option,
                color = if (on) ServicesTeal.inkOnTeal else ServicesTeal.textBody,
                fontFamily = PlusJakartaSans,
                fontWeight = if (on) FontWeight.Bold else FontWeight.Medium,
                fontSize = 12.sp,
                maxLines = 1,
                modifier = Modifier
                    .clip(ServicesTeal.rPill)
                    .then(
                        if (on) {
                            Modifier.shadow(
                                8.dp,
                                ServicesTeal.rPill,
                                clip = false,
                                ambientColor = ServicesTeal.teal.copy(alpha = 0.4f),
                                spotColor = ServicesTeal.teal.copy(alpha = 0.4f),
                            )
                        } else {
                            Modifier
                        },
                    )
                    .background(if (on) ServicesTeal.teal else ServicesTeal.chip)
                    .border(
                        1.dp,
                        if (on) ServicesTeal.lime else ServicesTeal.chipBorder,
                        ServicesTeal.rPill,
                    )
                    .clickable { onSelect(option) }
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            )
        }
    }
}

/** SVC Why note — lime “Why” + cream body on teal plate. */
@Composable
internal fun ServiceWhyPanel(body: String) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(ServicesTeal.teal.copy(alpha = 0.12f))
            .border(1.dp, ServicesTeal.teal.copy(alpha = 0.4f), RoundedCornerShape(10.dp))
            .padding(10.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.Top,
    ) {
        Text(
            "Why",
            color = ServicesTeal.lime,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 11.sp,
            maxLines = 1,
        )
        Text(
            body,
            color = ServicesTeal.whyBody,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Normal,
            fontSize = 11.sp,
            modifier = Modifier.weight(1f),
        )
    }
}

@Composable
internal fun ServiceMoreDetails(open: Boolean, onToggle: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .border(1.dp, ServicesTeal.teal.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
            .clickable(onClick = onToggle)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            "More details",
            color = ServicesTeal.lime,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp,
        )
        Text(
            ServiceCaptureCopy.MORE_DETAILS_HINT,
            color = ServicesTeal.textBody,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
            modifier = Modifier.weight(1f),
            maxLines = 1,
        )
        Text(
            if (open) "⌃" else "⌄",
            color = ServicesTeal.lime,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 14.sp,
        )
    }
}

// ---------------------------------------------------------------------------------
// SVC-QA-01 · Finalize Charge
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceFinalizeChargeCapture(
    form: CaptureForm,
    @Suppress("UNUSED_PARAMETER") model: OperatingProjectionDto,
    currency: String,
    onDismiss: () -> Unit,
) {
    val chips = ServiceCaptureCopy.modeChips("SERVICE")
    val chip = when {
        form.entryMode.equals("Reprint", true) -> "Reprint"
        form.entryMode.contains("Walk", ignoreCase = true) -> "Walk-in charge"
        else -> "From booking"
    }
    ServiceModeChips(chips, chip) { picked ->
        when (picked) {
            "Reprint" -> {
                form.entryMode = "Reprint"
                OperatingChromeState.quickAddHint = "reprint"
                onDismiss()
            }
            "Walk-in charge" -> form.entryMode = "Walk-in charge"
            else -> form.entryMode = "From booking"
        }
    }
    val amountChip = if (ConsumerCapture.isItemized(form.entryMode)) "Itemized" else "Quick amount"
    ServiceModeChips(listOf("Quick amount", "Itemized"), amountChip) { picked ->
        form.entryMode = buildString {
            val walk = if (ConsumerCapture.isWalkIn(form.entryMode)) "Walk-in charge" else "From booking"
            append(walk)
            if (picked == "Itemized") append(" · Itemized")
        }
    }
    if (chip == "From booking") {
        // Cancelled, no-show, voided and held rows can never be charged.
        val bookings = model.activity.filter { ConsumerCapture.isChargeableBooking(it) }
        if (bookings.isNotEmpty()) {
            val selected = bookings.firstOrNull { it.id == form.parentId }?.title ?: "Select booking"
            ChoiceBlock("Booking", bookings.map { it.title.ifBlank { it.id } }, selected) { title ->
                val row = bookings.firstOrNull { it.title == title || it.id == title }
                form.parentId = row?.id.orEmpty()
                // Only apply an advance when a deposit actually sits on the booking.
                form.advanceApplied = ConsumerCapture.hasDeposit(model.activity, row?.id)
                if (form.party.isBlank()) form.party = row?.counterpartyName.orEmpty()
            }
        }
    }
    if (ConsumerCapture.isItemized(form.entryMode)) {
        EditField("Service line", form.itemName, "Add at least one item") { form.itemName = it }
    } else {
        AmountBlock(
            ServiceCaptureCopy.amountLabel("SERVICE"),
            currency,
            form.amount,
            form.itemName.ifBlank { form.purpose }.ifBlank { ServiceCaptureCopy.amountHint("SERVICE") },
        ) { form.amount = it }
    }
    EditField(
        "Client",
        form.party,
        if (ConsumerCapture.isWalkIn(form.entryMode)) "Optional when received in full" else "Named client when a balance remains",
    ) { form.party = it }
    LovField(
        "Service",
        form.itemName.ifBlank { form.purpose },
        "Pick from Services",
    ) { OperatingChromeState.servicesBrowserOpen = "SERVICE" }
    ChoiceBlock(
        "Payment state",
        listOf("Collect now", "Part collect", "Pay later"),
        form.choice.ifBlank { "Collect now" },
    ) { form.choice = it }
    if (form.choice.contains("Part", ignoreCase = true)) {
        EditField("Received now", form.receivedAmount, "Amount received now") { form.receivedAmount = it }
    }
    ConsumerChargeP1(form, model, currency)
    val sac = consumerServiceMaster(form, model)?.let { ConsumerP1.sacForService(model.masters, it.id, it.name) }
        ?: form.detail.takeIf { it.isNotBlank() && it.all(Char::isDigit) }
    val gstLine = if (sac != null) {
        "18% · SAC $sac · CGST 9% + SGST 9%"
    } else {
        "18% · SAC from offering · CGST 9% + SGST 9%"
    }
    ReadField("GST", gstLine)
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ReadField("Charged on", form.dateText) { form.dateOpen = true }
    ServiceWhyPanel(ServiceCaptureCopy.why("SERVICE"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-02 · Record Purchase
// ---------------------------------------------------------------------------------

@Composable
internal fun ServicePurchaseCapture(
    form: CaptureForm,
    @Suppress("UNUSED_PARAMETER") model: OperatingProjectionDto,
    currency: String,
) {
    val chips = ServiceCaptureCopy.modeChips("PURCHASE")
    val chip = if (form.entryMode.contains("Equip", ignoreCase = true)) "Equipment" else "Consumables"
    ServiceModeChips(chips, chip) { form.entryMode = it }
    AmountBlock(
        ServiceCaptureCopy.amountLabel("PURCHASE"),
        currency,
        form.amount,
        form.party.ifBlank { ServiceCaptureCopy.amountHint("PURCHASE") },
    ) { form.amount = it }
    EditField("Supplier", form.party, "Required") { form.party = it }
    ChoiceBlock(
        "Receive now",
        listOf("Full", "Partial", "Later"),
        form.receiptState.ifBlank { "Full" },
    ) { form.receiptState = it }
    ChoiceBlock(
        "Payment state",
        listOf("Paid now", "Part paid", "Pay later"),
        form.choice.ifBlank { "Pay later" },
    ) { form.choice = it }
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ReadField("Expected on", form.dateText) { form.dateOpen = true }
    ServiceWhyPanel(ServiceCaptureCopy.why("PURCHASE"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-03 · Record Collection
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceCollectionCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
) {
    AmountBlock(
        ServiceCaptureCopy.amountLabel("COLLECTION"),
        currency,
        form.amount,
        form.purpose.ifBlank { ServiceCaptureCopy.amountHint("COLLECTION") },
    ) { form.amount = it }
    EditField("Client", form.party, "Named client") { form.party = it }
    val open = model.paymentReadiness.firstOrNull { it.id == form.parentId }
    val depositBookings = model.activity.filter { ConsumerCapture.canTakeDeposit(it) && it.eventType.equals("APPOINTMENT", true) }
    val sourceLabel = open?.title?.ifBlank { null }
        ?: depositBookings.firstOrNull { it.id == form.parentId }?.title
        ?: form.purpose.ifBlank { "Open charge or booking deposit" }
    LovField(
        "Source",
        sourceLabel,
        "Posted invoice or unearned deposit on a booking",
    ) { form.lovKind = "OBLIGATION" }
    if (depositBookings.isNotEmpty()) {
        ChoiceBlock(
            "Or booking deposit",
            depositBookings.map { it.title.ifBlank { it.counterpartyName ?: it.id } },
            depositBookings.firstOrNull { it.id == form.parentId }?.title ?: "Select booking",
        ) { title ->
            val row = depositBookings.firstOrNull { it.title == title || it.counterpartyName == title || it.id == title }
            form.parentId = row?.id.orEmpty()
            if (form.party.isBlank()) form.party = row?.counterpartyName.orEmpty()
        }
    }
    ChoiceBlock(
        "Method",
        listOf("UPI", "Cash", "Card", "Bank transfer"),
        form.detail.ifBlank { "UPI" },
    ) { form.detail = it }
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ReadField("Received on", form.dateText) { form.dateOpen = true }
    ServiceWhyPanel(ServiceCaptureCopy.why("COLLECTION"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-04 · Record Payment
// ---------------------------------------------------------------------------------

@Composable
internal fun ServicePaymentCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
) {
    AmountBlock(
        ServiceCaptureCopy.amountLabel("PAYMENT"),
        currency,
        form.amount,
        form.party.ifBlank { ServiceCaptureCopy.amountHint("PAYMENT") },
    ) { form.amount = it }
    EditField("Payee", form.party, "Supplier / payee") { form.party = it }
    val open = model.paymentReadiness.firstOrNull { it.id == form.parentId }
    LovField(
        "Source",
        open?.title?.ifBlank { null } ?: form.purpose.ifBlank { "Supplier invoice" },
        if (model.paymentReadiness.none { it.relevance == "PAYABLE" }) "Nothing is open" else "Supplier invoice",
    ) { form.lovKind = "OBLIGATION" }
    ChoiceBlock(
        "Method",
        listOf("Bank transfer", "UPI", "Cash", "Card"),
        form.detail.ifBlank { "Bank transfer" },
    ) { form.detail = it }
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ReadField("Paid on", form.dateText) { form.dateOpen = true }
    ServiceWhyPanel(ServiceCaptureCopy.why("PAYMENT"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-05 · Record Expense
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceExpenseCapture(
    form: CaptureForm,
    currency: String,
) {
    AmountBlock(
        ServiceCaptureCopy.amountLabel("SPEND"),
        currency,
        form.amount,
        form.purpose.ifBlank { ServiceCaptureCopy.amountHint("SPEND") },
    ) { form.amount = it }
    EditField("Type", form.purpose, "Studio › category") { form.purpose = it }
    EditField("Payee", form.party, "Optional") { form.party = it }
    ChoiceBlock(
        "Payment state",
        listOf("Paid now", "Part paid", "Pay later"),
        form.choice.ifBlank { "Paid now" },
    ) { form.choice = it }
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ReadField("Period", monthPickerLabel(form.eventDate)) { form.monthOpen = true }
    ServiceWhyPanel(ServiceCaptureCopy.why("SPEND"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-06 · Stock Update
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceStockCapture(
    form: CaptureForm,
) {
    val chips = ServiceCaptureCopy.modeChips("STOCK")
    val chip = when {
        form.stockAction.startsWith("Add", true) -> "Add"
        form.stockAction.startsWith("Reduce", true) -> "Reduce"
        else -> "Set current"
    }
    ServiceModeChips(chips, chip) {
        form.stockAction = when (it) {
            "Add" -> "Add"
            "Reduce" -> "Reduce"
            else -> "Set current stock"
        }
    }
    EditField("Supply", form.purpose, "Consumable / SKU") { form.purpose = it }
    EditField("Location", form.channel, "Room / store") { form.channel = it }
    EditField("Quantity", form.quantity, "Required") { form.quantity = it }
    ChoiceBlock(
        "Reason",
        listOf("Usage / count", "Stocktake", "Damage", "Waste", "Correction"),
        form.stockReason.ifBlank { "Usage / count" },
    ) { form.stockReason = it }
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ServiceWhyPanel(ServiceCaptureCopy.why("STOCK"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-07 · Booking
// ---------------------------------------------------------------------------------

/**
 * Date, start time and length for a booking, hold or reschedule. The sheet posts
 * `occurredAt` = date + start (full ISO, never null) and `contract.endsAt` = start + length.
 */
@Composable
internal fun ServiceSlotFields(form: CaptureForm, dateLabel: String = "Date") {
    val context = LocalContext.current
    ReadField(dateLabel, form.dateText) { form.dateOpen = true }
    ReadField("Start time", ConsumerCapture.timeLabel(form.slotTime)) {
        android.app.TimePickerDialog(
            context,
            { _, hour, minute -> form.slotTime = java.time.LocalTime.of(hour, minute) },
            form.slotTime.hour,
            form.slotTime.minute,
            true,
        ).show()
    }
    ChoiceBlock(
        "Length",
        ConsumerCapture.DURATION_CHOICES.map { ConsumerCapture.durationLabel(it) },
        ConsumerCapture.durationLabel(form.slotMinutes),
        error = form.fieldErrors.containsKey(ConsumerCapture.FIELD_ENDS_AT),
    ) { label -> ConsumerCapture.durationFromLabel(label)?.let { form.slotMinutes = it } }
    val end = ConsumerCapture.parseInstant(form.slotEndIso)
        ?.atZoneSameInstant(java.time.ZoneId.systemDefault())
        ?.toLocalTime()
    ReadField("Ends", end?.let { ConsumerCapture.timeLabel(it) } ?: "—")
}

/** Prefill the slot pickers from a booking / held slot so Confirm / Reschedule start from its time. */
internal fun prefillSlot(form: CaptureForm, row: OperatingActivityDto?) {
    val (day, time) = ConsumerCapture.rowSlot(row) ?: return
    form.eventDate = day
    form.slotTime = time
}

@Composable
internal fun ServiceBookingCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
) {
    val chips = ServiceCaptureCopy.modeChips("APPOINTMENT")
    val chip = if (form.entryMode.contains("Walk", ignoreCase = true)) "Walk-in" else "Appointment"
    ServiceModeChips(chips, chip) { form.entryMode = it }
    Text(
        ConsumerCapture.BOOKING_ESTIMATE_LABEL,
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
    AmountBlock(
        ServiceCaptureCopy.amountLabel("APPOINTMENT"),
        currency,
        form.amount,
        ConsumerCapture.BOOKING_ESTIMATE_LABEL,
    ) { form.amount = it }
    EditField("Client", form.party, "Named client required") { form.party = it }
    LovField(
        "Service",
        form.purpose.ifBlank { form.itemName },
        "Pick from Services",
    ) { OperatingChromeState.servicesBrowserOpen = "APPOINTMENT" }
    ServiceSlotFields(form, "Slot date")
    EditField("Staff", form.detail, "Optional") { form.detail = it }
    EditField("Room", form.roomName, "Optional") { form.roomName = it }
    ConsumerBookingP1(form, model)
    EditField("Location", form.locationName.ifBlank { form.channel }, "Optional") {
        form.locationName = it
        form.channel = it
    }
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ServiceWhyPanel(ServiceCaptureCopy.why("APPOINTMENT"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-08 · Status / Assignment
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceStatusCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    seed: OperatingActivityDto?,
) {
    // One action, PATCHed onto the booking as `appointmentAction` (never a new UPDATE row).
    val actions = listOf("Start", "Complete", "Reschedule", "No-show", "Cancel")
    val action = actions.firstOrNull { ConsumerCapture.statusAction(it) == ConsumerCapture.statusAction(form.choice) } ?: "Start"
    LaunchedEffect(Unit) {
        if (ConsumerCapture.statusAction(form.choice) == null) form.choice = "Start"
    }
    ServiceModeChips(actions, action) { form.choice = it }
    // Only open (booked / in progress) bookings — never held, cancelled, no-show or voided.
    val bookings = model.activity.filter { ConsumerCapture.isStatusTarget(it) }
    val bookingLabel = bookings.firstOrNull { it.id == form.parentId }?.title
        ?: seed?.title
        ?: "Select booking"
    if (bookings.isNotEmpty()) {
        ChoiceBlock(
            "Booking",
            bookings.map { it.title.ifBlank { it.id } },
            bookingLabel,
            error = form.fieldErrors.containsKey(ConsumerCapture.FIELD_PARENT),
        ) { title ->
            val row = bookings.firstOrNull { it.title == title || it.id == title }
            form.parentId = row?.id.orEmpty()
            form.purpose = row?.title.orEmpty()
            prefillSlot(form, row)
        }
    } else {
        Text("No open booking to update.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
    if (action == "Reschedule") {
        ServiceSlotFields(form, "New date")
    }
    ConsumerCancelP1(form, model)
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ServiceWhyPanel(ServiceCaptureCopy.why("STATUS"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-09 · Budget / Target Revision
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceBudgetCapture(
    form: CaptureForm,
    currency: String,
) {
    val chips = ServiceCaptureCopy.modeChips("BUDGET")
    val chip = if (form.choice.contains("Session", ignoreCase = true)) "Sessions" else "Charges"
    ServiceModeChips(chips, chip) { form.choice = it }
    AmountBlock(
        ServiceCaptureCopy.amountLabel("BUDGET"),
        currency,
        form.amount,
        form.purpose.ifBlank { ServiceCaptureCopy.amountHint("BUDGET") },
    ) { form.amount = it }
    ReadField("Period", monthPickerLabel(form.eventDate)) { form.monthOpen = true }
    if (chip == "Sessions") {
        EditField("Sessions target", form.quantity, "Count") { form.quantity = it }
    }
    EditField("Previous", form.detail, "Prior version") { form.detail = it }
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) {
        EditField("Revision reason", form.purpose, "Optional") { form.purpose = it }
        NoteField("Note", form.note, "Optional") { form.note = it }
    }
    ServiceWhyPanel(ServiceCaptureCopy.why("BUDGET"))
}

// ---------------------------------------------------------------------------------
// SVC-QA-10 · Issue / Approval / Update
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceIssueCapture(
    form: CaptureForm,
    actor: String,
) {
    val chips = ServiceCaptureCopy.modeChips("ISSUE")
    val chip = when {
        form.choice.contains("Approval", ignoreCase = true) -> "Approval"
        form.choice.contains("Update", ignoreCase = true) -> "Update"
        else -> "Issue"
    }
    ServiceModeChips(chips, chip) { form.choice = it }
    EditField("Title", form.purpose, "What needs attention") { form.purpose = it }
    if (chip == "Issue") {
        ChoiceBlock(
            "Severity",
            listOf("Info", "Alert", "Critical"),
            form.activityStatus.ifBlank { "Alert" },
        ) { form.activityStatus = it }
    }
    EditField("Owner", form.party, actor.substringBefore(" ·").ifBlank { "Owner" }) { form.party = it }
    EditField("Link", form.itemName, "Bookings / charge / purchase") { form.itemName = it }
    ServiceMoreDetails(form.moreOpen) { form.moreOpen = !form.moreOpen }
    if (form.moreOpen) NoteField("Note", form.note, "Optional") { form.note = it }
    ServiceWhyPanel(ServiceCaptureCopy.why("ISSUE"))
}


// ---------------------------------------------------------------------------------
// SVC utility · Appointment hold (5:70742)
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceHoldCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
) {
    val action = when (ConsumerCapture.holdAction(form.choice.ifBlank { "HOLD" })) {
        "CONFIRM" -> "Confirm"
        "RELEASE" -> "Release"
        else -> "Hold"
    }
    ServiceModeChips(listOf("Hold", "Confirm", "Release"), action) { form.choice = it }
    Text(ServiceCaptureCopy.why("HOLD"), color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    val held = model.activity.filter { ConsumerCapture.isHeldSlot(it) }
    if (action != "Hold") {
        if (held.isEmpty()) {
            Text("No held slot to confirm or release.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        } else {
            ChoiceBlock(
                "Held slot",
                held.map { it.title.ifBlank { it.id } },
                held.firstOrNull { it.id == form.parentId }?.title ?: "Select slot",
            ) { title ->
                val row = held.firstOrNull { it.title == title || it.id == title }
                form.parentId = row?.id.orEmpty()
                if (form.party.isBlank()) form.party = row?.counterpartyName.orEmpty()
                prefillSlot(form, row)
            }
        }
    }
    if (action == "Hold" || (action == "Confirm" && form.parentId.isNotBlank())) {
        ServiceSlotFields(form, if (action == "Hold") "Slot date" else "Confirmed date")
    }
    if (action == "Confirm" || action == "Hold") {
        EditField("Client", form.party, if (action == "Confirm") "Named client required" else "Optional") { form.party = it }
        EditField("Staff", form.detail, "Optional") { form.detail = it }
        EditField("Room", form.roomName, "Optional") { form.roomName = it }
        EditField("Location", form.locationName.ifBlank { form.channel }, "Optional") {
            form.locationName = it
            form.channel = it
        }
    }
    ServiceWhyPanel(ServiceCaptureCopy.why("HOLD"))
}

// ---------------------------------------------------------------------------------
// SVC utility · Staff / room transfer (5:70912)
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceTransferCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
) {
    Text(ServiceCaptureCopy.why("TRANSFER"), color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    val open = model.activity.filter { ConsumerCapture.isOpenAppointment(it) }
    if (open.isEmpty()) {
        Text("No open booking to reassign.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    } else {
        ChoiceBlock(
            "Booking",
            open.map { it.title.ifBlank { it.counterpartyName ?: it.id } },
            open.firstOrNull { it.id == form.parentId }?.title ?: "Select booking",
        ) { title ->
            val row = open.firstOrNull { it.title == title || it.counterpartyName == title || it.id == title }
            form.parentId = row?.id.orEmpty()
        }
    }
    EditField("Staff", form.detail, "Staff name") { form.detail = it }
    EditField("Room", form.roomName, "Room / chair") { form.roomName = it }
    form.fieldErrors[ConsumerCapture.FIELD_STAFF_NAME]?.let {
        Text(it, color = ServicesTeal.errorSoft, fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
    form.fieldErrors[ConsumerCapture.FIELD_STAFF_MASTER]?.let {
        if (it != form.fieldErrors[ConsumerCapture.FIELD_STAFF_NAME]) {
            Text(it, color = ServicesTeal.errorSoft, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    }
    ServiceWhyPanel(ServiceCaptureCopy.why("TRANSFER"))
}

// ---------------------------------------------------------------------------------
// SVC utility · Reprint invoice (5:71002)
// ---------------------------------------------------------------------------------

@Composable
internal fun ServiceReprintCapture(
    form: CaptureForm,
    model: OperatingProjectionDto,
    currency: String,
) {
    val repo = remember { BusinessSliceRepository() }
    var document by remember { mutableStateOf<OperatingDocumentDto?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    val momentId = OperatingChromeState.momentId
    val sources = model.activity.filter { ConsumerCapture.isPostedService(it) }
    form.reprintKind = ConsumerCapture.REPRINT_KIND
    Text(
        "Reprint loads the posted invoice. The document number does not change.",
        color = SheetMuted,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
    )
    if (sources.isEmpty()) {
        Text("No posted charge is available to reprint.", color = SheetMuted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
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
                Text(row.title.ifBlank { "Charge" }, color = SheetInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                Text(
                    listOfNotNull(row.counterpartyName, row.amount, row.occurredAt.take(10).ifBlank { null }).joinToString(" · "),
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
        repo.getOperatingDocument(momentId, sourceId, ConsumerCapture.reprintKind()).fold(
            onSuccess = {
                document = it
                error = if (ConsumerCapture.isValidInvoiceReprint(it)) null else "This is not a reprint of the posted invoice."
            },
            onFailure = {
                document = null
                error = it.message
            },
        )
    }
    error?.let { Text(it, color = ServicesTeal.errorSoft, fontFamily = PlusJakartaSans, fontSize = 12.sp) }
    document?.let { doc ->
        SummaryCard(
            "Invoice ${doc.documentNumber.ifBlank { "—" }}",
            listOf(
                "Document number ${doc.documentNumber.ifBlank { "—" }}",
                if (doc.reprint) "Reprint = true · same invoice number" else "Original issue",
                listOfNotNull(doc.grandTotal ?: doc.totals?.grandTotal, currency).joinToString(" · "),
            ) + ConsumerP1.invoiceRows(doc.serviceInvoice, currency).map { (k, v) -> "$k · $v" },
        )
    }
    ServiceWhyPanel(ServiceCaptureCopy.why("REPRINT"))
}
