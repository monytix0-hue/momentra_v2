package com.example.momentra.ui.group

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.data.repository.GroupWeddingBundle
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.money.formatGroupedAmount
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

@Composable
fun WeddingPulsePage(
    bundle: GroupWeddingBundle,
    hideBalances: Boolean,
    onGear: () -> Unit,
    onTool: (String) -> Unit,
    onInvite: () -> Unit,
    hosted: List<Pair<String, String>> = emptyList(),
    selectedId: String? = null,
    onSelect: (String) -> Unit = {},
) {
    GroupPage {
        if (hosted.size > 1) {
            GroupChipRow(hosted.map { it.second }, hosted.firstOrNull { it.first == selectedId }?.second ?: hosted.first().second) { label ->
                hosted.firstOrNull { it.second == label }?.first?.let(onSelect)
            }
        }
        GroupHeading("Pulse", "YOUR WEDDING JOURNEY", onGear)
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("THE BIG DAY", color = MomentraTokens.Muted, fontSize = 11.sp, fontFamily = PlusJakartaSans)
                Text(bundle.coupleName(), color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 24.sp, fontFamily = PlusJakartaSans)
                GroupMuted("${bundle.kind("ceremonies").size} ceremonies · ${bundle.setupPrefs().str("model") ?: "Family managed"}")
            }
            WeddingRings()
        }
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            WeddingStat("Available budget", hideMoney(hideBalances, bundle.availableBudget()), "After commitments", Modifier.weight(1f)) { onTool("budgets") }
            WeddingStat("Confirmed guests", "${bundle.confirmedGuests()} / ${bundle.guestTotal()}", "Household headcount", Modifier.weight(1f)) { onTool("guests") }
        }
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            WeddingStat("Readiness", "${bundle.readinessPct()}%", "${bundle.taskDone()} of ${bundle.taskTotal()} tasks", Modifier.weight(1f)) { onTool("tasks") }
            WeddingStat("Vendors booked", "${bundle.vendorsBooked()} / ${bundle.vendors.size}", "Confirmed", Modifier.weight(1f)) { onTool("vendors") }
        }
        Spacer(Modifier.height(12.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MomentraPrimaryButton(label = "Wedding day", onClick = { onTool("day") }, modifier = Modifier.weight(1f))
            MomentraPrimaryButton(label = "Activity", onClick = { onTool("activity") }, modifier = Modifier.weight(1f))
        }
        GroupH2("Needs you")
        val pending = bundle.kind("approvals").filter { it.status.equals("Pending", true) }
        val upcoming = (bundle.base.tasks + bundle.base.planning).filter { !it.status.equals("DONE", true) && !it.status.equals("Done", true) }
        if (pending.isEmpty() && upcoming.isEmpty()) GroupMuted("Nothing waiting. Saved tasks and approvals will appear here.")
        WeddingRows(pending.take(3) + upcoming.take(3), onOpen = { onTool("tasks") })
        GroupH2("Celebration readiness")
        if (bundle.kind("ceremonies").isEmpty()) GroupMuted("No celebrations saved yet.")
        bundle.kind("ceremonies").forEach { row ->
            WeddingLink(row.title, row.subtitle.ifBlank { "Planned" }) { onTool("ceremonies") }
        }
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "View your wedding team", onClick = onInvite)
        GroupMuted(WeddingScreenCatalog.failClosed["Role preview"].orEmpty())
        bundle.base.updates.take(3).forEach { update ->
            GroupCard { Text(update.title, color = MomentraTokens.Text, fontSize = 13.sp) }
        }
        visibleWeddingError(bundle)?.let { GroupMuted(it) }
    }
}

@Composable
fun WeddingMomentsPage(
    bundle: GroupWeddingBundle,
    onGear: () -> Unit,
    onTool: (String) -> Unit,
    onSetup: () -> Unit,
) {
    GroupPage {
        GroupHeading("Moments", "MANAGE YOUR WEDDING", onGear)
        MomentraPrimaryButton(label = "Find anything", onClick = { onTool("directory") })
        Spacer(Modifier.height(10.dp))
        WeddingScreenCatalog.momentTiles.forEach { tile ->
            WeddingLink(tile.title, "${tile.subtitle} · ${bundle.kindCount(tile.kinds)} records") { onTool(tile.title) }
            Spacer(Modifier.height(8.dp))
        }
        MomentraPrimaryButton(label = "Documents & contracts", onClick = { onTool("documents") })
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Activity & changes", onClick = { onTool("activity") })
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Team & permissions", onClick = { onTool("members") })
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Wedding setup", onClick = onSetup)
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Wedding day", onClick = { onTool("day") })
    }
}

@Composable
fun WeddingAddPage(
    bundle: GroupWeddingBundle,
    selectedFamily: Int,
    onFamily: (Int) -> Unit,
    onAction: (String) -> Unit,
    justSaved: GroupNamedRow? = null,
) {
    GroupPage {
        GroupH1("Quick adds")
        GroupMuted("SMALL STEPS, BIG DAY")
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("What shall we do?", color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold, fontSize = 20.sp)
                GroupMuted(bundle.coupleName())
            }
            WeddingRings()
        }
        if (justSaved != null) GroupMuted("Saved ${justSaved.title}")
        Spacer(Modifier.height(10.dp))
        WeddingScreenCatalog.qaFamilies.forEachIndexed { index, tile ->
            WeddingLink(tile.title, tile.subtitle, selected = selectedFamily == index) {
                onFamily(index)
                onAction(tile.kinds.first())
            }
            Spacer(Modifier.height(8.dp))
        }
        MomentraPrimaryButton(label = "Invite team", onClick = { onAction("members") })
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Wedding day", onClick = { onAction("day") })
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "More actions", onClick = { onAction("settings") })
    }
}

