package com.example.momentra.ui.personal

import android.content.Context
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
import androidx.compose.ui.platform.LocalContext
import com.example.momentra.data.preferences.LocalSecurityPreferences
import com.example.momentra.data.repository.PersonalLoadBundle
import com.example.momentra.data.repository.PersonalMomentCard
import com.example.momentra.data.repository.PersonalPulseSnapshot
import com.example.momentra.data.repository.PersonalRepository
import com.example.momentra.data.repository.PersonalWriteResult
import com.example.momentra.ui.shell.ShellDestination
import kotlinx.coroutines.launch

private sealed class Overlay {
    data object None : Overlay()
    data object Money : Overlay()
    data object Accounts : Overlay()
    data class Master(val kind: String) : Overlay()
    data object Activity : Overlay()
    data class ActivityDetail(val row: PersonalActivityRow) : Overlay()
    data object Inbox : Overlay()
    data object Decision : Overlay()
    data object Studio : Overlay()
    data object Story : Overlay()
    data object NewMoment : Overlay()
    data class MomentDetail(val moment: PersonalMomentCard) : Overlay()
    data class Domain(val key: String) : Overlay()
    data class Qa(val type: String) : Overlay()
    data object Settings : Overlay()
    data object Prefs : Overlay()
    data object Privacy : Overlay()
    data object Onboard : Overlay()
    data object Connections : Overlay()
    data object ActionCenter : Overlay()
    data object Ask : Overlay()
    data object ManageStories : Overlay()
}

