package com.example.momentra.ui.group

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.UnifiedObsidian

data class GroupSetupDraft(
    val step: Int = 0,
    val name: String = "",
    val style: String = "Friends",
    val scope: String = "Domestic",
    val destinations: List<String> = emptyList(),
    val destInput: String = "",
    val start: String = "",
    val end: String = "",
    val zone: String = "Asia/Kolkata",
    val currency: String = "INR",
    val budget: String = "0",
    val split: String = "Equal",
    val cover: String = "mountain",
    val role: String = "Member",
    val traveller: String = "",
    val travellers: List<String> = emptyList(),
    val momentId: String? = null,
)

fun GroupSetupDraft.datesOk(): Boolean =
    name.trim().isNotEmpty() && start.isNotBlank() && end.isNotBlank() && end >= start

@Composable
fun GroupSetupSheet(
    draft: GroupSetupDraft,
    people: List<GroupNamedRow>,
    saving: Boolean,
    error: String?,
    onDraft: (GroupSetupDraft) -> Unit,
    onNext: () -> Unit,
    onBack: () -> Unit,
    onSkip: () -> Unit,
    onExit: () -> Unit,
    onDiscard: () -> Unit,
    onActivate: () -> Unit,
    onInvite: () -> Unit,
    onBudget: () -> Unit,
    onTool: (String) -> Unit = {},
    bookings: Int = 0,
    packing: Int = 0,
) {
    val n = draft.step.coerceIn(0, 4)
    val title = GroupScreenCatalog.setupSteps[n]
    val intro = listOf(
        "Where are we headed?",
        "Bring your people along.",
        "Plan what you want to spend.",
        "Make the journey easier.",
        "Your trip, all in one place.",
    )[n]
    val art = listOf("trip", "people", "money", "plan", "memory")[n]
    var picker by remember { mutableStateOf<String?>(null) }
    var query by remember { mutableStateOf("") }
    if (picker != null) {
        val items = when (picker) {
            "zone" -> GroupScreenCatalog.zones
            "currency" -> GroupScreenCatalog.currencies
            else -> emptyList()
        }.filter { query.isBlank() || it.contains(query, true) }
        GroupSheet(title = "Choose", onClose = { picker = null; query = "" }) {
            GroupField("Search", query, { query = it }, "Search")
            items.forEach { value ->
                GroupCard(onClick = {
                    onDraft(if (picker == "zone") draft.copy(zone = value) else draft.copy(currency = value))
                    picker = null
                    query = ""
                }) { Text(value, color = MomentraTokens.Text) }
                Spacer(Modifier.height(6.dp))
            }
        }
        return
    }
    GroupSheet(
        title = "Trip setup",
        onClose = onExit,
        footer = {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                GroupCard(modifier = Modifier.weight(1f), onClick = onBack) {
                    Text(if (n == 0) "Save & exit" else "Back", color = MomentraTokens.Text)
                }
                GroupCard(modifier = Modifier.weight(1f), onClick = { if (n == 4) onActivate() else onNext() }) {
                    Text(if (n == 4) "Activate trip" else "Continue", color = MomentraTokens.Group, fontWeight = FontWeight.SemiBold)
                }
            }
        },
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            GroupMuted("STEP ${n + 1} OF 5")
            Text("Save & exit", color = MomentraTokens.Group, modifier = Modifier.clickable(onClick = onExit))
        }
        Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            GroupScreenCatalog.setupSteps.forEachIndexed { i, _ ->
                Box(
                    Modifier
                        .weight(1f)
                        .height(6.dp)
                        .clip(RoundedCornerShape(99.dp))
                        .background(if (i <= n) MomentraTokens.Group else Color(0xFF285853)),
                )
            }
        }
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(Brush.linearGradient(listOf(Color(0xFF35294E), Color(0xFF1C2B40))))
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text("TRIP / VACATION", color = MomentraTokens.Muted, fontSize = 11.sp)
                GroupH1(title)
                GroupMuted(intro)
            }
            GroupHeroArt(art, Modifier.size(96.dp), 96.dp)
        }
        Spacer(Modifier.height(8.dp))
        when (n) {
            0 -> {
                GroupField("Trip name *", draft.name, { onDraft(draft.copy(name = it)) }, "e.g. Japan with friends")
                GroupMuted("Trip style")
                StyleChips(GroupScreenCatalog.setupStyles, draft.style) { onDraft(draft.copy(style = it)) }
                GroupMuted("Where are you travelling?")
                StyleChips(listOf("Domestic" to "domestic", "International" to "international"), draft.scope) {
                    onDraft(draft.copy(scope = it))
                }
                GroupMuted("Destinations · Optional · add as many as you like")
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Column(Modifier.weight(1f)) {
                        GroupField("City or place", draft.destInput, { onDraft(draft.copy(destInput = it)) })
                    }
                    Box(
                        Modifier
                            .size(48.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(MomentraTokens.Group)
                            .clickable {
                                val next = draft.destInput.trim()
                                if (next.isNotEmpty() && draft.destinations.none { it.equals(next, true) }) {
                                    onDraft(draft.copy(destinations = draft.destinations + next, destInput = ""))
                                }
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        MomentraCatalogueIcon("navigation-add", "Add destination", MomentraTokens.InkOnAccent, size = 18.dp)
                    }
                }
                draft.destinations.forEach { place ->
                    GroupCard(onClick = { onDraft(draft.copy(destinations = draft.destinations - place)) }) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            MomentraCatalogueIcon("semantic-mountain", place, MomentraTokens.Group, size = 16.dp)
                            Text("$place ×", color = MomentraTokens.Text)
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Column(Modifier.weight(1f)) { GroupField("Start date *", draft.start, { onDraft(draft.copy(start = it)) }, "YYYY-MM-DD") }
                    Column(Modifier.weight(1f)) { GroupField("Return date *", draft.end, { onDraft(draft.copy(end = it)) }, "YYYY-MM-DD") }
                }
                GroupSelector("Trip time zone", draft.zone, "semantic-clock") { picker = "zone" }
                GroupMuted("Cover style")
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("mountain" to "Mountain", "city" to "City", "people" to "Together").forEach { (key, label) ->
                        Column(
                            Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(16.dp))
                                .background(if (draft.cover == key) Color(0xFF193B50) else UnifiedObsidian.Control)
                                .clickable { onDraft(draft.copy(cover = key)) }
                                .padding(8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            GroupHeroArt(groupCoverArt(key), Modifier.size(72.dp), 72.dp)
                            Text(label, color = MomentraTokens.Text, fontSize = 12.sp)
                        }
                    }
                }
            }
            1 -> {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    MomentraCatalogueIcon("semantic-people", "Travellers", MomentraTokens.Group, size = 22.dp)
                    Column {
                        Text("${people.size + draft.travellers.size} travellers", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                        GroupMuted("Including guests")
                    }
                }
                SetupToolTile("Invite / QR", "Share a /j/ link and manage roles", "invite", onInvite)
                GroupField("Add a traveller", draft.traveller, { onDraft(draft.copy(traveller = it)) }, "Name")
                GroupChipRow(GroupScreenCatalog.setupRoles, draft.role) { onDraft(draft.copy(role = it)) }
                GroupCard(onClick = {
                    val name = draft.traveller.trim()
                    if (name.isNotEmpty()) onDraft(draft.copy(travellers = draft.travellers + name, traveller = ""))
                }) { Text("Add traveller", color = MomentraTokens.Group) }
                people.forEachIndexed { i, row ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(Modifier.size(36.dp).clip(CircleShape).background(MomentraTokens.Group), contentAlignment = Alignment.Center) {
                            Text(row.title.take(2).uppercase(), color = MomentraTokens.InkOnAccent, fontSize = 11.sp)
                        }
                        Column(Modifier.weight(1f)) {
                            Text(row.title + if (i == 0) " · You" else "", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                            GroupMuted(row.subtitle.ifBlank { "Member" })
                        }
                    }
                }
                draft.travellers.forEach { name ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Box(Modifier.size(36.dp).clip(CircleShape).background(MomentraTokens.Group), contentAlignment = Alignment.Center) {
                            Text(name.take(2).uppercase(), color = MomentraTokens.InkOnAccent, fontSize = 11.sp)
                        }
                        Column {
                            Text(name, color = MomentraTokens.Text)
                            GroupMuted("Local until saved")
                        }
                    }
                }
                SetupToolTile("My packing profile", "Private age band and dependents", "lock") { onTool("Packing profile") }
            }
            2 -> {
                GroupSelector("Base currency", draft.currency, "semantic-wallet") { picker = "currency" }
                SetupToolTile("Group budgets", if (draft.budget.isBlank() || draft.budget == "0") "Set limits in multiple currencies" else com.example.momentra.ui.money.formatGroupedAmount(draft.budget), "budget", onBudget)
                SetupToolTile("My budget", "Private · only you can see this", "lock") { onTool("My budget") }
                GroupMuted("Default split style")
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("Equal", "Exact", "Percentage", "Shares").forEach { split ->
                        Column(
                            Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(14.dp))
                                .background(if (draft.split == split) MomentraTokens.Group else UnifiedObsidian.Control)
                                .clickable { onDraft(draft.copy(split = split)) }
                                .padding(8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Box(Modifier.size(24.dp)) {
                                GroupSplitArt(split, if (draft.split == split) MomentraTokens.InkOnAccent else MomentraTokens.Text, Modifier.size(24.dp), 24.dp)
                            }
                            Text(split, color = if (draft.split == split) MomentraTokens.InkOnAccent else MomentraTokens.Text, fontSize = 11.sp)
                        }
                    }
                }
                SetupToolTile("Group Fund", "Optional shared cash pool", "money") { onTool("Group Fund") }
                GroupMuted("Different currencies stay separate. Adding a booking does not automatically record an expense.")
            }
            3 -> {
                SetupToolTile("Add a booking", "$bookings saved · Flights, hotels and more", "booking") { onTool("Booking") }
                SetupToolTile("Tickets & travel documents", "Attach multiple PDFs or images", "document") { onTool("Tickets") }
                SetupToolTile("Packing preferences", "Age band and trip conditions · private", "people") { onTool("Packing profile") }
                SetupToolTile("My packing", "Private checklist and suggestions", "lock") { onTool("My packing") }
                SetupToolTile("Group packing", "$packing shared items", "packing") { onTool("Packing") }
                SetupToolTile("Plan a day", "Itinerary entries", "itinerary") { onTool("Itinerary") }
                SetupToolTile("Reminders", "In-app check-in and checkout reminders", "history") { onTool("Travel reminders") }
                GroupMuted("All optional. Add or change these after activation.")
            }
            else -> {
                Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                    GroupHeroArt(groupCoverArt(draft.cover), Modifier.size(108.dp), 108.dp)
                    Text(draft.name.ifBlank { "Your new trip" }, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold, fontSize = 20.sp)
                    GroupMuted("${draft.style} · ${draft.scope}")
                    Text("${draft.start} → ${draft.end}", color = MomentraTokens.Text)
                    GroupMuted(draft.destinations.joinToString(" · ").ifBlank { "No destinations yet" })
                }
                SetupReviewRow("people", "Travellers", "${people.size + draft.travellers.size} people") { onDraft(draft.copy(step = 1)) }
                SetupReviewRow("budget", "Group budgets", if (draft.budget.isBlank()) "Not set" else com.example.momentra.ui.money.formatGroupedAmount(draft.budget)) { onDraft(draft.copy(step = 2)) }
                SetupReviewRow("booking", "Bookings", "$bookings saved") { onDraft(draft.copy(step = 3)) }
                SetupReviewRow("packing", "Shared packing", "$packing items") { onDraft(draft.copy(step = 3)) }
                GroupCard(onClick = { onDraft(draft.copy(step = 0)) }) { Text("Edit trip details", color = MomentraTokens.Text) }
                GroupMuted("Your private budget and personal packing will never appear in this group review.")
            }
        }
        if (n in 1..3) {
            Spacer(Modifier.height(8.dp))
            GroupCard(onClick = onSkip) { Text("Skip for now", color = MomentraTokens.Muted) }
        }
        GroupCard(onClick = onDiscard) { Text("Discard draft", color = MomentraTokens.Muted) }
        if (saving) GroupMuted("Saving…")
        error?.let { GroupStatusBanner(it) }
    }
}

