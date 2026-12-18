package com.example.momentra.ui.group

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.example.momentra.data.repository.GroupFamilyBundle
import com.example.momentra.data.repository.GroupMomentCard
import com.example.momentra.data.repository.GroupRepository
import com.example.momentra.data.repository.GroupWriteResult
import com.example.momentra.ui.shell.ShellDestination
import kotlinx.coroutines.launch

private sealed class GroupVerticalOverlay {
    data object None : GroupVerticalOverlay()
    data object Invite : GroupVerticalOverlay()
    data object People : GroupVerticalOverlay()
    data object Story : GroupVerticalOverlay()
    data class Qa(val action: String) : GroupVerticalOverlay()
    data class Tool(val kind: String) : GroupVerticalOverlay()
}

@Composable
fun GroupVerticalHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    bundle: GroupFamilyBundle,
    collection: List<GroupMomentCard>,
    onSelect: (String) -> Unit,
    repo: GroupRepository,
    onRefresh: () -> Unit,
    openInviteFromHeader: Boolean = false,
    onHeaderInviteConsumed: () -> Unit = {},
    onChooseAnother: () -> Unit = {},
) {
    val moment = bundle.base.selected
    val adapter = moment?.let { GroupVerticalCatalog.adapter(it) } ?: GroupVerticalCatalog.community()
    val scope = rememberCoroutineScope()
    var overlay by remember { mutableStateOf<GroupVerticalOverlay>(GroupVerticalOverlay.None) }
    var family by rememberSaveable { mutableIntStateOf(-1) }
    var moneyMode by rememberSaveable { mutableStateOf("Breakdown") }
    var lifePeriod by rememberSaveable { mutableStateOf(adapter.lifeChips.first()) }
    var memoryFilter by rememberSaveable { mutableStateOf("All") }
    var qaTitle by rememberSaveable { mutableStateOf("") }
    var qaAmount by rememberSaveable { mutableStateOf("") }
    var qaNotes by rememberSaveable { mutableStateOf("") }
    var inviteCode by rememberSaveable { mutableStateOf("") }
    var invitePreview by remember { mutableStateOf<String?>(null) }
    var minted by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    var writeError by remember { mutableStateOf<String?>(null) }
    var successId by remember { mutableStateOf<String?>(null) }
    var idem by remember { mutableStateOf(repo.newIdempotencyKey()) }
    var storyIndex by rememberSaveable { mutableIntStateOf(0) }

    fun finish(result: GroupWriteResult) {
        saving = false
        when (result) {
            is GroupWriteResult.Confirmed -> {
                successId = result.resourceId
                idem = repo.newIdempotencyKey()
                onRefresh()
            }
            is GroupWriteResult.Failed -> writeError = result.message
        }
    }

    fun startWrite() {
        if (saving) return
        saving = true
        writeError = null
    }

    fun iso(date: String): String = if (date.contains("T")) date else "${date}T00:00:00+05:30"

    LaunchedEffect(openInviteFromHeader) {
        if (openInviteFromHeader) {
            overlay = GroupVerticalOverlay.Invite
            onHeaderInviteConsumed()
        }
    }

    Box(Modifier.fillMaxSize()) {
        when (destination) {
            ShellDestination.Pulse -> GroupVerticalPulsePage(
                adapter = adapter,
                bundle = bundle,
                hideBalances = hideBalances,
                moneyMode = moneyMode,
                onMoneyMode = { moneyMode = it },
                collection = collection,
                onSelect = onSelect,
                onGear = onChooseAnother,
                onPeople = { overlay = GroupVerticalOverlay.People },
                onInvite = { overlay = GroupVerticalOverlay.Invite },
                onTool = { overlay = GroupVerticalOverlay.Tool(it) },
            )
            ShellDestination.Moments -> GroupVerticalMomentsPage(
                adapter = adapter,
                bundle = bundle,
                onGear = onChooseAnother,
                onTool = { overlay = GroupVerticalOverlay.Tool(it) },
                onPeople = { overlay = GroupVerticalOverlay.People },
            )
            ShellDestination.Add -> GroupVerticalAddPage(
                adapter = adapter,
                selectedFamily = family,
                onFamily = { family = it },
                onAction = { action ->
                    qaTitle = ""
                    qaAmount = ""
                    qaNotes = ""
                    successId = null
                    overlay = GroupVerticalOverlay.Qa(action)
                },
                recent = bundle.base.expenses + bundle.base.memories + adapter.recordKinds.flatMap { bundle.kind(it) },
                momentName = moment?.title ?: adapter.heading,
            )
            ShellDestination.Life -> GroupVerticalLifePage(
                adapter = adapter,
                bundle = bundle,
                period = lifePeriod,
                onPeriod = { lifePeriod = it },
                hideBalances = hideBalances,
                onGear = onChooseAnother,
                onTool = { overlay = GroupVerticalOverlay.Tool(it) },
            )
            ShellDestination.Memory -> GroupVerticalMemoryPage(
                adapter = adapter,
                bundle = bundle,
                filter = memoryFilter,
                onFilter = { memoryFilter = it },
                onGear = onChooseAnother,
                onStory = { overlay = GroupVerticalOverlay.Story; storyIndex = 0 },
                onCapture = { overlay = GroupVerticalOverlay.Qa("Memory") },
            )
        }

        when (val current = overlay) {
            GroupVerticalOverlay.Invite -> GroupInviteSheet(
                code = inviteCode,
                preview = invitePreview,
                error = writeError,
                minted = minted,
                saving = saving,
                onCode = { inviteCode = it },
                onPreview = {
                    if (inviteCode.isBlank()) writeError = "Enter a /j/ invite code"
                    else scope.launch {
                        repo.previewInvite(inviteCode).fold(
                            onSuccess = { data ->
                                invitePreview = data.get("title")?.asString ?: data.get("momentTitle")?.asString ?: "Invite preview ready"
                                writeError = null
                            },
                            onFailure = { writeError = it.message },
                        )
                    }
                },
                onRedeem = {
                    if (inviteCode.isBlank()) writeError = "Enter a /j/ invite code"
                    else {
                        startWrite()
                        scope.launch { finish(repo.redeemInvite(inviteCode, idem)) }
                    }
                },
                onMint = {
                    startWrite()
                    scope.launch {
                        val result = repo.mintInvite(moment?.title ?: adapter.heading, moment?.id, idem, moment?.typeCode ?: "COMMUNITY_COORDINATION")
                        saving = false
                        when (result) {
                            is GroupWriteResult.Confirmed -> {
                                minted = result.raw.get("inviteCode")?.asString ?: result.resourceId
                                idem = repo.newIdempotencyKey()
                            }
                            is GroupWriteResult.Failed -> writeError = result.message
                        }
                    }
                },
                onClose = { overlay = GroupVerticalOverlay.None },
                tripName = moment?.title ?: adapter.heading,
                people = bundle.base.participants,
                onPeople = { overlay = GroupVerticalOverlay.People },
            )
            GroupVerticalOverlay.People -> GroupPeopleSheet(
                people = bundle.base.participants,
                saving = saving,
                error = writeError,
                onClose = { overlay = GroupVerticalOverlay.None },
                onRole = { participantId, role, duties ->
                    val momentId = moment?.id ?: return@GroupPeopleSheet
                    startWrite()
                    scope.launch { finish(repo.patchParticipantRole(momentId, participantId, role, duties, idem)) }
                },
                onRemove = { participantId ->
                    val momentId = moment?.id ?: return@GroupPeopleSheet
                    startWrite()
                    scope.launch { finish(repo.removeParticipant(momentId, participantId, idem)) }
                },
                onInvite = { overlay = GroupVerticalOverlay.Invite },
            )
            GroupVerticalOverlay.Story -> GroupStorySheet(bundle.base, storyIndex, { storyIndex = it }) { overlay = GroupVerticalOverlay.None }
            is GroupVerticalOverlay.Qa -> GroupVerticalQaSheet(
                action = current.action,
                title = qaTitle,
                amount = qaAmount,
                notes = qaNotes,
                saving = saving,
                error = writeError,
                successId = successId,
                onTitle = { qaTitle = it },
                onAmount = { qaAmount = it },
                onNotes = { qaNotes = it },
                onSubmit = {
                    val momentId = moment?.id
                    if (momentId.isNullOrBlank()) {
                        writeError = "Save the moment draft first."
                        return@GroupVerticalQaSheet
                    }
                    startWrite()
                    scope.launch {
                        val title = qaTitle.ifBlank { current.action }
                        val payer = bundle.base.participants.firstOrNull()?.id.orEmpty()
                        val currency = bundle.base.budgets.firstOrNull()?.currency?.ifBlank { null } ?: "INR"
                        val result = when (current.action) {
                            "Expense" -> if (payer.isBlank()) GroupWriteResult.Failed("Add a member before saving an expense.", true)
                            else repo.saveExpense(momentId, qaAmount.ifBlank { "0" }, currency, title, payer, listOf(payer), idem)
                            "Contribute" -> repo.saveContribution(momentId, qaAmount.ifBlank { "0" }, currency, title, payer.ifBlank { null }, idem)
                            "Settle up" -> {
                                val payee = bundle.base.participants.drop(1).firstOrNull()?.id ?: payer
                                repo.saveSettlement(momentId, payer, payee, qaAmount.ifBlank { "0" }, currency, idem)
                            }
                            "Budget" -> repo.patchBudget(momentId, qaAmount.ifBlank { "0" }, currency, idem)
                            "Task", "Chore" -> repo.saveTask(momentId, title, null, idem)
                            "Update" -> repo.saveUpdate(momentId, qaNotes.ifBlank { title }, idem)
                            "Memory" -> repo.saveMemory(momentId, title, "PHOTO", idem)
                            "Attendance" -> repo.saveAttendance(momentId, payer, "PRESENT", idem)
                            "Rule" -> repo.saveLivingRule(momentId, title, qaNotes.ifBlank { title }, idem)
                            "Ownership" -> repo.saveGroupRecord(momentId, "options", title, "OWNER_ONLY", mapOf("notes" to qaNotes, "amount" to qaAmount), idem)
                            else -> {
                                val kind = GroupVerticalCatalog.recordKind(current.action)
                                if (kind.isBlank()) repo.saveUpdate(momentId, title, idem)
                                else repo.saveGroupRecord(momentId, kind, title, if (kind in setOf("funds", "fees", "claims") && current.action == "Claim") "PENDING" else "OPEN", mapOf("notes" to qaNotes, "amount" to qaAmount, "currency" to currency), idem)
                            }
                        }
                        finish(result)
                    }
                },
                onClose = { overlay = GroupVerticalOverlay.None },
            )
            is GroupVerticalOverlay.Tool -> GroupVerticalToolSheet(
                kind = current.kind,
                adapter = adapter,
                bundle = bundle,
                onClose = { overlay = GroupVerticalOverlay.None },
                onAdd = { overlay = GroupVerticalOverlay.Qa(it) },
            )
            GroupVerticalOverlay.None -> {}
        }
    }
}