@Composable
fun PersonalHost(
    destination: ShellDestination,
    hideBalances: Boolean,
    previewFixture: Boolean = false,
    fixtureMode: PersonalPulseFixture = PersonalPulseFixture.Live,
    openAddFromHeader: Boolean = false,
    onHeaderAddConsumed: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val security = remember(context) { LocalSecurityPreferences(context) }
    val repo = remember { PersonalRepository() }
    val scope = rememberCoroutineScope()
    var bundle by remember { mutableStateOf<PersonalLoadBundle?>(null) }
    var loading by remember { mutableStateOf(true) }
    var overlay by remember { mutableStateOf<Overlay>(Overlay.None) }
    var family by rememberSaveable { mutableIntStateOf(-1) }
    var period by rememberSaveable { mutableStateOf("Today") }
    var memFilter by rememberSaveable { mutableStateOf("All") }
    var momentFilter by rememberSaveable { mutableStateOf("All") }
    var storyPeriod by rememberSaveable { mutableStateOf("Month") }
    var storyTheme by rememberSaveable { mutableStateOf("All") }
    var smart by rememberSaveable { mutableStateOf("") }
    var search by rememberSaveable { mutableStateOf("") }
    var typeSelect by rememberSaveable { mutableStateOf("All") }
    var domain by rememberSaveable { mutableStateOf(ActivityDomainFilter.All.name) }
    var dateFilter by rememberSaveable { mutableStateOf(ActivityDateFilter.Year.name) }
    var kind by rememberSaveable { mutableStateOf(ActivityKindFilter.Any.name) }
    var storyIndex by rememberSaveable { mutableIntStateOf(0) }
    var expense by remember { mutableStateOf(ExpenseDraft()) }
    var generic by remember { mutableStateOf(genericDraftFor("Workout")) }
    var nested by remember { mutableStateOf(NestedPicker.None) }
    var saving by remember { mutableStateOf(false) }
    var writeError by remember { mutableStateOf<String?>(null) }
    var successId by remember { mutableStateOf<String?>(null) }
    var idem by remember { mutableStateOf(repo.newIdempotencyKey()) }
    var accName by rememberSaveable { mutableStateOf("") }
    var accType by rememberSaveable { mutableStateOf("BANK") }
    var accOpen by rememberSaveable { mutableStateOf("0") }
    var accCur by rememberSaveable { mutableStateOf("INR") }
    var momentName by rememberSaveable { mutableStateOf("") }
    var momentTemplate by rememberSaveable { mutableStateOf("Get healthier") }
    var momentTarget by rememberSaveable { mutableStateOf("") }
    var momentTargetDate by rememberSaveable { mutableStateOf("") }
    var momentReview by rememberSaveable { mutableStateOf(false) }
    var wishes by remember { mutableStateOf(listOf<String>()) }
    var wishDraft by rememberSaveable { mutableStateOf("") }
    var wishCost by rememberSaveable { mutableStateOf("") }
    var wishSaved by rememberSaveable { mutableStateOf("") }
    var wishMonths by rememberSaveable { mutableStateOf("") }
    var wishTarget by rememberSaveable { mutableStateOf("") }
    var detailDesc by rememberSaveable { mutableStateOf("") }
    var confirmDelete by rememberSaveable { mutableStateOf(false) }
    var pendingBillId by rememberSaveable { mutableStateOf<String?>(null) }
    var hideLocal by rememberSaveable { mutableStateOf(hideBalances) }
    var appLock by rememberSaveable { mutableStateOf(security.appLockEnabled) }
    var savedStories by remember { mutableStateOf(loadSavedStories(context)) }
    var storyOverlay by remember { mutableStateOf(StoryOverlay.None) }
    var includeMetric by rememberSaveable { mutableStateOf(true) }
    var manageConfirm by remember { mutableStateOf(false) }
    var dismissedInbox by remember { mutableStateOf(setOf<String>()) }

    fun refresh() {
        scope.launch {
            loading = true
            bundle = repo.load()
            loading = false
        }
    }

    LaunchedEffect(Unit) { refresh() }
    LaunchedEffect(hideBalances) { hideLocal = hideBalances }
    LaunchedEffect(previewFixture) {
        if (previewFixture && expense.accountLabel.isBlank()) {
            expense = expense.copy(accountId = "fx-bank", accountLabel = "Bank · ₹24,500")
        }
    }
    LaunchedEffect(destination) {
        overlay = Overlay.None
        nested = NestedPicker.None
    }
    LaunchedEffect(openAddFromHeader) {
        if (openAddFromHeader) {
            overlay = Overlay.NewMoment
            momentReview = false
            onHeaderAddConsumed()
        }
    }

    val livePulse = bundle?.pulse ?: PersonalPulseSnapshot(
        attentionCount = 0,
        activeMomentCount = 0,
        recoveryScore = null,
        moodState = null,
        projectionVersion = 0,
        spendLabel = "—",
        remainingLabel = "—",
        moneyHint = "Room in your spending plan — loading or empty",
        workoutMinutes = 0,
        sleepMinutes = null,
        comingUpTitle = "Make a little plan",
        comingUpDate = "Nothing scheduled",
        journeys = emptyList(),
        todayActivity = emptyList(),
        cold = true,
        loadError = personalUserFacingError(bundle?.errors?.firstOrNull()),
    )
    val fixtureJourneys = listOf(
        PersonalMomentCard("fx-fit", "Getting fitter", "29 recorded workouts", "LIFE_OPERATIONS"),
        PersonalMomentCard("fx-hol", "My next holiday", "30,000 saved of 90,000", "LIFESTYLE"),
        PersonalMomentCard("fx-photo", "Learn photography", "Weekly practice sessions", "FUTURE_BUILDING"),
    )
    val fixturePulse = personalPulseFixtureSnapshot(fixtureMode)
    val pulse = when {
        fixturePulse != null -> fixturePulse
        previewFixture -> livePulse.copy(
            spendLabel = "₹6,000",
            moneyHint = "Room in your spending plan",
            workoutMinutes = 45,
            sleepMinutes = 444,
            comingUpTitle = "Dinner with friends",
            comingUpDate = java.time.LocalDate.now().plusDays(2).toString(),
            journeys = fixtureJourneys,
            todayActivity = listOf("Coffee · ₹180", "Lunch · ₹260", "Taxi · ₹140", "Groceries · ₹100"),
            loadError = null,
            cold = false,
        )
        else -> livePulse
    }
    val accounts = if (previewFixture) {
        listOf(
            com.example.momentra.data.repository.PersonalAccount("fx-bank", "Bank", "BANK", "INR"),
            com.example.momentra.data.repository.PersonalAccount("fx-cash", "Cash", "CASH", "INR"),
            com.example.momentra.data.repository.PersonalAccount("fx-card", "Card", "CARD", "INR"),
        )
    } else bundle?.accounts.orEmpty()
    val categories = if (previewFixture) PersonalTaxonomy.htmlCatsAsCategories() else (bundle?.categories ?: PersonalTaxonomy.productionLife)
    val moments = if (previewFixture) fixtureJourneys else bundle?.moments.orEmpty()
    val activityRows = if (previewFixture) previewFixtureActivity() else bundle?.activity.orEmpty()
    val viewBundle = if (previewFixture) {
        (bundle ?: PersonalLoadBundle(pulse, activityRows, accounts, categories, null, null, moments, null, emptyList(), emptyList()))
            .copy(pulse = pulse, activity = activityRows, accounts = accounts, moments = moments, budgets = emptyList(), bills = emptyList(), goals = emptyList())
    } else bundle
    val inboxItems = bundle?.attentionItems.orEmpty().filter { it !in dismissedInbox }
    val hide = hideLocal
    LaunchedEffect(accounts, hide, overlay) {
        if (previewFixture) return@LaunchedEffect
        val first = accounts.firstOrNull() ?: return@LaunchedEffect
        val qaType = (overlay as? Overlay.Qa)?.type
        if (qaType == "Expense" && expense.accountId.isBlank()) {
            expense = expense.copy(
                accountId = first.id,
                accountLabel = accountSelectorLabel(first, hide),
                currency = first.currency.ifBlank { expense.currency },
            )
        }
        if (qaType != null && qaType != "Expense" && generic.accountId.isBlank()) {
            generic = generic.copy(
                accountId = first.id,
                accountLabel = accountSelectorLabel(first, hide),
            )
        }
    }

    fun startWrite() {
        if (saving) return
        // Confirmed writes keep successId until the sheet closes or the mode changes.
        // Clearing it here allowed a second Save to mint a new idempotency key and
        // duplicate Pay bill / budget creates (NXT-03.2F sequential duplicate FAIL).
        if (successId != null) return
        saving = true
        writeError = null
    }

    fun finish(result: PersonalWriteResult) {
        saving = false
        when (result) {
            is PersonalWriteResult.Confirmed -> {
                successId = result.resourceId
                // Keep the confirmed idempotency key until the sheet closes so a
                // repeated Save cannot create a second bill/budget/expense effect.
                refresh()
            }
            is PersonalWriteResult.Failed -> writeError = personalFriendlyHttpError(result.message)
        }
    }

    fun openGear() { overlay = Overlay.Settings }

    Box(modifier.fillMaxSize()) {
        when {
            destination == ShellDestination.Pulse -> PersonalPulseLive(
                pulse = pulse,
                loading = if (previewFixture) false else loading,
                hideBalances = hide,
                previewFixture = previewFixture,
                todayRows = activityRows.filter { PersonalActivityFilters.parseDay(it.occurredAt) == java.time.LocalDate.now() },
                onExploreMoney = { overlay = Overlay.Money },
                onMovement = { overlay = Overlay.Domain("Fitness") },
                onRecovery = { overlay = Overlay.Domain("Recovery") },
                onComingUp = { overlay = Overlay.Domain("Time") },
                onAllMoments = { overlay = Overlay.NewMoment },
                onAllActivity = { overlay = Overlay.Activity },
                onAsk = { overlay = Overlay.Decision },
                onReviewAttention = { overlay = Overlay.Inbox },
                onMoment = { id -> moments.firstOrNull { it.id == id }?.let { overlay = Overlay.MomentDetail(it) } },
                onActionCenter = { overlay = Overlay.ActionCenter },
                onDecisionStudio = { overlay = Overlay.Studio },
                onConnections = { overlay = Overlay.Connections },
                onGear = { openGear() },
                onConnect = { overlay = Overlay.Connections },
                onCapture = { overlay = Overlay.Qa("Expense") },
                onRetry = { refresh() },
            )
            destination == ShellDestination.Moments -> PersonalMomentsPage(
                moments, wishes, momentFilter, { momentFilter = it },
                onNew = { overlay = Overlay.NewMoment; momentReview = false },
                onWish = { overlay = Overlay.Qa("Wishlist") },
                onOpen = { overlay = Overlay.MomentDetail(it) },
                onExploreSuggestion = { momentName = "My travel adventure"; overlay = Overlay.NewMoment },
                onGear = { openGear() },
            )
            destination == ShellDestination.Add -> PersonalAddPage(
                family, smart, pulse.attentionCount,
                onFamily = { family = it },
                onAction = { overlay = Overlay.Qa(it); writeError = null; successId = null; nested = NestedPicker.None; generic = genericDraftFor(it) },
                onSmart = { smart = it },
                onInterpret = { overlay = Overlay.Qa("Expense"); expense = expense.copy(description = smart.ifBlank { "Spent 450 on dinner" }) },
                onInbox = { overlay = Overlay.Inbox },
            )
            destination == ShellDestination.Life -> PersonalLifePage(period, viewBundle, hide, { period = it }, { overlay = Overlay.Money }, { overlay = Overlay.Domain(it) }, { overlay = Overlay.Decision }, onGear = { openGear() })
            else -> PersonalMemoryPage(
                memFilter, storyPeriod, viewBundle, previewFixture,
                { memFilter = it }, { storyPeriod = it },
                { overlay = Overlay.Story; storyIndex = 0; storyOverlay = StoryOverlay.None },
                { overlay = Overlay.Qa("Memory") }, { overlay = Overlay.Activity },
                { key -> storyTheme = key; overlay = Overlay.Story; storyIndex = 0 },
                onGear = { openGear() },
                savedStories = savedStories,
                onManageStories = { overlay = Overlay.ManageStories },
            )
        }

        when {
            overlay is Overlay.Accounts -> PersonalAccountsSheet(accounts, hide, { overlay = Overlay.Qa("Add account") }, { overlay = Overlay.Money })
            overlay is Overlay.Master -> {
                val kind = (overlay as Overlay.Master).kind
                PersonalMasterSheet(
                    kind = kind,
                    records = if (previewFixture) emptyList() else when (kind) {
                        "Budgets" -> bundle?.budgets.orEmpty()
                        "Bills" -> bundle?.bills.orEmpty()
                        "Goals" -> bundle?.goals.orEmpty()
                        else -> emptyList()
                    },
                    previewFixture = previewFixture,
                    saving = saving,
                    error = writeError,
                    successId = successId,
                    momentId = bundle?.setupMomentId,
                    onSave = { name, amount, date, editingId, currency ->
                        if (previewFixture) return@PersonalMasterSheet
                        if (saving || successId != null) return@PersonalMasterSheet
                        startWrite()
                        scope.launch {
                            val currencyCode = currency.ifBlank { bundle?.accounts?.firstOrNull()?.currency ?: "INR" }
                            val result = when (kind) {
                                "Budgets" -> {
                                    if (amount.filter { it.isDigit() || it == '.' }.isBlank()) {
                                        PersonalWriteResult.Failed("Enter a valid budget amount.", true)
                                    } else if (!editingId.isNullOrBlank()) {
                                        repo.patchBudget(editingId, name, amount, idem)
                                    } else repo.createBudget(name, amount, currencyCode, personalIsoLocalDate(date), null, idem)
                                }
                                "Bills" -> {
                                    val momentId = bundle?.setupMomentId
                                    val due = personalOffsetDateTime(date)
                                    if (momentId == null) PersonalWriteResult.Failed("Activate a Personal moment before saving a bill.", true)
                                    else if (amount.filter { it.isDigit() || it == '.' }.isBlank()) PersonalWriteResult.Failed("Enter a valid bill amount.", true)
                                    else if (!editingId.isNullOrBlank()) repo.patchBill(editingId, name, amount, due, idem)
                                    else repo.createBill(momentId, name, amount, currencyCode, due, null, idem)
                                }
                                "Goals" -> {
                                    val futureId = bundle?.futureMomentId
                                    if (!editingId.isNullOrBlank()) {
                                        repo.patchGoal(
                                            editingId,
                                            name,
                                            personalOffsetDateTime(date),
                                            amount.takeIf { it.isNotBlank() },
                                            idem,
                                            currencyCode = currencyCode,
                                        )
                                    } else {
                                        val ensured = repo.ensureFutureMoment(futureId, name.ifBlank { "Goal" }, "$idem-future")
                                        if (ensured is PersonalWriteResult.Failed) ensured
                                        else repo.createGoal(
                                            (ensured as PersonalWriteResult.Confirmed).resourceId,
                                            name,
                                            null,
                                            idem,
                                            targetAt = personalOffsetDateTime(date),
                                            targetAmount = amount.takeIf { it.isNotBlank() },
                                            currencyCode = currencyCode,
                                        )
                                    }
                                }
                                else -> PersonalWriteResult.Failed("Create is gated until the matching HEAD route is verified.", true)
                            }
                            finish(result)
                        }
                    },
                    onArchive = { id ->
                        if (previewFixture || saving) return@PersonalMasterSheet
                        startWrite()
                        scope.launch {
                            val result = when (kind) {
                                "Budgets" -> repo.archiveBudget(id, idem)
                                "Bills" -> repo.cancelBill(id, idem)
                                "Goals" -> repo.archiveGoal(id, idem)
                                else -> PersonalWriteResult.Failed("This collection stays fail-closed.", true)
                            }
                            finish(result)
                        }
                    },
                    onComplete = { id ->
                        if (previewFixture || saving || kind != "Goals") return@PersonalMasterSheet
                        startWrite()
                        scope.launch { finish(repo.completeGoal(id, idem)) }
                    },
                    onClose = { overlay = Overlay.Money },
                )
            }
            overlay is Overlay.Activity -> PersonalActivityPage(
                rows = activityRows,
                search = search,
                typeSelect = typeSelect,
                domain = ActivityDomainFilter.valueOf(domain),
                date = ActivityDateFilter.valueOf(dateFilter),
                kind = ActivityKindFilter.valueOf(kind),
                onSearch = { search = it },
                onType = { typeSelect = it },
                onDomain = { domain = it.name },
                onDate = { dateFilter = it.name },
                onKind = { kind = it.name },
                onOpen = { overlay = Overlay.ActivityDetail(it); detailDesc = it.title; confirmDelete = false },
                onClose = { overlay = Overlay.None },
            )
            overlay is Overlay.ActivityDetail -> PersonalActivityDetailSheet(
                row = (overlay as Overlay.ActivityDetail).row,
                description = detailDesc,
                confirmDelete = confirmDelete,
                error = writeError,
                onDescription = { detailDesc = it },
                onSave = {
                    val row = (overlay as Overlay.ActivityDetail).row
                    if (row.activityCode.contains("EXPENSE", true) && row.id.length >= 32) {
                        startWrite()
                        scope.launch {
                            val area = row.payload["lifeAreaCode"] ?: row.payload["categoryCode"] ?: "P1"
                            val subcategory = row.payload["lifeSubcategoryCode"] ?: row.payload["subcategoryCode"] ?: "P1.1"
                            finish(repo.patchExpense(row.payload["expenseId"] ?: row.id, area, subcategory, detailDesc, null, idem))
                        }
                    } else {
                        writeError = "Edit persistence for this activity type is not confirmed until the matching PATCH route succeeds."
                    }
                },
                onDelete = { confirmDelete = true },
                onConfirmDelete = {
                    val row = (overlay as Overlay.ActivityDetail).row
                    if (row.activityCode.contains("EXPENSE", true)) {
                        startWrite()
                        scope.launch {
                            finish(repo.voidExpense(row.payload["expenseId"] ?: row.id, idem))
                        }
                    } else {
                        writeError = "Delete is gated for this activity kind until a verified void route exists."
                    }
                    confirmDelete = false
                },
                onClose = { overlay = Overlay.Activity },
            )
            overlay is Overlay.Inbox -> PersonalInboxReviewSheet(inboxItems, { dismissedInbox = dismissedInbox + it }, { overlay = Overlay.None })
            overlay is Overlay.Decision -> PersonalDecisionSheet(pulse.spendLabel) { overlay = Overlay.None }
            overlay is Overlay.Studio -> PersonalSheet("Decision studio", { overlay = Overlay.None }, scene = "money") {
                PersonalCard(onClick = { overlay = Overlay.Decision }) { androidx.compose.material3.Text("Can I make this happen?", color = com.example.momentra.ui.theme.MomentraTokens.Text) }
            }
            overlay is Overlay.Story -> PersonalStoryPlayer(
                chapters = buildStoryChapters(activityRows, storyTheme, storyPeriod),
                index = storyIndex,
                saved = savedStories.isNotEmpty(),
                overlay = storyOverlay,
                includeMetric = includeMetric,
                onIndex = { storyIndex = it },
                onClose = { overlay = Overlay.None; storyOverlay = StoryOverlay.None },
                onOverlay = { storyOverlay = it },
                onSave = {
                    val title = "${storyPeriod} Story · $storyTheme"
                    savedStories = (savedStories + title).distinct()
                    persistSavedStories(context, savedStories)
                },
                onIncludeMetric = { includeMetric = it },
                onManage = { },
            )
            overlay is Overlay.NewMoment -> PersonalMomentSheet(
                momentName, momentTemplate, momentTarget, momentTargetDate, momentReview, writeError, successId,
                { momentName = it }, { momentTemplate = it }, { momentTarget = it }, { momentTargetDate = it }, { momentReview = true },
                {
                    startWrite()
                    scope.launch {
                        val code = when (momentTemplate) {
                            "Learn something", "Career" -> "FUTURE_BUILDING"
                            "Relationships" -> "RELATIONSHIPS"
                            "Plan a trip" -> "LIFESTYLE"
                            else -> "LIFE_OPERATIONS"
                        }
                        finish(repo.activateSetup(code, momentName.ifBlank { momentTemplate }, idem))
                    }
                },
                { momentReview = false },
                { overlay = Overlay.None },
            )
            overlay is Overlay.MomentDetail -> PersonalMomentDetailSheet((overlay as Overlay.MomentDetail).moment, { overlay = Overlay.Qa("Expense") }, { overlay = Overlay.None })
            overlay is Overlay.Domain -> {
                val key = (overlay as Overlay.Domain).key
                val types = PersonalActivityFilters.htmlDomains35[key].orEmpty()
                val rows = activityRows.filter { PersonalActivityFilters.typeOf(it) in types || key == "Money" && PersonalActivityFilters.matchesDomain(it, ActivityDomainFilter.Money) }
                PersonalDomainPage(key, rows, { overlay = Overlay.Qa(types.firstOrNull() ?: "Expense") }, { overlay = Overlay.Money }, { overlay = Overlay.None })
            }
            else -> Unit
        }

        if (overlay is Overlay.Money) {
            PersonalMoneyHome(viewBundle, hide, previewFixture, { name ->
                overlay = when (name) {
                    "Accounts", "Net worth" -> Overlay.Accounts
                    "Transactions" -> Overlay.Activity
                    "Money Inbox" -> Overlay.Inbox
                    else -> Overlay.Master(name)
                }
            }, { overlay = Overlay.Qa("Expense") }, { overlay = Overlay.None })
        }

        when (overlay) {
            Overlay.Settings -> PersonalSettingsSheet({ overlay = Overlay.None }) { row ->
                overlay = when (row) {
                    "Base currency & country" -> Overlay.Prefs
                    "Personal connections" -> Overlay.Connections
                    "Accounts" -> Overlay.Accounts
                    "Categories" -> Overlay.Qa("Expense")
                    "Budget preferences" -> Overlay.Master("Budgets")
                    "Personal privacy" -> Overlay.Privacy
                    "Onboarding" -> Overlay.Onboard
                    "Activity center" -> Overlay.Activity
                    "Action center" -> Overlay.ActionCenter
                    "Decision studio" -> Overlay.Studio
                    "Ask Momentra" -> Overlay.Ask
                    else -> Overlay.Settings
                }
            }
            Overlay.Prefs -> PersonalPrefsSheet { overlay = Overlay.Settings }
            Overlay.Privacy -> PersonalPrivacySheet(hide, appLock, {
                hideLocal = it
                security.hideBalances = it
            }, {
                appLock = it
                security.appLockEnabled = it
            }, { overlay = Overlay.Settings })
            Overlay.Onboard -> PersonalOnboardSheet { overlay = Overlay.Settings }
            Overlay.Connections -> PersonalConnectionsSheet { overlay = Overlay.None }
            Overlay.ActionCenter -> PersonalActionCenterSheet(inboxItems, { overlay = Overlay.Inbox }, { overlay = Overlay.Studio }, { overlay = Overlay.None })
            Overlay.Ask -> PersonalAskSheet { overlay = Overlay.None }
            Overlay.ManageStories -> PersonalManageStoriesSheet(savedStories, manageConfirm, {
                savedStories = emptyList()
                persistSavedStories(context, savedStories)
                manageConfirm = false
                overlay = Overlay.None
            }, { manageConfirm = true }, { overlay = Overlay.None; manageConfirm = false })
            else -> Unit
        }

        val qa = overlay as? Overlay.Qa
        if (qa != null) {
            when (qa.type) {
                "Expense" -> PersonalExpenseSheet(
                    expense, categories, accounts, true, saving, writeError, successId, nested,
                    hideBalances = hide,
                    { expense = it }, { nested = it },
                    onSubmit = {
                        if (saving) return@PersonalExpenseSheet
                        if (!amountOk(expense.amount, false)) {
                            writeError = "Enter a valid amount"
                            return@PersonalExpenseSheet
                        }
                        if (expense.categoryCode.isBlank() || expense.subcategoryCode.isBlank()) {
                            writeError = "Choose category and subcategory"
                            return@PersonalExpenseSheet
                        }
                        if (accounts.isEmpty()) {
                            writeError = "Money posting requires an eligible account. Add an account first."
                            return@PersonalExpenseSheet
                        }
                        if (!accountUuidOk(expense.accountId)) {
                            writeError = "Choose the account this expense belongs to"
                            return@PersonalExpenseSheet
                        }
                        startWrite()
                        scope.launch {
                            finish(
                                repo.createExpense(
                                    amount = expense.amount,
                                    currency = expense.currency,
                                    description = expense.description,
                                    area = expense.categoryCode,
                                    subcategory = expense.subcategoryCode,
                                    effectiveAt = isoDate(expense.date),
                                    paymentSource = expense.accountId,
                                    note = expense.notes.ifBlank { null },
                                    idempotencyKey = idem,
                                    accountId = expense.accountId,
                                ),
                            )
                        }
                    },
                    onClose = {
                        overlay = Overlay.None
                        nested = NestedPicker.None
                        successId = null
                        writeError = null
                        idem = repo.newIdempotencyKey()
                    },
                    onMode = {
                        overlay = Overlay.Qa(it)
                        nested = NestedPicker.None
                        successId = null
                        writeError = null
                        idem = repo.newIdempotencyKey()
                    },
                    onAddAccount = {
                        overlay = Overlay.Qa("Add account")
                        nested = NestedPicker.None
                        successId = null
                        writeError = null
                        idem = repo.newIdempotencyKey()
                    },
                )
                "Add account" -> PersonalAddAccountSheet(
                    accName, accType, accOpen, accCur, saving, writeError, successId,
                    { accName = it }, { accType = it }, { accOpen = it }, { accCur = it },
                    onSubmit = {
                        if (saving) return@PersonalAddAccountSheet
                        if (accName.isBlank()) {
                            writeError = "Enter an account name"
                            return@PersonalAddAccountSheet
                        }
                        startWrite()
                        scope.launch { finish(repo.createAccount(accName.trim(), accType, accCur, idem)) }
                    },
                    onClose = { overlay = Overlay.None },
                )
                "Wishlist" -> PersonalWishlistSheet(
                    wishDraft, wishCost, wishSaved, wishMonths, wishTarget,
                    { wishDraft = it }, { wishCost = it }, { wishSaved = it }, { wishMonths = it }, { wishTarget = it },
                    onSave = {
                        if (wishDraft.isNotBlank()) wishes = wishes + wishDraft
                        wishDraft = ""
                        overlay = Overlay.None
                    },
                    onClose = { overlay = Overlay.None },
                    onMode = { overlay = Overlay.Qa(it); nested = NestedPicker.None },
                )
                else -> {
                    val gated = gatedReason(qa.type, bundle?.setupMomentId)
                    PersonalGenericQaSheet(
                        generic.copy(type = qa.type),
                        categories,
                        accounts, true, saving, writeError, successId, gated, nested,
                        hideBalances = hide,
                        { generic = it }, { nested = it },
                        onSubmit = {
                            if (saving) return@PersonalGenericQaSheet
                            val momentId = bundle?.setupMomentId
                            startWrite()
                            scope.launch {
                                val result = when (qa.type) {
                                    "Refund" -> {
                                        val candidates = activityRows.filter {
                                            (it.activityCode.contains("EXPENSE", true) ||
                                                it.typeLabel.equals("Expense", true) ||
                                                it.typeLabel.equals("Pay bill", true)) &&
                                                !it.activityCode.contains("REFUND", true) &&
                                                it.payload["status"] != "VOIDED"
                                        }
                                        val matched = generic.description.trim().takeIf { it.isNotBlank() }?.let { needle ->
                                            candidates.firstOrNull { row ->
                                                row.title.contains(needle, ignoreCase = true) ||
                                                    row.payload["merchantName"]?.contains(needle, ignoreCase = true) == true
                                            }
                                        }
                                        val target = matched
                                            ?: candidates.maxByOrNull { it.occurredAt }
                                        val expenseId = target?.payload?.get("expenseId")
                                            ?: target?.payload?.get("paymentExpenseId")
                                            ?: target?.id?.takeIf { it.length >= 32 }
                                        if (expenseId.isNullOrBlank()) {
                                            PersonalWriteResult.Failed("Refund needs a recorded expense id from the live activity feed.", true)
                                        } else if (!amountOk(generic.amount, true)) {
                                            PersonalWriteResult.Failed("Enter a valid refund amount or leave amount blank for a full refund.", true)
                                        } else {
                                            repo.refundExpense(expenseId, generic.amount.ifBlank { null }, idem)
                                        }
                                    }
                                    "Income" -> {
                                        if (!amountOk(generic.amount, false) || momentId == null) {
                                            PersonalWriteResult.Failed(if (momentId == null) "Income needs an active Personal moment." else "Enter a valid amount", true)
                                        } else repo.createIncome(momentId, generic.amount, "INR", generic.description, generic.accountId.ifBlank { null }, idem)
                                    }
                                    "Transfer" -> {
                                        if (!amountOk(generic.amount, false) || momentId == null) {
                                            PersonalWriteResult.Failed("Transfer needs amount and an active moment.", true)
                                        } else repo.createMovement(momentId, "TRANSFER", generic.amount, "INR", generic.accountId.ifBlank { null }, generic.description, idem)
                                    }
                                    "Save money" -> {
                                        if (!amountOk(generic.amount, false) || momentId == null) {
                                            PersonalWriteResult.Failed("Save money needs amount and an active moment.", true)
                                        } else repo.createMovement(momentId, "SAVINGS_DEPOSIT", generic.amount, "INR", generic.accountId.ifBlank { null }, generic.extra.ifBlank { generic.description }, idem)
                                    }
                                    "Workout", "Recovery", "Sleep", "Meditation" -> {
                                        if (momentId == null) PersonalWriteResult.Failed("Activate Life Operations before posting observations.", true)
                                        else repo.createObservation(
                                            momentId,
                                            "RECOVERY",
                                            when (qa.type) {
                                                "Sleep" -> "SLEEP"
                                                "Meditation" -> "MEDITATION"
                                                "Workout" -> "EXERCISE"
                                                else -> "REST"
                                            },
                                            generic.duration.toIntOrNull(),
                                            null,
                                            generic.description.ifBlank { generic.notes },
                                            idem,
                                        )
                                    }
                                    "Mood", "Reflection" -> {
                                        if (momentId == null) PersonalWriteResult.Failed("Activate Life Operations before posting mood.", true)
                                        else repo.createObservation(
                                            momentId, "MOOD", null, null,
                                            when (generic.mood) {
                                                "Happy" -> "GREAT"
                                                "Calm" -> "CALM"
                                                "Low" -> "LOW"
                                                else -> "NEUTRAL"
                                            },
                                            generic.description.ifBlank { generic.mood },
                                            idem,
                                        )
                                    }
                                    "Experience" -> {
                                        if (momentId == null) PersonalWriteResult.Failed("Activate Lifestyle before posting an experience.", true)
                                        else repo.createLifestyle(momentId, generic.description, generic.notes, isoDate(generic.date), idem)
                                    }
                                    "Connection" -> {
                                        if (momentId == null) PersonalWriteResult.Failed("Activate Relationships before posting a connection.", true)
                                        else repo.createRelationship(momentId, generic.description, generic.notes, isoDate(generic.date), idem)
                                    }
                                    "Learning" -> {
                                        if (momentId == null) PersonalWriteResult.Failed("Activate Future Building before posting learning.", true)
                                        else repo.createFutureItem(momentId, "LEARNING", generic.description, generic.notes, idem, personalIsoLocalDate(generic.date))
                                    }
                                    "Milestone" -> {
                                        val futureId = bundle?.futureMomentId ?: momentId
                                        if (futureId == null) PersonalWriteResult.Failed("Activate a Personal moment before posting a milestone.", true)
                                        else repo.createMilestone(futureId, generic.description, idem)
                                    }
                                    "Pay bill" -> {
                                        if (previewFixture) PersonalWriteResult.Failed("Preview fixtures stay isolated from production writes.", true)
                                        else if (momentId == null) PersonalWriteResult.Failed("Activate a Personal moment before paying a bill.", true)
                                        else if (!amountOk(generic.amount, false)) PersonalWriteResult.Failed("Enter a valid bill amount.", true)
                                        else if (generic.accountId.isBlank()) PersonalWriteResult.Failed("Select an account before paying this bill.", true)
                                        else {
                                            val paid = repo.payBill(
                                                momentId,
                                                generic.description,
                                                generic.amount,
                                                "INR",
                                                generic.accountId,
                                                isoDate(generic.date),
                                                idem,
                                                pendingBillId,
                                            )
                                            if (paid is PersonalWriteResult.Failed) {
                                                val recovered = Regex("Bill ([0-9a-fA-F-]{32,}) remains unpaid").find(paid.message)?.groupValues?.getOrNull(1)
                                                if (!recovered.isNullOrBlank()) pendingBillId = recovered
                                            } else {
                                                pendingBillId = null
                                            }
                                            paid
                                        }
                                    }
                                    "New goal" -> {
                                        val ensured = repo.ensureFutureMoment(bundle?.futureMomentId, generic.description.ifBlank { "Goal" }, "$idem-future")
                                        if (ensured is PersonalWriteResult.Failed) ensured
                                        else repo.createGoal(
                                            (ensured as PersonalWriteResult.Confirmed).resourceId,
                                            generic.description,
                                            generic.notes.ifBlank { generic.extra },
                                            idem,
                                            targetAt = isoDate(generic.date),
                                            targetAmount = generic.duration.takeIf { generic.intensity.equals("Amount", true) && it.isNotBlank() },
                                            currencyCode = generic.currency.ifBlank { "INR" },
                                        )
                                    }
                                    else -> PersonalWriteResult.Failed(
                                        gated ?: "This Quick Add is composed from V4.5. No verified write route is mounted for it on HEAD.",
                                        true,
                                    )
                                }
                                finish(result)
                            }
                        },
                        onClose = {
                            overlay = Overlay.None
                            nested = NestedPicker.None
                            successId = null
                            writeError = null
                            pendingBillId = null
                            idem = repo.newIdempotencyKey()
                        },
                        onMode = {
                            overlay = Overlay.Qa(it)
                            nested = NestedPicker.None
                            generic = genericDraftFor(it)
                            successId = null
                            writeError = null
                            pendingBillId = null
                            idem = repo.newIdempotencyKey()
                        },
                        onAddAccount = {
                            overlay = Overlay.Qa("Add account")
                            nested = NestedPicker.None
                            successId = null
                            writeError = null
                            idem = repo.newIdempotencyKey()
                        },
                    )
                }
            }
        }
    }
}

