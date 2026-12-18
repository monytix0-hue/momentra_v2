package com.example.momentra.ui.group

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimePicker
import androidx.compose.material3.TimePickerDefaults
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.data.repository.GroupTripBundle
import com.example.momentra.ui.designsystem.DesignSystemThemeId
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraContextChrome
import com.example.momentra.ui.designsystem.MomentraContextThemedDatePicker
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.money.formatGroupedAmount
import com.example.momentra.ui.money.moneyNumber
import com.example.momentra.ui.personal.rememberReduceMotion
import com.example.momentra.ui.theme.MomentraNextTheme
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import java.time.LocalDate
import kotlinx.coroutines.delay

data class GroupQaDraft(
    val type: String,
    val title: String = "",
    val amount: String = "",
    val currency: String = "INR",
    val notes: String = "",
    val date: String = "",
    val time: String = "09:00",
    val endDate: String = "",
    val destination: String = "",
    val personId: String = "",
    val personLabel: String = "",
    val toId: String = "",
    val toLabel: String = "",
    val split: String = "Equal",
    val category: String = "Food",
    val subcategory: String = "Lunch",
    val bookingType: String = "Hotel",
    val packingScope: String = "Shared",
    val quantity: String = "1",
    val options: String = "",
    val reference: String = "",
    val payment: String = "Cash",
    val status: String = "Planned",
    val itemType: String = "Activity",
    val fromLoc: String = "",
    val toLoc: String = "",
    val contact: String = "",
    val link: String = "",
    val selectedSplitIds: List<String> = emptyList(),
    val shareValues: Map<String, String> = emptyMap(),
    val budgetTargets: Map<String, String> = emptyMap(),
    val attachmentName: String = "",
    val moreOpen: Boolean = false,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GroupQaSheet(
    draft: GroupQaDraft,
    people: List<GroupNamedRow>,
    saving: Boolean,
    error: String?,
    successId: String?,
    nested: String?,
    nestedQuery: String,
    onDraft: (GroupQaDraft) -> Unit,
    onNested: (String?) -> Unit,
    onNestedQuery: (String) -> Unit,
    onSubmit: () -> Unit,
    onClose: () -> Unit,
    returnToSetup: (() -> Unit)? = null,
    destinations: List<String> = emptyList(),
    tripDays: List<String> = emptyList(),
) {
    if (nested != null) {
        GroupQaNestedPicker(
            draft = draft,
            people = people,
            nested = nested,
            nestedQuery = nestedQuery,
            destinations = destinations,
            tripDays = tripDays,
            onDraft = onDraft,
            onNested = onNested,
            onNestedQuery = onNestedQuery,
            returnToSetup = returnToSetup,
        )
        return
    }
    val family = GroupScreenCatalog.familyTitle(draft.type)
    GroupSheet(
        title = family,
        onClose = onClose,
        scene = when (family) {
            "Money" -> "money"
            "Shared memories" -> "book"
            "People" -> "heart"
            else -> "travel"
        },
        returnToSetup = returnToSetup,
        footer = {
            Column {
            MomentraPrimaryButton(
                label = if (saving) "Saving…" else "Save ${draft.type.lowercase()}",
                enabled = !saving,
                loading = saving,
                onClick = onSubmit,
            )
                GroupSheetMuted("Saved to this trip · View in Moments")
            }
        },
    ) {
        Text(family.uppercase() + " · Trip", color = UnifiedObsidian.TextSecondary, fontSize = 11.sp, fontFamily = PlusJakartaSans)
        Text(draft.type, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 18.sp)
        GroupSheetMuted(GroupScreenCatalog.actionDescriptions[draft.type] ?: "Save this to the trip")
        GroupModeGrid(GroupScreenCatalog.familyModes(draft.type), draft.type) { next ->
            onDraft(draft.copy(type = next, status = defaultStatus(next), itemType = defaultType(next), bookingType = if (next == "Transport") "Flight" else "Hotel"))
        }
        GroupQaFields(draft, people, destinations, onDraft, onNested)
        GroupQaPreview(draft, people)
        error?.let { GroupStatusBanner(it) }
        successId?.let { GroupStatusBanner("Saved · $it") }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GroupQaNestedPicker(
    draft: GroupQaDraft,
    people: List<GroupNamedRow>,
    nested: String,
    nestedQuery: String,
    destinations: List<String>,
    tripDays: List<String>,
    onDraft: (GroupQaDraft) -> Unit,
    onNested: (String?) -> Unit,
    onNestedQuery: (String) -> Unit,
    returnToSetup: (() -> Unit)?,
) {
    if (nested == "date" || nested == "endDate") {
        GroupSheet(title = if (nested == "endDate") "Choose end date" else "Choose date", onClose = { onNested(null) }, returnToSetup = returnToSetup) {
            GroupThemedDatePicker(
                selected = if (nested == "endDate") draft.endDate else draft.date,
                onSelect = { value ->
                    onDraft(if (nested == "endDate") draft.copy(endDate = value) else draft.copy(date = value))
                    onNested(null)
                },
            )
            if (tripDays.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                tripDays.take(12).forEachIndexed { i, day ->
                    GroupSelector("Day ${i + 1}", day, "semantic-calendar") {
                        onDraft(if (nested == "endDate") draft.copy(endDate = day) else draft.copy(date = day))
                        onNested(null)
                    }
                }
            }
        }
        return
    }
    if (nested == "time") {
        GroupSheet(title = "Choose time", onClose = { onNested(null) }, returnToSetup = returnToSetup) {
            GroupThemedTimePicker(draft.time) { hour, minute ->
                onDraft(draft.copy(time = "%02d:%02d".format(hour, minute)))
                onNested(null)
            }
            listOf("08:00", "09:00", "10:00", "12:00", "15:00", "17:30", "19:00").forEach { chip ->
                GroupSelector("Time", chip, "semantic-clock") {
                    onDraft(draft.copy(time = chip))
                    onNested(null)
                }
            }
        }
        return
    }
    val items = nestedChoices(nested, draft, people, destinations)
        .filter { nestedQuery.isBlank() || it.first.contains(nestedQuery, true) }
    GroupSheet(title = nestedTitle(nested, draft), onClose = { onNested(null) }, returnToSetup = returnToSetup) {
        if (nested == "selected23") {
            GroupSheetMuted("Only selected travellers share this expense.")
            GroupSheetMuted("${selectedSplits(draft, people).size} selected")
        } else {
            GroupField("Search", nestedQuery, onNestedQuery, "Search")
        }
        items.chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { (label, id) ->
                    val selected = nestedSelected(nested, draft, people, label, id)
                    Column(
                        Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (selected) MomentraTokens.Group else UnifiedObsidian.Control)
                            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                            .clickable {
                                applyNestedChoice(nested, draft, people, label, id, onDraft, onNested)
                            }
                            .padding(10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        if (nested == "split") {
                            Box(Modifier.size(24.dp)) { GroupSplitArt(label, if (selected) MomentraTokens.Ink.OnLavenderSelected else MomentraTokens.Group, Modifier.size(24.dp), 24.dp) }
                        } else {
                            MomentraCatalogueIcon(groupCatalogueId(label), label, if (selected) MomentraTokens.Ink.OnLavenderSelected else MomentraTokens.Group, size = 22.dp)
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(label, color = if (selected) MomentraTokens.Ink.OnLavenderSelected else UnifiedObsidian.TextPrimary, fontSize = 12.sp)
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
            Spacer(Modifier.height(8.dp))
        }
        if (nested == "destination") {
            GroupField("Or add another destination", nestedQuery, onNestedQuery, "New place")
            MomentraPrimaryButton(label = "Use this destination", onClick = {
                val next = nestedQuery.trim()
                if (next.isNotEmpty()) {
                    onDraft(draft.copy(destination = next))
                    onNested(null)
                }
            })
        }
        if (nested == "selected23") {
            MomentraPrimaryButton(label = "Select all", onClick = {
                onDraft(draft.copy(selectedSplitIds = people.map { it.id }.filter { it.isNotBlank() }))
            })
            Spacer(Modifier.height(8.dp))
            MomentraPrimaryButton(label = "Apply selected travellers", onClick = { onNested(null) })
        }
    }
}

@Composable
private fun GroupQaFields(
    draft: GroupQaDraft,
    people: List<GroupNamedRow>,
    destinations: List<String>,
    onDraft: (GroupQaDraft) -> Unit,
    onNested: (String?) -> Unit,
) {
    val paidBy = draft.personLabel.ifBlank { people.firstOrNull()?.title.orEmpty() }
    val destLabel = draft.destination.ifBlank { destinations.firstOrNull().orEmpty() }
    val whenLabel = draft.date.ifBlank { "Choose" }
        when (draft.type) {
            "Expense" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) }, "Lunch at Anjuna")
            GroupField("Amount · ${draft.currency}", draft.amount, { onDraft(draft.copy(amount = it)) }, "0.00")
            GroupAmountChips(draft.currency) { onDraft(draft.copy(amount = if (it.isBlank()) "" else formatGroupedAmount(it))) }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { GroupSelector("Category", draft.category, groupCatalogueId(draft.category)) { onNested("category") } }
                Box(Modifier.weight(1f)) { GroupSelector("Subcategory", draft.subcategory, groupCatalogueId(draft.subcategory)) { onNested("sub") } }
            }
            GroupSelector("Paid by", paidBy, "semantic-people") { onNested("person") }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) {
                    GroupSelector("Split among", "${selectedSplits(draft, people).size} of ${people.size} people", "semantic-people") { onNested("selected23") }
                }
                Box(Modifier.weight(1f)) { GroupSelector("Split method", draft.split, "semantic-exchange") { onNested("split") } }
            }
            if (draft.split != "Equal") {
                people.filter { it.id in selectedSplits(draft, people) }.forEach { row ->
                    GroupField("${draft.split} · ${row.title}", draft.shareValues[row.id].orEmpty(), {
                        onDraft(draft.copy(shareValues = draft.shareValues + (row.id to it)))
                    })
                }
            } else {
                GroupSheetMuted("Equal split among ${selectedSplits(draft, people).size} travellers")
            }
            GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") }
            MoreDetails(draft, onDraft) {
                GroupSelector("Destination", destLabel.ifBlank { "Choose" }, "semantic-place") { onNested("destination") }
                GroupChipSet("Payment method", GroupScreenCatalog.paymentLabels, draft.payment) { onDraft(draft.copy(payment = it)) }
                GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) }, "Anything else?")
                GroupAttachmentRow(draft, onDraft, images = false)
            }
            }
            "Contribute" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) }, "Trip contribution")
                GroupField("Amount · ${draft.currency}", draft.amount, { onDraft(draft.copy(amount = it)) })
            GroupAmountChips(draft.currency) { onDraft(draft.copy(amount = if (it.isBlank()) "" else formatGroupedAmount(it))) }
            GroupSelector("Traveller", paidBy, "semantic-people") { onNested("person") }
            GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") }
            MoreDetails(draft, onDraft) {
                GroupChipSet("Payment method", GroupScreenCatalog.paymentLabels, draft.payment) { onDraft(draft.copy(payment = it)) }
                GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) })
                GroupAttachmentRow(draft, onDraft, images = false)
            }
            }
            "Settle up" -> {
                GroupField("Amount · ${draft.currency}", draft.amount, { onDraft(draft.copy(amount = it)) })
            GroupAmountChips(draft.currency) { onDraft(draft.copy(amount = if (it.isBlank()) "" else formatGroupedAmount(it))) }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { GroupSelector("Paid from", paidBy, "semantic-people") { onNested("person") } }
                Box(Modifier.weight(1f)) { GroupSelector("Paid to", draft.toLabel, "semantic-people") { onNested("to") } }
            }
            GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") }
            MoreDetails(draft, onDraft) {
                GroupChipSet("Payment method", GroupScreenCatalog.paymentLabels, draft.payment) { onDraft(draft.copy(payment = it)) }
                GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) })
            }
            }
            "Budget" -> {
                GroupField("Overall budget · ${draft.currency}", draft.amount, { onDraft(draft.copy(amount = it)) })
            GroupAmountChips(draft.currency) { onDraft(draft.copy(amount = if (it.isBlank()) "" else formatGroupedAmount(it))) }
            Text("Plan by category", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
            GroupSheetMuted("Optional · category targets stay on this sheet")
            GroupScreenCatalog.categoryLabels.forEach { cat ->
                GroupField(cat, draft.budgetTargets[cat].orEmpty(), {
                    onDraft(draft.copy(budgetTargets = draft.budgetTargets + (cat to it)))
                }, "0")
            }
        }
        "Itinerary" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) }, "Sunset at Vagator")
            GroupSelector("Type", draft.itemType, groupCatalogueId(draft.itemType)) { onNested("type") }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") } }
                Box(Modifier.weight(1f)) { GroupSelector("Time", draft.time, "semantic-clock") { onNested("time") } }
            }
            GroupSelector("Destination", destLabel.ifBlank { "Choose" }, "semantic-place") { onNested("destination") }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { GroupSelector("Assigned to", paidBy, "semantic-people") { onNested("person") } }
                Box(Modifier.weight(1f)) { GroupSelector("Status", draft.status, "semantic-plan") { onNested("status") } }
            }
            MoreDetails(draft, onDraft) { GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) }) }
        }
        "Booking" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) }, "Boutique Villa")
            GroupChipSet("Booking type", GroupScreenCatalog.bookingTypes, draft.bookingType) { onDraft(draft.copy(bookingType = it)) }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) {
                    GroupSelector(if (draft.bookingType == "Hotel") "Check-in" else "Travel date", whenLabel, "semantic-calendar") { onNested("date") }
                }
                Box(Modifier.weight(1f)) {
                    GroupSelector(if (draft.bookingType == "Hotel") "Check-out" else "End date (optional)", draft.endDate.ifBlank { "Choose" }, "semantic-calendar") { onNested("endDate") }
                }
            }
            GroupSelector("Destination", destLabel.ifBlank { "Choose" }, "semantic-place") { onNested("destination") }
            GroupField("Booking cost (optional) · ${draft.currency}", draft.amount, { onDraft(draft.copy(amount = it)) })
            GroupSelector("Status", draft.status.ifBlank { "Confirmed" }, "semantic-plan") { onNested("status") }
            MoreDetails(draft, onDraft) {
                GroupField("Confirmation / reference", draft.reference, { onDraft(draft.copy(reference = it)) })
                GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) })
                GroupAttachmentRow(draft, onDraft, images = false)
            }
        }
        "Transport" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) }, "Airport pickup")
            GroupChipSet("Travel mode", GroupScreenCatalog.transportModes, draft.bookingType) { onDraft(draft.copy(bookingType = it)) }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { GroupField("From", draft.fromLoc, { onDraft(draft.copy(fromLoc = it)) }, "Starting point") }
                Box(Modifier.weight(1f)) { GroupField("To", draft.toLoc, { onDraft(draft.copy(toLoc = it)) }, "Destination") }
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") } }
                Box(Modifier.weight(1f)) { GroupSelector("Time", draft.time, "semantic-clock") { onNested("time") } }
            }
            MoreDetails(draft, onDraft) {
                GroupSelector("Traveller", paidBy, "semantic-people") { onNested("person") }
                GroupSelector("Status", draft.status, "semantic-plan") { onNested("status") }
                GroupField("Confirmation / reference", draft.reference, { onDraft(draft.copy(reference = it)) })
                GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) })
            }
            }
            "Packing" -> {
                GroupField("What do we need?", draft.title, { onDraft(draft.copy(title = it)) }, "Sunscreen")
            GroupChipSet("Packing type", GroupScreenCatalog.packingTypes, draft.packingScope) { onDraft(draft.copy(packingScope = it)) }
            GroupSelector("Assigned to", paidBy, "semantic-people") { onNested("person") }
            Text("Quantity", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                GroupChip("−") { onDraft(draft.copy(quantity = ((draft.quantity.toIntOrNull() ?: 1) - 1).coerceAtLeast(1).toString())) }
                GroupField("", draft.quantity, { onDraft(draft.copy(quantity = it.filter { ch -> ch.isDigit() }.ifBlank { "1" })) })
                GroupChip("+") { onDraft(draft.copy(quantity = ((draft.quantity.toIntOrNull() ?: 1) + 1).toString())) }
            }
            GroupChipSet("Packing status", GroupScreenCatalog.packingStatuses, draft.status) { onDraft(draft.copy(status = it)) }
            MoreDetails(draft, onDraft) { GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) }) }
        }
        "Save place" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) }, "Beach café")
            GroupChipSet("Place type", GroupScreenCatalog.placeTypes, draft.itemType) { onDraft(draft.copy(itemType = it)) }
            GroupSelector("Destination", destLabel.ifBlank { "Choose" }, "semantic-place") { onNested("destination") }
            GroupChipSet("Status", GroupScreenCatalog.placeStatuses, draft.status.ifBlank { "Saved" }) { onDraft(draft.copy(status = it)) }
            MoreDetails(draft, onDraft) {
                GroupField("Link / address", draft.link, { onDraft(draft.copy(link = it)) }, "Optional")
                GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) })
            }
        }
        "Document" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) })
            GroupChipSet("Document type", GroupScreenCatalog.documentTypes, draft.itemType) { onDraft(draft.copy(itemType = it)) }
            GroupSelector("Traveller", paidBy, "semantic-people") { onNested("person") }
            GroupField("Reference / confirmation number", draft.reference, { onDraft(draft.copy(reference = it)) })
            GroupAttachmentRow(draft, onDraft, images = false)
            MoreDetails(draft, onDraft) {
                GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") }
                GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) })
            }
        }
        "Meeting point" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) })
            GroupChipSet("Type", GroupScreenCatalog.meetingTypes, draft.itemType) { onDraft(draft.copy(itemType = it)) }
            GroupField("Phone / contact", draft.contact, { onDraft(draft.copy(contact = it)) }, "Contact information")
            GroupSelector("Destination", destLabel.ifBlank { "Choose" }, "semantic-place") { onNested("destination") }
            MoreDetails(draft, onDraft) { GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) }) }
        }
        "Task" -> {
            GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) })
            GroupSelector("Assigned to", paidBy, "semantic-people") { onNested("person") }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { GroupSelector("Due", whenLabel, "semantic-calendar") { onNested("date") } }
                Box(Modifier.weight(1f)) { GroupSelector("Status", draft.status.ifBlank { "Open" }, "semantic-plan") { onNested("status") } }
            }
            MoreDetails(draft, onDraft) { GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) }) }
            }
            "Poll" -> {
                GroupField("Question", draft.title, { onDraft(draft.copy(title = it)) })
                GroupField("Options (separate by comma)", draft.options, { onDraft(draft.copy(options = it)) }, "Beach, café, shopping")
            MoreDetails(draft, onDraft) {
                GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") }
                GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) })
            }
        }
        "Traveller" -> {
            GroupField("Traveller name", draft.title, { onDraft(draft.copy(title = it)) })
            MoreDetails(draft, onDraft) { GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) }) }
        }
            "Update" -> {
                GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) })
            GroupField("What’s happening?", draft.notes, { onDraft(draft.copy(notes = it)) }, "Tell everyone...")
            GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") }
            MoreDetails(draft, onDraft) {
                GroupSelector("Destination", destLabel.ifBlank { "Choose" }, "semantic-place") { onNested("destination") }
            }
            }
            "Attendance" -> {
                GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) })
            GroupSelector("Traveller", paidBy, "semantic-people") { onNested("person") }
            GroupChipSet("Attendance", GroupScreenCatalog.attendanceLabels, draft.status.ifBlank { "Present" }) { onDraft(draft.copy(status = it)) }
            GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") }
            MoreDetails(draft, onDraft) { GroupField("Notes (optional)", draft.notes, { onDraft(draft.copy(notes = it)) }) }
        }
        "Memory", "Milestone" -> {
            GroupField("Give it a title", draft.title, { onDraft(draft.copy(title = it)) }, "A moment worth keeping")
            GroupAttachmentRow(draft, onDraft, images = true)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(Modifier.weight(1f)) { GroupSelector("When", whenLabel, "semantic-calendar") { onNested("date") } }
                Box(Modifier.weight(1f)) { GroupSelector("Destination", destLabel.ifBlank { "Choose" }, "semantic-place") { onNested("destination") } }
            }
            GroupField("A little story (optional)", draft.notes, { onDraft(draft.copy(notes = it)) }, "What made this special?")
        }
        else -> GroupField("What is it?", draft.title, { onDraft(draft.copy(title = it)) })
    }
}

