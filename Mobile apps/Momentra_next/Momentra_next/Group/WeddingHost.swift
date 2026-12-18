import SwiftUI

private enum WeddingOverlay: Equatable {
    case none, setup, invite, people, story
    case qa(String)
    case tool(String)
}

struct WeddingHost: View {
    let destination: ShellDestination
    var hideBalances: Bool = false
    let bundle: GroupWeddingBundle
    var hosted: [(String, String)] = []
    var selectedId: String? = nil
    var onSelect: (String) -> Void = { _ in }
    @ObservedObject var repo: GroupRepository
    var onRefresh: () async -> Void
    var openAddFromHeader: Bool = false
    var onHeaderAddConsumed: () -> Void = {}
    var openInviteFromHeader: Bool = false
    var onHeaderInviteConsumed: () -> Void = {}
    var onChooseAnother: () -> Void = {}

    @State private var overlay: WeddingOverlay = .none
    @State private var family = -1
    @State private var album = "All"
    @State private var setup = WeddingSetupDraft()
    @State private var qa = WeddingQaDraft()
    @State private var inviteCode = ""
    @State private var invitePreview: String? = nil
    @State private var minted: String? = nil
    @State private var saving = false
    @State private var writeError: String? = nil
    @State private var successId: String? = nil
    @State private var idem = UUID().uuidString
    @State private var wizardReturn = false
    @State private var query = ""
    @State private var storyIndex = 0

    private var wedding: GroupMomentCard? { bundle.base.selected }
    private var draftWedding: Bool { wedding?.status.uppercased() == "DRAFT" }

    var body: some View {
        destinationPages
            .fullScreenCover(isPresented: sheetPresented) {
                ZStack {
                    MomentraTokens.overlay.ignoresSafeArea()
                    overlaySheet
                }
            }
            .onChange(of: destination) { _, _ in if overlay != .setup { overlay = .none } }
            .onChange(of: openAddFromHeader) { _, open in
                if open {
                    overlay = .setup
                    setup = wedding?.id != nil ? WeddingLive.liveSetup(bundle) : WeddingSetupDraft()
                    onHeaderAddConsumed()
                }
            }
            .onChange(of: openInviteFromHeader) { _, open in
                if open { overlay = .invite; onHeaderInviteConsumed() }
            }
            .onAppear {
                if openAddFromHeader {
                    overlay = .setup
                    setup = wedding?.id != nil ? WeddingLive.liveSetup(bundle) : WeddingSetupDraft()
                    onHeaderAddConsumed()
                }
            }
    }

    private var sheetPresented: Binding<Bool> {
        Binding(get: { overlay != .none }, set: { if !$0 { closeOverlay() } })
    }

    @ViewBuilder private var destinationPages: some View {
        if draftWedding && overlay != .setup {
            WeddingDraftPage(title: wedding?.title ?? "", onContinue: { overlay = .setup; setup = WeddingLive.liveSetup(bundle) }, onExit: { overlay = .none })
        } else {
            switch destination {
            case .pulse:
                WeddingPulsePage(bundle: bundle, hideBalances: hideBalances, onGear: { overlay = .tool("settings") }, onTool: { overlay = .tool($0) }, onInvite: { overlay = .invite }, hosted: hosted, selectedId: selectedId, onSelect: onSelect)
            case .moments:
                WeddingMomentsPage(bundle: bundle, onGear: { overlay = .tool("settings") }, onTool: { overlay = .tool($0) }, onSetup: { overlay = .setup; setup = WeddingLive.liveSetup(bundle) })
            case .add:
                WeddingAddPage(bundle: bundle, selectedFamily: family, onFamily: { family = $0 }, onAction: { kind in
                    if kind == "invite" { overlay = .invite }
                    else if kind == "members" { overlay = .people }
                    else if kind == "day" || kind == "settings" { overlay = .tool(kind) }
                    else {
                        qa = WeddingQaDraft(kind: kind, currency: bundle.base.budgets.first?.currency.isEmpty == false ? (bundle.base.budgets.first?.currency ?? "INR") : "INR")
                        overlay = .qa(kind)
                    }
                }, justSaved: successId.map { GroupNamedRow(id: $0, title: bundle.base.activity.first?.title ?? "Saved record", subtitle: "JUST SAVED") })
            case .life:
                WeddingLifePage(bundle: bundle, hideBalances: hideBalances, onGear: { overlay = .tool("settings") }, onTool: { overlay = .tool($0) })
            case .memory:
                WeddingMemoryPage(bundle: bundle, album: album, onAlbum: { album = $0 }, onGear: { overlay = .tool("settings") }, onStory: { overlay = .story; storyIndex = 0 }, onCapture: { qa = WeddingQaDraft(kind: "memories"); overlay = .qa("memories") }, onTool: { overlay = .tool($0) })
            }
        }
    }