private fun gatedReason(type: String, momentId: String?): String? = when (type) {
    "Refund" -> if (momentId == null) "Refund posts against a recorded expense id after the live activity feed returns one." else "Refund uses POST /v1/personal/expenses/:id/refund after a recorded expense exists."
    "Investment", "Adjust balance" -> "No investment-movement or balance-adjust command on HEAD. PRODUCT_DECISION_REQUIRED / MISSING."
    "Habit", "Plan", "Challenge", "Important date", "Memory", "Gift", "Travel", "Hobby" ->
        "V4.5 sheet is implemented. No verified Personal write command for this action on HEAD."
    "Experience", "Connection", "Learning", "Milestone", "New goal" ->
        if (momentId == null) "Activate the matching Personal setup before posting." else "Write route exists on moments/:id; this host posts only after a successful API confirmation."
    else -> if (momentId == null && type !in setOf("Income", "Transfer", "Save money", "Workout", "Mood", "Recovery", "Sleep", "Meditation", "Reflection")) {
        "Some writes need an active Personal moment."
    } else null
}

private fun loadSavedStories(context: Context): List<String> =
    context.getSharedPreferences("nxt03_saved_stories", Context.MODE_PRIVATE)
        .getString("titles", "")
        ?.split("||")
        ?.filter { it.isNotBlank() }
        .orEmpty()

private fun persistSavedStories(context: Context, titles: List<String>) {
    context.getSharedPreferences("nxt03_saved_stories", Context.MODE_PRIVATE)
        .edit()
        .putString("titles", titles.joinToString("||"))
        .apply()
}
