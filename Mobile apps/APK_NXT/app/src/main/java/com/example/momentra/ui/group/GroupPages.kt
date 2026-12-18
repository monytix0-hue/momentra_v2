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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.GroupMomentCard
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.data.repository.GroupTripBundle
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

@Composable
fun GroupEmptyPage(
    destination: ShellDestination,
    hasMoments: Boolean,
    onCreate: () -> Unit,
    onJoin: () -> Unit,
    onOpenSelector: () -> Unit,
    onFamily: (String) -> Unit,
) {
    val core = GroupMasterCatalog.emptyCore(destination)
    GroupPage {
        GroupMuted("GROUP · ${if (hasMoments) "NO ACTIVE MOMENT" else "NO GROUP MOMENTS"}")
        GroupH1(core.heading)
        Spacer(Modifier.height(12.dp))
        GroupEmptyHero(core.art, GroupMasterCatalog.emptyKicker.uppercase(), if (hasMoments && destination == ShellDestination.Moments) "Choose a Group Moment" else core.title, if (hasMoments) "Select an existing Moment or create another one." else core.copy)
        Spacer(Modifier.height(14.dp))
        if (hasMoments) {
            MomentraPrimaryButton(label = GroupMasterCatalog.openMoment, onClick = onOpenSelector)
        } else {
            MomentraPrimaryButton(label = GroupMasterCatalog.createMoment, onClick = onCreate)
        }
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = GroupMasterCatalog.joinInvite, onClick = onJoin)
        if (hasMoments) {
            Spacer(Modifier.height(8.dp))
            MomentraPrimaryButton(label = GroupMasterCatalog.createAnother, onClick = onCreate)
        }
        if (destination == ShellDestination.Pulse || destination == ShellDestination.Moments) {
            GroupH2(GroupMasterCatalog.findKind)
            GroupMasterCatalog.familyTiles.chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    row.forEach { tile ->
                        Column(
                            Modifier.weight(1f).height(120.dp).clip(RoundedCornerShape(16.dp)).background(MomentraTokens.Sheet).clickable { onFamily(tile.third) }.padding(12.dp),
                        ) {
                            GroupHeroArt(tile.second, Modifier.align(Alignment.End).size(64.dp), 64.dp)
                            Text(tile.first, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
            }
        } else if (destination == ShellDestination.Add) {
            GroupH2(GroupMasterCatalog.availableAfter)
            GroupCard {
                GroupMasterCatalog.addLockedRows.forEach { (label, icon) -> GroupLockedAddRow(label, icon) }
            }
        } else {
            GroupCard {
                GroupHeroArt(core.art, Modifier.fillMaxWidth().height(88.dp), 88.dp)
                Text(if (destination == ShellDestination.Life) GroupMasterCatalog.noActivity else GroupMasterCatalog.noMemories, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                GroupMuted(GroupMasterCatalog.nothingMissing)
            }
        }
    }
}

@Composable
fun GroupDraftPage(title: String, onContinue: () -> Unit, onExit: () -> Unit) {
    GroupPage {
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(24.dp))
                .background(Brush.linearGradient(listOf(Color(0xFF35294E), Color(0xFF1C2B40))))
                .padding(16.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(Modifier.weight(1f)) {
                    GroupMuted("DRAFT TRIP")
                    GroupH1(title.ifBlank { "Your new trip" })
                    GroupMuted("Finish setup whenever you’re ready.")
                }
                GroupHeroArt("trip", Modifier.size(108.dp), 108.dp)
            }
        }
        Spacer(Modifier.height(16.dp))
        MomentraPrimaryButton(label = "Continue setup", onClick = onContinue)
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Save & exit", onClick = onExit)
    }
}

