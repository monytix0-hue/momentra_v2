import SwiftUI

private enum GroupVerticalOverlay: Equatable {
    case none, invite, people, story
    case qa(String)
    case tool(String)
}

struct GroupVerticalHost: View {
    let destination: ShellDestination
    var hideBalances: Bool = false
    let bundle: GroupFamilyBundle
    var collection: [GroupMomentCard] = []
    var onSelect: (String) -> Void = { _ in }
    @ObservedObject var repo: GroupRepository
    var onRefresh: () async -> Void
    var openInviteFromHeader: Bool = false
    var onHeaderInviteConsumed: () -> Void = {}
    var onChooseAnother: () -> Void = {}

    @State private var overlay: GroupVerticalOverlay = .none
    @State private var family = -1
    @State private var moneyMode = "Breakdown"
    @State private var lifePeriod = "Overview"
    @State private var memoryFilter = "All"
    @State private var qaTitle = ""
    @State private var qaAmount = ""
    @State private var qaNotes = ""
    @State private var inviteCode = ""
    @State private var invitePreview: String? = nil
    @State private var minted: String? = nil
    @State private var saving = false
    @State private var writeError: String? = nil
    @State private var successId: String? = nil
    @State private var idem = UUID().uuidString
    @State private var storyIndex = 0

    private var moment: GroupMomentCard? { bundle.base.selected }
    private var adapter: GroupVerticalAdapter { moment.map(GroupVerticalCatalog.adapter) ?? GroupVerticalCatalog.community() }

    var body: some View {
        destinationPages
            .fullScreenCover(isPresented: Binding(get: { overlay != .none }, set: { if !$0 { overlay = .none } })) {
                ZStack {
                    MomentraTokens.overlay.ignoresSafeArea()
                    overlaySheet
                }
            }
            .onChange(of: openInviteFromHeader) { _, open in
                if open {
                    overlay = .invite
                    onHeaderInviteConsumed()
                }
            }
            .onAppear {
                if lifePeriod == "Overview", let first = adapter.lifeChips.first { lifePeriod = first }
            }
    }

    @ViewBuilder private var destinationPages: some View {
        switch destination {
        case .pulse:
            GroupVerticalPulsePage(adapter: adapter, bundle: bundle, hideBalances: hideBalances, moneyMode: $moneyMode, collection: collection, onSelect: onSelect, onGear: onChooseAnother, onPeople: { overlay = .people }, onInvite: { overlay = .invite }, onTool: { overlay = .tool($0) })
        case .moments:
            GroupVerticalMomentsPage(adapter: adapter, bundle: bundle, onGear: onChooseAnother, onTool: { overlay = .tool($0) }, onPeople: { overlay = .people })
        case .add:
            GroupVerticalAddPage(adapter: adapter, selectedFamily: $family, onAction: { action in
                qaTitle = ""; qaAmount = ""; qaNotes = ""; successId = nil; overlay = .qa(action)
            }, recent: bundle.base.expenses + bundle.base.memories, momentName: moment?.title ?? adapter.heading)
        case .life:
            GroupVerticalLifePage(adapter: adapter, bundle: bundle, period: $lifePeriod, hideBalances: hideBalances, onGear: onChooseAnother, onTool: { overlay = .tool($0) })
        case .memory:
            GroupVerticalMemoryPage(adapter: adapter, bundle: bundle, filter: $memoryFilter, onGear: onChooseAnother, onStory: { overlay = .story; storyIndex = 0 }, onCapture: { overlay = .qa("Memory") })
        }
    }