@Composable
fun WeddingLifePage(
    bundle: GroupWeddingBundle,
    hideBalances: Boolean,
    onGear: () -> Unit,
    onTool: (String) -> Unit,
) {
    GroupPage {
        GroupHeading("Life", "HOW IT IS COMING TOGETHER", onGear)
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("WEDDING READINESS", color = MomentraTokens.Muted, fontSize = 11.sp)
                Text("${bundle.readinessPct()}%", color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 28.sp)
                GroupMuted("${bundle.taskDone()} of ${bundle.taskTotal()} tasks ready")
            }
            GroupSpendRing(bundle.readinessPct() / 100f, "ready")
        }
        GroupH2("Budget")
        GroupMuted("${bundle.base.budgets.firstOrNull()?.currency ?: "INR"} · ${hideMoney(hideBalances, formatGroupedAmount(bundle.budgetAmount()))}")
        GroupMuted("Paid ${hideMoney(hideBalances, formatGroupedAmount(bundle.budgetSpent()))} · Available ${hideMoney(hideBalances, bundle.availableBudget())}")
        MomentraPrimaryButton(label = "See breakdown", onClick = { onTool("finance") })
        GroupH2("Celebration balance")
        if (bundle.kind("ceremonies").isEmpty()) GroupMuted("No celebrations saved yet.")
        bundle.kind("ceremonies").forEach { row ->
            WeddingLink(row.title, "${bundle.readinessPct()}% tasks · ${bundle.confirmedGuests()}/${bundle.guestTotal()} guests") { onTool("ceremonies") }
        }
        GroupH2("Momentra intelligence")
        GroupMuted(WeddingScreenCatalog.failClosed["Live AI"].orEmpty())
        WeddingRows((bundle.base.tasks + bundle.base.planning).take(4), onOpen = { onTool("tasks") })
        MomentraPrimaryButton(label = "See insights", onClick = { onTool("insights") })
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Upcoming payment schedule", onClick = { onTool("invoices") })
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Check schedule conflicts", onClick = { onTool("conflicts") })
    }
}

@Composable
fun WeddingMemoryPage(
    bundle: GroupWeddingBundle,
    album: String,
    onAlbum: (String) -> Unit,
    onGear: () -> Unit,
    onStory: () -> Unit,
    onCapture: () -> Unit,
    onTool: (String) -> Unit,
) {
    GroupPage {
        GroupHeading("Memory", "THE MOMENTS WORTH KEEPING", onGear)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            WeddingLink("Add story", "Capture") { onCapture() }
            bundle.base.memories.take(4).forEach { memory ->
                WeddingLink(memory.title, "Story") { onStory() }
            }
        }
        Spacer(Modifier.height(10.dp))
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("OUR FOREVER BEGINS", color = MomentraTokens.Muted, fontSize = 11.sp)
                Text(bundle.coupleName(), color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 24.sp)
                GroupMuted("${bundle.base.memories.size} captured moments")
                MomentraPrimaryButton(label = "▶ Relive story", onClick = onStory)
            }
            WeddingRings()
        }
        val chips = listOf("All") + bundle.kind("ceremonies").map { it.title }
        GroupChipRow(chips, album.ifBlank { "All" }, onAlbum)
        bundle.base.memories.forEach { memory ->
            WeddingLink(memory.title, memory.subtitle.ifBlank { "Saved memory" }) { onStory() }
        }
        if (bundle.base.memories.isEmpty()) GroupMuted("No memories saved yet.")
        WeddingLink("Saved stories", "Open gallery") { onTool("memories") }
        WeddingLink("Wedding recap", "Live story") { onTool("recap") }
        WeddingLink("Guest album", "Saved memories") { onTool("memories") }
        WeddingLink("Capture memory", "Photo · Story") { onCapture() }
    }
}

@Composable
private fun WeddingStat(title: String, value: String, caption: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    GroupCard(modifier = modifier, onClick = onClick) {
        GroupMuted(title)
        Text(value, color = MomentraTokens.Text, fontWeight = FontWeight.Bold, fontSize = 20.sp)
        GroupMuted(caption)
    }
}

@Composable
internal fun WeddingLink(title: String, subtitle: String, selected: Boolean = false, onClick: () -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(if (selected) WeddingAccent.copy(alpha = 0.25f) else UnifiedObsidian.Control)
            .clickable(onClick = onClick)
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        MomentraCatalogueIcon(groupCatalogueId(title), title, MomentraTokens.Group, size = 20.dp)
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
            GroupMuted(subtitle)
        }
        Text("›", color = MomentraTokens.Muted, fontSize = 18.sp)
    }
}

@Composable
internal fun WeddingRows(rows: List<GroupNamedRow>, onOpen: (GroupNamedRow) -> Unit) {
    if (rows.isEmpty()) return
    rows.forEach { row ->
        WeddingLink(row.title.ifBlank { "Saved record" }, listOf(row.subtitle, row.status).filter { it.isNotBlank() }.joinToString(" · ")) {
            onOpen(row)
        }
        Spacer(Modifier.height(6.dp))
    }
}
