package com.example.momentra.ui.group

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.momentra.data.repository.GroupFamilyBundle
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.money.formatGroupedAmount
import com.example.momentra.ui.theme.MomentraTokens

@Composable
fun GroupMoneyCircle(
    bundle: GroupFamilyBundle,
    hideBalances: Boolean,
    mode: String,
    onMode: (String) -> Unit,
) {
    GroupH2("Money")
    GroupChipRow(GroupVerticalCatalog.moneyCircle, mode, onMode)
    val spent = bundle.base.budgets.firstOrNull()?.spent ?: "0"
    val amount = bundle.base.budgets.firstOrNull()?.amount ?: "0"
    when (mode) {
        "Balances" -> {
            GroupMuted(if (hideBalances) "Balances are hidden." else "Posted expenses and contributions stay on this moment.")
            bundle.base.settlements.take(6).forEach {
                GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(if (hideBalances) "••••" else it.subtitle) }
                Spacer(Modifier.height(6.dp))
            }
            if (bundle.base.settlements.isEmpty()) GroupMuted("No settlements yet.")
        }
        "Members" -> {
            bundle.base.participants.take(8).forEach {
                GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) }
                Spacer(Modifier.height(6.dp))
            }
            if (bundle.base.participants.isEmpty()) GroupMuted("No members yet.")
        }
        else -> {
            GroupCard {
                Text(if (hideBalances) "••••" else formatGroupedAmount(amount), color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                GroupMuted(if (hideBalances) "Spent hidden" else "Spent ${formatGroupedAmount(spent)}")
                GroupMuted(GroupVerticalCatalog.payments)
            }
            bundle.base.expenses.take(5).forEach {
                Spacer(Modifier.height(6.dp))
                GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(if (hideBalances) "••••" else it.subtitle) }
            }
        }
    }
}