@Composable
private fun MoreDetails(draft: GroupQaDraft, onDraft: (GroupQaDraft) -> Unit, content: @Composable () -> Unit) {
    GroupSelector(if (draft.moreOpen) "Hide details" else "＋ More details", if (draft.moreOpen) "Open" else "Optional", "semantic-brief") {
        onDraft(draft.copy(moreOpen = !draft.moreOpen))
    }
    if (draft.moreOpen) content()
}

@Composable
private fun GroupChipSet(label: String, values: List<String>, selected: String, onSelect: (String) -> Unit) {
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        Text(label, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
        values.chunked(3).forEach { row ->
            Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                row.forEach { value ->
                    val on = value == selected
                    Box(
                        Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(12.dp))
                            .background(if (on) MomentraTokens.Group else UnifiedObsidian.Control)
                            .clickable { onSelect(value) }
                            .padding(horizontal = 8.dp, vertical = 8.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(value, color = if (on) MomentraTokens.Ink.OnLavenderSelected else UnifiedObsidian.TextPrimary, fontSize = 12.sp)
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}

@Composable
private fun GroupChip(label: String, onClick: () -> Unit) {
    Box(
        Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(UnifiedObsidian.Control)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 10.dp),
    ) { Text(label, color = UnifiedObsidian.TextPrimary) }
}

@Composable
private fun GroupAttachmentRow(draft: GroupQaDraft, onDraft: (GroupQaDraft) -> Unit, images: Boolean) {
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri != null) onDraft(draft.copy(attachmentName = uri.lastPathSegment ?: "Selected file"))
    }
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        Text(if (images) "Capture or attach (optional)" else "Attachment (optional)", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
        GroupSelector("File", draft.attachmentName.ifBlank { if (images) "Photo or short video" else "PDF / image / text" }, "semantic-brief") {
            picker.launch(if (images) "image/*" else "*/*")
        }
        if (draft.attachmentName.isNotBlank()) {
            GroupSheetMuted("The attachment was not uploaded. Save keeps the record only.")
        }
    }
}

@Composable
private fun GroupQaPreview(draft: GroupQaDraft, people: List<GroupNamedRow>) {
    Column(
        Modifier
            .fillMaxWidth()
            .padding(top = 8.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(UnifiedObsidian.Control)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
            .padding(12.dp),
    ) {
        Text("Preview", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
        when (draft.type) {
            "Expense" -> {
                val ids = selectedSplits(draft, people)
                val amount = moneyNumber(draft.amount)
                val each = if (ids.isEmpty()) 0.0 else amount / ids.size
                GroupSheetMuted("${ids.size} travellers · ${draft.split}")
                people.filter { it.id in ids }.forEach { row ->
                    val share = when (draft.split) {
                        "Exact" -> moneyNumber(draft.shareValues[row.id])
                        "Percentage" -> amount * moneyNumber(draft.shareValues[row.id]) / 100.0
                        "Shares" -> {
                            val total = ids.sumOf { moneyNumber(draft.shareValues[it]).coerceAtLeast(0.0) }.coerceAtLeast(1.0)
                            amount * moneyNumber(draft.shareValues[row.id]) / total
                        }
                        else -> each
                    }
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(row.title, color = UnifiedObsidian.TextPrimary, fontSize = 13.sp)
                        Text(formatGroupedAmount(share), color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    }
                }
            }
            "Contribute" -> GroupSheetMuted("Group pool records this contribution.")
            "Settle up" -> GroupSheetMuted("${draft.personLabel.ifBlank { "Traveller" }} → ${draft.toLabel.ifBlank { "Traveller" }} · settlement does not change trip spending.")
            "Budget" -> {
                val allocated = draft.budgetTargets.values.sumOf { moneyNumber(it) }
                GroupSheetMuted("Allocated ${formatGroupedAmount(allocated)} · unallocated ${formatGroupedAmount(moneyNumber(draft.amount) - allocated)}")
            }
            "Itinerary" -> GroupSheetMuted("${draft.date} · ${draft.time} · ${draft.destination}")
            "Booking" -> GroupSheetMuted("${draft.bookingType} · ${draft.status} · booking cost is not automatically counted as an expense.")
            "Packing" -> GroupSheetMuted("${draft.personLabel} · ${draft.packingScope} × ${draft.quantity}")
            "Memory", "Milestone" -> GroupSheetMuted("Private group memory · ${draft.date} · ${draft.destination}")
            else -> GroupSheetMuted("${draft.type} will appear in Moments for this trip.")
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GroupThemedDatePicker(selected: String, onSelect: (String) -> Unit) {
    var open by remember { mutableStateOf(true) }
    val day = selected.takeIf { it.length >= 10 }?.let { runCatching { LocalDate.parse(it.take(10)) }.getOrNull() } ?: LocalDate.now()
    MomentraNextTheme(DesignSystemThemeId.GROUP) {
        GroupSelector("When", selected.ifBlank { "Choose date" }, "semantic-calendar") { open = true }
        if (open) {
            MomentraContextThemedDatePicker(
                chrome = MomentraContextChrome.Group,
                selected = day,
                confirmLabel = "Save",
                dismissOnConfirm = true,
                onSelect = { onSelect(it.toString()) },
                onDismiss = { open = false },
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun GroupThemedTimePicker(value: String, onSelect: (Int, Int) -> Unit) {
    val parts = value.split(":")
    val hour = parts.getOrNull(0)?.toIntOrNull() ?: 9
    val minute = parts.getOrNull(1)?.toIntOrNull() ?: 0
    var open by remember { mutableStateOf(true) }
    MomentraNextTheme(DesignSystemThemeId.GROUP) {
        GroupSelector("Time", value, "semantic-clock") { open = true }
        if (open) {
            val state = rememberTimePickerState(initialHour = hour, initialMinute = minute, is24Hour = true)
            AlertDialog(
                onDismissRequest = { open = false },
                confirmButton = {
                    TextButton(onClick = {
                        onSelect(state.hour, state.minute)
                        open = false
                    }) { Text("Save", color = MomentraTokens.Group) }
                },
                dismissButton = { TextButton(onClick = { open = false }) { Text("Cancel") } },
                containerColor = UnifiedObsidian.Raised,
                text = {
                    TimePicker(
                        state = state,
                        colors = TimePickerDefaults.colors(
                            clockDialColor = UnifiedObsidian.Control,
                            selectorColor = MomentraTokens.Group,
                            containerColor = UnifiedObsidian.Raised,
                            periodSelectorBorderColor = UnifiedObsidian.Border,
                            clockDialSelectedContentColor = MomentraTokens.Ink.OnLavenderSelected,
                            clockDialUnselectedContentColor = UnifiedObsidian.TextPrimary,
                            periodSelectorSelectedContainerColor = MomentraTokens.Group,
                            periodSelectorUnselectedContainerColor = UnifiedObsidian.Control,
                            periodSelectorSelectedContentColor = MomentraTokens.Ink.OnLavenderSelected,
                            periodSelectorUnselectedContentColor = UnifiedObsidian.TextPrimary,
                            timeSelectorSelectedContainerColor = MomentraTokens.Group,
                            timeSelectorUnselectedContainerColor = UnifiedObsidian.Control,
                            timeSelectorSelectedContentColor = MomentraTokens.Ink.OnLavenderSelected,
                            timeSelectorUnselectedContentColor = UnifiedObsidian.TextPrimary,
                        ),
                    )
                },
            )
        }
    }
}

private fun defaultStatus(type: String): String = when (type) {
    "Save place" -> "Saved"
    "Booking" -> "Confirmed"
    "Attendance" -> "Present"
    "Task" -> "Open"
    else -> "Planned"
}

private fun defaultType(type: String): String = when (type) {
    "Itinerary" -> "Activity"
    "Save place" -> "Beach"
    "Document" -> "Ticket"
    "Meeting point" -> "Meeting point"
    "Memory" -> "Memory"
    "Milestone" -> "Milestone"
    else -> "Activity"
}

private fun selectedSplits(draft: GroupQaDraft, people: List<GroupNamedRow>): List<String> {
    val live = people.map { it.id }.filter { it.isNotBlank() }
    return draft.selectedSplitIds.ifEmpty { live }
}

private fun nestedTitle(nested: String, draft: GroupQaDraft): String = when (nested) {
    "selected23" -> "Split among travellers"
    "category" -> "Choose category"
    "sub" -> "Choose subcategory"
    "person" -> if (draft.type == "Expense") "Who paid?" else "Choose traveller"
    "to" -> "Paid to"
    "destination" -> "Choose destination"
    "split" -> "Choose split method"
    "status" -> "Choose status"
    "type" -> "Choose type"
    else -> "Choose"
}

private fun nestedChoices(
    nested: String,
    draft: GroupQaDraft,
    people: List<GroupNamedRow>,
    destinations: List<String>,
): List<Pair<String, String>> = when (nested) {
    "person", "to" -> people.map { it.title to it.id }
    "selected23" -> people.map { it.title to it.id }
    "split" -> GroupScreenCatalog.splitLabels.map { it to it }
    "category" -> GroupScreenCatalog.categoryLabels.map { it to it }
    "sub" -> GroupScreenCatalog.subcategoryLabels[draft.category].orEmpty().map { it to it }
    "bookingType" -> GroupScreenCatalog.bookingTypes.map { it to it }
    "packingScope" -> GroupScreenCatalog.packingTypes.map { it to it }
    "destination" -> destinations.map { it to it }
    "type" -> when (draft.type) {
        "Itinerary" -> GroupScreenCatalog.itineraryTypes
        "Save place" -> GroupScreenCatalog.placeTypes
        "Document" -> GroupScreenCatalog.documentTypes
        "Meeting point" -> GroupScreenCatalog.meetingTypes
        else -> GroupScreenCatalog.bookingTypes
    }.map { it to it }
    "status" -> when (draft.type) {
        "Booking", "Transport" -> GroupScreenCatalog.bookingStatuses
        "Task" -> GroupScreenCatalog.taskStatuses
        "Save place" -> GroupScreenCatalog.placeStatuses
        "Packing" -> GroupScreenCatalog.packingStatuses
        "Attendance" -> GroupScreenCatalog.attendanceLabels
        else -> GroupScreenCatalog.itineraryStatuses
    }.map { it to it }
    else -> emptyList()
}

private fun nestedSelected(nested: String, draft: GroupQaDraft, people: List<GroupNamedRow>, label: String, id: String): Boolean = when (nested) {
    "person" -> draft.personId == id || (draft.personId.isBlank() && people.firstOrNull()?.id == id)
    "to" -> draft.toId == id
    "selected23" -> id in selectedSplits(draft, people)
    "split" -> draft.split == label
    "category" -> draft.category == label
    "sub" -> draft.subcategory == label
    "bookingType" -> draft.bookingType == label
    "packingScope" -> draft.packingScope == label
    "destination" -> draft.destination == label
    "type" -> draft.itemType == label || draft.bookingType == label
    "status" -> draft.status == label
    else -> false
}

private fun applyNestedChoice(
    nested: String,
    draft: GroupQaDraft,
    people: List<GroupNamedRow>,
    label: String,
    id: String,
    onDraft: (GroupQaDraft) -> Unit,
    onNested: (String?) -> Unit,
) {
    when (nested) {
        "person" -> onDraft(draft.copy(personId = id, personLabel = label))
        "to" -> onDraft(draft.copy(toId = id, toLabel = label))
        "selected23" -> {
            val current = selectedSplits(draft, people).toMutableList()
            if (id in current) current.remove(id) else current.add(id)
            onDraft(draft.copy(selectedSplitIds = current))
            return
        }
        "split" -> onDraft(draft.copy(split = label, shareValues = emptyMap()))
        "category" -> onDraft(draft.copy(category = label, subcategory = GroupScreenCatalog.defaultSubcategory(label)))
        "sub" -> onDraft(draft.copy(subcategory = label))
        "bookingType" -> onDraft(draft.copy(bookingType = label))
        "packingScope" -> onDraft(draft.copy(packingScope = label))
        "destination" -> onDraft(draft.copy(destination = label))
        "type" -> onDraft(draft.copy(itemType = label, bookingType = if (draft.type == "Booking" || draft.type == "Transport") label else draft.bookingType))
        "status" -> onDraft(draft.copy(status = label))
    }
    onNested(null)
}

@Composable
fun GroupInviteSheet(
    code: String,
    preview: String?,
    error: String?,
    minted: String?,
    saving: Boolean,
    onCode: (String) -> Unit,
    onPreview: () -> Unit,
    onRedeem: () -> Unit,
    onMint: () -> Unit,
    onClose: () -> Unit,
    tripName: String = "Trip",
    people: List<GroupNamedRow> = emptyList(),
    returnToSetup: (() -> Unit)? = null,
    onPeople: (() -> Unit)? = null,
) {
    val context = LocalContext.current
    val live = minted ?: code.takeIf { it.isNotBlank() }
    val shareLink = live?.let { "https://momentra.tech${GroupScreenCatalog.invitePathPrefix}$it" }
    var copied by remember { mutableStateOf(false) }
    GroupSheet(title = "Invite people", onClose = onClose, scene = "people", returnToSetup = returnToSetup) {
        GroupMuted("GROUP · $tripName")
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(Color(0xFF2A2344))
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text("YOUR PEOPLE", color = MomentraTokens.Group, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                Text("Better together", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold, fontSize = 20.sp)
                GroupMuted("Share a link or QR to bring everyone in.")
            }
            GroupHeroArt("people", Modifier.size(72.dp), 72.dp)
        }
        Spacer(Modifier.height(12.dp))
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(MomentraTokens.Card)
                .padding(14.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MomentraCatalogueIcon(groupCatalogueId("invite"), "Share invitation link", MomentraTokens.Group, size = 18.dp)
                Text("Share invitation link", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
            }
            Spacer(Modifier.height(10.dp))
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Box(
                    Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(UnifiedObsidian.Control)
                        .padding(12.dp),
                ) {
                    Text(
                        shareLink ?: "Mint an invite to share a live /j/ link",
                        color = if (shareLink == null) MomentraTokens.Muted else MomentraTokens.Text,
                        fontSize = 12.sp,
                    )
                }
                Box(
                    Modifier
                        .clip(RoundedCornerShape(12.dp))
                        .background(MomentraTokens.Group)
                        .clickable(enabled = shareLink != null) {
                            val link = shareLink ?: return@clickable
                            val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            clipboard.setPrimaryClip(ClipData.newPlainText("invite", link))
                            copied = true
                        }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                ) {
                    Text(if (copied) "Copied" else "Copy", color = MomentraTokens.InkOnAccent, fontWeight = FontWeight.SemiBold)
                }
            }
            Spacer(Modifier.height(10.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("Share", "Messages", "WhatsApp").forEach { label ->
                    Column(
                        Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(UnifiedObsidian.Control)
                            .clickable(enabled = shareLink != null) {
                                val link = shareLink ?: return@clickable
                                val send = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_TEXT, "Join $tripName on Momentra: $link")
                                }
                                context.startActivity(Intent.createChooser(send, label))
                            }
                            .padding(vertical = 10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        MomentraCatalogueIcon(groupCatalogueId("invite"), label, MomentraTokens.Group, size = 16.dp)
                        Text(label, color = MomentraTokens.Text, fontSize = 11.sp)
                    }
                }
            }
            if (!live.isNullOrBlank()) {
                Spacer(Modifier.height(12.dp))
                Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                    GroupMuted("OR SCAN TO JOIN")
                    Spacer(Modifier.height(8.dp))
                    Box(Modifier.clip(RoundedCornerShape(16.dp)).background(Color.White).padding(12.dp)) {
                        GroupQrArt(live, Modifier.size(168.dp))
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(live, color = MomentraTokens.Text, fontWeight = FontWeight.Bold)
                    GroupMuted(shareLink ?: live)
                }
            } else {
                Spacer(Modifier.height(10.dp))
                GroupMuted("No live /j/ code yet. Mint invite stays an explicit tap. Company /c/ codes are never redeemed here.")
            }
        }
        Spacer(Modifier.height(12.dp))
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(MomentraTokens.Card)
                .padding(14.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MomentraCatalogueIcon("semantic-people", "Active members", MomentraTokens.Group, size = 18.dp)
                Text("Active members · ${people.size}", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
            }
            GroupMuted("Owner · Moderator · Member · Viewer. Guest is a participant, not a login role.")
            if (onPeople != null) {
                Spacer(Modifier.height(8.dp))
                MomentraPrimaryButton(label = GroupRoles.peopleTitle, onClick = onPeople)
            }
            people.forEachIndexed { i, row ->
                Row(
                    Modifier.fillMaxWidth().padding(vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(Modifier.size(36.dp).clip(CircleShape).background(MomentraTokens.Group), contentAlignment = Alignment.Center) {
                        Text(row.title.take(2).uppercase(), color = MomentraTokens.InkOnAccent, fontSize = 11.sp)
                    }
                    Column(Modifier.weight(1f)) {
                        Text(row.title + if (i == 0) " · You" else "", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                        GroupMuted(row.subtitle.ifBlank { "Member" })
                    }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        GroupMuted("Join another group")
        GroupField("Invite code", code, onCode, "Paste a /j/ code")
        MomentraPrimaryButton(label = "Preview invite", onClick = onPreview)
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = if (saving) "Joining…" else "Redeem invite", enabled = !saving, onClick = onRedeem)
        Spacer(Modifier.height(12.dp))
        MomentraPrimaryButton(label = "Mint invite", enabled = !saving, onClick = onMint)
        preview?.let { GroupStatusBanner(it) }
        minted?.let { GroupStatusBanner("Invite path ${GroupScreenCatalog.invitePathPrefix}$it") }
        error?.let { GroupStatusBanner(it) }
    }
}

@Composable
fun GroupToolSheet(
    kind: String,
    bundle: GroupTripBundle,
    onClose: () -> Unit,
    onQa: (String) -> Unit,
    returnToSetup: (() -> Unit)? = null,
) {
    val fail = GroupScreenCatalog.failClosed[kind]
        ?: when (kind) {
            "Live maps", "Travel map" -> GroupScreenCatalog.failClosed["Live maps"]
            "Live AI", "Trip intelligence", "Itinerary assistant" -> GroupScreenCatalog.failClosed["Live AI"]
            "Travel Inbox", "Gmail import" -> GroupScreenCatalog.failClosed["Gmail import"]
            else -> null
        }
    GroupSheet(title = kind, onClose = onClose, scene = "travel", returnToSetup = returnToSetup) {
        if (fail != null) {
            GroupHeroArt(if (kind.contains("intelligence", true) || kind.contains("AI", true)) "plan" else "trip", Modifier.fillMaxWidth().height(88.dp), 88.dp)
            GroupMuted(fail)
            return@GroupSheet
        }
        if (kind == "Daily briefing" || kind == "Day pass") {
            GroupMuted("Rules from saved trip records. Live maps and flight status stay unavailable.")
        }
        val rows: List<GroupNamedRow> = when (kind) {
            "Bookings" -> bundle.bookings
            "Tickets", "Document", "Travel wallet" -> bundle.bookings
            "People", "Travellers", "Group check-in" -> bundle.participants
            "Balances" -> bundle.settlements
            "Activity" -> bundle.activity
            "Action center" -> bundle.tasks
            "Group Fund" -> bundle.contributions
            "Packing", "My packing" -> bundle.packing
            "Itinerary" -> bundle.planning
            "Memories" -> bundle.memories
            else -> bundle.planning + bundle.bookings + bundle.expenses
        }
        if (rows.isEmpty()) GroupMuted("No saved $kind records.")
        rows.forEach {
            GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle.ifBlank { it.status }) }
            Spacer(Modifier.height(6.dp))
        }
        if (kind == "Bookings") MomentraPrimaryButton(label = "Add booking", onClick = { onQa("Booking") })
        if (kind == "Tickets" || kind == "Travel wallet") MomentraPrimaryButton(label = "Add document", onClick = { onQa("Document") })
        if (kind == "Packing") MomentraPrimaryButton(label = "Add packing", onClick = { onQa("Packing") })
        if (kind == "Itinerary") MomentraPrimaryButton(label = "Add itinerary", onClick = { onQa("Itinerary") })
    }
}

@Composable
fun GroupSettingsSheet(bundle: GroupTripBundle, onClose: () -> Unit, onOpen: (String) -> Unit, onChooseAnother: () -> Unit = {}) {
    GroupSheet(title = "Trip settings", onClose = onClose, scene = "travel") {
        GroupCard { Text(bundle.selected?.title ?: "Trip", color = MomentraTokens.Text); GroupMuted("Trip / Vacation") }
        listOf("Trip details", "Category budget", "Manage travellers", "Invite / QR", "Trip tools", GroupMasterCatalog.chooseAnother).forEach { row ->
            Spacer(Modifier.height(6.dp))
            GroupCard(onClick = {
                if (row == GroupMasterCatalog.chooseAnother) onChooseAnother() else onOpen(row)
            }) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MomentraCatalogueIcon(groupCatalogueId(row), row, MomentraTokens.Group, size = 18.dp)
                    Text(row, color = MomentraTokens.Text)
                }
            }
        }
    }
}

@Composable
fun GroupStorySheet(
    bundle: GroupTripBundle,
    index: Int,
    onIndex: (Int) -> Unit,
    onClose: () -> Unit,
) {
    val story = bundle.story
    val frames = mutableListOf((bundle.selected?.title ?: "Trip") to "${bundle.participants.size} travellers · ${bundle.memories.size} memories")
    bundle.planning.forEach { frames += it.title to it.subtitle }
    bundle.memories.forEach { frames += it.title to it.subtitle }
    if (story != null) frames += "Saved story" to "GET /v1/moments/:id/story"
    val i = index.coerceIn(0, (frames.size - 1).coerceAtLeast(0))
    val frameTitle = frames.getOrNull(i)?.first ?: "Trip"
    val frameDetail = frames.getOrNull(i)?.second ?: ""
    val reduce = rememberReduceMotion()
    var paused by remember { mutableStateOf(false) }
    LaunchedEffect(i, paused, reduce, frames.size) {
        if (reduce || paused || frames.size <= 1) return@LaunchedEffect
        delay(5000)
        onIndex((i + 1).coerceAtMost(frames.lastIndex))
    }
    DisposableEffect(Unit) { onDispose { } }
    GroupSheet(title = "Our trip", onClose = onClose, scene = "memory") {
        Row(Modifier.fillMaxWidth().padding(bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            frames.forEachIndexed { idx, _ ->
                Box(
                    Modifier
                        .weight(1f)
                        .height(4.dp)
                        .clip(RoundedCornerShape(99.dp))
                        .background(if (idx <= i) MomentraTokens.Group else Color(0xFF304D64)),
                )
            }
        }
        GroupMuted("PRIVATE GROUP STORY · ${i + 1} / ${frames.size.coerceAtLeast(1)}")
        Spacer(Modifier.height(12.dp))
        Box(Modifier.fillMaxWidth().height(180.dp), contentAlignment = Alignment.Center) {
            GroupDestinationScene(modifier = Modifier.fillMaxWidth().height(180.dp))
            GroupHeroArt("memory", Modifier.size(96.dp), 96.dp)
        }
        Spacer(Modifier.height(12.dp))
        Text(frameTitle, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold, fontSize = 22.sp)
        GroupMuted(frameDetail)
        Spacer(Modifier.height(16.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GroupCard(modifier = Modifier.weight(1f), onClick = { onIndex((i - 1).coerceAtLeast(0)) }) { Text("‹", color = MomentraTokens.Text) }
            GroupCard(modifier = Modifier.weight(1.4f), onClick = { paused = !paused }) {
                Text(if (paused) "▶ Play" else "❚❚ Pause", color = MomentraTokens.Text)
            }
            GroupCard(modifier = Modifier.weight(1f), onClick = { onIndex((i + 1).coerceAtMost(frames.lastIndex)) }) { Text("›", color = MomentraTokens.Text) }
        }
        Spacer(Modifier.height(8.dp))
        GroupMuted("Saved privately in Memory. Story playback stays on this trip.")
    }
}
