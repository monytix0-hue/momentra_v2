package com.example.momentra.ui.group

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

data class GroupFamilySetupDraft(
    val family: String = "",
    val typeId: String = "",
    val typeCode: String = "",
    val step: Int = 0,
    val name: String = "",
    val subtype: String = "",
    val people: String = "",
    val location: String = "",
    val start: String = "",
    val end: String = "",
    val currency: String = "INR",
    val budget: String = "0",
    val objective: String = "",
    val extra: String = "",
    val mode: String = "Financial",
    val schedule: String = "None",
    val features: Set<String> = emptySet(),
    val momentId: String? = null,
)

fun GroupFamilySetupDraft.steps(): List<String> = when (family) {
    "Living" -> GroupMasterCatalog.livingSteps
    "Pursuits" -> listOf("About your pursuit", "Progress", "People", "Review")
    "Community" -> GroupMasterCatalog.communitySteps
    else -> if (typeId == "office") GroupMasterCatalog.offsiteSteps else GroupMasterCatalog.celebrationSteps
}

fun GroupFamilySetupDraft.blurbs(): List<String> = when (family) {
    "Living" -> GroupMasterCatalog.livingBlurbs
    "Pursuits" -> listOf("Name the shared outcome.", "Choose how progress is measured.", "Bring contributors in.", "Review and start.")
    "Community" -> listOf("Tell us about this community.", "Turn on only what you need.", "Invite people now or later.", "Review and start.")
    else -> if (typeId == "office") GroupMasterCatalog.offsiteBlurbs else GroupMasterCatalog.celebrationBlurbs
}

fun GroupFamilySetupDraft.artKeys(): List<String> = when (family) {
    "Living" -> GroupMasterCatalog.livingArt
    "Pursuits" -> listOf("purchase", "money", "people", "plan")
    "Community" -> GroupMasterCatalog.communityArt
    else -> if (typeId == "office") GroupMasterCatalog.offsiteArt else GroupMasterCatalog.celebrationArt
}

fun GroupFamilySetupDraft.nameOk(): Boolean = name.trim().isNotEmpty()

@Composable
fun GroupMomentSelectorRow(
    selected: GroupMomentCard?,
    onOpen: () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Control)
            .clickable(onClick = onOpen)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            if (selected == null) {
                Text(GroupMasterCatalog.chooseMoment, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
            } else {
                Text(
                    "ACTIVE GROUP · ${GroupMasterCatalog.typeLabel(selected)}",
                    color = MomentraTokens.Group,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                    letterSpacing = 0.6.sp,
                )
                Text(selected.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
            }
        }
        Text("⌄", color = MomentraTokens.Muted, fontSize = 18.sp)
    }
}