@Composable
fun GroupVerticalPulsePage(
    adapter: GroupVerticalAdapter,
    bundle: GroupFamilyBundle,
    hideBalances: Boolean,
    moneyMode: String,
    onMoneyMode: (String) -> Unit,
    collection: List<com.example.momentra.data.repository.GroupMomentCard>,
    onSelect: (String) -> Unit,
    onGear: () -> Unit,
    onPeople: () -> Unit,
    onInvite: () -> Unit,
    onTool: (String) -> Unit,
) {
    val moment = bundle.base.selected
    GroupPage {
        GroupHeading(adapter.heading, moment?.title ?: adapter.pulseCopy, onGear)
        GroupMuted(adapter.kicker)
        GroupMuted(adapter.pulseCopy)
        if (!adapter.collectionTitle.isNullOrBlank()) {
            GroupH2(adapter.collectionTitle)
            if (collection.isEmpty()) GroupMuted("No saved communities yet.")
            collection.forEach { row ->
                GroupCard(onClick = { onSelect(row.id) }) {
                    Text(row.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    GroupMuted("${GroupMasterCatalog.typeLabel(row)} · ${row.status}")
                }
                Spacer(Modifier.height(6.dp))
            }
        }
        GroupSurfaceStrip(
            listOf("people" to GroupRoles.peopleTitle, "invite" to "Invite / QR") + adapter.momentsTiles,
            onOpen = { id ->
                when (id) {
                    "people" -> onPeople()
                    "invite" -> onInvite()
                    else -> onTool(id)
                }
            },
        )
        RowStats(adapter, bundle)
        GroupMoneyCircle(bundle, hideBalances, moneyMode, onMoneyMode)
        GroupMuted(adapter.failClosed["Live maps"] ?: GroupVerticalCatalog.liveMaps)
        if (moment?.status.equals("DRAFT", true) == true) {
            GroupDraftBanner(title = moment?.title.orEmpty(), onResume = onGear)
        }
    }
}

@Composable
private fun RowStats(adapter: GroupVerticalAdapter, bundle: GroupFamilyBundle) {
    val members = bundle.base.participants.size
    val records = adapter.recordKinds.sumOf { bundle.kind(it).size }
    val polls = bundle.base.polls.size
    GroupH2("Now")
    GroupCard {
        Text("$members members · $records specialist records · $polls polls", color = MomentraTokens.Text)
        GroupMuted(bundle.base.activity.firstOrNull()?.title ?: "No group activity yet")
    }
}

@Composable
fun GroupVerticalMomentsPage(
    adapter: GroupVerticalAdapter,
    bundle: GroupFamilyBundle,
    onGear: () -> Unit,
    onTool: (String) -> Unit,
    onPeople: () -> Unit,
) {
    GroupPage {
        GroupHeading(adapter.heading, "Manage this moment", onGear)
        adapter.momentsTiles.chunked(2).forEach { row ->
            row.forEach { tile ->
                GroupCard(onClick = { if (tile.first == "People") onPeople() else onTool(tile.first) }) {
                    Text(tile.first, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    val kind = GroupVerticalCatalog.recordKind(tile.first.dropLast(1).let { if (tile.first.endsWith("s")) tile.first.dropLast(1) else tile.first })
                    val count = when (tile.first) {
                        "Money" -> bundle.base.expenses.size
                        "People" -> bundle.base.participants.size
                        "Memories" -> bundle.base.memories.size
                        "Rules" -> bundle.livingRules.size
                        else -> bundle.kind(GroupVerticalCatalog.recordKind(tile.first.trimEnd('s')).ifBlank { tile.first.lowercase() }).size
                    }
                    GroupMuted("$count saved")
                }
                Spacer(Modifier.height(6.dp))
            }
        }
    }
}

@Composable
fun GroupVerticalAddPage(
    adapter: GroupVerticalAdapter,
    selectedFamily: Int,
    onFamily: (Int) -> Unit,
    onAction: (String) -> Unit,
    recent: List<GroupNamedRow>,
    momentName: String,
) {
    GroupPage {
        GroupH1(adapter.heading)
        GroupMuted("SMALL STEPS · $momentName")
        adapter.addFamilies.forEachIndexed { index, family ->
            GroupCard(onClick = { onFamily(if (selectedFamily == index) -1 else index) }) {
                Text(family.first, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                GroupMuted(family.second)
            }
            Spacer(Modifier.height(6.dp))
            if (selectedFamily == index) {
                family.third.forEach { action ->
                    GroupTicketRow(action, family.first, onClick = { onAction(action) })
                    Spacer(Modifier.height(6.dp))
                }
            }
        }
        if (recent.isNotEmpty()) {
            GroupH2("Recent")
            recent.take(4).forEach {
                GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) }
                Spacer(Modifier.height(6.dp))
            }
        }
    }
}

@Composable
fun GroupVerticalLifePage(
    adapter: GroupVerticalAdapter,
    bundle: GroupFamilyBundle,
    period: String,
    onPeriod: (String) -> Unit,
    hideBalances: Boolean,
    onGear: () -> Unit,
    onTool: (String) -> Unit,
) {
    GroupPage {
        GroupHeading(adapter.heading, if (adapter.family == "community") "Current and upcoming activity" else "How it is going", onGear)
        GroupChipRow(adapter.lifeChips, period, onPeriod)
        when (period) {
            "Money" -> GroupMoneyCircle(bundle, hideBalances, "Breakdown") {}
            "People" -> bundle.base.participants.forEach {
                GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) }
                Spacer(Modifier.height(6.dp))
            }
            "Upcoming", "Current" -> {
                val rows = bundle.kind("activities") + bundle.base.tasks + bundle.base.planning
                if (rows.isEmpty()) GroupEmptyState("Nothing scheduled", "Saved activities and tasks appear here.", "Add") { onTool(adapter.momentsTiles.first().first) }
                rows.take(8).forEach {
                    GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle.ifBlank { it.status }) }
                    Spacer(Modifier.height(6.dp))
                }
            }
            "Attendance" -> {
                GroupMuted("RSVP stays independent of attendance.")
                bundle.kind("rsvp").forEach {
                    GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) }
                    Spacer(Modifier.height(6.dp))
                }
            }
            else -> {
                GroupMuted(adapter.pulseCopy)
                bundle.base.activity.take(6).forEach {
                    GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) }
                    Spacer(Modifier.height(6.dp))
                }
            }
        }
    }
}