@Composable
fun GroupPulsePage(
    bundle: GroupTripBundle,
    hideBalances: Boolean,
    onGear: () -> Unit,
    onQa: (String) -> Unit,
    onTool: (String) -> Unit,
    onInvite: () -> Unit,
    draftBanner: String? = null,
    onResumeDraft: () -> Unit = {},
    moneyMode: String = "Breakdown",
    onMoneyMode: (String) -> Unit = {},
    onOpenAdd: () -> Unit = {},
    hosted: List<Pair<String, String>> = emptyList(),
    selectedId: String? = null,
    onSelect: (String) -> Unit = {},
) {
    val trip = bundle.selected
    val start = bundle.tripStart()
    val end = bundle.tripEnd()
    val dest = bundle.setup.destinations()
    val phase = tripPhase(start, end, trip?.status.orEmpty())
    val budget = bundle.budgets.firstOrNull()
    val remaining = if (budget == null) "—" else hideMoney(hideBalances, remainingMoney(budget.amount, budget.spent))
    val spent = if (budget == null) "—" else hideMoney(hideBalances, budget.spent)
    val next = bundle.planning.firstOrNull()
    val cover = bundle.coverKey()
    val days = tripDayCount(start, end)
    val dayIndex = tripDayIndex(start, end)
    val stage = tripStage(trip?.status.orEmpty(), start, end)
    val packed = packedCount(bundle)
    GroupPage {
        if (hosted.size > 1) {
            GroupChipRow(hosted.map { it.second }, hosted.firstOrNull { it.first == selectedId }?.second ?: hosted.first().second) { label ->
                hosted.firstOrNull { it.second == label }?.first?.let(onSelect)
            }
        }
        if (!draftBanner.isNullOrBlank()) GroupDraftBanner(draftBanner, onResumeDraft)
        GroupHeading("Pulse", "Your trip at a glance", onGear)
        if (phase in listOf("Before trip", "Final preparation", "Departure day")) {
            GroupCard(onClick = { onQa("Packing") }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        MomentraCatalogueIcon("semantic-brief", "Packing", MomentraTokens.Group, size = 18.dp)
                        Text("Group packing", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    }
                    Text("$packed / ${bundle.packing.size}", color = MomentraTokens.Text)
                }
                Spacer(Modifier.height(8.dp))
                GroupProgressBar(if (bundle.packing.isEmpty()) 0f else packed.toFloat() / bundle.packing.size)
                Spacer(Modifier.height(6.dp))
                GroupMuted("${(bundle.packing.size - packed).coerceAtLeast(0)} remaining")
            }
            Spacer(Modifier.height(8.dp))
        }
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(Brush.linearGradient(listOf(Color(0xFF3B305A), Color(0xFF19273E))))
                .padding(14.dp),
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    MomentraCatalogueIcon("semantic-star", phase, MomentraTokens.Group, size = 16.dp)
                    Text(phase, color = MomentraTokens.Group, fontWeight = FontWeight.SemiBold)
                }
                GroupMuted(todayKey())
            }
            Text(phaseHeadline(phase), color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 22.sp)
            GroupMuted(trip?.title ?: "Trip")
        }
        GroupSurfaceStrip(GroupScreenCatalog.pulseStrip) { id ->
            when (id) {
                "packing" -> onQa("Packing")
                "wallet" -> onTool("Tickets")
                "fund" -> onTool("Group Fund")
                "activity" -> onTool("Activity")
                "intelligence" -> onTool("Trip intelligence")
                "brief" -> onTool("Daily briefing")
                "day pass" -> onTool("Day pass")
                "coordination" -> onTool("Group check-in")
                else -> onTool(id)
            }
        }
        Box(
            Modifier
                .fillMaxWidth()
                .height(210.dp)
                .clip(RoundedCornerShape(22.dp)),
        ) {
            if (cover == "mountain") {
                GroupDestinationScene(23, Modifier.fillMaxWidth().height(210.dp))
            } else {
                Box(Modifier.fillMaxWidth().height(210.dp).background(Color(0xFF1C2B40)), contentAlignment = Alignment.CenterEnd) {
                    GroupHeroArt(groupCoverArt(cover), Modifier.size(140.dp), 132.dp)
                }
            }
            Column(Modifier.padding(16.dp)) {
                Text("● $stage", color = Color(0xFF8DE6C0), fontSize = 12.sp)
                Text(trip?.title ?: "Trip", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 24.sp)
                Text(
                    listOf(dest.ifBlank { "Destinations appear after setup" }, "${bundle.participants.size} travellers").joinToString(" · "),
                    color = Color(0xFFD6EEE5),
                    fontSize = 12.sp,
                )
                val dates = listOf(dayKey(start), dayKey(end)).filter { it.isNotBlank() }.joinToString(" – ").ifBlank { "Dates not set" }
                Text(dates, color = Color(0xFFD6EEE5), fontSize = 12.sp)
                Text(
                    when {
                        stage == "Completed" -> "Trip complete"
                        stage == "Upcoming" || dayIndex == 0 -> "Ready to explore"
                        else -> "Day $dayIndex of $days"
                    },
                    color = Color.White,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 18.sp,
                )
            }
        }
        Spacer(Modifier.height(8.dp))
        GroupProgressBar(
            when {
                stage == "Completed" -> 1f
                days <= 0 || dayIndex == 0 -> 0f
                else -> dayIndex.toFloat() / days
            },
        )
        Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            bundle.participants.take(4).forEach { person ->
                Box(
                    Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(MomentraTokens.Group)
                        .padding(end = 4.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(person.title.take(2).uppercase(), color = MomentraTokens.InkOnAccent, fontSize = 10.sp)
                }
                Spacer(Modifier.padding(2.dp))
            }
            Spacer(Modifier.weight(1f))
            Text("Trip details ›", color = MomentraTokens.Group, modifier = Modifier.clickable(onClick = onGear))
        }
        GroupH2("Trip budgets")
        if (bundle.budgets.isEmpty()) {
            GroupMuted("No group budget saved yet.")
        } else {
            bundle.budgets.forEach { card ->
                GroupCard(onClick = { onQa("Budget") }) {
                    Text(hideMoney(hideBalances, card.amount), color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    GroupMuted("Spent ${hideMoney(hideBalances, card.spent)}")
                    Spacer(Modifier.height(6.dp))
                    GroupProgressBar(spentFraction(card.amount, card.spent))
                }
                Spacer(Modifier.height(6.dp))
            }
        }
        GroupCard(onClick = { onTool("Trip tools") }) {
            GroupMuted("Budget remaining")
            Text(remaining, color = MomentraTokens.Group, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            GroupMuted("Spent $spent")
            Spacer(Modifier.height(6.dp))
            GroupProgressBar(if (budget == null) 0f else spentFraction(budget.amount, budget.spent))
        }
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("Expense" to "Expense", "Itinerary" to "Itinerary", "Document" to "Tickets", "Memory" to "Capture").forEach { (k, label) ->
                Column(
                    Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(15.dp))
                        .background(Color(0xFF16283C))
                        .clickable { if (k == "Document") onTool("Tickets") else onQa(k) }
                        .padding(10.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    MomentraCatalogueIcon(groupCatalogueId(k), label, MomentraTokens.Group, size = 20.dp)
                    Spacer(Modifier.height(4.dp))
                    Text(label, color = MomentraTokens.Text, fontSize = 12.sp)
                }
            }
        }
        GroupH2("Up next")
        if (next == null) GroupMuted("No upcoming activities") else GroupCard {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MomentraCatalogueIcon("semantic-calendar", next.title, MomentraTokens.Group, size = 18.dp)
                Column {
                    Text(next.title, color = MomentraTokens.Text)
                    GroupMuted(next.subtitle)
                }
            }
        }
        GroupH2("Trip itinerary")
        if (days > 0) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                (1..days.coerceAtMost(7)).forEach { day ->
                    val on = day == dayIndex.coerceAtLeast(1)
                    Box(
                        Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (on) MomentraTokens.Group else UnifiedObsidian.Control)
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    ) {
                        Text("Day $day", color = if (on) MomentraTokens.InkOnAccent else MomentraTokens.Text, fontSize = 12.sp)
                    }
                }
            }
        }
        bundle.planning.take(6).forEach { row ->
            GroupCard { Text(row.title, color = MomentraTokens.Text); GroupMuted(row.subtitle) }
            Spacer(Modifier.height(6.dp))
        }
        if (bundle.planning.isEmpty()) GroupMuted("No itinerary saved yet.")
        GroupH2("Needs attention")
        val openTasks = bundle.tasks.filter { !it.status.equals("DONE", true) && !it.status.equals("COMPLETED", true) }
        if (openTasks.isEmpty()) GroupMuted("No open actions.")
        openTasks.take(4).forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.status) } }
        GroupH2("Money circle")
        GroupChipRow(GroupScreenCatalog.moneyCircleChips, moneyMode, onMoneyMode)
        when (moneyMode) {
            "Balances" -> {
                bundle.settlements.take(6).forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
                if (bundle.settlements.isEmpty()) GroupMuted("No settlements saved yet.")
            }
            "Members" -> bundle.participants.forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
            else -> {
                bundle.expenses.take(4).forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
                if (bundle.expenses.isEmpty()) GroupMuted("No shared expenses yet.")
            }
        }
        GroupH2("Trip intelligence")
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(MomentraTokens.Sheet)
                .clickable { onTool("Trip intelligence") }
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GroupHeroArt("plan", Modifier.size(72.dp), 72.dp)
            Column(Modifier.weight(1f).padding(start = 8.dp)) {
                Text("$remaining remaining", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                GroupMuted("Review upcoming bookings before adding more costs.")
                GroupMuted(GroupScreenCatalog.failClosed.getValue("Live AI"))
            }
        }
        GroupH2("Travel wallet")
        if (bundle.bookings.isEmpty()) {
            GroupTicketRow("No saved tickets yet", "Attach travel documents after a booking is saved") { onTool("Tickets") }
        } else {
            bundle.bookings.take(4).forEach {
                GroupTicketRow(it.title, it.subtitle.ifBlank { "Saved booking" }) { onTool("Tickets") }
                Spacer(Modifier.height(6.dp))
            }
        }
        GroupH2("Recent activity")
        bundle.activity.take(5).forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
        if (bundle.activity.isEmpty()) GroupMuted("No activity yet.")
        Spacer(Modifier.height(8.dp))
        GroupCard(onClick = onInvite) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MomentraCatalogueIcon("navigation-qr", "Invite", MomentraTokens.Group, size = 18.dp)
                Text("Invite / QR", color = MomentraTokens.Group)
            }
        }
        GroupCard(onClick = { onTool("Trip tools") }) { Text("Trip tools", color = MomentraTokens.Text) }
        visibleGroupError(bundle)?.let { GroupStatusBanner(it) }
    }
}