@Composable
fun GroupMomentSelectorSheet(
    moments: List<GroupMomentCard>,
    selectedId: String?,
    drafts: List<GroupFamilySetupDraft>,
    onSelect: (GroupMomentCard) -> Unit,
    onNew: () -> Unit,
    onResume: (GroupFamilySetupDraft) -> Unit,
    onClose: () -> Unit,
) {
    GroupSheet(title = GroupMasterCatalog.selectorTitle, onClose = onClose) {
        MomentraPrimaryButton(label = GroupMasterCatalog.newMoment, onClick = onNew)
        if (drafts.isNotEmpty()) {
            Spacer(Modifier.height(12.dp))
            Text(GroupMasterCatalog.savedSetups, color = MomentraTokens.Text, fontWeight = FontWeight.Bold)
            GroupMuted("${drafts.size} unfinished")
            drafts.forEach { draft ->
                Spacer(Modifier.height(6.dp))
                GroupCard(onClick = { onResume(draft) }) {
                    Text(draft.name.ifBlank { draft.subtype.ifBlank { "Setup draft" } }, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                    GroupMuted("${draft.family} · Setup draft")
                    MomentraPrimaryButton(label = "Resume setup", onClick = { onResume(draft) })
                }
            }
        }
        listOf("Shared Experience", "Shared Living", "Shared Pursuits", "Community").forEach { section ->
            val rows = moments.filter { GroupMasterCatalog.selectorSection(it) == section }
            Spacer(Modifier.height(12.dp))
            Text(section, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 15.sp)
            if (rows.isEmpty()) {
                GroupMuted("No live moments in this family yet.")
            } else {
                rows.forEach { moment ->
                    Spacer(Modifier.height(6.dp))
                    GroupCard(onClick = { onSelect(moment) }) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            GroupHeroArt(GroupMasterCatalog.selectorArt(section), Modifier.size(44.dp), 44.dp)
                            Column(Modifier.weight(1f)) {
                                Text(moment.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                                GroupMuted(GroupMasterCatalog.typeLabel(moment))
                            }
                            Text(if (moment.id == selectedId) "✓" else "›", color = MomentraTokens.Group, fontSize = 18.sp)
                        }
                    }
                }
            }
        }
        val communities = moments.filter { GroupMasterCatalog.selectorSection(it) == "Community" }
        if (communities.isNotEmpty()) {
            Spacer(Modifier.height(12.dp))
            GroupCard {
                Text(GroupMasterCatalog.myCommunities, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                GroupMuted("${communities.size} communities · live membership")
            }
        }
    }
}

@Composable
fun GroupCreateChooser(
    family: String?,
    drafts: List<GroupFamilySetupDraft>,
    onFamily: (String) -> Unit,
    onType: (GroupMasterCatalog.TypeCard) -> Unit,
    onResume: (GroupFamilySetupDraft) -> Unit,
    onBack: () -> Unit,
    onClose: () -> Unit,
) {
    if (family.isNullOrBlank()) {
        GroupSheet(title = "Create a group moment", onClose = onClose) {
            GroupMuted("GROUP · CREATE")
            GroupH2("What are you doing together?")
            GroupMuted("Choose the family that feels right.")
            GroupHeroArt("people", Modifier.fillMaxWidth().height(96.dp), 96.dp)
            if (drafts.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                Text(GroupMasterCatalog.savedSetups, color = MomentraTokens.Text, fontWeight = FontWeight.Bold)
                drafts.forEach { draft ->
                    Spacer(Modifier.height(6.dp))
                    GroupCard(onClick = { onResume(draft) }) {
                        Text(draft.name.ifBlank { "Setup draft" }, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                        GroupMuted("${draft.family} · Setup draft")
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            GroupMasterCatalog.createFamilies.chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    row.forEach { card ->
                        Column(
                            Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(15.dp))
                                .background(Color(0xFF17283B))
                                .border(1.dp, Color(0xFF33465E), RoundedCornerShape(15.dp))
                                .clickable { onFamily(card.id) }
                                .padding(12.dp),
                        ) {
                            GroupHeroArt(card.art, Modifier.align(Alignment.End).size(64.dp), 64.dp)
                            Text(card.title, color = Color(0xFFF1F4FC), fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            GroupMuted(card.blurb)
                            GroupMuted(card.detail)
                        }
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
                Spacer(Modifier.height(9.dp))
            }
        }
    } else {
        GroupSheet(title = GroupMasterCatalog.typePickerTitle(family), onClose = onClose) {
            GroupMuted(GroupMasterCatalog.typePickerKicker(family))
            GroupH2(GroupMasterCatalog.typePickerHeading(family))
            GroupMuted(GroupMasterCatalog.typePickerCopy(family))
            GroupHeroArt(if (family == "Pursuits") "purchase" else if (family == "Living") "living" else "people", Modifier.fillMaxWidth().height(88.dp), 88.dp)
            GroupMasterCatalog.typesFor(family).forEach { type ->
                Spacer(Modifier.height(6.dp))
                GroupCard(onClick = { onType(type) }) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        GroupHeroArt(type.art, Modifier.size(48.dp), 48.dp)
                        Column(Modifier.weight(1f)) {
                            Text(type.title, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
                            GroupMuted(type.blurb)
                        }
                        Text("›", color = MomentraTokens.Muted)
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            MomentraSecondaryButton(label = "Back to families", onClick = onBack)
        }
    }
}

@Composable
fun GroupFamilySetupSheet(
    draft: GroupFamilySetupDraft,
    saving: Boolean,
    error: String?,
    onDraft: (GroupFamilySetupDraft) -> Unit,
    onNext: () -> Unit,
    onBack: () -> Unit,
    onExit: () -> Unit,
    onActivate: () -> Unit,
) {
    val steps = draft.steps()
    val n = draft.step.coerceIn(0, steps.lastIndex)
    val art = draft.artKeys().getOrElse(n) { "people" }
    GroupSheet(
        title = when (draft.family) {
            "Living" -> "Shared living setup"
            "Pursuits" -> "Pursuit setup"
            "Community" -> "Community setup"
            else -> if (draft.typeId == "office") "Team offsite setup" else "Celebration setup"
        },
        onClose = onExit,
        footer = {
            if (error != null) Text(error, color = MomentraTokens.Signal.Error, fontSize = 13.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MomentraSecondaryButton(label = if (n == 0) "Save & exit" else "Back", onClick = onBack, modifier = Modifier.weight(1f))
                MomentraPrimaryButton(
                    label = if (n == steps.lastIndex) "Activate" else "Continue",
                    onClick = { if (n == steps.lastIndex) onActivate() else onNext() },
                    modifier = Modifier.weight(1f),
                    enabled = !saving,
                )
            }
        },
    ) {
        Text("STEP ${n + 1} OF ${steps.size}", color = MomentraTokens.Muted, fontSize = 11.sp)
        GroupH1(steps[n])
        GroupMuted(draft.blurbs().getOrElse(n) { "" })
        GroupHeroArt(art, Modifier.fillMaxWidth().height(96.dp), 96.dp)
        Spacer(Modifier.height(8.dp))
        when (draft.family) {
            "Living" -> LivingSetupFields(draft, n, onDraft)
            "Pursuits" -> PursuitSetupFields(draft, n, onDraft)
            "Community" -> CommunitySetupFields(draft, n, onDraft)
            else -> if (draft.typeId == "office") OffsiteSetupFields(draft, n, onDraft) else CelebrationSetupFields(draft, n, onDraft)
        }
    }
}

@Composable
private fun CelebrationSetupFields(draft: GroupFamilySetupDraft, step: Int, onDraft: (GroupFamilySetupDraft) -> Unit) {
    when (step) {
        0 -> {
            Text("Celebration type", color = MomentraTokens.Muted, fontSize = 12.sp)
            GroupChipRow(GroupMasterCatalog.celebrationTypes, draft.subtype.ifBlank { GroupMasterCatalog.celebrationTypes.first() }) {
                onDraft(draft.copy(subtype = it, name = draft.name.ifBlank { it }))
            }
            GroupField("Give it a name", draft.name, { onDraft(draft.copy(name = it)) }, "Celebration name")
            GroupField("When?", draft.start, { onDraft(draft.copy(start = it)) }, "YYYY-MM-DD")
            GroupField("Where?", draft.location, { onDraft(draft.copy(location = it)) }, "Venue")
        }
        1 -> GroupField("Your people", draft.people, { onDraft(draft.copy(people = it)) }, "Names separated by commas")
        else -> {
            GroupField("Budget", draft.budget, { onDraft(draft.copy(budget = it)) }, "0")
            GroupField("Currency", draft.currency, { onDraft(draft.copy(currency = it)) })
        }
    }
}

@Composable
private fun OffsiteSetupFields(draft: GroupFamilySetupDraft, step: Int, onDraft: (GroupFamilySetupDraft) -> Unit) {
    when (step) {
        0 -> {
            Text("Offsite type", color = MomentraTokens.Muted, fontSize = 12.sp)
            GroupChipRow(GroupMasterCatalog.offsiteTypes, draft.subtype.ifBlank { GroupMasterCatalog.offsiteTypes.first() }) {
                onDraft(draft.copy(subtype = it, name = draft.name.ifBlank { it }))
            }
            GroupField("Name *", draft.name, { onDraft(draft.copy(name = it)) })
            GroupField("Start date", draft.start, { onDraft(draft.copy(start = it)) }, "YYYY-MM-DD")
            GroupField("End date", draft.end, { onDraft(draft.copy(end = it)) }, "YYYY-MM-DD")
            GroupField("Venue / destination", draft.location, { onDraft(draft.copy(location = it)) })
            GroupField("Main objective", draft.objective, { onDraft(draft.copy(objective = it)) })
        }
        1 -> GroupField("Your people", draft.people, { onDraft(draft.copy(people = it)) }, "Names separated by commas")
        else -> {
            Text("Funding", color = MomentraTokens.Muted, fontSize = 12.sp)
            GroupChipRow(GroupMasterCatalog.offsiteFunds, draft.mode.ifBlank { GroupMasterCatalog.offsiteFunds.first() }) { onDraft(draft.copy(mode = it)) }
            GroupField("Budget", draft.budget, { onDraft(draft.copy(budget = it)) }, "0")
            GroupField("Currency", draft.currency, { onDraft(draft.copy(currency = it)) })
        }
    }
}

@Composable
private fun LivingSetupFields(draft: GroupFamilySetupDraft, step: Int, onDraft: (GroupFamilySetupDraft) -> Unit) {
    when (step) {
        0 -> {
            Text("Living type", color = MomentraTokens.Muted, fontSize = 12.sp)
            GroupChipRow(GroupMasterCatalog.livingTypes.map { it.title }, draft.subtype.ifBlank { GroupMasterCatalog.livingTypes.first { it.id == draft.typeId }.title }) {
                val type = GroupMasterCatalog.livingTypes.first { card -> card.title == it }
                onDraft(draft.copy(subtype = type.title, typeId = type.id, typeCode = type.typeCode))
            }
            GroupField("Household name *", draft.name, { onDraft(draft.copy(name = it)) })
            GroupField("Location (optional)", draft.location, { onDraft(draft.copy(location = it)) })
            GroupMuted("A household is ongoing. Your monthly cycles repeat without recreating your home.")
        }
        1 -> GroupField("Household members", draft.people, { onDraft(draft.copy(people = it)) }, "Names separated by commas")
        else -> {
            GroupField("Monthly budget", draft.budget, { onDraft(draft.copy(budget = it)) }, "0")
            GroupField("Currency", draft.currency, { onDraft(draft.copy(currency = it)) })
        }
    }
}

@Composable
private fun PursuitSetupFields(draft: GroupFamilySetupDraft, step: Int, onDraft: (GroupFamilySetupDraft) -> Unit) {
    when (step) {
        0 -> {
            GroupMuted("Change subtype · ${draft.subtype.ifBlank { draft.typeId }}")
            GroupField("Name your pursuit", draft.name, { onDraft(draft.copy(name = it)) })
            GroupField("What do you want to achieve?", draft.objective, { onDraft(draft.copy(objective = it)) })
            GroupField("Location (optional)", draft.location, { onDraft(draft.copy(location = it)) })
            GroupField("Target date (optional)", draft.start, { onDraft(draft.copy(start = it)) }, "YYYY-MM-DD")
            if (draft.typeId in setOf("group-purchase", "shared-asset", "gift-pool")) {
                GroupField("What are you buying?", draft.extra, { onDraft(draft.copy(extra = it)) })
            }
        }
        1 -> {
            Text("Progress mode", color = MomentraTokens.Muted, fontSize = 12.sp)
            GroupChipRow(GroupMasterCatalog.pursuitModes, draft.mode) { onDraft(draft.copy(mode = it)) }
            GroupField("Budget / target", draft.budget, { onDraft(draft.copy(budget = it)) }, "0")
            GroupField("Currency", draft.currency, { onDraft(draft.copy(currency = it)) })
        }
        2 -> GroupField("People", draft.people, { onDraft(draft.copy(people = it)) }, "Names separated by commas")
        else -> {
            GroupMuted(draft.name.ifBlank { "Untitled pursuit" })
            GroupMuted(draft.objective.ifBlank { "No objective yet" })
            GroupMuted("Budget ${draft.budget.ifBlank { "0" }} ${draft.currency}")
        }
    }
}

@Composable
private fun CommunitySetupFields(draft: GroupFamilySetupDraft, step: Int, onDraft: (GroupFamilySetupDraft) -> Unit) {
    when (step) {
        0 -> {
            GroupMuted("COMMUNITY TYPE · ${draft.subtype.ifBlank { draft.typeId }}")
            GroupField("Community name", draft.name, { onDraft(draft.copy(name = it)) })
            GroupField("What brings you together?", draft.objective, { onDraft(draft.copy(objective = it)) })
            GroupField("Locality / venue (optional)", draft.location, { onDraft(draft.copy(location = it)) })
        }
        1 -> {
            GroupMuted("Turn on only what you need.")
            GroupMasterCatalog.communityFeatures.forEach { feature ->
                val on = feature in draft.features
                GroupCard(onClick = {
                    onDraft(draft.copy(features = if (on) draft.features - feature else draft.features + feature))
                }) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(feature, color = MomentraTokens.Text)
                        Text(if (on) "On" else "Off", color = MomentraTokens.Group)
                    }
                }
                Spacer(Modifier.height(6.dp))
            }
            GroupField("Currency", draft.currency, { onDraft(draft.copy(currency = it)) })
            Text("Default recurrence", color = MomentraTokens.Muted, fontSize = 12.sp)
            GroupChipRow(GroupMasterCatalog.communitySchedules, draft.schedule) { onDraft(draft.copy(schedule = it)) }
        }
        2 -> {
            GroupMuted("You · Organiser · joined")
            GroupField("Invite names (optional)", draft.people, { onDraft(draft.copy(people = it)) }, "Comma separated")
        }
        else -> {
            GroupMuted(draft.name.ifBlank { "Untitled community" })
            GroupMuted(draft.objective.ifBlank { "No purpose yet" })
            GroupMuted("People: ${draft.people.ifBlank { "Invite later" }}")
        }
    }
}

@Composable
fun GroupEmptyHero(art: String, kicker: String, title: String, copy: String) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(22.dp))
            .background(Brush.linearGradient(listOf(Color(0xFFFFE1B3), Color(0xFFFFCA82), Color(0xFFF6A84A))))
            .border(1.dp, Color(0xFFE9AB64), RoundedCornerShape(22.dp))
            .padding(16.dp),
    ) {
        Text(kicker, color = Color(0xFF3B220F), fontSize = 11.sp, letterSpacing = 0.8.sp)
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(title, color = Color(0xFF3B220F), fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
                Text(copy, color = Color(0xFF3B220F), fontSize = 13.sp)
            }
            GroupHeroArt(art, Modifier.size(88.dp), 88.dp)
        }
    }
}

@Composable
fun GroupLockedAddRow(label: String, icon: String) {
    Row(Modifier.fillMaxWidth().padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        MomentraCatalogueIcon(groupCatalogueId(icon), label, MomentraTokens.Group, size = 18.dp)
        Spacer(Modifier.size(8.dp))
        Column(Modifier.weight(1f)) {
            Text(label, color = MomentraTokens.Text, fontWeight = FontWeight.SemiBold)
            GroupMuted("Requires an active Group Moment")
        }
    }
}
