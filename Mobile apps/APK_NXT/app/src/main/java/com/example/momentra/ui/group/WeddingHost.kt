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
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.data.repository.GroupRepository
import com.example.momentra.data.repository.GroupWeddingBundle
import com.example.momentra.data.repository.GroupWriteResult
import com.example.momentra.ui.shell.ShellDestination
import kotlinx.coroutines.launch

private sealed class WeddingOverlay {
    data object None : WeddingOverlay()
    data object Setup : WeddingOverlay()
    data object Invite : WeddingOverlay()
    data object People : WeddingOverlay()
    data object Story : WeddingOverlay()
    data class Qa(val kind: String) : WeddingOverlay()
    data class Tool(val kind: String) : WeddingOverlay()
}

@Composable
fun WeddingHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    bundle: GroupWeddingBundle,
    hosted: List<Pair<String, String>>,
    selectedId: String?,
    onSelect: (String) -> Unit,
    repo: GroupRepository,
    onRefresh: () -> Unit,
    openAddFromHeader: Boolean = false,
    onHeaderAddConsumed: () -> Unit = {},
    openInviteFromHeader: Boolean = false,
    onHeaderInviteConsumed: () -> Unit = {},
    onChooseAnother: () -> Unit = {},
) {
    val scope = rememberCoroutineScope()
    var overlay by remember { mutableStateOf<WeddingOverlay>(WeddingOverlay.None) }
    var family by rememberSaveable { mutableIntStateOf(-1) }
    var album by rememberSaveable { mutableStateOf("All") }
    var setup by remember { mutableStateOf(WeddingSetupDraft()) }
    var qa by remember { mutableStateOf(WeddingQaDraft()) }
    var inviteCode by rememberSaveable { mutableStateOf("") }
    var invitePreview by remember { mutableStateOf<String?>(null) }
    var minted by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    var writeError by remember { mutableStateOf<String?>(null) }
    var successId by remember { mutableStateOf<String?>(null) }
    var idem by remember { mutableStateOf(repo.newIdempotencyKey()) }
    var wizardReturn by rememberSaveable { mutableStateOf(false) }
    var query by rememberSaveable { mutableStateOf("") }
    var storyIndex by rememberSaveable { mutableIntStateOf(0) }

    val wedding = bundle.base.selected
    val draftWedding = wedding?.status.equals("DRAFT", true) == true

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

    fun closeOverlay() {
        overlay = if (wizardReturn) WeddingOverlay.Setup else WeddingOverlay.None
        wizardReturn = false
    }

    fun iso(date: String): String = if (date.contains("T")) date else "${date}T00:00:00+05:30"

    LaunchedEffect(openAddFromHeader) {
        if (openAddFromHeader) {
            overlay = WeddingOverlay.Setup
            setup = if (wedding?.id != null) liveWeddingSetup(bundle) else WeddingSetupDraft()
            onHeaderAddConsumed()
        }
    }
    LaunchedEffect(openInviteFromHeader) {
        if (openInviteFromHeader) {
            overlay = WeddingOverlay.Invite
            onHeaderInviteConsumed()
        }
    }

    Box(Modifier.fillMaxSize()) {
        when {
            draftWedding && overlay !is WeddingOverlay.Setup -> WeddingDraftPage(
                title = wedding?.title.orEmpty(),
                onContinue = {
                    overlay = WeddingOverlay.Setup
                    setup = liveWeddingSetup(bundle)
                },
                onExit = { overlay = WeddingOverlay.None },
            )
            destination == ShellDestination.Pulse -> WeddingPulsePage(
                bundle, hideBalances,
                onGear = { overlay = WeddingOverlay.Tool("settings") },
                onTool = { overlay = WeddingOverlay.Tool(it) },
                onInvite = { overlay = WeddingOverlay.Invite },
                hosted = hosted,
                selectedId = selectedId,
                onSelect = onSelect,
            )
            destination == ShellDestination.Moments -> WeddingMomentsPage(
                bundle,
                onGear = { overlay = WeddingOverlay.Tool("settings") },
                onTool = { overlay = WeddingOverlay.Tool(it) },
                onSetup = {
                    overlay = WeddingOverlay.Setup
                    setup = liveWeddingSetup(bundle)
                },
            )
            destination == ShellDestination.Add -> WeddingAddPage(
                bundle, family,
                onFamily = { family = it },
                onAction = { kind ->
                    when (kind) {
                        "invite" -> overlay = WeddingOverlay.Invite
                        "members" -> overlay = WeddingOverlay.People
                        "day", "settings" -> overlay = WeddingOverlay.Tool(kind)
                        else -> {
                            qa = WeddingQaDraft(kind = kind, currency = bundle.base.budgets.firstOrNull()?.currency?.ifBlank { "INR" } ?: "INR")
                            overlay = WeddingOverlay.Qa(kind)
                        }
                    }
                },
                justSaved = successId?.let { GroupNamedRow(it, bundle.base.activity.firstOrNull()?.title ?: "Saved record", "JUST SAVED") },
            )
            destination == ShellDestination.Life -> WeddingLifePage(
                bundle, hideBalances,
                onGear = { overlay = WeddingOverlay.Tool("settings") },
                onTool = { overlay = WeddingOverlay.Tool(it) },
            )
            else -> WeddingMemoryPage(
                bundle, album, { album = it },
                onGear = { overlay = WeddingOverlay.Tool("settings") },
                onStory = { overlay = WeddingOverlay.Story; storyIndex = 0 },
                onCapture = {
                    qa = WeddingQaDraft(kind = "memories")
                    overlay = WeddingOverlay.Qa("memories")
                },
                onTool = { overlay = WeddingOverlay.Tool(it) },
            )
        }

        when (val current = overlay) {
            WeddingOverlay.Setup -> WeddingSetupSheet(
                draft = setup,
                bundle = bundle,
                saving = saving,
                error = writeError,
                onDraft = { setup = it },
                onNext = {
                    if (!setup.datesOk()) {
                        writeError = "Enter names and valid wedding dates"
                    } else {
                        writeError = null
                        if (setup.momentId == null) {
                            startWrite()
                            scope.launch {
                                val result = repo.createDraftWedding(
                                    title = setup.name.trim(),
                                    startAt = iso(setup.start),
                                    endAt = iso(setup.end),
                                    timezone = setup.zone,
                                    couple = setup.couple.trim(),
                                    tradition = setup.tradition,
                                    creator = setup.creator,
                                    model = setup.model,
                                    ownerName = setup.ownerName,
                                    currency = setup.currency,
                                    budgetAmount = setup.budget.ifBlank { "0" },
                                    idempotencyKey = idem,
                                )
                                saving = false
                                when (result) {
                                    is GroupWriteResult.Confirmed -> {
                                        setup = setup.copy(momentId = result.resourceId, step = setup.step + 1)
                                        idem = repo.newIdempotencyKey()
                                        onSelect(result.resourceId)
                                        onRefresh()
                                    }
                                    is GroupWriteResult.Failed -> writeError = result.message
                                }
                            }
                        } else setup = setup.copy(step = (setup.step + 1).coerceAtMost(4))
                    }
                },
                onBack = { if (setup.step > 0) setup = setup.copy(step = setup.step - 1) else overlay = WeddingOverlay.None },
                onSkip = { setup = setup.copy(step = (setup.step + 1).coerceAtMost(4)) },
                onExit = { overlay = WeddingOverlay.None },
                onDiscard = {
                    val id = setup.momentId
                    if (id.isNullOrBlank()) overlay = WeddingOverlay.None
                    else {
                        startWrite()
                        scope.launch {
                            finish(repo.discard(id, idem))
                            overlay = WeddingOverlay.None
                        }
                    }
                },
                onActivate = {
                    val id = setup.momentId ?: wedding?.id
                    if (id.isNullOrBlank()) writeError = "Save the draft before activating."
                    else {
                        startWrite()
                        scope.launch { finish(repo.activate(id, idem)); overlay = WeddingOverlay.None }
                    }
                },
                onInvite = { wizardReturn = true; overlay = WeddingOverlay.Invite },
                onTool = { kind ->
                    wizardReturn = true
                    if (kind in WeddingScreenCatalog.kindTitles) {
                        qa = WeddingQaDraft(kind = kind)
                        overlay = WeddingOverlay.Qa(kind)
                    } else overlay = WeddingOverlay.Tool(kind)
                },
            )
            WeddingOverlay.People -> GroupPeopleSheet(
                people = bundle.base.participants,
                saving = saving,
                error = writeError,
                onClose = { closeOverlay() },
                onRole = { participantId, role, duties ->
                    val momentId = wedding?.id ?: return@GroupPeopleSheet
                    startWrite()
                    scope.launch { finish(repo.patchParticipantRole(momentId, participantId, role, duties, idem)) }
                },
                onRemove = { participantId ->
                    val momentId = wedding?.id ?: return@GroupPeopleSheet
                    startWrite()
                    scope.launch { finish(repo.removeParticipant(momentId, participantId, idem)) }
                },
                onInvite = { overlay = WeddingOverlay.Invite },
            )
            WeddingOverlay.Invite -> GroupInviteSheet(
                code = inviteCode,
                preview = invitePreview,
                error = writeError,
                minted = minted,
                saving = saving,
                onCode = { inviteCode = it },
                onPreview = {
                    if (inviteCode.isBlank()) {
                        writeError = "Enter a /j/ invite code"
                    } else {
                        scope.launch {
                            repo.previewInvite(inviteCode).fold(
                                onSuccess = {
                                    invitePreview = it.get("title")?.asString ?: it.get("momentTitle")?.asString ?: "Invite preview ready"
                                    writeError = null
                                },
                                onFailure = { writeError = it.message },
                            )
                        }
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
                        val result = repo.mintInvite(wedding?.title ?: "Wedding invite", wedding?.id, idem, "WEDDING")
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
                onClose = { closeOverlay() },
                tripName = wedding?.title ?: "Wedding",
                people = bundle.base.participants,
                returnToSetup = if (wizardReturn) ({ closeOverlay() }) else null,
                onPeople = { overlay = WeddingOverlay.People },
            )
            WeddingOverlay.Story -> GroupStorySheet(
                bundle = bundle.base,
                index = storyIndex,
                onIndex = { storyIndex = it },
                onClose = { overlay = WeddingOverlay.None },
            )
            is WeddingOverlay.Qa -> {
                val familyKinds = WeddingScreenCatalog.qaFamilies.getOrNull(family)?.kinds
                    ?: listOf(current.kind)
                WeddingQaSheet(
                    draft = qa.copy(kind = current.kind),
                    familyKinds = familyKinds,
                    saving = saving,
                    error = writeError,
                    successId = successId,
                    onDraft = { qa = it },
                    onKind = { kind -> qa = qa.copy(kind = kind); overlay = WeddingOverlay.Qa(kind) },
                    onSubmit = {
                        val momentId = wedding?.id ?: setup.momentId
                        if (momentId.isNullOrBlank()) {
                            writeError = "Save the wedding draft first."
                            return@WeddingQaSheet
                        }
                        startWrite()
                        scope.launch {
                            val title = qa.title.ifBlank { WeddingScreenCatalog.kindTitles[qa.kind] ?: qa.kind }
                            val result = when (qa.kind) {
                                "expenses" -> {
                                    val payer = bundle.base.participants.firstOrNull()?.id.orEmpty()
                                    if (payer.isBlank()) GroupWriteResult.Failed("Add a team member before saving an expense.", true)
                                    else repo.saveExpense(momentId, qa.amount.ifBlank { "0" }, qa.currency, title, payer, listOf(payer), idem)
                                }
                                "contributions" -> repo.saveContribution(momentId, qa.amount.ifBlank { "0" }, qa.currency, title, bundle.base.participants.firstOrNull()?.id, idem)
                                "budgets" -> repo.patchBudget(momentId, qa.amount.ifBlank { "0" }, qa.currency, idem)
                                "tasks" -> repo.saveTask(momentId, title, qa.date.takeIf { it.isNotBlank() }?.let(::iso), idem)
                                "polls" -> repo.savePoll(momentId, title, listOf("Yes", "No"), idem)
                                "memories" -> repo.saveMemory(momentId, title, "PHOTO", idem)
                                "vendors" -> repo.saveVendor(momentId, title, qa.notes.ifBlank { null }, qa.status.ifBlank { "Prospect" }, qa.amount.ifBlank { null }, qa.notes.ifBlank { null }, idem)
                                "members" -> repo.addTraveller(momentId, title, "MEMBER", idem)
                                else -> repo.saveWeddingRecord(
                                    momentId,
                                    qa.kind,
                                    title,
                                    qa.status.ifBlank { qa.extra.ifBlank { "OPEN" } },
                                    mapOf(
                                        "notes" to qa.notes,
                                        "date" to qa.date,
                                        "amount" to qa.amount,
                                        "currency" to qa.currency,
                                        "venue" to if (qa.kind == "ceremonies") qa.extra else "",
                                        "rsvp" to if (qa.kind == "guests") qa.extra.ifBlank { "Pending" } else "",
                                    ),
                                    idem,
                                )
                            }
                            finish(result)
                        }
                    },
                    onClose = { closeOverlay() },
                    returnToSetup = if (wizardReturn) ({ closeOverlay() }) else null,
                )
            }
            is WeddingOverlay.Tool -> WeddingToolSheet(
                kind = current.kind,
                bundle = bundle,
                query = query,
                onQuery = { query = it },
                onClose = { closeOverlay() },
                onQa = { kind ->
                    if (kind == "invite") overlay = WeddingOverlay.Invite
                    else if (kind == "members") overlay = WeddingOverlay.People
                    else {
                        qa = WeddingQaDraft(kind = kind)
                        overlay = WeddingOverlay.Qa(kind)
                    }
                },
                onPatchStatus = { row, status ->
                    val momentId = wedding?.id ?: return@WeddingToolSheet
                    if (row.id.isBlank()) return@WeddingToolSheet
                    startWrite()
                    scope.launch { finish(repo.patchWeddingRecord(momentId, row.id, null, status, emptyMap(), idem)) }
                },
                onChooseAnother = {
                    overlay = WeddingOverlay.None
                    onChooseAnother()
                },
                returnToSetup = if (wizardReturn) ({ closeOverlay() }) else null,
            )
            WeddingOverlay.None -> {}
        }
    }
}