@Composable
fun GroupMomentsPage(
    bundle: GroupTripBundle,
    filter: String,
    onFilter: (String) -> Unit,
    onGear: () -> Unit,
    onModule: (String) -> Unit,
    onOpenAdd: () -> Unit = {},
    onSetup: () -> Unit = onGear,
    query: String = "",
    onQuery: (String) -> Unit = {},
) {
    val start = bundle.tripStart()
    val end = bundle.tripEnd()
    val days = tripDayCount(start, end)
    GroupPage {
        GroupSurfaceStrip(
            listOf("packing" to "Packing", "schedule" to "Itinerary", "bookings" to "Bookings", "wallet" to "Wallet", "directory" to "Directory"),
        ) { id ->
            when (id) {
                "packing" -> onModule("Packing")
                "schedule" -> onModule("Itinerary")
                "bookings" -> onModule("Bookings")
                "wallet" -> onModule("Tickets")
                else -> onModule("Trip directory")
            }
        }
        GroupHeading("Moments", bundle.selected?.title ?: "Trip workspace", onGear)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GroupCard(modifier = Modifier.weight(1f), onClick = { onModule("Activity") }) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    MomentraCatalogueIcon("semantic-clock", "Activity", MomentraTokens.Group, size = 16.dp)
                    Text("Activity", color = MomentraTokens.Text)
                }
            }
            GroupCard(modifier = Modifier.weight(1f), onClick = { onModule("Trip directory") }) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    MomentraCatalogueIcon("semantic-target", "Find", MomentraTokens.Group, size = 16.dp)
                    Text("Find any trip record", color = MomentraTokens.Text, fontSize = 12.sp)
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(Brush.linearGradient(listOf(Color(0xFF3B305A), Color(0xFF19273E))))
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text("TRIP WORKSPACE", color = MomentraTokens.Group, fontSize = 11.sp)
                Text("Manage every detail.", color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                GroupMuted("${bundle.setup.destinations().split(" · ").filter { it.isNotBlank() }.size} destinations · ${days.coerceAtLeast(0)} days")
            }
            GroupHeroArt("plan", Modifier.size(96.dp), 96.dp)
        }
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Column(Modifier.weight(1f)) { MomentraPrimaryButton(label = "＋ Quick add", onClick = onOpenAdd) }
            GroupCard(modifier = Modifier.weight(1f), onClick = onSetup) { Text("Trip setup", color = MomentraTokens.Text) }
        }
        GroupChipRow(GroupScreenCatalog.momentsChips, filter, onFilter)
        if (filter == "All" || filter == "Money") {
            val budget = bundle.budgets.firstOrNull()
            GroupCard {
                GroupMuted("Travel budget")
                Text(budget?.let { displayMoney(it.amount) } ?: "—", color = MomentraTokens.Text, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(6.dp))
                GroupProgressBar(if (budget == null) 0f else spentFraction(budget.amount, budget.spent))
                GroupMuted(if (budget == null) "No expenses recorded." else "${displayMoney(budget.spent)} spent")
            }
        }
        val sections = listOf(
            "Money" to listOf("Expenses" to bundle.expenses.size, "Contribute" to bundle.contributions.size, "Balances" to bundle.settlements.size),
            "Trip plans" to listOf("Itinerary" to bundle.planning.size, "Bookings" to bundle.bookings.size, "Packing" to bundle.packing.size, "Tasks" to bundle.tasks.size, "Polls" to bundle.polls.size),
            "People & documents" to listOf("People" to bundle.participants.size, "Tickets" to bundle.bookings.size),
            "Updates & memories" to listOf("Updates" to bundle.updates.size, "Memories" to bundle.memories.size),
        )
        sections.filter { filter == "All" || it.first == filter }.forEach { (title, tiles) ->
            GroupH2(title)
            tiles.chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { (name, count) ->
                        GroupCard(modifier = Modifier.weight(1f).height(115.dp), onClick = { onModule(name) }) {
                            Box(Modifier.size(36.dp).clip(CircleShape).background(Color(0xFF223346)), contentAlignment = Alignment.Center) {
                                MomentraCatalogueIcon(groupCatalogueId(name), name, MomentraTokens.Group, size = 18.dp)
                            }
                            Text(name, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                            GroupMuted("$count saved")
                        }
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
                Spacer(Modifier.height(8.dp))
            }
        }
        if (filter == "All" || filter == "Trip plans") {
            GroupH2("Day-wise itinerary")
            bundle.planning.forEach { row ->
                GroupCard { Text(row.title, color = MomentraTokens.Text); GroupMuted(row.subtitle) }
                Spacer(Modifier.height(6.dp))
            }
            if (bundle.planning.isEmpty()) GroupMuted("No itinerary saved yet.")
        }
        GroupH2("Recently saved")
        GroupField("Search saved entries", query, onQuery, "Search saved entries")
        val recent = (bundle.expenses + bundle.memories + bundle.bookings + bundle.planning)
            .filter { query.isBlank() || it.title.contains(query, true) || it.subtitle.contains(query, true) }
            .take(6)
        if (recent.isEmpty()) GroupMuted("No matching records")
        recent.forEach {
            GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) }
            Spacer(Modifier.height(6.dp))
        }
        GroupH2("Trip closure")
        MomentraPrimaryButton(label = if (tripStage(bundle.selected?.status.orEmpty(), start, end) == "Completed") "View trip summary" else "Finish & settle trip", onClick = { onModule("Trip closure") })
    }
}

