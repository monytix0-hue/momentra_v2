package com.example.momentra.ui.group

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.data.repository.GroupWeddingBundle
import com.example.momentra.ui.designsystem.MomentraFieldLabel
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraTextInput
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.money.formatGroupedAmount

data class WeddingQaDraft(
    val kind: String = "expenses",
    val title: String = "",
    val amount: String = "",
    val currency: String = "INR",
    val notes: String = "",
    val date: String = "",
    val status: String = "",
    val extra: String = "",
)

@Composable
fun WeddingQaSheet(
    draft: WeddingQaDraft,
    familyKinds: List<String>,
    saving: Boolean,
    error: String?,
    successId: String?,
    onDraft: (WeddingQaDraft) -> Unit,
    onKind: (String) -> Unit,
    onSubmit: () -> Unit,
    onClose: () -> Unit,
    returnToSetup: (() -> Unit)? = null,
) {
    val title = WeddingScreenCatalog.kindTitles[draft.kind] ?: draft.kind
    GroupSheet(
        title = title,
        onClose = onClose,
        returnToSetup = returnToSetup,
        footer = {
            if (error != null) Text(error, color = MomentraTokens.Signal.Error, fontSize = 13.sp)
            if (successId != null) GroupMuted("Saved")
            MomentraPrimaryButton(label = if (saving) "Saving…" else "Save $title", onClick = onSubmit, enabled = !saving)
        },
    ) {
        if (familyKinds.size > 1) {
            GroupChipRow(familyKinds.map { WeddingScreenCatalog.kindTitles[it] ?: it }, WeddingScreenCatalog.kindTitles[draft.kind] ?: draft.kind) { label ->
                familyKinds.firstOrNull { (WeddingScreenCatalog.kindTitles[it] ?: it) == label }?.let(onKind)
            }
        }
        MomentraFieldLabel("Title")
        MomentraTextInput(draft.title, { onDraft(draft.copy(title = it)) }, placeholder = title)
        if (draft.kind in setOf("expenses", "contributions", "payments", "budgets", "invoices", "quotations")) {
            MomentraFieldLabel("Amount")
            MomentraTextInput(draft.amount, { onDraft(draft.copy(amount = it)) }, placeholder = "0")
            MomentraFieldLabel("Currency")
            MomentraTextInput(draft.currency, { onDraft(draft.copy(currency = it)) })
        }
        MomentraFieldLabel("Date")
        MomentraTextInput(draft.date, { onDraft(draft.copy(date = it)) }, placeholder = "YYYY-MM-DD")
        MomentraFieldLabel("Status")
        if (draft.kind == "vendors") {
            GroupChipRow(WeddingScreenCatalog.vendorStatuses, draft.status.ifBlank { "Prospect" }) { onDraft(draft.copy(status = it)) }
        } else {
            MomentraTextInput(draft.status, { onDraft(draft.copy(status = it)) }, placeholder = "Open")
        }
        MomentraFieldLabel("Notes")
        MomentraTextInput(draft.notes, { onDraft(draft.copy(notes = it)) })
        if (draft.kind == "guests") {
            MomentraFieldLabel("RSVP")
            GroupChipRow(listOf("Pending", "Confirmed", "Declined"), draft.extra.ifBlank { "Pending" }) { onDraft(draft.copy(extra = it, status = it)) }
        }
        if (draft.kind == "ceremonies") {
            MomentraFieldLabel("Venue")
            MomentraTextInput(draft.extra, { onDraft(draft.copy(extra = it)) })
        }
        GroupMuted("Records save to this wedding. Empty fields stay empty.")
    }
}

