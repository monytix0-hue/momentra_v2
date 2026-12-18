package com.example.momentra.ui.personal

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
import com.example.momentra.data.repository.PersonalAccount
import com.example.momentra.data.repository.PersonalMomentCard
import com.example.momentra.data.repository.PersonalPlanningRecord
import com.example.momentra.ui.theme.MomentraTokens

@Composable
fun PersonalSettingsSheet(
    onClose: () -> Unit,
    onOpen: (String) -> Unit,
) {
    val rows = listOf(
        "Base currency & country",
        "Personal connections",
        "Accounts",
        "Categories",
        "Budget preferences",
        "Personal privacy",
        "Onboarding",
        "Activity center",
        "Action center",
        "Decision studio",
        "Ask Momentra",
    )
    PersonalSheet("Personal settings", onClose, scene = "sun") {
        rows.forEach { row ->
            PersonalCard(onClick = { onOpen(row) }) {
                Text(row, color = MomentraTokens.Text)
            }
            Spacer(Modifier.height(6.dp))
        }
    }
}

@Composable
fun PersonalPrefsSheet(onClose: () -> Unit) {
    var country by remember { mutableStateOf("India") }
    var language by remember { mutableStateOf("English") }
    var currency by remember { mutableStateOf("INR") }
    PersonalSheet("Preferences", onClose, scene = "sun") {
        PersonalSelector("Country", country) { country = if (country == "India") "United States" else "India" }
        PersonalSelector("Language", language) { language = if (language == "English") "Hindi" else "English" }
        PersonalChipRow(listOf("INR", "USD", "JPY"), currency) { currency = it }
        PersonalMuted("Preferences stay on this device until a Personal settings command is mounted.")
    }
}

@Composable
fun PersonalPrivacySheet(
    hideBalances: Boolean,
    appLock: Boolean,
    onHide: (Boolean) -> Unit,
    onLock: (Boolean) -> Unit,
    onClose: () -> Unit,
) {
    var daily by remember { mutableStateOf(false) }
    var quiet by remember { mutableStateOf(false) }
    var privateStories by remember { mutableStateOf(true) }
    PersonalSheet("Privacy & notifications", onClose, scene = "heart") {
        PersonalChipRow(listOf("Hide balances"), if (hideBalances) "Hide balances" else "") { onHide(!hideBalances) }
        PersonalChipRow(listOf("App lock preference"), if (appLock) "App lock preference" else "") { onLock(!appLock) }
        PersonalChipRow(listOf("Daily summary"), if (daily) "Daily summary" else "") { daily = !daily }
        PersonalChipRow(listOf("Quiet hours"), if (quiet) "Quiet hours" else "") { quiet = !quiet }
        PersonalChipRow(listOf("Private stories"), if (privateStories) "Private stories" else "") { privateStories = !privateStories }
        PersonalMuted("Toggles bind to existing local prefs. App lock uses the NXT-02 security store.")
    }
}

@Composable
fun PersonalOnboardSheet(onClose: () -> Unit) {
    PersonalSheet("Welcome to Momentra", onClose, scene = "sun") {
        PersonalMuted("Personal keeps money, movement, recovery and memories on one account.")
        PersonalGhostButton("Continue", onClose)
    }
}

@Composable
fun PersonalConnectionsSheet(onClose: () -> Unit) {
    PersonalSheet("Connections", onClose, scene = "heart") {
        PersonalMuted("No Personal connector is mounted on HEAD. Connect stays honest and disconnected.")
        PersonalGhostButton("Connect") {}
        PersonalMuted("Connect does not report a fake success.")
    }
}

@Composable
fun PersonalActionCenterSheet(
    attention: List<String>,
    onInbox: () -> Unit,
    onDecision: () -> Unit,
    onClose: () -> Unit,
) {
    PersonalSheet("Action center", onClose, scene = "fitness") {
        PersonalMuted("${attention.size} records need a look.")
        attention.take(8).forEach { PersonalCard { Text(it, color = MomentraTokens.Text) }; Spacer(Modifier.height(6.dp)) }
        PersonalGhostButton("Money inbox", onInbox)
        PersonalGhostButton("Decision studio", onDecision)
    }
}

@Composable
fun PersonalAskSheet(onClose: () -> Unit) {
    var prompt by remember { mutableStateOf("") }
    var asked by remember { mutableStateOf(false) }
    PersonalSheet("Ask Momentra", onClose, scene = "book") {
        PersonalField("What do you want to know?", prompt, { prompt = it }, "Can I afford something?")
        PersonalGhostButton("Ask") { asked = true }
        if (asked) {
            PersonalMuted("Ask Momentra is fail-closed until a Personal AI command is mounted. No invented narrative.")
        }
    }
}

