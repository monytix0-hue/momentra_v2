package com.example.momentra.ui.group

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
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
import androidx.compose.ui.unit.dp
import com.example.momentra.data.repository.GroupFamilyBundle
import com.example.momentra.data.repository.GroupMomentCard
import com.example.momentra.data.repository.GroupNamedRow
import com.example.momentra.data.repository.GroupRepository
import com.example.momentra.data.repository.GroupTripBundle
import com.example.momentra.data.repository.GroupWriteResult
import com.example.momentra.ui.money.formatGroupedAmount
import com.example.momentra.ui.money.moneyNumber
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.MomentraTokens
import kotlinx.coroutines.launch

private sealed class GroupOverlay {
    data object None : GroupOverlay()
    data object Setup : GroupOverlay()
    data object Invite : GroupOverlay()
    data object Settings : GroupOverlay()
    data object Story : GroupOverlay()
    data object People : GroupOverlay()
    data class Qa(val type: String) : GroupOverlay()
    data class Tool(val kind: String) : GroupOverlay()
    data class Family(val screenId: String) : GroupOverlay()
}

@Composable
fun GroupHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    openAddFromHeader: Boolean = false,
    onHeaderAddConsumed: () -> Unit = {},
    openInviteFromHeader: Boolean = false,
    onHeaderInviteConsumed: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val repo = remember { GroupRepository() }
    val scope = rememberCoroutineScope()
    var home by remember { mutableStateOf(GroupTripBundle()) }
    var bundle by remember { mutableStateOf(GroupTripBundle()) }
    var weddingBundle by remember { mutableStateOf(com.example.momentra.data.repository.GroupWeddingBundle()) }
    var familyBundle by remember { mutableStateOf(GroupFamilyBundle()) }
    var createChooser by remember { mutableStateOf(false) }
    var createFamily by remember { mutableStateOf<String?>(null) }
    var selectorOpen by remember { mutableStateOf(false) }
    var familySetup by remember { mutableStateOf<GroupFamilySetupDraft?>(null) }
    var savedDrafts by remember { mutableStateOf<List<GroupFamilySetupDraft>>(emptyList()) }
    var weddingCreate by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(true) }
    var overlay by remember { mutableStateOf<GroupOverlay>(GroupOverlay.None) }
    var selectedId by rememberSaveable { mutableStateOf<String?>(null) }
    var family by rememberSaveable { mutableIntStateOf(-1) }
    var momentFilter by rememberSaveable { mutableStateOf("All") }
    var lifePeriod by rememberSaveable { mutableStateOf("Overview") }
    var memoryFilter by rememberSaveable { mutableStateOf("All") }
    var moneyMode by rememberSaveable { mutableStateOf("Breakdown") }
    var momentQuery by rememberSaveable { mutableStateOf("") }
    var wizardReturn by rememberSaveable { mutableStateOf(false) }
    var storyIndex by rememberSaveable { mutableIntStateOf(0) }
    var qa by remember { mutableStateOf(GroupQaDraft("Expense")) }
    var nested by remember { mutableStateOf<String?>(null) }
    var nestedQuery by rememberSaveable { mutableStateOf("") }
    var setup by remember { mutableStateOf(GroupSetupDraft()) }
    var inviteCode by rememberSaveable { mutableStateOf("") }
    var invitePreview by remember { mutableStateOf<String?>(null) }
    var minted by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }
    var writeError by remember { mutableStateOf<String?>(null) }
    var successId by remember { mutableStateOf<String?>(null) }
    var idem by remember { mutableStateOf(repo.newIdempotencyKey()) }

    fun hosted(): List<GroupMomentCard> = home.moments.filter { it.isTrip || it.isWedding }
    fun trips(): List<GroupMomentCard> = home.moments.filter { it.isTrip }
    fun selected(): GroupMomentCard? = home.moments.firstOrNull { it.id == selectedId } ?: home.moments.firstOrNull()

    fun refreshHome() {
        scope.launch {
            loading = true
            home = repo.loadHome()
            val moment = home.moments.firstOrNull { it.id == selectedId }
                ?: home.moments.firstOrNull { it.isTrip || it.isWedding }
                ?: home.moments.firstOrNull()
            selectedId = moment?.id
            if (moment?.isWedding == true) {
                weddingBundle = repo.loadWedding(moment.id, home.moments)
                bundle = weddingBundle.base
            } else if (moment?.isTrip == true) {
                bundle = repo.loadTrip(moment.id, home.moments)
            } else if (moment != null) {
                familyBundle = repo.loadFamily(moment.id, home.moments)
                bundle = familyBundle.base
            } else {
                bundle = home.copy(selected = moment)
            }
            loading = false
        }
    }

    fun openCreate(family: String? = null) {
        createChooser = true
        createFamily = family
        selectorOpen = false
        overlay = GroupOverlay.None
    }

    fun startType(type: GroupMasterCatalog.TypeCard, family: String) {
        createChooser = false
        createFamily = null
        when (type.id) {
            "trip" -> {
                overlay = GroupOverlay.Setup
                setup = GroupSetupDraft()
            }
            "wedding" -> weddingCreate = true
            else -> familySetup = GroupFamilySetupDraft(
                family = family,
                typeId = type.id,
                typeCode = type.typeCode,
                subtype = type.title,
                name = "",
            )
        }
    }

    fun rememberDraft(draft: GroupFamilySetupDraft) {
        if (draft.name.isBlank() && draft.momentId.isNullOrBlank()) return
        savedDrafts = (savedDrafts.filterNot { it.typeId == draft.typeId && it.momentId == draft.momentId } + draft)
    }

    fun liveQa(type: String): GroupQaDraft {
        val budget = bundle.budgets.firstOrNull()
        val currency = budget?.currency?.ifBlank { null }
            ?: bundle.setup.setupRoot()?.str("budgetCurrencyCode")
            ?: "INR"
        val people = bundle.participants
        return GroupQaDraft(
            type = type,
            currency = currency,
            amount = if (type == "Budget") formatGroupedAmount(budget?.amount ?: "0") else "",
            date = todayKey(),
            destination = bundle.liveDestinations().firstOrNull().orEmpty(),
            personId = people.firstOrNull()?.id.orEmpty(),
            personLabel = people.firstOrNull()?.title.orEmpty(),
            toId = people.getOrNull(1)?.id.orEmpty(),
            toLabel = people.getOrNull(1)?.title.orEmpty(),
            bookingType = if (type == "Transport") "Flight" else "Hotel",
            status = when (type) {
                "Save place" -> "Saved"
                "Booking" -> "Confirmed"
                "Attendance" -> "Present"
                "Task" -> "Open"
                else -> "Planned"
            },
            itemType = when (type) {
                "Save place" -> "Beach"
                "Document" -> "Ticket"
                "Meeting point" -> "Meeting point"
                else -> "Activity"
            },
        )
    }

    fun finish(result: GroupWriteResult) {
        saving = false
        when (result) {
            is GroupWriteResult.Confirmed -> {
                successId = result.resourceId
                idem = repo.newIdempotencyKey()
                refreshHome()
            }
            is GroupWriteResult.Failed -> writeError = result.message
        }
    }

    fun startWrite() {
        if (saving) return
        saving = true
        writeError = null
        successId = null
    }

    fun closeOverlay() {
        if (wizardReturn) {
            overlay = GroupOverlay.Setup
            wizardReturn = false
        } else {
            overlay = GroupOverlay.None
        }
        nested = null
    }

    fun openFromSetup(next: GroupOverlay) {
        wizardReturn = true
        overlay = next
    }

    LaunchedEffect(Unit) { refreshHome() }
    LaunchedEffect(destination) {
        if (overlay !is GroupOverlay.Setup) overlay = GroupOverlay.None
        nested = null
    }
    LaunchedEffect(openAddFromHeader) {
        if (openAddFromHeader) {
            if (weddingCreate && selected()?.isWedding != true) {
                // Wedding create host consumes header add as the live wedding setup.
            } else {
                openCreate()
                onHeaderAddConsumed()
            }
        }
    }
    LaunchedEffect(openInviteFromHeader) {
        if (openInviteFromHeader) {
            val selectedMoment = selected()
            if (selectedMoment?.isWedding == true || (selectedMoment != null && !selectedMoment.isTrip)) {
                // WeddingHost and family hosts consume the header invite.
            } else {
                overlay = GroupOverlay.Invite
                onHeaderInviteConsumed()
            }
        }
    }

    val trip = selected()
    val draftTrip = trip?.status.equals("DRAFT", true) == true

    Box(modifier.fillMaxSize()) {
    Column(Modifier.fillMaxSize().padding(horizontal = 4.dp)) {
        Spacer(Modifier.height(4.dp))
        GroupMomentSelectorRow(selected = selected(), onOpen = { selectorOpen = true })
        Spacer(Modifier.height(6.dp))
        Box(Modifier.weight(1f).fillMaxWidth()) {
        when (val current = overlay) {
            is GroupOverlay.Family -> familyHost(
                destination = destination,
                hideBalances = hideBalances,
                bundle = familyBundle,
                collection = home.moments.filter { GroupVerticalCatalog.adapter(it).family == GroupMasterCatalog.familyTemplate(selected() ?: it) || it.typeCode.equals("COMMUNITY_COORDINATION", true) && selected()?.typeCode.equals("COMMUNITY_COORDINATION", true) },
                selectedId = selectedId,
                onSelect = { id -> selectedId = id; overlay = GroupOverlay.None; refreshHome() },
                repo = repo,
                onRefresh = { overlay = GroupOverlay.None; refreshHome() },
                openInviteFromHeader = openInviteFromHeader,
                onHeaderInviteConsumed = onHeaderInviteConsumed,
                onChooseAnother = { overlay = GroupOverlay.None; selectorOpen = true },
            )
            else -> {
                when {
                    weddingCreate && selected()?.isWedding != true -> WeddingHost(
                        destination = destination,
                        hideBalances = hideBalances,
                        bundle = weddingBundle,
                        hosted = hosted().map { it.id to "${it.title} · ${it.typeCode}" },
                        selectedId = selectedId,
                        onSelect = { id -> selectedId = id; weddingCreate = false; refreshHome() },
                        repo = repo,
                        onRefresh = { weddingCreate = false; refreshHome() },
                        openAddFromHeader = true,
                        onHeaderAddConsumed = {},
                        onChooseAnother = { selectorOpen = true },
                    )
                    loading && home.moments.isEmpty() -> GroupPage { GroupMuted("Loading Group…") }
                    home.moments.isEmpty() || trip == null -> GroupEmptyPage(
                        destination = destination,
                        hasMoments = home.moments.isNotEmpty(),
                        onCreate = { openCreate() },
                        onJoin = { overlay = GroupOverlay.Invite },
                        onOpenSelector = { selectorOpen = true },
                        onFamily = { openCreate(it) },
                    )
                    trip.isWedding -> WeddingHost(
                        destination = destination,
                        hideBalances = hideBalances,
                        bundle = weddingBundle,
                        hosted = hosted().map { it.id to "${it.title} · ${it.typeCode}" },
                        selectedId = selectedId,
                        onSelect = { id -> selectedId = id; refreshHome() },
                        repo = repo,
                        onRefresh = { refreshHome() },
                        openAddFromHeader = false,
                        onHeaderAddConsumed = {},
                        openInviteFromHeader = openInviteFromHeader,
                        onHeaderInviteConsumed = onHeaderInviteConsumed,
                        onChooseAnother = { selectorOpen = true },
                    )
                    !trip.isTrip -> familyHost(
                        destination = destination,
                        hideBalances = hideBalances,
                        bundle = familyBundle,
                        collection = home.moments.filter {
                            it.typeCode.equals(trip.typeCode, true) ||
                                (trip.typeCode.equals("COMMUNITY_COORDINATION", true) && it.typeCode.equals("COMMUNITY_COORDINATION", true))
                        },
                        selectedId = selectedId,
                        onSelect = { id -> selectedId = id; refreshHome() },
                        repo = repo,
                        onRefresh = { refreshHome() },
                        openInviteFromHeader = openInviteFromHeader,
                        onHeaderInviteConsumed = onHeaderInviteConsumed,
                        onChooseAnother = { selectorOpen = true },
                    )
                    draftTrip && overlay !is GroupOverlay.Setup -> GroupDraftPage(
                        title = trip.title,
                        onContinue = {
                            overlay = GroupOverlay.Setup
                            setup = bundle.liveSetupDraft().copy(name = trip.title, momentId = trip.id)
                        },
                        onExit = { overlay = GroupOverlay.None },
                    )
                    destination == ShellDestination.Pulse -> GroupPulsePage(
                        bundle = bundle,
                        hideBalances = hideBalances,
                        onGear = { overlay = GroupOverlay.Settings },
                        onQa = { qa = liveQa(it); overlay = GroupOverlay.Qa(it) },
                        onTool = { overlay = GroupOverlay.Tool(it) },
                        onInvite = { overlay = GroupOverlay.Invite },
                        draftBanner = home.moments.firstOrNull { it.isTrip && it.status.equals("DRAFT", true) && it.id != trip.id }?.title,
                        onResumeDraft = {
                            val draft = home.moments.firstOrNull { it.isTrip && it.status.equals("DRAFT", true) }
                            overlay = GroupOverlay.Setup
                            setup = if (draft?.id == bundle.selected?.id) bundle.liveSetupDraft() else GroupSetupDraft(name = draft?.title.orEmpty(), momentId = draft?.id)
                        },
                        moneyMode = moneyMode,
                        onMoneyMode = { moneyMode = it },
                        onOpenAdd = { /* nav stays on Pulse; Add is a bottom tab */ },
                        hosted = hosted().map { it.id to "${it.title} · ${it.typeCode}" },
                        selectedId = selectedId,
                        onSelect = { id -> selectedId = id; refreshHome() },
                    )
                    destination == ShellDestination.Moments -> GroupMomentsPage(
                        bundle = bundle,
                        filter = momentFilter,
                        onFilter = { momentFilter = it },
                        onGear = { overlay = GroupOverlay.Settings },
                        onModule = { name ->
                            overlay = when (name) {
                                "Bookings" -> GroupOverlay.Tool("Bookings")
                                "People" -> GroupOverlay.Tool("People")
                                "Expenses" -> GroupOverlay.Tool("Expenses")
                                else -> GroupOverlay.Tool(name)
                            }
                        },
                        onOpenAdd = { overlay = GroupOverlay.Qa("Expense"); qa = liveQa("Expense") },
                        onSetup = {
                            overlay = GroupOverlay.Setup
                            setup = bundle.liveSetupDraft()
                        },
                        query = momentQuery,
                        onQuery = { momentQuery = it },
                    )
                    destination == ShellDestination.Add -> GroupAddPage(
                        selectedFamily = family,
                        onFamily = { family = it },
                        onAction = {
                            if (it == "Traveller") overlay = GroupOverlay.Invite
                            else {
                                qa = liveQa(it)
                                overlay = GroupOverlay.Qa(it)
                            }
                        },
                        recent = bundle.expenses + bundle.memories + bundle.bookings,
                        tripName = trip.title,
                        justSaved = successId?.let { GroupNamedRow(it, bundle.activity.firstOrNull()?.title ?: "Saved record", "JUST SAVED") },
                    )
                    destination == ShellDestination.Life -> GroupLifePage(
                        bundle = bundle,
                        period = lifePeriod,
                        onPeriod = { lifePeriod = it },
                        onGear = { overlay = GroupOverlay.Settings },
                        onTool = { overlay = GroupOverlay.Tool(it) },
                        hideBalances = hideBalances,
                    )
                    else -> GroupMemoryPage(
                        bundle = bundle,
                        filter = memoryFilter,
                        onFilter = { memoryFilter = it },
                        onGear = { overlay = GroupOverlay.Settings },
                        onStory = { overlay = GroupOverlay.Story; storyIndex = 0 },
                        onCapture = { qa = liveQa("Memory"); overlay = GroupOverlay.Qa("Memory") },
                        hideBalances = hideBalances,
                        onTool = { overlay = GroupOverlay.Tool(it) },
                    )
                }
            }
        }
        }
    }

    Box(modifier.fillMaxSize()) {

        when (val current = overlay) {
            GroupOverlay.Setup -> GroupSetupSheet(
                draft = setup,
                people = bundle.participants,
                saving = saving,
                error = writeError,
                onDraft = { setup = it },
                onNext = {
                    if (!setup.datesOk()) {
                        writeError = "Enter your trip name and valid start and return dates"
                    } else {
                        writeError = null
                        if (setup.momentId == null) {
                            startWrite()
                            scope.launch {
                                val result = repo.createDraftTrip(
                                    title = setup.name.trim(),
                                    startAt = iso(setup.start),
                                    endAt = iso(setup.end),
                                    timezone = setup.zone,
                                    destinationText = setup.destinations.joinToString(" · "),
                                    places = setup.destinations,
                                    currency = setup.currency,
                                    budgetAmount = setup.budget.ifBlank { "0" },
                                    idempotencyKey = idem,
                                )
                                saving = false
                                when (result) {
                                    is GroupWriteResult.Confirmed -> {
                                        setup = setup.copy(momentId = result.resourceId, step = setup.step + 1)
                                        selectedId = result.resourceId
                                        idem = repo.newIdempotencyKey()
                                        refreshHome()
                                    }
                                    is GroupWriteResult.Failed -> writeError = result.message
                                }
                            }
                        } else setup = setup.copy(step = (setup.step + 1).coerceAtMost(4))
                    }
                },
                onBack = { if (setup.step > 0) setup = setup.copy(step = setup.step - 1) else overlay = GroupOverlay.None },
                onSkip = { setup = setup.copy(step = (setup.step + 1).coerceAtMost(4)) },
                onExit = { overlay = GroupOverlay.None },
                onDiscard = {
                    val id = setup.momentId
                    if (id.isNullOrBlank()) overlay = GroupOverlay.None
                    else {
                        startWrite()
                        scope.launch {
                            finish(repo.discard(id, idem))
                            overlay = GroupOverlay.None
                        }
                    }
                },
                onActivate = {
                    val id = setup.momentId ?: selectedId
                    if (id.isNullOrBlank()) writeError = "Save the draft before activating."
                    else {
                        startWrite()
                        scope.launch { finish(repo.activate(id, idem)); overlay = GroupOverlay.None }
                    }
                },
                onInvite = { openFromSetup(GroupOverlay.Invite) },
                onBudget = { qa = liveQa("Budget"); openFromSetup(GroupOverlay.Qa("Budget")) },
                onTool = { kind ->
                    when (kind) {
                        "Booking" -> { qa = liveQa("Booking"); openFromSetup(GroupOverlay.Qa("Booking")) }
                        "Itinerary" -> { qa = liveQa("Itinerary"); openFromSetup(GroupOverlay.Qa("Itinerary")) }
                        "Packing", "My packing" -> { qa = liveQa("Packing"); openFromSetup(GroupOverlay.Qa("Packing")) }
                        "Tickets" -> openFromSetup(GroupOverlay.Tool("Tickets"))
                        "Group Fund" -> openFromSetup(GroupOverlay.Tool("Group Fund"))
                        "Travel reminders" -> openFromSetup(GroupOverlay.Tool("Travel reminders"))
                        "Packing profile" -> openFromSetup(GroupOverlay.Tool("Packing profile"))
                        "My budget" -> openFromSetup(GroupOverlay.Tool("My budget"))
                        else -> openFromSetup(GroupOverlay.Tool(kind))
                    }
                },
                bookings = bundle.bookings.size,
                packing = bundle.packing.size,
            )
            GroupOverlay.People -> GroupPeopleSheet(
                people = bundle.participants,
                saving = saving,
                error = writeError,
                onClose = { closeOverlay() },
                onRole = { participantId, role, duties ->
                    val momentId = trip?.id ?: return@GroupPeopleSheet
                    startWrite()
                    scope.launch { finish(repo.patchParticipantRole(momentId, participantId, role, duties, idem)) }
                },
                onRemove = { participantId ->
                    val momentId = trip?.id ?: return@GroupPeopleSheet
                    startWrite()
                    scope.launch { finish(repo.removeParticipant(momentId, participantId, idem)) }
                },
                onInvite = { overlay = GroupOverlay.Invite },
            )
            GroupOverlay.Invite -> GroupInviteSheet(
                code = inviteCode,
                preview = invitePreview,
                error = writeError,
                minted = minted,
                saving = saving,
                onCode = { inviteCode = it },
                onPreview = {
                    if (inviteCode.isBlank()) {
                        writeError = "Enter a /j/ invite code"
                        return@GroupInviteSheet
                    }
                    scope.launch {
                        repo.previewInvite(inviteCode).fold(
                            onSuccess = { data ->
                                invitePreview = data.get("title")?.asString
                                    ?: data.get("momentTitle")?.asString
                                    ?: "Invite preview ready"
                                writeError = null
                            },
                            onFailure = { writeError = it.message },
                        )
                    }
                },
                onRedeem = {
                    if (inviteCode.isBlank()) {
                        writeError = "Enter a /j/ invite code"
                    } else {
                        startWrite()
                        scope.launch { finish(repo.redeemInvite(inviteCode, idem)) }
                    }
                },
                onMint = {
                    startWrite()
                    scope.launch {
                        val result = repo.mintInvite(trip?.title ?: "Trip invite", trip?.id, idem)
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
                tripName = trip?.title ?: "Trip",
                people = bundle.participants,
                returnToSetup = if (wizardReturn) ({ closeOverlay() }) else null,
                onPeople = { overlay = GroupOverlay.People },
            )
            GroupOverlay.Settings -> GroupSettingsSheet(
                bundle,
                { overlay = GroupOverlay.None },
                { row ->
                    overlay = when (row) {
                        "Invite / QR" -> GroupOverlay.Invite
                        "Category budget" -> {
                            qa = liveQa("Budget")
                            GroupOverlay.Qa("Budget")
                        }
                        "Manage travellers" -> GroupOverlay.People
                        "Trip tools" -> GroupOverlay.Tool("Trip tools")
                        else -> GroupOverlay.Tool("Trip details")
                    }
                },
                onChooseAnother = {
                    overlay = GroupOverlay.None
                    selectorOpen = true
                },
            )
            GroupOverlay.Story -> GroupStorySheet(bundle, storyIndex, { storyIndex = it }) { overlay = GroupOverlay.None }
            is GroupOverlay.Qa -> GroupQaSheet(
                draft = qa,
                people = bundle.participants,
                saving = saving,
                error = writeError,
                successId = successId,
                nested = nested,
                nestedQuery = nestedQuery,
                onDraft = { qa = it },
                onNested = { nested = it; nestedQuery = "" },
                onNestedQuery = { nestedQuery = it },
                onSubmit = {
                    val momentId = trip?.id ?: return@GroupQaSheet
                    startWrite()
                    scope.launch {
                        val peopleIds = bundle.participants.map { it.id }.filter { it.isNotBlank() }
                        val payer = qa.personId.ifBlank { peopleIds.firstOrNull().orEmpty() }
                        val splitIds = qa.selectedSplitIds.filter { it.isNotBlank() }.ifEmpty { peopleIds }.ifEmpty { listOfNotNull(payer.takeIf { it.isNotBlank() }) }
                        val strategy = GroupScreenCatalog.splitStrategy(qa.split)
                        val shares = qa.shareValues.mapValues { (_, raw) -> wireAmount(raw) }
                        val result = when (qa.type) {
                            "Expense" -> {
                                if (payer.isBlank()) GroupWriteResult.Failed("Add a traveller before saving an expense.", false)
                                else repo.saveExpense(
                                    momentId,
                                    wireAmount(qa.amount),
                                    qa.currency,
                                    qa.title,
                                    payer,
                                    splitIds,
                                    idem,
                                    strategy,
                                    shares,
                                    GroupScreenCatalog.categoryCode(qa.category),
                                    GroupScreenCatalog.subcategoryCode(qa.subcategory),
                                    isoOrNull(qa.date),
                                    GroupScreenCatalog.paymentCode(qa.payment),
                                    qa.notes.ifBlank { null },
                                )
                            }
                            "Contribute" -> repo.saveContribution(
                                momentId,
                                wireAmount(qa.amount),
                                qa.currency,
                                qa.title,
                                qa.personId.ifBlank { null },
                                idem,
                                GroupScreenCatalog.contributionPaymentCode(qa.payment),
                            )
                            "Settle up" -> {
                                val payee = qa.toId.ifBlank { peopleIds.getOrNull(1) ?: payer }
                                repo.saveSettlement(momentId, payer, payee, wireAmount(qa.amount), qa.currency, idem)
                            }
                            "Budget" -> repo.patchBudget(momentId, wireAmount(qa.amount.ifBlank { "0" }), qa.currency, idem)
                            "Booking" -> repo.saveBooking(
                                momentId,
                                qa.title.ifBlank { qa.type },
                                bookingType(qa),
                                isoOrNull(qa.date),
                                qa.reference,
                                idem,
                                isoOrNull(qa.endDate),
                                qa.amount.takeIf { it.isNotBlank() }?.let { wireAmount(it) },
                                qa.currency,
                                GroupScreenCatalog.bookingStatus(qa.status.ifBlank { "Confirmed" }),
                            )
                            "Transport" -> repo.saveBooking(
                                momentId,
                                qa.title.ifBlank { qa.type },
                                "TRANSPORT",
                                isoDateTime(qa.date, qa.time),
                                qa.reference.ifBlank { listOf(qa.fromLoc, qa.toLoc).filter { it.isNotBlank() }.joinToString(" → ") },
                                idem,
                                null,
                                null,
                                qa.currency,
                                GroupScreenCatalog.bookingStatus(qa.status),
                            )
                            "Packing" -> repo.savePlanning(
                                momentId,
                                qa.title,
                                packingCategory(qa.packingScope),
                                isoOrNull(qa.date),
                                qa.destination.ifBlank { null },
                                planNotes(qa),
                                if (qa.packingScope.equals("Personal", true)) "PERSONAL" else "SHARED",
                                qa.personId.ifBlank { null },
                                qa.quantity.toIntOrNull() ?: 1,
                                idem,
                            )
                            "Task" -> repo.saveTask(momentId, qa.title, isoOrNull(qa.date), idem)
                            "Poll" -> repo.savePoll(
                                momentId,
                                qa.title,
                                qa.options.split(",").map { it.trim() }.filter { it.isNotEmpty() },
                                idem,
                                isoOrNull(qa.date),
                            )
                            "Update" -> repo.saveUpdate(momentId, qa.notes.ifBlank { qa.title }, idem)
                            "Memory" -> repo.saveMemory(momentId, qa.title, "EXPERIENCE", idem, isoOrNull(qa.date))
                            "Milestone" -> repo.saveMemory(momentId, qa.title, "MILESTONE", idem, isoOrNull(qa.date))
                            "Attendance" -> repo.saveAttendance(momentId, payer, GroupScreenCatalog.attendanceCode(qa.status.ifBlank { "Present" }), idem)
                            "Traveller" -> repo.addTraveller(momentId, qa.title, "MEMBER", idem)
                            else -> repo.savePlanning(
                                momentId,
                                qa.title.ifBlank { qa.type },
                                categoryFor(qa.type),
                                if (qa.type == "Itinerary") isoDateTime(qa.date, qa.time) else isoOrNull(qa.date),
                                qa.destination.ifBlank { qa.toLoc.ifBlank { null } },
                                planNotes(qa),
                                null,
                                qa.personId.ifBlank { null },
                                null,
                                idem,
                            )
                        }
                        finish(result)
                        if (result is GroupWriteResult.Confirmed && qa.attachmentName.isNotBlank()) {
                            writeError = "The attachment was not uploaded. Save keeps the record only."
                        }
                    }
                },
                onClose = { closeOverlay() },
                returnToSetup = if (wizardReturn) ({ closeOverlay() }) else null,
                destinations = bundle.liveDestinations(),
                tripDays = bundle.tripDayKeys(),
            )
            is GroupOverlay.Tool -> GroupToolSheet(
                kind = current.kind,
                bundle = bundle,
                onClose = { closeOverlay() },
                onQa = { type ->
                    qa = liveQa(type)
                    overlay = GroupOverlay.Qa(type)
                },
                returnToSetup = if (wizardReturn) ({ closeOverlay() }) else null,
            )
            else -> Unit
        }
        if (selectorOpen) {
            GroupMomentSelectorSheet(
                moments = home.moments,
                selectedId = selectedId,
                drafts = savedDrafts,
                onSelect = { moment ->
                    selectedId = moment.id
                    selectorOpen = false
                    refreshHome()
                },
                onNew = { openCreate() },
                onResume = { draft ->
                    selectorOpen = false
                    familySetup = draft
                },
                onClose = { selectorOpen = false },
            )
        }
        if (createChooser) {
            GroupCreateChooser(
                family = createFamily,
                drafts = savedDrafts,
                onFamily = { createFamily = it },
                onType = { type -> startType(type, createFamily ?: "Experience") },
                onResume = { draft ->
                    createChooser = false
                    familySetup = draft
                },
                onBack = { createFamily = null },
                onClose = { createChooser = false; createFamily = null },
            )
        }
        familySetup?.let { draft ->
            GroupFamilySetupSheet(
                draft = draft,
                saving = saving,
                error = writeError,
                onDraft = { familySetup = it },
                onNext = {
                    if (!draft.nameOk()) {
                        writeError = "Enter a name to continue."
                    } else {
                        writeError = null
                        if (draft.momentId == null) {
                            startWrite()
                            scope.launch {
                                val result = repo.createDraftMoment(
                                    title = draft.name.trim(),
                                    typeCode = draft.typeCode,
                                    startAt = isoOrNull(draft.start).orEmpty(),
                                    endAt = isoOrNull(draft.end).orEmpty(),
                                    destinationText = draft.location,
                                    people = draft.people,
                                    currency = draft.currency,
                                    budgetAmount = draft.budget.ifBlank { "0" },
                                    preferences = mapOf(
                                        "subtype" to draft.subtype,
                                        "objective" to draft.objective,
                                        "mode" to draft.mode,
                                        "schedule" to draft.schedule,
                                        "features" to draft.features.joinToString(","),
                                        "extra" to draft.extra,
                                    ),
                                    idempotencyKey = idem,
                                )
                                saving = false
                                when (result) {
                                    is GroupWriteResult.Confirmed -> {
                                        familySetup = draft.copy(momentId = result.resourceId, step = draft.step + 1)
                                        selectedId = result.resourceId
                                        idem = repo.newIdempotencyKey()
                                        refreshHome()
                                    }
                                    is GroupWriteResult.Failed -> writeError = result.message
                                }
                            }
                        } else {
                            familySetup = draft.copy(step = (draft.step + 1).coerceAtMost(draft.steps().lastIndex))
                        }
                    }
                },
                onBack = {
                    if (draft.step > 0) familySetup = draft.copy(step = draft.step - 1)
                    else {
                        rememberDraft(draft)
                        familySetup = null
                    }
                },
                onExit = {
                    rememberDraft(draft)
                    familySetup = null
                },
                onActivate = {
                    val id = draft.momentId
                    if (!draft.nameOk()) writeError = "Enter a name to continue."
                    else if (id.isNullOrBlank()) {
                        startWrite()
                        scope.launch {
                            val created = repo.createDraftMoment(
                                title = draft.name.trim(),
                                typeCode = draft.typeCode,
                                startAt = isoOrNull(draft.start).orEmpty(),
                                endAt = isoOrNull(draft.end).orEmpty(),
                                destinationText = draft.location,
                                people = draft.people,
                                currency = draft.currency,
                                budgetAmount = draft.budget.ifBlank { "0" },
                                preferences = mapOf(
                                    "subtype" to draft.subtype,
                                    "objective" to draft.objective,
                                    "mode" to draft.mode,
                                ),
                                idempotencyKey = idem,
                            )
                            when (created) {
                                is GroupWriteResult.Confirmed -> {
                                    val activated = repo.activate(created.resourceId, repo.newIdempotencyKey())
                                    saving = false
                                    when (activated) {
                                        is GroupWriteResult.Confirmed -> {
                                            familySetup = null
                                            selectedId = created.resourceId
                                            overlay = GroupOverlay.None
                                            refreshHome()
                                        }
                                        is GroupWriteResult.Failed -> {
                                            familySetup = draft.copy(momentId = created.resourceId)
                                            selectedId = created.resourceId
                                            writeError = activated.message
                                            refreshHome()
                                        }
                                    }
                                }
                                is GroupWriteResult.Failed -> {
                                    saving = false
                                    writeError = created.message
                                }
                            }
                        }
                    } else {
                        startWrite()
                        scope.launch {
                            val activated = repo.activate(id, idem)
                            saving = false
                            when (activated) {
                                is GroupWriteResult.Confirmed -> {
                                    familySetup = null
                                    selectedId = id
                                    refreshHome()
                                }
                                is GroupWriteResult.Failed -> writeError = activated.message
                            }
                        }
                    }
                },
            )
        }
        if (loading && overlay is GroupOverlay.None) {
            Text(" ", color = MomentraTokens.Muted)
        }
    }
    }
}

@Composable
private fun familyHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    bundle: GroupFamilyBundle,
    collection: List<GroupMomentCard>,
    selectedId: String?,
    onSelect: (String) -> Unit,
    repo: GroupRepository,
    onRefresh: () -> Unit,
    openInviteFromHeader: Boolean,
    onHeaderInviteConsumed: () -> Unit,
    onChooseAnother: () -> Unit,
) {
    val moment = bundle.base.selected
    when (GroupVerticalCatalog.adapter(moment ?: GroupMomentCard(selectedId.orEmpty(), "", "", "", "", 0)).family) {
        "community" -> CommunityHost(destination, hideBalances, bundle, collection, onSelect, repo, onRefresh, openInviteFromHeader, onHeaderInviteConsumed, onChooseAnother)
        "living" -> LivingHost(destination, hideBalances, bundle, collection, onSelect, repo, onRefresh, openInviteFromHeader, onHeaderInviteConsumed, onChooseAnother)
        "purchase", "goals" -> PursuitHost(destination, hideBalances, bundle, collection, onSelect, repo, onRefresh, openInviteFromHeader, onHeaderInviteConsumed, onChooseAnother)
        else -> ExperienceHost(destination, hideBalances, bundle, collection, onSelect, repo, onRefresh, openInviteFromHeader, onHeaderInviteConsumed, onChooseAnother)
    }
}

