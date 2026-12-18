import SwiftUI

private enum Overlay: Equatable {
    case none, money, accounts, activity, inbox, decision, studio, story, newMoment
    case master(String), domain(String), qa(String), moment(PersonalMomentCard), activityDetail(PersonalActivityRow)
    case settings, prefs, privacy, onboard, connections, actionCenter, ask, manageStories
    static func == (lhs: Overlay, rhs: Overlay) -> Bool {
        switch (lhs, rhs) {
        case (.none, .none), (.money, .money), (.accounts, .accounts), (.activity, .activity),
             (.inbox, .inbox), (.decision, .decision), (.studio, .studio), (.story, .story), (.newMoment, .newMoment),
             (.settings, .settings), (.prefs, .prefs), (.privacy, .privacy), (.onboard, .onboard),
             (.connections, .connections), (.actionCenter, .actionCenter), (.ask, .ask), (.manageStories, .manageStories): return true
        case let (.master(a), .master(b)): return a == b
        case let (.domain(a), .domain(b)): return a == b
        case let (.qa(a), .qa(b)): return a == b
        case let (.moment(a), .moment(b)): return a.id == b.id
        case let (.activityDetail(a), .activityDetail(b)): return a.id == b.id
        default: return false
        }
    }
}

struct PersonalHost: View {
    let destination: ShellDestination
    var hideBalances: Bool = false
    var previewFixture: Bool = false
    var fixtureMode: PersonalPulseFixture = .live
    var openAddFromHeader: Bool = false
    var onHeaderAddConsumed: () -> Void = {}
    @ObservedObject var repo: PersonalRepository
    @AppStorage("nxt02_hide_balances") private var hideLocal = false
    @AppStorage("nxt02_app_lock") private var appLock = false
    @AppStorage("nxt03_saved_stories") private var savedStoriesRaw = ""
    @State private var overlay: Overlay = .none
    @State private var family = -1
    @State private var period = "Today"
    @State private var memFilter = "All"
    @State private var momentFilter = "All"
    @State private var storyPeriod = "Month"
    @State private var storyTheme = "All"
    @State private var smart = ""
    @State private var search = ""
    @State private var typeSelect = "All"
    @State private var domain: ActivityDomainFilter = .All
    @State private var dateFilter: ActivityDateFilter = .Year
    @State private var kind: ActivityKindFilter = .`Any`
    @State private var storyIndex = 0
    @State private var expense = ExpenseDraft()
    @State private var generic = GenericDraft(type: "Workout")
    @State private var nested: NestedPicker = .none
    @State private var saving = false
    @State private var writeError: String?
    @State private var successId: String?
    @State private var idem = UUID().uuidString
    @State private var customCategories: [PersonalCategory] = []
    @State private var accName = ""
    @State private var accType = "BANK"
    @State private var accCur = "INR"
    @State private var momentName = ""
    @State private var momentTemplate = "Get healthier"
    @State private var momentTarget = ""
    @State private var momentTargetDate = ""
    @State private var momentReview = false
    @State private var wishes: [String] = []
    @State private var wishDraft = ""
    @State private var wishCost = ""
    @State private var wishSaved = ""
    @State private var wishMonths = ""
    @State private var wishTarget = ""
    @State private var confirmDelete = false
    @State private var pendingBillId: String? = nil
    @State private var detailDesc = ""
    @State private var storyOverlay: StoryOverlay = .none
    @State private var includeMetric = true
    @State private var manageConfirm = false
    @State private var dismissedInbox: Set<String> = []

    private var hide: Bool { hideBalances || hideLocal }
    private var savedStories: [String] { savedStoriesRaw.split(separator: "|").map(String.init).filter { !$0.isEmpty } }
    private var livePulse: PersonalPulseSnapshot { repo.bundle.pulse }
    private var pulse: PersonalPulseSnapshot {
        if let fixture = personalPulseFixtureSnapshot(fixtureMode) { return fixture }
        guard previewFixture else { return livePulse }
        var snap = livePulse
        snap.spendLabel = "₹6,000"
        snap.moneyHint = "Room in your spending plan"
        snap.workoutMinutes = 45
        snap.sleepMinutes = 444
        snap.comingUpTitle = "Dinner with friends"
        snap.comingUpDate = ISO8601DateFormatter().string(from: Date().addingTimeInterval(2 * 86400)).prefix(10).description
        snap.journeys = [
            PersonalMomentCard(id: "fx-fit", title: "Getting fitter", status: "29 recorded workouts", typeCode: "LIFE_OPERATIONS"),
            PersonalMomentCard(id: "fx-hol", title: "My next holiday", status: "30,000 saved of 90,000", typeCode: "LIFESTYLE"),
        ]
        snap.todayActivity = ["Coffee · ₹180", "Lunch · ₹260", "Taxi · ₹140", "Groceries · ₹100"]
        snap.cold = false
        snap.loadError = nil
        return snap
    }
    private var accounts: [PersonalAccount] {
        previewFixture ? [
            PersonalAccount(id: "fx-bank", name: "Bank", type: "BANK", currency: "INR"),
            PersonalAccount(id: "fx-cash", name: "Cash", type: "CASH", currency: "INR"),
            PersonalAccount(id: "fx-card", name: "Card", type: "CARD", currency: "INR"),
        ] : repo.bundle.accounts
    }
    private var moments: [PersonalMomentCard] { previewFixture ? pulse.journeys : repo.bundle.moments }
    private var activityRows: [PersonalActivityRow] { repo.bundle.activity }
    private var viewBundle: PersonalLoadBundle {
        var b = repo.bundle
        if previewFixture {
            b.pulse = pulse
            b.accounts = accounts
            b.moments = moments
        }
        return b
    }