    @ViewBuilder private var overlaySheet: some View {
        switch overlay {
        case .setup:
            WeddingSetupSheet(draft: $setup, bundle: bundle, saving: saving, error: writeError, onNext: { Task { await nextSetup() } }, onBack: { if setup.step > 0 { setup.step -= 1 } else { overlay = .none } }, onSkip: { setup.step = min(setup.step + 1, 4) }, onExit: { overlay = .none }, onDiscard: { Task { await discardDraft() } }, onActivate: { Task { await activateWedding() } }, onInvite: { wizardReturn = true; overlay = .invite }, onTool: { kind in
                wizardReturn = true
                if WeddingScreenCatalog.kindTitles[kind] != nil { qa = WeddingQaDraft(kind: kind); overlay = .qa(kind) }
                else { overlay = .tool(kind) }
            })
        case .invite:
            GroupInviteSheet(code: $inviteCode, preview: invitePreview, error: writeError, minted: minted, saving: saving, onPreview: { Task { await previewInvite() } }, onRedeem: { Task { await redeemInvite() } }, onMint: { Task { await mintInvite() } }, onClose: { closeOverlay() }, tripName: wedding?.title ?? "Wedding", people: bundle.base.participants, returnToSetup: wizardReturn ? { closeOverlay() } : nil, onPeople: { overlay = .people })
        case .people:
            GroupPeopleSheet(people: bundle.base.participants, saving: saving, error: writeError, onClose: { closeOverlay() }, onRole: { id, role, duties in Task { await patchRole(id, role, duties) } }, onRemove: { id in Task { await removePerson(id) } }, onInvite: { overlay = .invite })
        case .story:
            GroupStorySheet(bundle: bundle.base, index: $storyIndex, onClose: { overlay = .none })
        case .qa(let kind):
            let kinds = WeddingScreenCatalog.qaFamilies.indices.contains(family) ? WeddingScreenCatalog.qaFamilies[family].2 : [kind]
            WeddingQaSheet(draft: $qa, familyKinds: kinds, saving: saving, error: writeError, successId: successId, onKind: { qa.kind = $0; overlay = .qa($0) }, onSubmit: { Task { await submitQa() } }, onClose: { closeOverlay() }, returnToSetup: wizardReturn ? { closeOverlay() } : nil)
        case .tool(let kind):
            WeddingToolSheet(kind: kind, bundle: bundle, query: $query, onClose: { closeOverlay() }, onQa: { next in
                if next == "invite" { overlay = .invite }
                else if next == "members" { overlay = .people }
                else { qa = WeddingQaDraft(kind: next); overlay = .qa(next) }
            }, onChooseAnother: { overlay = .none; onChooseAnother() }, returnToSetup: wizardReturn ? { closeOverlay() } : nil)
        case .none:
            EmptyView()
        }
    }

    private func closeOverlay() {
        overlay = wizardReturn ? .setup : .none
        wizardReturn = false
    }

    private func iso(_ date: String) -> String { date.contains("T") ? date : "\(date)T00:00:00+05:30" }

    private func patchRole(_ participantId: String, _ role: String, _ duties: [String]) async {
        guard let momentId = wedding?.id else { return }
        saving = true
        await finish(await repo.patchParticipantRole(momentId: momentId, participantId: participantId, roleCode: role, duties: duties, idem: idem))
    }