@Composable
fun CommunityHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    bundle: GroupFamilyBundle,
    collection: List<GroupMomentCard>,
    onSelect: (String) -> Unit,
    repo: GroupRepository,
    onRefresh: () -> Unit,
    openInviteFromHeader: Boolean = false,
    onHeaderInviteConsumed: () -> Unit = {},
    onChooseAnother: () -> Unit = {},
) = GroupVerticalHost(destination, hideBalances, bundle, collection, onSelect, repo, onRefresh, openInviteFromHeader, onHeaderInviteConsumed, onChooseAnother)

@Composable
fun LivingHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    bundle: GroupFamilyBundle,
    collection: List<GroupMomentCard>,
    onSelect: (String) -> Unit,
    repo: GroupRepository,
    onRefresh: () -> Unit,
    openInviteFromHeader: Boolean = false,
    onHeaderInviteConsumed: () -> Unit = {},
    onChooseAnother: () -> Unit = {},
) = GroupVerticalHost(destination, hideBalances, bundle, collection, onSelect, repo, onRefresh, openInviteFromHeader, onHeaderInviteConsumed, onChooseAnother)

@Composable
fun PursuitHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    bundle: GroupFamilyBundle,
    collection: List<GroupMomentCard>,
    onSelect: (String) -> Unit,
    repo: GroupRepository,
    onRefresh: () -> Unit,
    openInviteFromHeader: Boolean = false,
    onHeaderInviteConsumed: () -> Unit = {},
    onChooseAnother: () -> Unit = {},
) = GroupVerticalHost(destination, hideBalances, bundle, collection, onSelect, repo, onRefresh, openInviteFromHeader, onHeaderInviteConsumed, onChooseAnother)

@Composable
fun ExperienceHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    bundle: GroupFamilyBundle,
    collection: List<GroupMomentCard>,
    onSelect: (String) -> Unit,
    repo: GroupRepository,
    onRefresh: () -> Unit,
    openInviteFromHeader: Boolean = false,
    onHeaderInviteConsumed: () -> Unit = {},
    onChooseAnother: () -> Unit = {},
) = GroupVerticalHost(destination, hideBalances, bundle, collection, onSelect, repo, onRefresh, openInviteFromHeader, onHeaderInviteConsumed, onChooseAnother)