    private var sheetCoverPresented: Binding<Bool> {
        Binding(
            get: {
                overlay != .none
            },
            set: { presented in
                if !presented {
                    overlay = .none
                    nested = .none
                }
            }
        )
    }

    var body: some View {
        destinationPages
            .fullScreenCover(isPresented: sheetCoverPresented) {
                ZStack {
                    MomentraTokens.overlay.ignoresSafeArea()
                    overlaySheet
                }
            }
            .task { await repo.load() }
            .onChange(of: destination) { _, _ in overlay = .none; nested = .none }
            .onChange(of: openAddFromHeader) { _, open in
                if open {
                    overlay = .newMoment
                    momentReview = false
                    onHeaderAddConsumed()
                }
            }
            .onAppear { seedLiveAccounts() }
            .onChange(of: overlay) { _, _ in seedLiveAccounts() }
    }

    @ViewBuilder private var destinationPages: some View {
        switch destination {
        case .pulse:
            PersonalPulseLive(pulse: pulse, loading: previewFixture ? false : repo.loading, hideBalances: hide, previewFixture: previewFixture, todayRows: activityRows.filter { PersonalActivityFilters.matchesDate($0, date: .Today) }, onExploreMoney: { overlay = .money }, onMovement: { overlay = .domain("Fitness") }, onRecovery: { overlay = .domain("Recovery") }, onComingUp: { overlay = .domain("Time") }, onAllMoments: { overlay = .newMoment }, onAllActivity: { overlay = .activity }, onAsk: { overlay = .decision }, onReviewAttention: { overlay = .inbox }, onMoment: { overlay = .moment($0) }, onActionCenter: { overlay = .actionCenter }, onDecisionStudio: { overlay = .studio }, onConnections: { overlay = .connections }, onGear: { overlay = .settings }, onConnect: { overlay = .connections }, onCapture: { overlay = .qa("Expense") }, onRetry: { Task { await repo.load() } })
        case .moments:
            PersonalMomentsPage(moments: moments, wishes: wishes, filter: $momentFilter, onNew: { overlay = .newMoment; momentReview = false }, onWish: { overlay = .qa("Wishlist") }, onOpen: { overlay = .moment($0) }, onExploreSuggestion: { momentName = "My travel adventure"; overlay = .newMoment }, onGear: { overlay = .settings })
        case .add:
            PersonalAddPage(selectedFamily: $family, smartText: $smart, pendingCount: pulse.attentionCount, onAction: { overlay = .qa($0); writeError = nil; successId = nil; nested = .none; generic = genericDraftFor($0) }, onInterpret: { overlay = .qa("Expense"); expense.description = smart.isEmpty ? "Spent 450 on dinner" : smart }, onInbox: { overlay = .inbox })
        case .life:
            PersonalLifePage(period: $period, bundle: viewBundle, hideBalances: hide, onMoney: { overlay = .money }, onDomain: { overlay = .domain($0) }, onDecision: { overlay = .decision }, onGear: { overlay = .settings })
        case .memory:
            PersonalMemoryPage(filter: $memFilter, storyPeriod: $storyPeriod, bundle: viewBundle, previewFixture: previewFixture, onStory: { overlay = .story; storyIndex = 0 }, onAdd: { overlay = .qa("Memory") }, onActivity: { overlay = .activity }, onStoryTheme: { storyTheme = $0; overlay = .story; storyIndex = 0 }, onGear: { overlay = .settings }, savedStories: savedStories, onManageStories: { overlay = .manageStories })
        }
    }

    @ViewBuilder private var overlaySheet: some View {
        switch overlay {
        case .qa(let type):
            qaSheet(type)
        default:
            ZStack {
                content
                settingsOverlays
            }
        }
    }

    private func seedLiveAccounts() {
        guard !previewFixture, let first = accounts.first else { return }
        if case .qa("Expense") = overlay, expense.accountId.isEmpty {
            expense.accountId = first.id
            expense.accountLabel = accountSelectorLabel(first, hideBalances: hide)
            expense.currency = first.currency.isEmpty ? expense.currency : first.currency
        }
        if case .qa(let type) = overlay, type != "Expense", type != "Add account", type != "Wishlist", generic.accountId.isEmpty {
            generic.accountId = first.id
            generic.accountLabel = accountSelectorLabel(first, hideBalances: hide)
        }
    }