@Composable
fun GroupAddPage(
    selectedFamily: Int,
    onFamily: (Int) -> Unit,
    onAction: (String) -> Unit,
    recent: List<GroupNamedRow>,
    tripName: String = "Trip",
    justSaved: GroupNamedRow? = null,
) {
    GroupPage {
        GroupSurfaceStrip(
            listOf("packing" to "Packing", "booking" to "Add booking", "inbox" to "Travel Inbox", "fund" to "Group Fund", "expense" to "Expense", "capture" to "Capture"),
        ) { id ->
            when (id) {
                "packing" -> onAction("Packing")
                "booking" -> onAction("Booking")
                "inbox" -> onAction("Document")
                "fund" -> onAction("Contribute")
                "expense" -> onAction("Expense")
                else -> onAction("Memory")
            }
        }
        GroupH1("Quick adds")
        GroupMuted(tripName)
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(MomentraTokens.Sheet)
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text("MAKE IT EASY", color = MomentraTokens.Group, fontSize = 11.sp)
                Text("What happened together?", color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                GroupMuted("Choose an action. Save it to your trip.")
            }
            GroupHeroArt("people", Modifier.size(96.dp), 96.dp)
        }
        Spacer(Modifier.height(10.dp))
        GroupScreenCatalog.qaFamilies.chunked(2).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEachIndexed { _, fam ->
                    val index = GroupScreenCatalog.qaFamilies.indexOf(fam)
                    val tone = groupFamilyTone(index)
                    Column(
                        Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(18.dp))
                            .background(tone.copy(alpha = 0.18f))
                            .clickable {
                                onFamily(index)
                                onAction(fam.third.first())
                            }
                            .padding(12.dp),
                    ) {
                        GroupFloatIllustration(groupFamilyScene(fam.first), fam.first, Modifier.fillMaxWidth().height(72.dp))
                        Text(fam.first, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                        GroupMuted(fam.second)
                        Text("›", color = tone, modifier = Modifier.align(Alignment.End))
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
            Spacer(Modifier.height(8.dp))
        }
        if (selectedFamily >= 0) {
            val fam = GroupScreenCatalog.qaFamilies[selectedFamily]
            GroupH2(fam.first)
            GroupModeGrid(fam.third, fam.third.first(), onAction)
        }
        GroupH2("Trip shortcuts")
        GroupScreenCatalog.shortcuts.chunked(3).forEachIndexed { rowIndex, row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEachIndexed { col, (action, label) ->
                    val tone = GroupTone[(rowIndex * 3 + col) % GroupTone.size]
                    Column(
                        Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(16.dp))
                            .background(MomentraTokens.Card)
                            .clickable { onAction(action) }
                            .padding(10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Box(Modifier.size(42.dp).clip(CircleShape).background(tone), contentAlignment = Alignment.Center) {
                            MomentraCatalogueIcon(groupCatalogueId(action), label, Color(0xFF172438), size = 18.dp)
                        }
                        Spacer(Modifier.height(6.dp))
                        Text(label, color = MomentraTokens.Text, fontSize = 12.sp)
                    }
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
            Spacer(Modifier.height(8.dp))
        }
        GroupH2("Recently saved")
        recent.take(3).forEachIndexed { i, row ->
            GroupCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(Modifier.size(36.dp).clip(CircleShape).background(GroupTone[i % GroupTone.size]), contentAlignment = Alignment.Center) {
                        MomentraCatalogueIcon(groupCatalogueId(row.title), row.title, Color(0xFF172438), size = 16.dp)
                    }
                    Column(Modifier.weight(1f)) {
                        Text(row.title, color = MomentraTokens.Text)
                        GroupMuted(row.subtitle)
                    }
                    Text("›", color = MomentraTokens.Muted)
                }
            }
            Spacer(Modifier.height(6.dp))
        }
        justSaved?.let { saved ->
            Spacer(Modifier.height(8.dp))
            GroupCard {
                GroupMuted("JUST SAVED")
                Text(saved.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}

@Composable
fun GroupLifePage(
    bundle: GroupTripBundle,
    period: String,
    onPeriod: (String) -> Unit,
    onGear: () -> Unit,
    onTool: (String) -> Unit,
    hideBalances: Boolean = false,
) {
    val done = itineraryDone(bundle)
    val start = bundle.tripStart()
    val end = bundle.tripEnd()
    val days = tripDayCount(start, end)
    val packed = packedCount(bundle)
    GroupPage {
        GroupHeading("Life", "Your trip in perspective", onGear)
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(Brush.linearGradient(listOf(Color(0xFF21483F), Color(0xFF142C3A))))
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text("TRAVEL JOURNEY", color = MomentraTokens.Group, fontSize = 11.sp)
                Text("Every day counts.", color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                Text("$done / ${bundle.planning.size}", color = MomentraTokens.Text, fontSize = 28.sp, fontWeight = FontWeight.Bold)
                GroupMuted("Activities completed")
                Spacer(Modifier.height(8.dp))
                GroupProgressBar(if (bundle.planning.isEmpty()) 0f else done.toFloat() / bundle.planning.size)
            }
            GroupHeroArt("trip", Modifier.size(96.dp), 96.dp)
        }
        if (bundle.budgets.isNotEmpty()) {
            GroupH2("Trip budgets")
            bundle.budgets.forEach { card ->
                GroupCard {
                    Text(hideMoney(hideBalances, card.amount), color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    GroupMuted("Spent ${hideMoney(hideBalances, card.spent)}")
                    GroupProgressBar(spentFraction(card.amount, card.spent))
                }
                Spacer(Modifier.height(6.dp))
            }
        }
        GroupChipRow(GroupScreenCatalog.lifeChips, period, onPeriod)
        when (period) {
            "Money" -> {
                GroupH2("Planned vs actual")
                bundle.budgets.forEach { card ->
                    GroupCard {
                        Text(card.currency, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                        GroupMuted("${hideMoney(hideBalances, card.spent)} spent of ${hideMoney(hideBalances, card.amount)}")
                        GroupProgressBar(spentFraction(card.amount, card.spent))
                    }
                }
                GroupH2("Money circle")
                bundle.expenses.take(6).forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
                if (bundle.expenses.isEmpty()) GroupMuted("No expenses in this currency")
            }
            "People" -> {
                GroupH2("Participation")
                bundle.participants.forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
                if (bundle.participants.isEmpty()) GroupMuted("No travellers saved yet.")
            }
            "Journey" -> {
                GroupH2("Day-wise progress")
                if (days > 0) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        (1..days.coerceAtMost(7)).forEach { day ->
                            Box(Modifier.clip(RoundedCornerShape(12.dp)).background(UnifiedObsidian.Control).padding(horizontal = 10.dp, vertical = 8.dp)) {
                                Text("Day $day", color = MomentraTokens.Text, fontSize = 12.sp)
                            }
                        }
                    }
                }
                bundle.planning.forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
                GroupH2("Places explored")
                val dest = bundle.setup.destinations()
                if (dest.isBlank()) GroupMuted("Saved places stay on this trip.")
                else dest.split(" · ").forEachIndexed { i, place ->
                    Box(Modifier.fillMaxWidth().height(120.dp).clip(RoundedCornerShape(16.dp))) {
                        GroupDestinationScene(60 + i, Modifier.fillMaxWidth().height(120.dp))
                        Text(place, color = Color.White, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(12.dp))
                    }
                    Spacer(Modifier.height(8.dp))
                }
            }
            else -> {
                GroupH2("At a glance")
                GroupCard {
                    Text("${bundle.expenses.size} expenses", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    GroupMuted("${bundle.planning.size} plans · ${bundle.tasks.size} tasks · ${bundle.bookings.size} bookings")
                }
                GroupH2("Category budget")
                bundle.budgets.forEach { card ->
                    GroupCard {
                        Text(card.currency, color = MomentraTokens.Text)
                        GroupMuted("${hideMoney(hideBalances, card.spent)} / ${hideMoney(hideBalances, card.amount)}")
                        GroupProgressBar(spentFraction(card.amount, card.spent))
                    }
                }
                GroupH2("Travel reminders")
                bundle.bookings.take(4).forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
                if (bundle.bookings.isEmpty()) GroupMuted("No saved booking times.")
                GroupMuted(GroupScreenCatalog.failClosed.getValue("Live maps"))
                GroupMuted(GroupScreenCatalog.failClosed.getValue("Live flight status"))
            }
        }
        GroupH2("Trip directory")
        GroupCard(onClick = { onTool("Trip directory") }) { Text("Find any trip record", color = MomentraTokens.Group) }
        GroupH2("Packing progress")
        GroupCard(onClick = { onQaPacking(onTool) }) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Group packing", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                Text("$packed / ${bundle.packing.size}", color = MomentraTokens.Text)
            }
            Spacer(Modifier.height(6.dp))
            GroupProgressBar(if (bundle.packing.isEmpty()) 0f else packed.toFloat() / bundle.packing.size)
            GroupMuted("${(bundle.packing.size - packed).coerceAtLeast(0)} remaining")
        }
        GroupCard(onClick = { onTool("Travel reminders") }) { Text("Open reminders", color = MomentraTokens.Group) }
    }
}

private fun onQaPacking(onTool: (String) -> Unit) = onTool("Packing")

@Composable
fun GroupMemoryPage(
    bundle: GroupTripBundle,
    filter: String,
    onFilter: (String) -> Unit,
    onGear: () -> Unit,
    onStory: () -> Unit,
    onCapture: () -> Unit,
    hideBalances: Boolean = false,
    onTool: (String) -> Unit = {},
) {
    val start = bundle.tripStart()
    val end = bundle.tripEnd()
    val days = tripDayCount(start, end)
    val budget = bundle.budgets.firstOrNull()
    GroupPage {
        GroupHeading("Memory", "Your travel journal", onGear)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            StoryCircle("Capture", "navigation-camera", true, onCapture)
            StoryCircle("Our trip", "semantic-heart", false, onStory)
            if (days > 0) {
                (1..days.coerceAtMost(4)).forEach { day ->
                    StoryCircle("Day $day", if (day == 1) "semantic-plane" else "semantic-mountain", false, onStory)
                }
            }
            StoryCircle("Money", "semantic-wallet", false, onStory)
        }
        Box(Modifier.fillMaxWidth().height(168.dp).clip(RoundedCornerShape(20.dp))) {
            GroupDestinationScene(72, Modifier.fillMaxWidth().height(168.dp))
            Column(Modifier.padding(14.dp)) {
                Text("YOUR TRAVEL STORY", color = MomentraTokens.Group, fontSize = 11.sp)
                Text(bundle.selected?.title ?: "Trip", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 22.sp)
                Text("${if (days > 0) "$days days" else "Dates not set"} · ${bundle.participants.size} travellers · ${bundle.memories.size} memories", color = Color(0xFFD6EEE5), fontSize = 12.sp)
                Spacer(Modifier.height(8.dp))
                MomentraPrimaryButton(label = "▶ Relive our trip", onClick = onStory)
            }
        }
        GroupChipRow(GroupScreenCatalog.memoryChips, filter, onFilter)
        val rows = when (filter) {
            "Milestones" -> bundle.memories.filter { it.subtitle.contains("MILESTONE", true) || it.title.contains("milestone", true) }
            "Gallery" -> bundle.memories
            "Saved stories" -> if (bundle.story != null) listOf(GroupNamedRow("story", bundle.selected?.title ?: "Trip", "Saved story")) else emptyList()
            else -> bundle.memories
        }
        if (filter == "All" || filter == "Gallery") {
            GroupH2("Albums")
            if (bundle.memories.isEmpty()) GroupMuted("No memories saved yet.")
        }
        rows.forEach {
            GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) }
            Spacer(Modifier.height(6.dp))
        }
        if (filter == "All") {
            GroupH2("Milestones")
            val miles = bundle.memories.filter { it.subtitle.contains("MILESTONE", true) || it.title.contains("milestone", true) }
            if (miles.isEmpty()) GroupMuted("No milestones saved yet.")
            miles.forEach { GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) } }
        }
        GroupH2("Trip reflection")
        bundle.budgets.forEach { card ->
            GroupCard {
                    Text(hideMoney(hideBalances, card.amount), color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    GroupMuted("Spent ${hideMoney(hideBalances, card.spent)}")
            }
            Spacer(Modifier.height(6.dp))
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            GroupSpendRing(if (budget == null) 0f else spentFraction(budget.amount, budget.spent), "spent")
            Column(Modifier.padding(start = 12.dp)) {
                GroupMuted("Total spent")
                val spent = budget?.spent ?: bundle.finance.spentLabel()
                Text(if (spent.isBlank()) "—" else hideMoney(hideBalances, spent), color = MomentraTokens.Text, fontSize = 20.sp)
                Spacer(Modifier.height(8.dp))
                MomentraPrimaryButton(label = "Relive money story", onClick = onStory)
            }
        }
        GroupH2("Trip directory")
        GroupCard(onClick = { onTool("Trip directory") }) { Text("Find any trip record", color = MomentraTokens.Group) }
    }
}