    private func removePerson(_ participantId: String) async {
        guard let momentId = wedding?.id else { return }
        saving = true
        await finish(await repo.removeParticipant(momentId: momentId, participantId: participantId, idem: idem))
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

    private func nextSetup() async {
        guard setup.datesOk else { writeError = "Enter names and valid wedding dates"; return }
        writeError = nil
        if setup.momentId == nil {
            saving = true
            let result = await repo.createDraftWedding(title: setup.name.trimmingCharacters(in: .whitespaces), startAt: iso(setup.start), endAt: iso(setup.end), timezone: setup.zone, couple: setup.couple.trimmingCharacters(in: .whitespaces), tradition: setup.tradition, creator: setup.creator, model: setup.model, ownerName: setup.ownerName, currency: setup.currency, budgetAmount: setup.budget.isEmpty ? "0" : setup.budget, idem: idem)
            saving = false
            switch result {
            case .confirmed(let id, _):
                setup.momentId = id
                setup.step = min(setup.step + 1, 4)
                idem = repo.newIdempotencyKey()
                onSelect(id)
                await onRefresh()
            case .failed(let message):
                writeError = message
            }
        } else {
            setup.step = min(setup.step + 1, 4)
        }
    }

    private func discardDraft() async {
        guard let id = setup.momentId else { overlay = .none; return }
        saving = true
        await finish(await repo.discard(id, idem: idem))
        overlay = .none
    }

    private func activateWedding() async {
        guard let id = setup.momentId ?? wedding?.id else { writeError = "Save the draft before activating."; return }
        saving = true
        await finish(await repo.activate(id, idem: idem))
        overlay = .none
    }

    private func previewInvite() async {
        if inviteCode.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { writeError = "Enter a /j/ invite code"; return }
        do {
            let data = try await repo.previewInvite(inviteCode)
            invitePreview = (data["title"] as? String) ?? (data["momentTitle"] as? String) ?? "Invite preview ready"
            writeError = nil
        } catch {
            writeError = error.localizedDescription
        }
    }

    private func redeemInvite() async {
        if inviteCode.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { writeError = "Enter a /j/ invite code"; return }
        saving = true
        await finish(await repo.redeemInvite(inviteCode, idem: idem))
    }

    private func mintInvite() async {
        saving = true
        let result = await repo.mintInvite(title: wedding?.title ?? "Wedding invite", momentId: wedding?.id, idem: idem, momentTypeCode: "WEDDING")
        saving = false
        switch result {
        case .confirmed(let id, let raw):
            minted = (raw["inviteCode"] as? String) ?? id
            idem = repo.newIdempotencyKey()
        case .failed(let message):
            writeError = message
        }
    }

    private func submitQa() async {
        guard let momentId = wedding?.id ?? setup.momentId else { writeError = "Save the wedding draft first."; return }
        saving = true
        writeError = nil
        let title = qa.title.isEmpty ? (WeddingScreenCatalog.kindTitles[qa.kind] ?? qa.kind) : qa.title
        let payer = bundle.base.participants.first?.id ?? ""
        let result: GroupWriteResult
        switch qa.kind {
        case "expenses":
            result = payer.isEmpty ? .failed("Add a team member before saving an expense.") : await repo.saveExpense(momentId: momentId, amount: qa.amount.isEmpty ? "0" : qa.amount, currency: qa.currency, description: title, paidBy: payer, splitIds: [payer], idem: idem)
        case "contributions":
            result = await repo.saveContribution(momentId: momentId, amount: qa.amount.isEmpty ? "0" : qa.amount, currency: qa.currency, label: title, participantId: payer.isEmpty ? nil : payer, idem: idem)
        case "budgets":
            result = await repo.patchBudget(momentId: momentId, amount: qa.amount.isEmpty ? "0" : qa.amount, currency: qa.currency, idem: idem)
        case "tasks":
            result = await repo.saveTask(momentId: momentId, title: title, dueAt: qa.date.isEmpty ? nil : iso(qa.date), idem: idem)
        case "polls":
            result = await repo.savePoll(momentId: momentId, question: title, options: ["Yes", "No"], idem: idem)
        case "memories":
            result = await repo.saveMemory(momentId: momentId, title: title, memoryType: "PHOTO", idem: idem)
        case "vendors":
            result = await repo.saveVendor(momentId: momentId, vendorName: title, vendorType: qa.notes.isEmpty ? nil : qa.notes, statusLabel: qa.status.isEmpty ? "Prospect" : qa.status, quotedPrice: qa.amount.isEmpty ? nil : qa.amount, notes: qa.notes.isEmpty ? nil : qa.notes, idem: idem)
        case "members":
            result = await repo.addTraveller(momentId: momentId, displayName: title, roleCode: "MEMBER", idem: idem)
        default:
            result = await repo.saveWeddingRecord(momentId: momentId, kind: qa.kind, title: title, status: qa.status.isEmpty ? (qa.extra.isEmpty ? "OPEN" : qa.extra) : qa.status, payload: [
                "notes": qa.notes, "date": qa.date, "amount": qa.amount, "currency": qa.currency,
                "venue": qa.kind == "ceremonies" ? qa.extra : "",
                "rsvp": qa.kind == "guests" ? (qa.extra.isEmpty ? "Pending" : qa.extra) : "",
            ], idem: idem)
        }
        await finish(result)
    }
}