@Composable
fun GroupVerticalMemoryPage(
    adapter: GroupVerticalAdapter,
    bundle: GroupFamilyBundle,
    filter: String,
    onFilter: (String) -> Unit,
    onGear: () -> Unit,
    onStory: () -> Unit,
    onCapture: () -> Unit,
) {
    GroupPage {
        GroupHeading(adapter.heading, "THE MOMENTS WORTH KEEPING", onGear)
        GroupChipRow(adapter.memoryChips, filter, onFilter)
        MomentraPrimaryButton(label = "Relive story", onClick = onStory)
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Capture memory", onClick = onCapture)
        Spacer(Modifier.height(8.dp))
        val rows = if (filter == "Feedback") bundle.kind("feedback") else bundle.base.memories
        if (rows.isEmpty()) GroupMuted(GroupMasterCatalog.noMemories)
        rows.forEach {
            GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle) }
            Spacer(Modifier.height(6.dp))
        }
    }
}

@Composable
fun GroupPeopleSheet(
    people: List<GroupNamedRow>,
    saving: Boolean,
    error: String?,
    onClose: () -> Unit,
    onRole: (participantId: String, role: String, duties: List<String>) -> Unit,
    onRemove: (participantId: String) -> Unit,
    onInvite: () -> Unit,
) {
    var step by remember { mutableStateOf(GroupRoles.peopleSteps.first()) }
    var selected by remember { mutableStateOf<GroupNamedRow?>(null) }
    var role by remember { mutableStateOf("Member") }
    var duty by remember { mutableStateOf(GroupRoles.duties.first()) }
    val members = people.filter { !it.subtitle.contains("Guest") }
    val guests = people.filter { it.subtitle.contains("Guest") }
    fun shownRole(row: GroupNamedRow): String {
        val shown = row.subtitle.substringBefore(" · ").trim()
        return if (shown in GroupRoles.labels) shown else GroupRoles.displayLabel(shown)
    }
    fun shownDuty(row: GroupNamedRow): String {
        return row.subtitle.split(" · ").map { it.trim() }.firstOrNull { it in GroupRoles.duties }
            ?: GroupRoles.duties.first()
    }
    LaunchedEffect(step, people.size) {
        if (step != "Member details") return@LaunchedEffect
        val row = selected ?: members.firstOrNull() ?: people.firstOrNull() ?: return@LaunchedEffect
        selected = row
        role = shownRole(row)
        duty = shownDuty(row)
    }
    GroupSheet(title = GroupRoles.peopleTitle, onClose = onClose, scene = "people") {
        GroupChipRow(GroupRoles.peopleSteps, step, { step = it })
        GroupMuted("Owner · Moderator · Member · Viewer. ${GroupRoles.guestCopy}")
        GroupMuted(GroupRoles.viewerCopy)
        when (step) {
            "Guests" -> {
                GroupMuted(GroupRoles.guestPortal)
                if (guests.isEmpty()) GroupMuted("No named guests yet.")
                guests.forEach {
                    GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted("Guest") }
                    Spacer(Modifier.height(6.dp))
                }
            }
            "Privileges" -> {
                GroupRoles.writeRoles.forEach { label ->
                    GroupCard { Text(label, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold); GroupMuted(roleBlurb(label)) }
                    Spacer(Modifier.height(6.dp))
                }
                GroupH2("Duties")
                GroupRoles.duties.forEach { GroupMuted(it) }
            }
            "Member details" -> {
                val row = selected ?: people.firstOrNull()
                if (row == null) GroupMuted("Select a person from People.")
                else {
                    Text(row.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    GroupMuted(row.subtitle)
                    GroupChipRow(GroupRoles.writeRoles, role) { role = it }
                    if (role != "Viewer") GroupChipRow(GroupRoles.duties, duty) { duty = it }
                    MomentraPrimaryButton(
                        label = if (saving) "Saving…" else "Save role and duties",
                        enabled = !saving,
                        onClick = {
                            onRole(row.id, GroupRoles.storedCode(role), if (role == "Viewer") emptyList() else listOf(GroupRoles.dutyCode(duty)))
                        },
                    )
                    Spacer(Modifier.height(8.dp))
                    MomentraPrimaryButton(label = "Remove access", enabled = !saving, onClick = { onRemove(row.id) })
                    GroupMuted(GroupRoles.ownerOnly)
                }
            }
            else -> {
                members.forEach { row ->
                    GroupCard(onClick = {
                        selected = row
                        role = shownRole(row)
                        duty = shownDuty(row)
                        step = "Member details"
                    }) {
                        Text(row.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                        GroupMuted(row.subtitle.ifBlank { "Member" })
                    }
                    Spacer(Modifier.height(6.dp))
                }
                MomentraPrimaryButton(label = "Invite / QR", onClick = onInvite)
            }
        }
        if (!error.isNullOrBlank()) Text(error, color = MomentraTokens.Group)
    }
}

private fun roleBlurb(label: String): String = when (label) {
    "Owner" -> "Role, duty, remove, and archive stay owner-only."
    "Moderator" -> "Helps run the moment. Cannot change roles."
    "Viewer" -> GroupRoles.viewerCopy
    else -> "Adds and edits shared records."
}

@Composable
fun GroupVerticalQaSheet(
    action: String,
    title: String,
    amount: String,
    notes: String,
    saving: Boolean,
    error: String?,
    successId: String?,
    onTitle: (String) -> Unit,
    onAmount: (String) -> Unit,
    onNotes: (String) -> Unit,
    onSubmit: () -> Unit,
    onClose: () -> Unit,
) {
    GroupSheet(title = action, onClose = onClose, scene = "plan") {
        GroupField(label = "Title", value = title, onChange = onTitle, placeholder = action)
        if (action in setOf("Expense", "Contribute", "Settle up", "Budget", "Fund", "Fee", "Claim", "Bill", "Quotation")) {
            GroupField(label = "Amount", value = amount, onChange = onAmount, placeholder = "0")
            GroupMuted(GroupVerticalCatalog.payments)
        }
        GroupField(label = "Notes", value = notes, onChange = onNotes, placeholder = "Saved on this moment")
        MomentraPrimaryButton(label = if (saving) "Saving…" else "Save", enabled = !saving, onClick = onSubmit)
        if (!successId.isNullOrBlank()) GroupMuted("Saved")
        if (!error.isNullOrBlank()) Text(error, color = MomentraTokens.Group)
    }
}

@Composable
fun GroupVerticalToolSheet(
    kind: String,
    adapter: GroupVerticalAdapter,
    bundle: GroupFamilyBundle,
    onClose: () -> Unit,
    onAdd: (String) -> Unit,
) {
    val fail = adapter.failClosed[kind]
    GroupSheet(title = kind, onClose = onClose, scene = "plan") {
        if (fail != null) {
            GroupMuted(fail)
            return@GroupSheet
        }
        val rows = when (kind) {
            "Money" -> bundle.base.expenses
            "People", "Guests", "Residents", "Registration" -> bundle.base.participants
            "Memories" -> bundle.base.memories
            "Rules" -> bundle.livingRules
            "Activities" -> bundle.kind("activities")
            "Issues" -> bundle.kind("issues")
            "Bills" -> bundle.kind("bills")
            "Chores" -> bundle.kind("chores")
            "Rooms" -> bundle.kind("rooms")
            "Options" -> bundle.kind("options")
            "Quotations" -> bundle.kind("quotations")
            "Delivery" -> bundle.kind("delivery")
            "Milestones" -> bundle.kind("milestones") + bundle.base.memories
            "Guests" -> bundle.kind("guests")
            "Agenda" -> bundle.kind("agenda")
            "Sessions" -> bundle.kind("sessions")
            "Claims" -> bundle.kind("claims")
            "Coordinate" -> bundle.base.polls + bundle.kind("issues") + bundle.base.tasks
            else -> bundle.kind(kind.lowercase()) + bundle.base.planning
        }
        if (rows.isEmpty()) GroupMuted("No saved $kind records.")
        rows.forEach {
            GroupCard { Text(it.title, color = MomentraTokens.Text); GroupMuted(it.subtitle.ifBlank { it.status }) }
            Spacer(Modifier.height(6.dp))
        }
        val add = adapter.addFamilies.flatMap { it.third }.firstOrNull { GroupVerticalCatalog.recordKind(it).isNotBlank() && kind.contains(it, true) }
            ?: adapter.addFamilies.first().third.first()
        MomentraPrimaryButton(label = "Add $add", onClick = { onAdd(add) })
        if (adapter.agreementOwnerOnly && kind in setOf("Ownership", "Quotations", "Milestones")) {
            GroupMuted("Agreement and finalisation stay owner-only.")
        }
    }
}