@Composable
private fun StyleChips(items: List<Pair<String, String>>, selected: String, onSelect: (String) -> Unit) {
    items.chunked(2).forEach { row ->
        Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            row.forEach { (label, icon) ->
                val on = label == selected
                Row(
                    Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (on) MomentraTokens.Group else UnifiedObsidian.Control)
                        .clickable { onSelect(label) }
                        .padding(horizontal = 10.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    MomentraCatalogueIcon(groupCatalogueId(icon), label, if (on) MomentraTokens.InkOnAccent else MomentraTokens.Group, size = 16.dp)
                    Text(label, color = if (on) MomentraTokens.InkOnAccent else MomentraTokens.Text, fontSize = 12.sp)
                }
            }
            if (row.size == 1) Spacer(Modifier.weight(1f))
        }
    }
}

@Composable
private fun SetupToolTile(title: String, subtitle: String, icon: String, onClick: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Control)
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(Modifier.size(40.dp).clip(RoundedCornerShape(12.dp)).background(Color(0xFF223346)), contentAlignment = Alignment.Center) {
            MomentraCatalogueIcon(groupCatalogueId(icon), title, MomentraTokens.Group, size = 18.dp)
        }
        Column(Modifier.weight(1f)) {
            Text(title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
            GroupMuted(subtitle)
        }
        Text("›", color = MomentraTokens.Muted, fontSize = 18.sp)
    }
    Spacer(Modifier.height(6.dp))
}

@Composable
private fun SetupReviewRow(icon: String, title: String, subtitle: String, onClick: () -> Unit) {
    SetupToolTile(title, subtitle, icon, onClick)
}