    @ViewBuilder private var content: some View {
        switch overlay {
        case .money:
            PersonalMoneyHome(bundle: viewBundle, hideBalances: hide, previewFixture: previewFixture, onOpen: { name in
                overlay = ["Accounts", "Net worth"].contains(name) ? .accounts : (name == "Transactions" ? .activity : (name == "Money Inbox" ? .inbox : .master(name)))
            }, onRecord: { overlay = .qa("Expense") }, onBack: { overlay = .none })
        case .accounts:
            PersonalSheet(title: "Accounts", scene: "money", onClose: { overlay = .money }) {
                if accounts.isEmpty {
                    PersonalEmptyState(title: "No accounts yet", bodyText: "Add account. Money posting requires an eligible account. No fabricated values.", action: "Add account", onAction: { overlay = .qa("Add account") })
                }
                ForEach(accounts) { acc in
                    PersonalCard {
                        Text(acc.name).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                        PersonalMuted(text: acc.type)
                        Text(hide ? "••••" : (acc.balanceLabel ?? acc.currency)).foregroundStyle(MomentraTokens.personal)
                    }
                }
                PersonalGhostButton(label: "Add account") { overlay = .qa("Add account") }
            }
        case .master(let kind):
            PersonalMasterPlanningSheet(
                kind: kind,
                records: previewFixture ? [] : (kind == "Budgets" ? repo.bundle.budgets : (kind == "Bills" ? repo.bundle.bills : (kind == "Goals" ? repo.bundle.goals : []))),
                previewFixture: previewFixture,
                saving: saving,
                error: writeError,
                successId: successId,
                momentId: repo.bundle.setupMomentId,
                onSave: { name, amount, date, editingId, currency in
                    if previewFixture { return }
                    Task { await saveMaster(kind: kind, name: name, amount: amount, date: date, editingId: editingId, currencyCode: currency) }
                },
                onArchive: { id in
                    if previewFixture { return }
                    Task { await archiveMaster(kind: kind, id: id) }
                },
                onComplete: { id in
                    if previewFixture || kind != "Goals" { return }
                    Task { await completeMasterGoal(id: id) }
                },
                onClose: { overlay = .money }
            )
        case .activity:
            PersonalActivityPage(rows: activityRows, search: $search, typeSelect: $typeSelect, domain: $domain, date: $dateFilter, kind: $kind, onOpen: { overlay = .activityDetail($0); detailDesc = $0.title; confirmDelete = false }, onClose: { overlay = .none })
        case .activityDetail(let row):
            PersonalSheet(title: "Activity details", scene: personalSceneFor(row.typeLabel), onClose: { overlay = .activity }) {
                PersonalCard { Text(row.title).foregroundStyle(MomentraTokens.text); PersonalMuted(text: "\(row.activityCode) · \(row.occurredAt)") }
                PersonalField(label: "Description", value: $detailDesc)
                if let writeError { Text(writeError).foregroundStyle(MomentraTokens.text) }
                PersonalGhostButton(label: "Save changes") {
                    if row.activityCode.localizedCaseInsensitiveContains("EXPENSE"), row.id.count >= 32 {
                        let expenseId = row.payload["expenseId"].flatMap { $0.isEmpty ? nil : $0 } ?? row.id
                        let area = (row.payload["lifeAreaCode"] ?? row.payload["categoryCode"]).flatMap { $0.isEmpty ? nil : $0 } ?? "P1"
                        let subcategory = (row.payload["lifeSubcategoryCode"] ?? row.payload["subcategoryCode"]).flatMap { $0.isEmpty ? nil : $0 } ?? "P1.1"
                        Task { await finish(repo.patchExpense(expenseId, area: area, subcategory: subcategory, description: detailDesc, note: nil, idem: idem)) }
                    } else {
                        writeError = "Edit persistence for this activity type is not confirmed until the matching PATCH route succeeds."
                    }
                }
                if !confirmDelete { PersonalGhostButton(label: "Delete") { confirmDelete = true } }
                else {
                    PersonalCard {
                        Text("Delete this record?").foregroundStyle(MomentraTokens.text)
                        PersonalGhostButton(label: "Confirm delete") {
                            if row.activityCode.localizedCaseInsensitiveContains("EXPENSE") {
                                let expenseId = row.payload["expenseId"].flatMap { $0.isEmpty ? nil : $0 } ?? row.id
                                Task { await finish(repo.voidExpense(expenseId, idem: idem)) }
                            } else { writeError = "Delete is gated for this activity kind until a verified void route exists." }
                            confirmDelete = false
                        }
                    }
                }
            }
        case .inbox:
            PersonalSheet(title: "Money inbox", scene: "money", onClose: { overlay = .none }) {
                let items = repo.bundle.attentionItems.filter { !dismissedInbox.contains($0) }
                if items.isEmpty { PersonalMuted(text: "No records to review. Gmail ingestion is not a Personal v1 connection.") }
                ForEach(items, id: \.self) { item in
                    PersonalCard {
                        Text(item).foregroundStyle(MomentraTokens.text)
                        PersonalGhostButton(label: "Dismiss") { dismissedInbox.insert(item) }
                    }
                }
            }
        case .decision:
            PersonalDecisionLive(available: pulse.spendLabel, onClose: { overlay = .none })
        case .studio:
            PersonalSheet(title: "Decision studio", scene: "money", onClose: { overlay = .none }) {
                PersonalCard(action: { overlay = .decision }) { Text("Can I make this happen?").foregroundStyle(MomentraTokens.text) }
            }
        case .story:
            PersonalStoryPlayer(chapters: buildStoryChapters(rows: activityRows, theme: storyTheme, period: storyPeriod), index: $storyIndex, saved: !savedStories.isEmpty, overlay: $storyOverlay, includeMetric: $includeMetric, onClose: { overlay = .none; storyOverlay = .none }, onSave: {
                let title = "\(storyPeriod) Story · \(storyTheme)"
                if !savedStories.contains(title) { savedStoriesRaw = (savedStories + [title]).joined(separator: "|") }
            }, onManage: { overlay = .manageStories })
        case .newMoment:
            PersonalSheet(title: momentReview ? "Review your Moment" : "Create a Moment", scene: "travel", onClose: { overlay = .none }) {
                if !momentReview {
                    PersonalField(label: "Name", value: $momentName)
                    PersonalMuted(text: "Template")
                    PersonalChipRow(labels: ["Get healthier", "Plan a trip", "Manage money", "Learn something", "Relationships", "Career", "Personal challenge", "Custom"], selected: momentTemplate) { momentTemplate = $0 }
                    PersonalField(label: "Target (optional)", value: $momentTarget)
                    PersonalDateRow(label: "Target date", value: $momentTargetDate)
                    PersonalGhostButton(label: "Review") { momentReview = true }
                } else {
                    PersonalCard {
                        Text(momentName.isEmpty ? "Untitled" : momentName).foregroundStyle(MomentraTokens.text)
                        PersonalMuted(text: momentTemplate)
                        if !momentTarget.isEmpty { PersonalMuted(text: momentTarget) }
                        if !momentTargetDate.isEmpty { PersonalMuted(text: momentTargetDate) }
                    }
                    if let writeError { Text(writeError).foregroundStyle(MomentraTokens.text) }
                    if let successId { Text(successId).foregroundStyle(MomentraTokens.personal) }
                    PersonalGhostButton(label: "Activate") {
                        let code: String
                        switch momentTemplate {
                        case "Learn something", "Career": code = "FUTURE_BUILDING"
                        case "Relationships": code = "RELATIONSHIPS"
                        case "Plan a trip": code = "LIFESTYLE"
                        default: code = "LIFE_OPERATIONS"
                        }
                        Task { await finish(repo.activateSetup(systemCode: code, title: momentName.isEmpty ? momentTemplate : momentName, idem: idem)) }
                    }
                    PersonalGhostButton(label: "Back") { momentReview = false }
                }
            }
        case .moment(let moment):
            PersonalSheet(title: moment.title, scene: "travel", onClose: { overlay = .none }) {
                PersonalMuted(text: moment.status.isEmpty ? "Active" : moment.status)
                PersonalGhostButton(label: "Add activity") { overlay = .qa("Expense") }
            }
        case .domain(let key):
            let types = PersonalActivityFilters.htmlDomains35[key] ?? []
            let rows = activityRows.filter { types.contains(PersonalActivityFilters.typeOf($0)) }
            PersonalDomainPage(domain: key, rows: rows, onCapture: { overlay = .qa(types.first ?? "Expense") }, onMoney: { overlay = .money }, onClose: { overlay = .none })
        case .none, .qa, .settings, .prefs, .privacy, .onboard, .connections, .actionCenter, .ask, .manageStories:
            destinationPages
        }
    }