    @ViewBuilder private var overlaySheet: some View {
        switch overlay {
        case .invite:
            GroupInviteSheet(code: $inviteCode, preview: invitePreview, error: writeError, minted: minted, saving: saving, onPreview: { Task { await previewInvite() } }, onRedeem: { Task { await redeemInvite() } }, onMint: { Task { await mintInvite() } }, onClose: { overlay = .none }, tripName: moment?.title ?? adapter.heading, people: bundle.base.participants, onPeople: { overlay = .people })
        case .people:
            GroupPeopleSheet(people: bundle.base.participants, saving: saving, error: writeError, onClose: { overlay = .none }, onRole: { id, role, duties in Task { await patchRole(id, role, duties) } }, onRemove: { id in Task { await removePerson(id) } }, onInvite: { overlay = .invite })
        case .story:
            GroupStorySheet(bundle: bundle.base, index: $storyIndex, onClose: { overlay = .none })
        case .qa(let action):
            GroupVerticalQaSheet(action: action, title: $qaTitle, amount: $qaAmount, notes: $qaNotes, saving: saving, error: writeError, successId: successId, onSubmit: { Task { await submit(action) } }, onClose: { overlay = .none })
        case .tool(let kind):
            GroupVerticalToolSheet(kind: kind, adapter: adapter, bundle: bundle, onClose: { overlay = .none }, onAdd: { overlay = .qa($0) })
        case .none:
            EmptyView()
        }
    }

    private func previewInvite() async {
        guard !inviteCode.isEmpty else { writeError = "Enter a /j/ invite code"; return }
        do {
            let data = try await repo.previewInvite(inviteCode)
            invitePreview = (data["title"] as? String) ?? (data["momentTitle"] as? String) ?? "Invite preview ready"
            writeError = nil
        } catch {
            writeError = error.localizedDescription
        }
    }

    private func redeemInvite() async {
        guard !inviteCode.isEmpty else { writeError = "Enter a /j/ invite code"; return }
        saving = true
        await finish(await repo.redeemInvite(inviteCode, idem: idem))
    }

    private func mintInvite() async {
        saving = true
        let result = await repo.mintInvite(title: moment?.title ?? adapter.heading, momentId: moment?.id, idem: idem, momentTypeCode: moment?.typeCode ?? "COMMUNITY_COORDINATION")
        saving = false
        switch result {
        case .confirmed(let id, let raw):
            minted = (raw["inviteCode"] as? String) ?? id
            idem = repo.newIdempotencyKey()
        case .failed(let message):
            writeError = message
        }
    }

    private func patchRole(_ participantId: String, _ role: String, _ duties: [String]) async {
        guard let momentId = moment?.id else { return }
        saving = true
        await finish(await repo.patchParticipantRole(momentId: momentId, participantId: participantId, roleCode: role, duties: duties, idem: idem))
    }

    private func removePerson(_ participantId: String) async {
        guard let momentId = moment?.id else { return }
        saving = true
        await finish(await repo.removeParticipant(momentId: momentId, participantId: participantId, idem: idem))
    }

    private func submit(_ action: String) async {
        guard let momentId = moment?.id else { writeError = "Save the moment draft first."; return }
        saving = true
        let title = qaTitle.isEmpty ? action : qaTitle
        let payer = bundle.base.participants.first?.id ?? ""
        let currency = bundle.base.budgets.first?.currency.isEmpty == false ? bundle.base.budgets.first!.currency : "INR"
        let result: GroupWriteResult
        switch action {
        case "Expense":
            result = payer.isEmpty ? .failed("Add a member before saving an expense.") : await repo.saveExpense(momentId: momentId, amount: qaAmount.isEmpty ? "0" : qaAmount, currency: currency, description: title, paidBy: payer, splitIds: [payer], idem: idem)
        case "Contribute":
            result = await repo.saveContribution(momentId: momentId, amount: qaAmount.isEmpty ? "0" : qaAmount, currency: currency, label: title, participantId: payer.isEmpty ? nil : payer, idem: idem)
        case "Settle up":
            let payee = bundle.base.participants.dropFirst().first?.id ?? payer
            result = await repo.saveSettlement(momentId: momentId, payer: payer, payee: payee, amount: qaAmount.isEmpty ? "0" : qaAmount, currency: currency, idem: idem)
        case "Budget":
            result = await repo.patchBudget(momentId: momentId, amount: qaAmount.isEmpty ? "0" : qaAmount, currency: currency, idem: idem)
        case "Task", "Chore":
            result = await repo.saveTask(momentId: momentId, title: title, dueAt: nil, idem: idem)
        case "Update":
            result = await repo.saveUpdate(momentId: momentId, message: qaNotes.isEmpty ? title : qaNotes, idem: idem)
        case "Memory":
            result = await repo.saveMemory(momentId: momentId, title: title, memoryType: "PHOTO", idem: idem)
        case "Attendance":
            result = await repo.saveAttendance(momentId: momentId, participantId: payer, status: "PRESENT", idem: idem)
        case "Rule":
            result = await repo.saveLivingRule(momentId: momentId, title: title, ruleText: qaNotes.isEmpty ? title : qaNotes, idem: idem)
        case "Ownership":
            result = await repo.saveGroupRecord(momentId: momentId, kind: "options", title: title, status: "OWNER_ONLY", payload: ["notes": qaNotes, "amount": qaAmount], idem: idem)
        default:
            let kind = GroupVerticalCatalog.recordKind(action)
            if kind.isEmpty {
                result = await repo.saveUpdate(momentId: momentId, message: title, idem: idem)
            } else {
                result = await repo.saveGroupRecord(momentId: momentId, kind: kind, title: title, status: kind == "claims" ? "PENDING" : "OPEN", payload: ["notes": qaNotes, "amount": qaAmount, "currency": currency], idem: idem)
            }
        }
        await finish(result)
    }