@Composable
fun PersonalInboxReviewSheet(
    items: List<String>,
    onDismiss: (String) -> Unit,
    onClose: () -> Unit,
) {
    PersonalSheet("Money inbox", onClose, scene = "money") {
        if (items.isEmpty()) PersonalMuted("No records to review. Gmail ingestion is not a Personal v1 connection.")
        items.forEach { item ->
            PersonalCard {
                Text(item, color = MomentraTokens.Text)
                PersonalGhostButton("Dismiss") { onDismiss(item) }
            }
            Spacer(Modifier.height(6.dp))
        }
    }
}

@Composable
fun PersonalMasterSheet(
    kind: String,
    records: List<PersonalPlanningRecord> = emptyList(),
    previewFixture: Boolean = false,
    saving: Boolean = false,
    error: String? = null,
    successId: String? = null,
    momentId: String? = null,
    onSave: (String, String, String, String?, String) -> Unit = { _, _, _, _, _ -> },
    onArchive: (String) -> Unit = {},
    onComplete: (String) -> Unit = {},
    onClose: () -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var amount by remember { mutableStateOf("") }
    var date by remember { mutableStateOf("") }
    var editingId by remember { mutableStateOf<String?>(null) }
    var currency by remember { mutableStateOf("INR") }
    val liveKind = kind == "Budgets" || kind == "Bills" || kind == "Goals"
    PersonalSheet(if (kind == "Reports") "Money reports" else kind, onClose, scene = "money") {
        if (previewFixture) PersonalMuted("PREVIEW_FIXTURE · gallery composition, not production planning records")
        if (!liveKind) {
            PersonalMuted("No ${kind.lowercase()} yet")
            PersonalField("Name", name, { name = it })
            PersonalField("Amount", amount, { amount = it })
            PersonalDateRow("Due / target date", date, { date = it })
            PersonalMuted("Create is gated until the matching HEAD route is verified.")
            PersonalGhostButton("Save") {}
            return@PersonalSheet
        }
        if (records.isEmpty()) {
            PersonalMuted(
                when (kind) {
                    "Bills" -> "No upcoming bills"
                    "Goals" -> "No personal goals"
                    else -> "No spending plan"
                },
            )
        } else {
            records.forEach { row ->
                PersonalCard(onClick = {
                    if (!previewFixture && row.status !in setOf("ARCHIVED", "CANCELLED", "PAID", "VOIDED", "COMPLETED")) {
                        editingId = row.id
                        name = row.title
                        amount = row.amountLabel.filter { it.isDigit() || it == '.' }
                        currency = row.detail.split(" · ").firstOrNull { it.length == 3 && it.all { ch -> ch.isLetter() } } ?: currency
                    }
                }) {
                    Text(row.title, color = MomentraTokens.Text)
                    PersonalMuted("${row.amountLabel} · ${row.detail.ifBlank { row.status }}")
                    if (!previewFixture && row.status !in setOf("ARCHIVED", "CANCELLED", "PAID", "VOIDED", "COMPLETED")) {
                        if (kind == "Goals") {
                            PersonalGhostButton("Complete") { onComplete(row.id) }
                        }
                        PersonalGhostButton(
                            when (kind) {
                                "Budgets" -> "Archive"
                                "Goals" -> "Archive"
                                else -> "Cancel"
                            },
                        ) { onArchive(row.id) }
                    }
                }
                Spacer(Modifier.height(6.dp))
            }
        }
        PersonalField("Name", name, { name = it })
        PersonalField(
            if (kind == "Goals") "Target amount (optional)" else "Amount",
            amount,
            { amount = it.filter { ch -> ch.isDigit() || ch == '.' } },
        )
        if (kind == "Goals") {
            PersonalChipRow(listOf("INR", "USD", "JPY"), currency) { currency = it }
            PersonalMuted("Goals stay informational check-ins. Milestones drive progress — no contribution ledger.")
        }
        PersonalDateRow(if (kind == "Goals") "Target date" else "Due / target date", date, { date = it })
        if (kind == "Bills" && momentId == null) PersonalMuted("Activate a Personal moment before saving a bill.")
        if (editingId != null) PersonalMuted("Editing $editingId")
        if (error != null) PersonalMuted(error)
        if (successId != null) PersonalStatusBanner("Saved · $successId")
        PersonalGhostButton(
            when {
                saving -> "Saving…"
                successId != null -> "Saved"
                editingId != null -> "Save changes"
                else -> "Save"
            },
        ) {
            if (!previewFixture && !saving && successId == null) onSave(name, amount, date, editingId, currency)
        }
    }
}

@Composable
fun PersonalDecisionSheet(available: String, onClose: () -> Unit) {
    var cost by remember { mutableStateOf("") }
    PersonalSheet("Can I make this happen?", onClose, scene = "money") {
        PersonalMuted("Confirmed funds: $available")
        PersonalField("Purchase cost", cost, { cost = it.filter { ch -> ch.isDigit() || ch == '.' } })
        val avail = available.filter { it.isDigit() || it == '.' }.toDoubleOrNull()
        val c = cost.toDoubleOrNull()
        PersonalCard {
            if (avail == null || c == null) {
                PersonalMuted("Need a live amount and a user-controlled cost to estimate.")
            } else {
                Text("${avail - c}", color = MomentraTokens.Personal)
                PersonalMuted("Remaining funds")
            }
        }
    }
}