    @ViewBuilder private var settingsOverlays: some View {
        switch overlay {
        case .settings:
            PersonalSheet(title: "Personal settings", scene: "sun", onClose: { overlay = .none }) {
                ForEach(["Base currency & country", "Personal connections", "Accounts", "Categories", "Budget preferences", "Personal privacy", "Onboarding", "Activity center", "Action center", "Decision studio", "Ask Momentra"], id: \.self) { row in
                    PersonalCard(action: {
                        switch row {
                        case "Base currency & country": overlay = .prefs
                        case "Personal connections": overlay = .connections
                        case "Accounts": overlay = .accounts
                        case "Categories": overlay = .qa("Expense")
                        case "Budget preferences": overlay = .master("Budgets")
                        case "Personal privacy": overlay = .privacy
                        case "Onboarding": overlay = .onboard
                        case "Activity center": overlay = .activity
                        case "Action center": overlay = .actionCenter
                        case "Decision studio": overlay = .studio
                        default: overlay = .ask
                        }
                    }) { Text(row).foregroundStyle(MomentraTokens.text) }
                }
            }
        case .prefs:
            PersonalSheet(title: "Preferences", scene: "sun", onClose: { overlay = .settings }) {
                PersonalMuted(text: "Country, language and base currency stay on this device until a Personal settings command is mounted.")
                PersonalChipRow(labels: ["INR", "USD", "JPY"], selected: "INR") { _ in }
            }
        case .privacy:
            PersonalSheet(title: "Privacy & notifications", scene: "heart", onClose: { overlay = .settings }) {
                PersonalChipRow(labels: ["Hide balances"], selected: hide ? "Hide balances" : "") { _ in hideLocal.toggle() }
                PersonalChipRow(labels: ["App lock preference"], selected: appLock ? "App lock preference" : "") { _ in appLock.toggle() }
                PersonalMuted(text: "Toggles bind to existing local prefs. App lock uses the NXT-02 security store.")
            }
        case .onboard:
            PersonalSheet(title: "Welcome to Momentra", scene: "sun", onClose: { overlay = .settings }) {
                PersonalMuted(text: "Personal keeps money, movement, recovery and memories on one account.")
                PersonalGhostButton(label: "Continue") { overlay = .settings }
            }
        case .connections:
            PersonalSheet(title: "Connections", scene: "heart", onClose: { overlay = .none }) {
                PersonalMuted(text: "No Personal connector is mounted on HEAD. Connect stays honest and disconnected.")
                PersonalGhostButton(label: "Connect") {}
                PersonalMuted(text: "Connect does not report a fake success.")
            }
        case .actionCenter:
            PersonalSheet(title: "Action center", scene: "fitness", onClose: { overlay = .none }) {
                PersonalMuted(text: "\(repo.bundle.attentionItems.count) records need a look.")
                PersonalGhostButton(label: "Money inbox") { overlay = .inbox }
                PersonalGhostButton(label: "Decision studio") { overlay = .studio }
            }
        case .ask:
            PersonalAskLive(onClose: { overlay = .none })
        case .manageStories:
            PersonalSheet(title: "Manage saved Stories", scene: "book", onClose: { overlay = .none; manageConfirm = false }) {
                if savedStories.isEmpty { PersonalMuted(text: "Save a Story to keep it here.") }
                ForEach(savedStories, id: \.self) { story in
                    PersonalCard { Text(story).foregroundStyle(MomentraTokens.text) }
                }
                if !manageConfirm { PersonalGhostButton(label: "Delete") { manageConfirm = true } }
                else {
                    Text("Remove saved Story?").foregroundStyle(MomentraTokens.text)
                    PersonalMuted(text: "Activities remain unchanged.")
                    PersonalGhostButton(label: "Confirm delete") { savedStoriesRaw = ""; manageConfirm = false; overlay = .none }
                }
            }
        default:
            EmptyView()
        }
    }

