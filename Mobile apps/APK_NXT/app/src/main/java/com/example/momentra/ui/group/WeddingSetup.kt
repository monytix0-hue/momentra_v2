package com.example.momentra.ui.group

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.data.repository.GroupWeddingBundle
import com.example.momentra.ui.designsystem.MomentraFieldLabel
import com.example.momentra.ui.designsystem.MomentraDestructiveButton
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.designsystem.MomentraTextInput
import com.example.momentra.ui.theme.MomentraTokens

data class WeddingSetupDraft(
    val step: Int = 0,
    val name: String = "",
    val couple: String = "",
    val tradition: String = "Custom",
    val start: String = "",
    val end: String = "",
    val zone: String = "Asia/Kolkata",
    val creator: String = "Family or couple",
    val ownerName: String = "",
    val model: String = "Family managed",
    val currency: String = "INR",
    val budget: String = "0",
    val momentId: String? = null,
)

fun WeddingSetupDraft.datesOk(): Boolean =
    name.isNotBlank() && couple.isNotBlank() && start.isNotBlank() && end.isNotBlank() && end >= start

@Composable
fun WeddingSetupSheet(
    draft: WeddingSetupDraft,
    bundle: GroupWeddingBundle,
    saving: Boolean,
    error: String?,
    onDraft: (WeddingSetupDraft) -> Unit,
    onNext: () -> Unit,
    onBack: () -> Unit,
    onSkip: () -> Unit,
    onExit: () -> Unit,
    onDiscard: () -> Unit,
    onActivate: () -> Unit,
    onInvite: () -> Unit,
    onTool: (String) -> Unit,
) {
    val step = draft.step.coerceIn(0, 4)
    GroupSheet(
        title = "Wedding setup",
        onClose = onExit,
        footer = {
            if (error != null) Text(error, color = MomentraTokens.Signal.Error, fontSize = 13.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MomentraSecondaryButton(label = if (step == 0) "Save & exit" else "Back", onClick = onBack, modifier = Modifier.weight(1f))
                MomentraPrimaryButton(
                    label = if (step == 4) "Activate wedding" else "Continue",
                    onClick = { if (step == 4) onActivate() else onNext() },
                    modifier = Modifier.weight(1f),
                    enabled = !saving,
                )
            }
            if (step in 1..3) MomentraSecondaryButton(label = "Skip for now", onClick = onSkip)
            MomentraDestructiveButton(label = "Discard draft", onClick = onDiscard)
        },
    ) {
        Text("STEP ${step + 1} OF 5", color = MomentraTokens.Muted, fontSize = 11.sp)
        GroupH1(WeddingScreenCatalog.setupSteps[step])
        GroupMuted(WeddingScreenCatalog.setupBlurbs[step])
        WeddingRings()
        Spacer(Modifier.height(8.dp))
        when (step) {
            0 -> {
                MomentraFieldLabel("Wedding name *")
                MomentraTextInput(draft.name, { onDraft(draft.copy(name = it)) }, placeholder = "Names of the wedding")
                MomentraFieldLabel("Couple names *")
                MomentraTextInput(draft.couple, { onDraft(draft.copy(couple = it)) }, placeholder = "Names of both partners")
                MomentraFieldLabel("Tradition")
                GroupChipRow(WeddingScreenCatalog.traditions, draft.tradition) { onDraft(draft.copy(tradition = it)) }
                MomentraFieldLabel("Start date *")
                MomentraTextInput(draft.start, { onDraft(draft.copy(start = it)) }, placeholder = "YYYY-MM-DD")
                MomentraFieldLabel("End date *")
                MomentraTextInput(draft.end, { onDraft(draft.copy(end = it)) }, placeholder = "YYYY-MM-DD")
                MomentraFieldLabel("Time zone")
                MomentraTextInput(draft.zone, { onDraft(draft.copy(zone = it)) })
            }
            1 -> {
                GroupMuted("Suggested celebrations stay empty until you add them. Nothing is seeded.")
                WeddingRows(bundle.kind("ceremonies")) { onTool("ceremonies") }
                MomentraPrimaryButton(label = "＋ Add ceremony", onClick = { onTool("ceremonies") })
            }
            2 -> {
                MomentraFieldLabel("Who is creating this wedding?")
                GroupChipRow(WeddingScreenCatalog.creators, draft.creator) { onDraft(draft.copy(creator = it)) }
                MomentraFieldLabel("Designated family owner")
                MomentraTextInput(draft.ownerName, { onDraft(draft.copy(ownerName = it)) })
                MomentraFieldLabel("Planning model")
                GroupChipRow(WeddingScreenCatalog.models, draft.model) { onDraft(draft.copy(model = it)) }
                if (draft.creator == "Wedding planner") {
                    GroupMuted(WeddingScreenCatalog.failClosed["Ownership simulation"].orEmpty())
                }
                WeddingRows(bundle.kind("families")) { onTool("families") }
                MomentraPrimaryButton(label = "＋ Family group", onClick = { onTool("families") })
                WeddingRows(bundle.base.participants) { onInvite() }
                MomentraPrimaryButton(label = "Invite team", onClick = onInvite)
                MomentraPrimaryButton(label = "＋ Add guest / household", onClick = { onTool("guests") })
            }
            3 -> {
                MomentraFieldLabel("Base currency")
                MomentraTextInput(draft.currency, { onDraft(draft.copy(currency = it)) })
                MomentraFieldLabel("Budget")
                MomentraTextInput(draft.budget, { onDraft(draft.copy(budget = it)) })
                MomentraPrimaryButton(label = "Approval limits", onClick = { onTool("policy") })
                MomentraPrimaryButton(label = "＋ Add vendor", onClick = { onTool("vendors") })
                GroupMuted("${bundle.taskTotal()} checklist items · ${bundle.vendors.size} vendors")
            }
            else -> {
                GroupH2("Review your wedding")
                listOf(
                    "Ceremonies" to bundle.kind("ceremonies").size,
                    "Family groups" to bundle.kind("families").size,
                    "People" to bundle.base.participants.size,
                    "Guests" to bundle.kind("guests").size,
                    "Budgets" to bundle.base.budgets.size,
                    "Tasks" to bundle.taskTotal(),
                ).forEach { (label, count) ->
                    GroupMuted("$label · $count")
                }
                GroupMuted("Family ownership is the signed-in creator on the live membership record.")
            }
        }
    }
}

@Composable
fun WeddingDraftPage(title: String, onContinue: () -> Unit, onExit: () -> Unit) {
    GroupPage {
        GroupMuted("DRAFT WEDDING")
        GroupH1(title.ifBlank { "Your wedding" })
        GroupMuted("Finish setup whenever you’re ready.")
        MomentraPrimaryButton(label = "Continue setup", onClick = onContinue)
        Spacer(Modifier.height(8.dp))
        MomentraSecondaryButton(label = "Save & exit", onClick = onExit)
    }
}