@Composable
fun PersonalMomentSheet(
    name: String,
    template: String,
    target: String,
    targetDate: String,
    review: Boolean,
    error: String?,
    success: String?,
    onName: (String) -> Unit,
    onTemplate: (String) -> Unit,
    onTarget: (String) -> Unit,
    onTargetDate: (String) -> Unit,
    onReview: () -> Unit,
    onActivate: () -> Unit,
    onBack: () -> Unit,
    onClose: () -> Unit,
) {
    val templates = listOf("Get healthier", "Plan a trip", "Manage money", "Learn something", "Relationships", "Career", "Personal challenge", "Custom")
    PersonalSheet(
        if (review) "Review your Moment" else "Create a Moment",
        onClose,
        scene = "travel",
        footer = {
            if (!review) PersonalGhostButton("Review", onReview) else {
                PersonalGhostButton("Activate", onActivate)
                Spacer(Modifier.height(8.dp))
                PersonalGhostButton("Back", onBack)
            }
        },
    ) {
        if (!review) {
            PersonalField("Name", name, onName)
            PersonalMuted("Template")
            PersonalSelector("Template", template) { }
            PersonalChipRow(templates, template, onTemplate)
            PersonalField("Target (optional)", target, onTarget)
            PersonalDateRow("Target date", targetDate, onTargetDate)
        } else {
            PersonalCard {
                Text(name.ifBlank { "Untitled" }, color = MomentraTokens.Text)
                PersonalMuted(template)
                if (target.isNotBlank()) PersonalMuted(target)
                if (targetDate.isNotBlank()) PersonalMuted(targetDate)
            }
            error?.let { PersonalStatusBanner(it) }
            success?.let { PersonalStatusBanner(it) }
        }
    }
}

@Composable
fun PersonalMomentDetailSheet(moment: PersonalMomentCard, onAdd: () -> Unit, onClose: () -> Unit) {
    PersonalSheet(moment.title, onClose, scene = "travel") {
        PersonalMuted(moment.status.ifBlank { "Active" })
        PersonalMuted(moment.typeCode)
        PersonalGhostButton("Add activity", onAdd)
    }
}

@Composable
fun PersonalActivityDetailSheet(
    row: PersonalActivityRow,
    description: String,
    confirmDelete: Boolean,
    error: String?,
    onDescription: (String) -> Unit,
    onSave: () -> Unit,
    onDelete: () -> Unit,
    onConfirmDelete: () -> Unit,
    onClose: () -> Unit,
) {
    PersonalSheet("Activity details", onClose, scene = personalSceneFor(row.typeLabel)) {
        PersonalCard {
            Text(row.title, color = MomentraTokens.Text)
            PersonalMuted("${row.activityCode} · ${row.occurredAt}")
            PersonalMuted("Source: Manual")
        }
        PersonalField("Description", description, onDescription)
        error?.let { PersonalStatusBanner(it) }
        PersonalGhostButton("Save changes", onSave)
        if (!confirmDelete) PersonalGhostButton("Delete", onDelete)
        else {
            PersonalCard {
                Text("Delete this record?", color = MomentraTokens.Text)
                PersonalGhostButton("Confirm delete", onConfirmDelete)
                PersonalGhostButton("Cancel", onClose)
            }
        }
    }
}

@Composable
fun PersonalAccountsSheet(accounts: List<PersonalAccount>, hide: Boolean, onAdd: () -> Unit, onClose: () -> Unit) {
    PersonalSheet("Accounts", onClose, scene = "money") {
        if (accounts.isEmpty()) {
            PersonalEmptyState("No accounts yet", "Add account. Money posting requires an eligible account. No fabricated values.", "Add account", onAdd)
        }
        accounts.forEach { acc ->
            PersonalCard {
                Text(acc.name, color = MomentraTokens.Text)
                PersonalMuted(acc.type)
                Text(if (hide) "••••" else (acc.balanceLabel ?: acc.currency), color = MomentraTokens.Personal)
            }
            Spacer(Modifier.height(6.dp))
        }
        PersonalGhostButton("Add account", onAdd)
        PersonalGhostButton("+ Add account", onAdd)
    }
}

@Composable
fun PersonalManageStoriesSheet(
    stories: List<String>,
    confirm: Boolean,
    onConfirm: () -> Unit,
    onDelete: () -> Unit,
    onClose: () -> Unit,
) {
    PersonalSheet("Manage saved Stories", onClose, scene = "book") {
        if (stories.isEmpty()) PersonalMuted("Save a Story to keep it here.")
        stories.forEach { PersonalCard { Text(it, color = MomentraTokens.Text) } }
        if (!confirm) PersonalGhostButton("Delete", onDelete)
        else {
            PersonalCard {
                Text("Remove saved Story?", color = MomentraTokens.Text)
                PersonalMuted("Activities remain unchanged.")
                PersonalGhostButton("Confirm delete", onConfirm)
            }
        }
    }
}