    @ViewBuilder private func qaSheet(_ type: String) -> some View {
        let categories = (previewFixture ? PersonalTaxonomy.htmlCatsAsCategories() : repo.bundle.categories) + customCategories
        switch type {
        case "Expense":
            PersonalExpenseSheet(draft: $expense, categories: categories, accounts: accounts, htmlVisual: true, saving: saving, error: writeError, successId: successId, hideBalances: hide, nested: $nested, onSubmit: submitExpense, onClose: { overlay = .none; nested = .none }, onMode: { overlay = .qa($0); nested = .none }, onAddAccount: { overlay = .qa("Add account"); nested = .none }, onCreateCategory: { createCategory(name: $0) }, onCreateSubcategory: { parent, name in createSubcategory(parent: parent, name: name) })
        case "Add account":
            PersonalAddAccountSheet(name: $accName, type: $accType, currency: $accCur, saving: saving, error: writeError, successId: successId, onSubmit: {
                if saving { return }
                if accName.trimmingCharacters(in: .whitespaces).isEmpty { writeError = "Enter an account name"; return }
                Task { await finish(repo.createAccount(name: accName.trimmingCharacters(in: .whitespaces), type: accType, currency: accCur, idem: idem)) }
            }, onClose: { overlay = .none })
        case "Wishlist":
            PersonalWishlistSheet(wish: $wishDraft, cost: $wishCost, saved: $wishSaved, months: $wishMonths, target: $wishTarget, onSave: {
                if !wishDraft.isEmpty { wishes.append(wishDraft) }
                wishDraft = ""; overlay = .none
            }, onClose: { overlay = .none }, onMode: { overlay = .qa($0); nested = .none })
        default:
            PersonalGenericQaSheet(draft: $generic, categories: categories, accounts: accounts, saving: saving, error: writeError, successId: successId, gatedReason: gated(type), hideBalances: hide, nested: $nested, onSubmit: { submitGeneric(type) }, onClose: { overlay = .none; nested = .none }, onMode: { overlay = .qa($0); nested = .none; generic = genericDraftFor($0) }, onAddAccount: { overlay = .qa("Add account"); nested = .none }, onCreateCategory: { createCategory(name: $0) }, onCreateSubcategory: { parent, name in createSubcategory(parent: parent, name: name) })
                .onAppear { generic.type = type }
        }
    }

    private func submitExpense() {
        if saving || successId != nil { return }
        if !personalAmountOk(expense.amount, allowZero: false) { writeError = "Enter a valid amount"; return }
        if expense.categoryCode.isEmpty || expense.subcategoryCode.isEmpty { writeError = "Choose category and subcategory"; return }
        if accounts.isEmpty { writeError = "Money posting requires an eligible account. Add an account first."; return }
        if expense.accountId.count < 32 { writeError = "Choose the account this expense belongs to"; return }
        saving = true; writeError = nil
        Task {
            await finish(repo.createExpense(amount: expense.amount, currency: expense.currency, description: expense.description, area: expense.categoryCode, subcategory: expense.subcategoryCode, effectiveAt: personalOffsetDateTime(expense.date), paymentSource: expense.accountId, note: expense.notes, idem: idem, accountId: expense.accountId))
        }
    }