@Composable
fun WeddingToolSheet(
    kind: String,
    bundle: GroupWeddingBundle,
    query: String,
    onQuery: (String) -> Unit,
    onClose: () -> Unit,
    onQa: (String) -> Unit,
    onPatchStatus: (GroupNamedRow, String) -> Unit = { _, _ -> },
    onChooseAnother: () -> Unit = {},
    returnToSetup: (() -> Unit)? = null,
) {
    val tile = WeddingScreenCatalog.momentTiles.firstOrNull { it.title == kind }
    val kinds = tile?.kinds ?: listOf(kind)
    GroupSheet(title = tile?.title ?: (WeddingScreenCatalog.kindTitles[kind] ?: kind), onClose = onClose, returnToSetup = returnToSetup) {
        when (kind) {
            "day" -> {
                GroupMuted("EXECUTION MODE")
                GroupH2(bundle.kind("run").firstOrNull { it.status.equals("In progress", true) }?.title ?: "Make every moment count")
                GroupMuted("${bundle.kind("run").count { it.status.equals("Done", true) }} / ${bundle.kind("run").size} completed")
                WeddingRows(bundle.kind("run")) { row -> onPatchStatus(row, "Done") }
                if (bundle.kind("run").isEmpty()) GroupMuted("No run-sheet items saved yet.")
                MomentraPrimaryButton(label = "＋ Schedule activity", onClick = { onQa("run") })
                GroupMuted(WeddingScreenCatalog.failClosed["Live maps"].orEmpty())
            }
            "insights" -> {
                GroupMuted(WeddingScreenCatalog.failClosed["Live AI"].orEmpty())
                WeddingRows((bundle.base.tasks + bundle.base.planning).filter { it.status.contains("Block", true) || !it.status.equals("Done", true) }.take(8)) {}
            }
            "finance" -> {
                bundle.base.budgets.forEach { budget ->
                    GroupMuted("${budget.currency} · ${formatGroupedAmount(budget.amount)}")
                    GroupMuted("Spent ${formatGroupedAmount(budget.spent)}")
                }
                if (bundle.base.budgets.isEmpty()) GroupMuted("No live budget yet.")
                WeddingRows(bundle.base.expenses + bundle.base.contributions + bundle.kind("payments")) {}
            }
            "conflicts" -> {
                val rows = bundle.kind("run")
                val overlaps = rows.groupBy { it.subtitle.take(10) }.filter { it.value.size > 1 && it.key.isNotBlank() }
                if (overlaps.isEmpty()) {
                    GroupH2("No assignment conflicts")
                } else {
                    overlaps.values.flatten().forEach { WeddingLink(it.title, it.subtitle) {} }
                }
            }
            "directory" -> {
                MomentraFieldLabel("Find records")
                MomentraTextInput(query, onQuery, placeholder = "Search saved records")
                val all = WeddingScreenCatalog.kindTitles.keys.flatMap { bundle.rowsFor(it) }
                WeddingRows(all.filter { query.isBlank() || it.title.contains(query, true) }.take(40)) {}
                if (all.isEmpty()) GroupMuted("No saved records yet.")
            }
            "activity" -> {
                GroupChipRow(listOf("All", "Today", "Last 7 days"), "All") {}
                WeddingRows(bundle.base.activity) {}
                if (bundle.base.activity.isEmpty()) GroupMuted("No activity saved yet.")
            }
            "settings", "policy" -> {
                GroupMuted("Wedding settings stay on live setup and membership.")
                GroupMuted(WeddingScreenCatalog.failClosed["Guest portal"].orEmpty())
                MomentraPrimaryButton(label = "Invite team", onClick = { onQa("members") })
                Spacer(Modifier.height(8.dp))
                MomentraPrimaryButton(label = GroupMasterCatalog.chooseAnother, onClick = onChooseAnother)
            }
            "recap" -> {
                GroupH2(bundle.coupleName())
                GroupMuted("${bundle.base.memories.size} captured moments")
                WeddingRows(bundle.base.memories) {}
            }
            "members" -> {
                GroupMuted("Invite your wedding team with /j/{code}.")
                WeddingRows(bundle.base.participants) {}
                MomentraPrimaryButton(label = "Invite team", onClick = { onQa("invite") })
                GroupMuted(WeddingScreenCatalog.failClosed["Guest portal"].orEmpty())
            }
            else -> {
                kinds.forEach { child ->
                    val rows = bundle.rowsFor(child)
                    GroupH2(WeddingScreenCatalog.kindTitles[child] ?: child)
                    if (rows.isEmpty()) GroupMuted("No ${WeddingScreenCatalog.kindTitles[child] ?: child} saved yet.")
                    WeddingRows(rows) {}
                    MomentraPrimaryButton(label = "＋ Add ${WeddingScreenCatalog.kindTitles[child] ?: child}", onClick = { onQa(child) })
                    Spacer(Modifier.height(8.dp))
                }
            }
        }
    }
}

@Composable
fun WeddingCreateChooser(onTrip: () -> Unit, onWedding: () -> Unit, onClose: () -> Unit) {
    GroupSheet(title = "Create a group moment", onClose = onClose) {
        GroupMuted("Start with a trip or a wedding.")
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Create a trip", onClick = onTrip)
        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Create a wedding", onClick = onWedding)
    }
}