@Composable
private fun StoryCircle(label: String, icon: String, dashed: Boolean, onClick: () -> Unit) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.clickable(onClick = onClick)) {
        Box(
            Modifier
                .size(52.dp)
                .clip(CircleShape)
                .background(if (dashed) Color.Transparent else MomentraTokens.Group)
                .padding(2.dp),
            contentAlignment = Alignment.Center,
        ) {
            MomentraCatalogueIcon(icon, label, if (dashed) MomentraTokens.Group else Color(0xFF182B40), size = 20.dp)
        }
        Text(label, color = MomentraTokens.Text, fontSize = 11.sp)
    }
}

@Composable
fun GroupFamilyListPage(moments: List<GroupMomentCard>, onOpen: (GroupMomentCard) -> Unit, onCreate: () -> Unit, onOpenSelector: () -> Unit) {
    GroupPage {
        GroupH1("Your Group Moments")
        GroupMuted("Select an existing Moment or create another one.")
        moments.forEach { moment ->
            GroupCard(onClick = { onOpen(moment) }) {
                Text(moment.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                GroupMuted("${GroupMasterCatalog.typeLabel(moment)} · ${moment.status} · ${moment.participantCount} people")
            }
            Spacer(Modifier.height(6.dp))
        }
        MomentraPrimaryButton(label = GroupMasterCatalog.openMoment, onClick = onOpenSelector)
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = GroupMasterCatalog.createAnother, onClick = onCreate)
    }
}