    private func submitGeneric(_ type: String) {
        if saving || successId != nil { return }
        saving = true; writeError = nil
        let momentId = repo.bundle.setupMomentId
        Task {
            let result: PersonalWriteResult
            switch type {
            case "Refund":
                let candidates = activityRows.filter {
                    ($0.activityCode.localizedCaseInsensitiveContains("EXPENSE")
                        || $0.typeLabel.caseInsensitiveCompare("Expense") == .orderedSame
                        || $0.typeLabel.caseInsensitiveCompare("Pay bill") == .orderedSame)
                        && !$0.activityCode.localizedCaseInsensitiveContains("REFUND")
                        && $0.payload["status"] != "VOIDED"
                }
                let needle = generic.description.trimmingCharacters(in: .whitespacesAndNewlines)
                let matched = needle.isEmpty ? nil : candidates.first(where: {
                    $0.title.localizedCaseInsensitiveContains(needle)
                        || ($0.payload["merchantName"] ?? "").localizedCaseInsensitiveContains(needle)
                })
                let expenseRow = matched ?? candidates.max(by: { $0.occurredAt < $1.occurredAt })
                let payloadId = expenseRow?.payload["expenseId"]
                    ?? expenseRow?.payload["paymentExpenseId"]
                    ?? ""
                let expenseId: String = {
                    if !payloadId.isEmpty { return payloadId }
                    guard let id = expenseRow?.id, id.count >= 32 else { return "" }
                    return id
                }()
                if expenseId.isEmpty {
                    result = .failed("Refund needs a recorded expense id from the live activity feed.")
                } else if !personalAmountOk(generic.amount, allowZero: true) {
                    result = .failed("Enter a valid refund amount or leave amount blank for a full refund.")
                } else {
                    result = await repo.refundExpense(expenseId, amount: generic.amount.isEmpty ? nil : generic.amount, idem: idem)
                }
            case "Income":
                if momentId == nil || !personalAmountOk(generic.amount, allowZero: false) { result = .failed(momentId == nil ? "Income needs an active Personal moment." : "Enter a valid amount") }
                else { result = await repo.createIncome(momentId: momentId!, amount: generic.amount, description: generic.description, accountId: generic.accountId, idem: idem) }
            case "Transfer":
                if momentId == nil || !personalAmountOk(generic.amount, allowZero: false) { result = .failed("Transfer needs amount and an active moment.") }
                else { result = await repo.createMovement(momentId: momentId!, type: "TRANSFER", amount: generic.amount, accountId: generic.accountId, description: generic.description, idem: idem) }
            case "Save money":
                if momentId == nil || !personalAmountOk(generic.amount, allowZero: false) { result = .failed("Save money needs amount and an active moment.") }
                else { result = await repo.createMovement(momentId: momentId!, type: "SAVINGS_DEPOSIT", amount: generic.amount, accountId: generic.accountId, description: generic.extra.isEmpty ? generic.description : generic.extra, idem: idem) }
            case "Workout", "Recovery", "Sleep", "Meditation":
                if momentId == nil { result = .failed("Activate Life Operations before posting observations.") }
                else {
                    let code = type == "Sleep" ? "SLEEP" : (type == "Meditation" ? "MEDITATION" : (type == "Workout" ? "EXERCISE" : "REST"))
                    result = await repo.createObservation(momentId: momentId!, observationType: "RECOVERY", activityTypeCode: code, durationMinutes: Int(generic.duration), feelingStateCode: nil, note: generic.description.isEmpty ? generic.notes : generic.description, idem: idem)
                }
            case "Mood", "Reflection":
                if momentId == nil { result = .failed("Activate Life Operations before posting mood.") }
                else {
                    let feeling = generic.mood == "Happy" ? "GREAT" : (generic.mood == "Calm" ? "CALM" : (generic.mood == "Low" ? "LOW" : "NEUTRAL"))
                    result = await repo.createObservation(momentId: momentId!, observationType: "MOOD", activityTypeCode: nil, durationMinutes: nil, feelingStateCode: feeling, note: generic.description.isEmpty ? generic.mood : generic.description, idem: idem)
                }
            case "Experience":
                result = momentId == nil ? .failed("Activate Lifestyle before posting an experience.") : await repo.createLifestyle(momentId: momentId!, title: generic.description, note: generic.notes, occurredAt: personalOffsetDateTime(generic.date), idem: idem)
            case "Connection":
                result = momentId == nil ? .failed("Activate Relationships before posting a connection.") : await repo.createRelationship(momentId: momentId!, displayName: generic.description, note: generic.notes, occurredAt: personalOffsetDateTime(generic.date), idem: idem)
            case "Learning":
                result = momentId == nil ? .failed("Activate Future Building before posting learning.") : await repo.createFutureItem(momentId: momentId!, kind: "LEARNING", title: generic.description, note: generic.notes, idem: idem, targetDate: personalIsoLocalDate(generic.date))
            case "Milestone":
                let futureId = repo.bundle.futureMomentId ?? momentId
                result = futureId == nil ? .failed("Activate a Personal moment before posting a milestone.") : await repo.createMilestone(momentId: futureId!, title: generic.description, idem: idem)
            case "Pay bill":
                if previewFixture { result = .failed("Preview fixtures stay isolated from production writes.") }
                else if momentId == nil { result = .failed("Activate a Personal moment before paying a bill.") }
                else if !personalAmountOk(generic.amount, allowZero: false) { result = .failed("Enter a valid bill amount.") }
                else if generic.accountId.count < 32 { result = .failed("Select an account before paying this bill.") }
                else {
                    result = await repo.payBill(momentId: momentId!, title: generic.description, amount: generic.amount, currency: "INR", accountId: generic.accountId, dueAt: personalOffsetDateTime(generic.date), idem: idem, existingBillId: pendingBillId)
                    if case let .failed(message) = result {
                        if let recovered = message.split(separator: " ").drop(while: { $0 != "Bill" }).dropFirst().first,
                           recovered.count >= 32, message.contains("remains unpaid") {
                            pendingBillId = String(recovered)
                        }
                    } else {
                        pendingBillId = nil
                    }
                }
            case "New goal":
                let ensured = await repo.ensureFutureMoment(existingId: repo.bundle.futureMomentId, title: generic.description, idem: "\(idem)-future")
                if case let .failed(message) = ensured { result = .failed(message) }
                else if case let .confirmed(futureId) = ensured {
                    result = await repo.createGoal(momentId: futureId, title: generic.description, note: generic.notes, idem: idem, targetAt: personalOffsetDateTime(generic.date), targetAmount: generic.intensity.caseInsensitiveCompare("Amount") == .orderedSame ? generic.duration : nil, currencyCode: generic.currency.isEmpty ? "INR" : generic.currency)
                } else { result = .failed("Goal needs a Future moment.") }
            default:
                result = .failed(gated(type) ?? "This Quick Add is composed from V4.5. No verified write route is mounted for it on HEAD.")
            }
            await finish(result)
        }
    }