private fun familyScreen(moment: GroupMomentCard, destination: ShellDestination): String {
    val template = GroupMasterCatalog.familyTemplate(moment)
    val tab = when (destination) {
        ShellDestination.Moments -> "Moments"
        ShellDestination.Add -> "Add"
        ShellDestination.Life -> "Life"
        ShellDestination.Memory -> "Memory"
        else -> "Pulse"
    }
    return "$template-$tab"
}

private fun iso(date: String): String =
    if (date.contains("T")) date else "${date}T00:00:00+05:30"

private fun isoOrNull(date: String): String? = date.takeIf { it.isNotBlank() }?.let { iso(it) }

private fun isoDateTime(date: String, time: String): String? {
    if (date.isBlank()) return null
    val clock = time.ifBlank { "00:00" }
    val padded = if (clock.count { it == ':' } == 1) "$clock:00" else clock
    return "${date.take(10)}T$padded+05:30"
}

private fun wireAmount(raw: String): String {
    val value = moneyNumber(raw)
    val text = String.format(java.util.Locale.US, "%.4f", value).trimEnd('0').trimEnd('.')
    return text.ifBlank { "0" }
}

private fun planNotes(qa: GroupQaDraft): String? {
    val bits = mutableListOf<String>()
    if (qa.itemType.isNotBlank() && qa.type !in setOf("Packing", "Expense")) bits += qa.itemType
    if (qa.status.isNotBlank() && qa.type !in setOf("Packing")) bits += qa.status
    val route = listOf(qa.fromLoc, qa.toLoc).filter { it.isNotBlank() }.joinToString(" → ")
    if (route.isNotBlank()) bits += route
    if (qa.contact.isNotBlank()) bits += qa.contact
    if (qa.link.isNotBlank()) bits += qa.link
    if (qa.reference.isNotBlank()) bits += qa.reference
    if (qa.notes.isNotBlank()) bits += qa.notes
    return bits.joinToString(" · ").ifBlank { null }
}

private fun bookingType(draft: GroupQaDraft): String = when (draft.bookingType.uppercase()) {
    "HOTEL" -> "HOTEL"
    "FLIGHT" -> "FLIGHT"
    "TRAIN", "BUS", "TAXI", "CAR RENTAL", "SCOOTER" -> "TRANSPORT"
    "ACTIVITY" -> "ACTIVITY"
    else -> if (draft.type == "Transport") "TRANSPORT" else "OTHER"
}

private fun packingCategory(scope: String): String =
    if (scope.equals("Personal", true)) "CLOTHING" else "TRAVEL_ESSENTIALS"

private fun categoryFor(type: String): String = when (type) {
    "Save place" -> "PLACE"
    "Document" -> "DOCUMENT"
    "Meeting point" -> "EMERGENCY"
    else -> "ITINERARY"
}