    private func finish(_ result: GroupWriteResult) async {
        saving = false
        switch result {
        case .confirmed(let id, _):
            successId = id
            idem = repo.newIdempotencyKey()
            await onRefresh()
        case .failed(let message):
            writeError = message
        }
    }
}

struct CommunityHost: View {
    let destination: ShellDestination
    var hideBalances: Bool = false
    let bundle: GroupFamilyBundle
    var collection: [GroupMomentCard] = []
    var onSelect: (String) -> Void = { _ in }
    @ObservedObject var repo: GroupRepository
    var onRefresh: () async -> Void
    var openInviteFromHeader: Bool = false
    var onHeaderInviteConsumed: () -> Void = {}
    var onChooseAnother: () -> Void = {}
    var body: some View {
        GroupVerticalHost(destination: destination, hideBalances: hideBalances, bundle: bundle, collection: collection, onSelect: onSelect, repo: repo, onRefresh: onRefresh, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: onChooseAnother)
    }
}

struct LivingHost: View {
    let destination: ShellDestination
    var hideBalances: Bool = false
    let bundle: GroupFamilyBundle
    var collection: [GroupMomentCard] = []
    var onSelect: (String) -> Void = { _ in }
    @ObservedObject var repo: GroupRepository
    var onRefresh: () async -> Void
    var openInviteFromHeader: Bool = false
    var onHeaderInviteConsumed: () -> Void = {}
    var onChooseAnother: () -> Void = {}
    var body: some View {
        GroupVerticalHost(destination: destination, hideBalances: hideBalances, bundle: bundle, collection: collection, onSelect: onSelect, repo: repo, onRefresh: onRefresh, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: onChooseAnother)
    }
}

struct PursuitHost: View {
    let destination: ShellDestination
    var hideBalances: Bool = false
    let bundle: GroupFamilyBundle
    var collection: [GroupMomentCard] = []
    var onSelect: (String) -> Void = { _ in }
    @ObservedObject var repo: GroupRepository
    var onRefresh: () async -> Void
    var openInviteFromHeader: Bool = false
    var onHeaderInviteConsumed: () -> Void = {}
    var onChooseAnother: () -> Void = {}
    var body: some View {
        GroupVerticalHost(destination: destination, hideBalances: hideBalances, bundle: bundle, collection: collection, onSelect: onSelect, repo: repo, onRefresh: onRefresh, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: onChooseAnother)
    }
}

struct ExperienceHost: View {
    let destination: ShellDestination
    var hideBalances: Bool = false
    let bundle: GroupFamilyBundle
    var collection: [GroupMomentCard] = []
    var onSelect: (String) -> Void = { _ in }
    @ObservedObject var repo: GroupRepository
    var onRefresh: () async -> Void
    var openInviteFromHeader: Bool = false
    var onHeaderInviteConsumed: () -> Void = {}
    var onChooseAnother: () -> Void = {}
    var body: some View {
        GroupVerticalHost(destination: destination, hideBalances: hideBalances, bundle: bundle, collection: collection, onSelect: onSelect, repo: repo, onRefresh: onRefresh, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: onChooseAnother)
    }
}