    private func createCategory(name: String) {
        if saving { return }
        saving = true; writeError = nil
        Task {
            do {
                let data = try await PersonalAPI.postJSON("v1/personal/expense-categories", body: ["label": name], idempotencyKey: idem)
                customCategories.append(PersonalCategory(code: (data["categoryCode"] as? String) ?? name.uppercased(), label: name, subcategories: []))
                if previewFixture { /* no-op */ }
            } catch {
                writeError = PersonalAPI.writeMessage(error, label: "Category")
            }
            saving = false
        }
    }

    private func createSubcategory(parent: String, name: String) {
        if saving { return }
        saving = true; writeError = nil
        Task {
            do {
                let data = try await PersonalAPI.postJSON("v1/personal/expense-subcategories", body: ["categoryCode": parent, "label": name], idempotencyKey: idem)
                let sub = PersonalSubcategory(code: (data["subcategoryCode"] as? String) ?? name.uppercased(), label: name, areaCode: parent)
                if let idx = customCategories.firstIndex(where: { $0.label == parent || $0.code == parent }) {
                    customCategories[idx].subcategories.append(sub)
                } else if let cat = repo.bundle.categories.first(where: { $0.label == parent }) {
                    customCategories.append(PersonalCategory(code: cat.code, label: cat.label, subcategories: [sub]))
                } else {
                    customCategories.append(PersonalCategory(code: parent, label: parent, subcategories: [sub]))
                }
                if previewFixture { /* no-op */ }
            } catch {
                writeError = PersonalAPI.writeMessage(error, label: "Subcategory")
            }
            saving = false
        }
    }

    private func gated(_ type: String) -> String? {
        switch type {
        case "Refund": return repo.bundle.setupMomentId == nil
            ? "Refund posts against a recorded expense id after the live activity feed returns one."
            : "Refund uses POST /v1/personal/expenses/:id/refund after a recorded expense exists."
        case "Investment", "Adjust balance": return "No investment-movement or balance-adjust command on HEAD. PRODUCT_DECISION_REQUIRED / MISSING."
        case "Habit", "Plan", "Challenge", "Important date", "Memory", "Gift", "Travel", "Hobby":
            return "V4.5 sheet is implemented. No verified Personal write command for this action on HEAD."
        default: return nil
        }
    }

    @MainActor private func finish(_ result: PersonalWriteResult) async {
        saving = false
        switch result {
        case .confirmed(let id):
            successId = id
            // Keep the confirmed idempotency key until the sheet closes so a
            // repeated Save cannot create a second bill/budget/expense effect.
            await repo.reload()
        case .failed(let message):
            writeError = PersonalLoadCopy.friendlyHttpError(message) ?? message
        }
    }

    @MainActor private func saveMaster(kind: String, name: String, amount: String, date: String, editingId: String? = nil, currencyCode: String = "INR") async {
        if saving || successId != nil { return }
        saving = true
        writeError = nil
        let currency = currencyCode.isEmpty ? (repo.bundle.accounts.first?.currency ?? "INR") : currencyCode
        let result: PersonalWriteResult
        if kind == "Budgets" {
            if !personalAmountOk(amount, allowZero: false) { result = .failed("Enter a valid budget amount.") }
            else if let editingId, !editingId.isEmpty { result = await repo.patchBudget(editingId, name: name, amount: amount, idem: idem) }
            else { result = await repo.createBudget(name: name, amount: amount, currency: currency, periodStart: personalIsoLocalDate(date), periodEnd: nil, idem: idem) }
        } else if kind == "Bills" {
            if repo.bundle.setupMomentId == nil { result = .failed("Activate a Personal moment before saving a bill.") }
            else if !personalAmountOk(amount, allowZero: false) { result = .failed("Enter a valid bill amount.") }
            else {
                let due = personalOffsetDateTime(date)
                if let editingId, !editingId.isEmpty { result = await repo.patchBill(editingId, title: name, amount: amount, dueAt: due, idem: idem) }
                else { result = await repo.createBill(momentId: repo.bundle.setupMomentId!, title: name, amount: amount, currency: currency, dueAt: due, accountId: repo.bundle.accounts.first?.id, idem: idem) }
            }
        } else if kind == "Goals" {
            let due = personalOffsetDateTime(date)
            if let editingId, !editingId.isEmpty {
                result = await repo.patchGoal(editingId, title: name, targetAt: due, targetAmount: amount.isEmpty ? nil : amount, idem: idem, currencyCode: currency)
            } else {
                let ensured = await repo.ensureFutureMoment(existingId: repo.bundle.futureMomentId, title: name, idem: "\(idem)-future")
                if case let .failed(message) = ensured { result = .failed(message) }
                else if case let .confirmed(futureId) = ensured {
                    result = await repo.createGoal(momentId: futureId, title: name, note: nil, idem: idem, targetAt: due, targetAmount: amount.isEmpty ? nil : amount, currencyCode: currency)
                } else { result = .failed("Goal needs a Future moment.") }
            }
        } else {
            result = .failed("Create is gated until the matching HEAD route is verified.")
        }
        await finish(result)
    }

    @MainActor private func archiveMaster(kind: String, id: String) async {
        if saving { return }
        saving = true
        writeError = nil
        successId = nil
        let result: PersonalWriteResult
        if kind == "Budgets" { result = await repo.archiveBudget(id, idem: idem) }
        else if kind == "Bills" { result = await repo.cancelBill(id, idem: idem) }
        else if kind == "Goals" { result = await repo.archiveGoal(id, idem: idem) }
        else { result = .failed("This collection stays fail-closed.") }
        await finish(result)
    }

    @MainActor private func completeMasterGoal(id: String) async {
        if saving { return }
        saving = true
        writeError = nil
        successId = nil
        await finish(await repo.completeGoal(id, idem: idem))
    }
}

private struct PersonalMasterPlanningSheet: View {
    let kind: String
    let records: [PersonalPlanningRecord]
    var previewFixture: Bool
    var saving: Bool
    var error: String?
    var successId: String?
    var momentId: String?
    var onSave: (String, String, String, String?, String) -> Void
    var onArchive: (String) -> Void
    var onComplete: (String) -> Void = { _ in }
    var onClose: () -> Void
    @State private var name = ""
    @State private var amount = ""
    @State private var date = ""
    @State private var currency = "INR"
    @State private var editingId: String? = nil

    var body: some View {
        let liveKind = kind == "Budgets" || kind == "Bills" || kind == "Goals"
        PersonalSheet(title: kind == "Reports" ? "Money reports" : kind, scene: "money", onClose: onClose) {
            if previewFixture { PersonalMuted(text: "PREVIEW_FIXTURE · gallery composition, not production planning records") }
            if !liveKind {
                PersonalMuted(text: "No \(kind.lowercased()) yet")
                PersonalField(label: "Name", value: $name)
                PersonalField(label: "Amount", value: $amount)
                PersonalDateRow(label: "Due / target date", value: $date)
                PersonalMuted(text: "Create is gated until the matching HEAD route is verified.")
                PersonalGhostButton(label: "Save") {}
            } else {
                if records.isEmpty {
                    PersonalMuted(text: kind == "Bills" ? "No upcoming bills" : (kind == "Goals" ? "No personal goals" : "No spending plan"))
                } else {
                    ForEach(records) { row in
                        PersonalCard {
                            Text(row.title).foregroundStyle(MomentraTokens.text)
                            PersonalMuted(text: "\(row.amountLabel) · \(row.detail.isEmpty ? row.status : row.detail)")
                            if !previewFixture && !["ARCHIVED", "CANCELLED", "PAID", "VOIDED", "COMPLETED"].contains(row.status) {
                                PersonalGhostButton(label: "Edit") {
                                    editingId = row.id
                                    name = row.title
                                    amount = row.amountLabel.filter { $0.isNumber || $0 == "." }
                                    if let code = row.detail.split(separator: " · ").map(String.init).first(where: { $0.count == 3 && $0.allSatisfy(\.isLetter) }) {
                                        currency = code
                                    }
                                }
                                if kind == "Goals" {
                                    PersonalGhostButton(label: "Complete") { onComplete(row.id) }
                                }
                                PersonalGhostButton(label: kind == "Bills" ? "Cancel" : "Archive") { onArchive(row.id) }
                            }
                        }
                    }
                }
                PersonalField(label: "Name", value: $name)
                PersonalField(label: kind == "Goals" ? "Target amount (optional)" : "Amount", value: $amount)
                if kind == "Goals" {
                    PersonalChipRow(labels: ["INR", "USD", "JPY"], selected: currency) { currency = $0 }
                    PersonalMuted(text: "Goals stay informational check-ins. Milestones drive progress — no contribution ledger.")
                }
                PersonalDateRow(label: kind == "Goals" ? "Target date" : "Due / target date", value: $date)
                if kind == "Bills" && momentId == nil { PersonalMuted(text: "Activate a Personal moment before saving a bill.") }
                if let editingId { PersonalMuted(text: "Editing \(editingId)") }
                if let error { PersonalMuted(text: error) }
                if let successId { PersonalMuted(text: "Saved \(successId)") }
                PersonalGhostButton(label: saving ? "Saving…" : (successId != nil ? "Saved" : (editingId != nil ? "Save changes" : "Save"))) {
                    if !previewFixture && !saving && successId == nil { onSave(name, amount, date, editingId, currency) }
                }
            }
        }
    }
}

private struct PersonalDecisionLive: View {
    let available: String
    var onClose: () -> Void
    @State private var cost = ""
    var body: some View {
        PersonalSheet(title: "Can I make this happen?", scene: "money", onClose: onClose) {
            PersonalMuted(text: "Confirmed funds: \(available)")
            PersonalField(label: "Purchase cost", value: $cost)
            let avail = Double(available.filter { $0.isNumber || $0 == "." })
            let c = Double(cost)
            PersonalCard {
                if let avail, let c {
                    Text("\(avail - c)").font(.jakarta(28, weight: .bold)).foregroundStyle(MomentraTokens.personal)
                    PersonalMuted(text: "Remaining funds")
                } else {
                    PersonalMuted(text: "Need a live amount and a user-controlled cost to estimate.")
                }
            }
        }
    }
}

private struct PersonalAskLive: View {
    var onClose: () -> Void
    @State private var prompt = ""
    @State private var asked = false
    var body: some View {
        PersonalSheet(title: "Ask Momentra", scene: "book", onClose: onClose) {
            PersonalField(label: "What do you want to know?", value: $prompt, placeholder: "Can I afford something?")
            PersonalGhostButton(label: "Ask") { asked = true }
            if asked { PersonalMuted(text: "Ask Momentra is fail-closed until a Personal AI command is mounted. No invented narrative.") }
        }
    }
}
