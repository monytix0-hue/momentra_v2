import SwiftUI

private enum GroupOverlay: Equatable {
    case none, setup, invite, settings, story, people
    case qa(String)
    case tool(String)
    case family(String)
}

struct GroupHost: View {
    let destination: ShellDestination
    var hideBalances: Bool = false
    var openAddFromHeader: Bool = false
    var onHeaderAddConsumed: () -> Void = {}
    var openInviteFromHeader: Bool = false
    var onHeaderInviteConsumed: () -> Void = {}
    @ObservedObject var repo: GroupRepository

    @State private var overlay: GroupOverlay = .none
    @State private var family = -1
    @State private var momentFilter = "All"
    @State private var lifePeriod = "Overview"
    @State private var memoryFilter = "All"
    @State private var moneyMode = "Breakdown"
    @State private var momentQuery = ""
    @State private var wizardReturn = false
    @State private var storyIndex = 0
    @State private var qa = GroupQaDraft(type: "Expense")
    @State private var nested: String? = nil
    @State private var nestedQuery = ""
    @State private var setup = GroupSetupDraft()
    @State private var inviteCode = ""
    @State private var invitePreview: String? = nil
    @State private var minted: String? = nil
    @State private var saving = false
    @State private var writeError: String? = nil
    @State private var successId: String? = nil
    @State private var idem = UUID().uuidString
    @State private var selectedId: String? = nil
    @State private var createChooser = false
    @State private var createFamily: String? = nil
    @State private var selectorOpen = false
    @State private var familySetup: GroupFamilySetupDraft? = nil
    @State private var savedDrafts: [GroupFamilySetupDraft] = []
    @State private var weddingCreate = false

    private var hosted: [GroupMomentCard] { repo.home.moments.filter { $0.isTrip || $0.isWedding } }
    private var trip: GroupMomentCard? { repo.home.moments.first(where: { $0.id == selectedId }) ?? repo.home.moments.first }
    private var draftTrip: Bool { trip?.isTrip == true && trip?.status.uppercased() == "DRAFT" }

    private func liveQa(_ type: String) -> GroupQaDraft {
        var draft = GroupQaDraft(type: type)
        let budget = repo.bundle.budgets.first
        draft.currency = (budget?.currency.isEmpty == false ? budget?.currency : nil) ?? "INR"
        if type == "Budget" { draft.amount = GroupLive.grouped(budget?.amount ?? "0") }
        draft.date = GroupLive.todayKey()
        draft.destination = GroupLive.liveDestinations(repo.bundle).first ?? ""
        if let first = repo.bundle.participants.first {
            draft.personId = first.id
            draft.personLabel = first.title
        }
        if repo.bundle.participants.count > 1 {
            draft.toId = repo.bundle.participants[1].id
            draft.toLabel = repo.bundle.participants[1].title
        }
        draft.bookingType = type == "Transport" ? "Flight" : "Hotel"
        switch type {
        case "Save place": draft.status = "Saved"; draft.itemType = "Beach"
        case "Booking": draft.status = "Confirmed"
        case "Attendance": draft.status = "Present"
        case "Task": draft.status = "Open"
        case "Document": draft.itemType = "Ticket"
        case "Meeting point": draft.itemType = "Meeting point"
        default: break
        }
        return draft
    }

    var body: some View {
        VStack(spacing: 6) {
            GroupMomentSelectorRow(selected: trip, onOpen: { selectorOpen = true })
                .padding(.horizontal, 4)
            destinationPages
        }
            .fullScreenCover(isPresented: sheetPresented) {
                ZStack {
                    MomentraTokens.overlay.ignoresSafeArea()
                    overlaySheet
                }
            }
            .task { await refresh() }
            .onChange(of: destination) { _, _ in if overlay != .setup { overlay = .none }; nested = nil }
            .onChange(of: openAddFromHeader) { _, open in
                if open {
                    if weddingCreate && trip?.isWedding != true { return }
                    openCreate()
                    onHeaderAddConsumed()
                }
            }
            .onChange(of: openInviteFromHeader) { _, open in
                if open {
                    if trip?.isWedding == true { return }
                    if trip?.isTrip != true { return }
                    overlay = .invite
                    onHeaderInviteConsumed()
                }
            }
    }

    private var sheetPresented: Binding<Bool> {
        Binding(
            get: {
                if createChooser || selectorOpen || familySetup != nil { return true }
                switch overlay {
                case .none: return false
                case .family: return repo.home.moments.first(where: { $0.id == selectedId })?.isTrip == true || repo.home.moments.first(where: { $0.id == selectedId })?.isWedding == true
                default: return true
                }
            },
            set: { if !$0 { closeOverlay(); createChooser = false; selectorOpen = false; familySetup = nil } }
        )
    }

    @ViewBuilder private var destinationPages: some View {
        if case .family = overlay, let moment = trip, !moment.isTrip, !moment.isWedding {
            familyHost(moment)
        } else if weddingCreate && trip?.isWedding != true {
            WeddingHost(destination: destination, hideBalances: hideBalances, bundle: repo.wedding, hosted: hosted.map { ($0.id, "\($0.title) · \($0.typeCode)") }, selectedId: selectedId, onSelect: { selectedId = $0; weddingCreate = false; Task { await refresh() } }, repo: repo, onRefresh: { weddingCreate = false; await refresh() }, openAddFromHeader: true, onChooseAnother: { selectorOpen = true })
        } else if repo.loading && repo.home.moments.isEmpty {
            GroupPage { GroupMuted(text: "Loading Group…") }
        } else if repo.home.moments.isEmpty || trip == nil {
            GroupEmptyPage(destination: destination, hasMoments: !repo.home.moments.isEmpty, onCreate: { openCreate() }, onJoin: { overlay = .invite }, onOpenSelector: { selectorOpen = true }, onFamily: { openCreate($0) })
        } else if trip?.isWedding == true {
            WeddingHost(destination: destination, hideBalances: hideBalances, bundle: repo.wedding, hosted: hosted.map { ($0.id, "\($0.title) · \($0.typeCode)") }, selectedId: selectedId ?? trip?.id, onSelect: { selectedId = $0; Task { await refresh() } }, repo: repo, onRefresh: { await refresh() }, openAddFromHeader: false, onHeaderAddConsumed: {}, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: { selectorOpen = true })
        } else if trip?.isTrip != true, let moment = trip {
            familyHost(moment)
        } else if draftTrip {
            GroupDraftPage(title: trip?.title ?? "", onContinue: {
                overlay = .setup
                setup = GroupLive.liveSetup(repo.bundle)
            }, onExit: { overlay = .none })
        } else {
            switch destination {
            case .pulse:
                GroupPulsePage(bundle: repo.bundle, hideBalances: hideBalances, onGear: { overlay = .settings }, onQa: { qa = liveQa($0); overlay = .qa($0) }, onTool: { overlay = .tool($0) }, onInvite: { overlay = .invite }, draftBanner: repo.home.moments.first(where: { $0.isTrip && $0.status.uppercased() == "DRAFT" && $0.id != trip?.id })?.title, onResumeDraft: {
                    if let draft = repo.home.moments.first(where: { $0.isTrip && $0.status.uppercased() == "DRAFT" }) {
                        overlay = .setup
                        setup = draft.id == repo.bundle.selected?.id ? GroupLive.liveSetup(repo.bundle) : GroupSetupDraft()
                        setup.name = draft.title
                        setup.momentId = draft.id
                    }
                }, moneyMode: $moneyMode, hosted: hosted.map { ($0.id, "\($0.title) · \($0.typeCode)") }, selectedId: selectedId ?? trip?.id, onSelect: { selectedId = $0; Task { await refresh() } })
            case .moments:
                GroupMomentsPage(bundle: repo.bundle, filter: $momentFilter, onGear: { overlay = .settings }, onModule: { overlay = .tool($0) }, onOpenAdd: { qa = liveQa("Expense"); overlay = .qa("Expense") }, onSetup: { overlay = .setup; setup = GroupLive.liveSetup(repo.bundle) }, query: $momentQuery)
            case .add:
                GroupAddPage(selectedFamily: $family, onAction: { action in
                    if action == "Traveller" { overlay = .invite } else { qa = liveQa(action); overlay = .qa(action) }
                }, recent: repo.bundle.expenses + repo.bundle.memories + repo.bundle.bookings, tripName: trip?.title ?? "Trip", justSaved: successId.map { GroupNamedRow(id: $0, title: repo.bundle.activity.first?.title ?? "Saved record", subtitle: "JUST SAVED") })
            case .life:
                GroupLifePage(bundle: repo.bundle, period: $lifePeriod, onGear: { overlay = .settings }, onTool: { overlay = .tool($0) }, hideBalances: hideBalances)
            case .memory:
                GroupMemoryPage(bundle: repo.bundle, filter: $memoryFilter, onGear: { overlay = .settings }, onStory: { overlay = .story; storyIndex = 0 }, onCapture: { qa = liveQa("Memory"); overlay = .qa("Memory") }, hideBalances: hideBalances, onTool: { overlay = .tool($0) })
            }
        }
    }

    @ViewBuilder private var overlaySheet: some View {
        if selectorOpen {
            GroupMomentSelectorSheet(moments: repo.home.moments, selectedId: selectedId, drafts: savedDrafts, onSelect: { moment in
                selectedId = moment.id
                selectorOpen = false
                Task { await refresh() }
            }, onNew: { openCreate() }, onResume: { draft in
                selectorOpen = false
                familySetup = draft
            }, onClose: { selectorOpen = false })
        } else if createChooser {
            GroupCreateChooser(family: createFamily, drafts: savedDrafts, onFamily: { createFamily = $0 }, onType: { type in
                startType(type, family: createFamily ?? "Experience")
            }, onResume: { draft in
                createChooser = false
                familySetup = draft
            }, onBack: { createFamily = nil }, onClose: { createChooser = false; createFamily = nil })
        } else if familySetup != nil {
            GroupFamilySetupSheet(draft: Binding(get: { familySetup ?? GroupFamilySetupDraft() }, set: { familySetup = $0 }), saving: saving, error: writeError, onNext: { Task { await nextFamilySetup(activate: false) } }, onBack: {
                if (familySetup?.step ?? 0) > 0 { familySetup?.step -= 1 } else { rememberDraft(); familySetup = nil }
            }, onExit: { rememberDraft(); familySetup = nil }, onActivate: { Task { await nextFamilySetup(activate: true) } })
        } else {
        switch overlay {
        case .setup:
            GroupSetupSheet(draft: $setup, people: repo.bundle.participants, saving: saving, error: writeError, onNext: { Task { await nextSetup() } }, onBack: {
                if setup.step > 0 { setup.step -= 1 } else { overlay = .none }
            }, onSkip: { setup.step = min(setup.step + 1, 4) }, onExit: { overlay = .none }, onDiscard: { Task { await discardDraft() } }, onActivate: { Task { await activateTrip() } }, onInvite: { wizardReturn = true; overlay = .invite }, onBudget: { qa = liveQa("Budget"); wizardReturn = true; overlay = .qa("Budget") }, onTool: { kind in
                wizardReturn = true
                switch kind {
                case "Booking": qa = liveQa("Booking"); overlay = .qa("Booking")
                case "Itinerary": qa = liveQa("Itinerary"); overlay = .qa("Itinerary")
                case "Packing", "My packing": qa = liveQa("Packing"); overlay = .qa("Packing")
                default: overlay = .tool(kind)
                }
            }, bookings: repo.bundle.bookings.count, packing: repo.bundle.packing.count)
        case .invite:
            GroupInviteSheet(code: $inviteCode, preview: invitePreview, error: writeError, minted: minted, saving: saving, onPreview: { Task { await previewInvite() } }, onRedeem: { Task { await redeemInvite() } }, onMint: { Task { await mintInvite() } }, onClose: { closeOverlay() }, tripName: trip?.title ?? "Trip", people: repo.bundle.participants, returnToSetup: wizardReturn ? { closeOverlay() } : nil, onPeople: { overlay = .people })
        case .people:
            GroupPeopleSheet(people: repo.bundle.participants, saving: saving, error: writeError, onClose: { closeOverlay() }, onRole: { id, role, duties in Task { await patchRole(id, role, duties) } }, onRemove: { id in Task { await removePerson(id) } }, onInvite: { overlay = .invite })
        case .settings:
            GroupSettingsSheet(bundle: repo.bundle, onClose: { overlay = .none }, onOpen: { row in
                switch row {
                case "Invite / QR": overlay = .invite
                case "Category budget": qa = liveQa("Budget"); overlay = .qa("Budget")
                case "Manage travellers": overlay = .people
                case "Trip tools": overlay = .tool("Trip tools")
                default: overlay = .tool("Trip details")
                }
            }, onChooseAnother: { overlay = .none; selectorOpen = true })
        case .story:
            GroupStorySheet(bundle: repo.bundle, index: $storyIndex, onClose: { overlay = .none })
        case .qa:
            GroupQaSheet(draft: $qa, people: repo.bundle.participants, saving: saving, error: writeError, successId: successId, nested: $nested, nestedQuery: $nestedQuery, onSubmit: { Task { await submitQa() } }, onClose: { closeOverlay() }, returnToSetup: wizardReturn ? { closeOverlay() } : nil, destinations: GroupLive.liveDestinations(repo.bundle), tripDays: GroupLive.tripDayKeys(repo.bundle))
        case .tool(let kind):
            GroupToolSheet(kind: kind, bundle: repo.bundle, onClose: { closeOverlay() }, onQa: { qa = liveQa($0); overlay = .qa($0) }, returnToSetup: wizardReturn ? { closeOverlay() } : nil)
        default:
            EmptyView()
        }
        }
    }

    private func closeOverlay() {
        if wizardReturn {
            overlay = .setup
            wizardReturn = false
        } else {
            overlay = .none
        }
        nested = nil
    }

    private func refresh() async {
        await repo.loadHome()
        let moment = repo.home.moments.first(where: { $0.id == selectedId })
            ?? repo.home.moments.first(where: { $0.isTrip || $0.isWedding })
            ?? repo.home.moments.first
        selectedId = moment?.id
        if moment?.isWedding == true, let id = moment?.id {
            await repo.loadWedding(id)
        } else if moment?.isTrip == true, let id = moment?.id {
            await repo.loadTrip(id)
        } else if let id = moment?.id {
            await repo.loadFamily(id)
        } else {
            repo.bundle = repo.home
            repo.bundle.selected = moment
        }
    }

    @ViewBuilder private func familyHost(_ moment: GroupMomentCard) -> some View {
        let collection = repo.home.moments.filter {
            $0.typeCode.caseInsensitiveCompare(moment.typeCode) == .orderedSame
        }
        let host = GroupVerticalCatalog.adapter(moment).family
        switch host {
        case "community":
            CommunityHost(destination: destination, hideBalances: hideBalances, bundle: repo.family, collection: collection, onSelect: { selectedId = $0; Task { await refresh() } }, repo: repo, onRefresh: { await refresh() }, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: { selectorOpen = true; overlay = .none })
        case "living":
            LivingHost(destination: destination, hideBalances: hideBalances, bundle: repo.family, collection: collection, onSelect: { selectedId = $0; Task { await refresh() } }, repo: repo, onRefresh: { await refresh() }, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: { selectorOpen = true; overlay = .none })
        case "purchase", "goals":
            PursuitHost(destination: destination, hideBalances: hideBalances, bundle: repo.family, collection: collection, onSelect: { selectedId = $0; Task { await refresh() } }, repo: repo, onRefresh: { await refresh() }, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: { selectorOpen = true; overlay = .none })
        default:
            ExperienceHost(destination: destination, hideBalances: hideBalances, bundle: repo.family, collection: collection, onSelect: { selectedId = $0; Task { await refresh() } }, repo: repo, onRefresh: { await refresh() }, openInviteFromHeader: openInviteFromHeader, onHeaderInviteConsumed: onHeaderInviteConsumed, onChooseAnother: { selectorOpen = true; overlay = .none })
        }
    }

    private func patchRole(_ participantId: String, _ role: String, _ duties: [String]) async {
        guard let momentId = trip?.id else { return }
        saving = true
        await finish(await repo.patchParticipantRole(momentId: momentId, participantId: participantId, roleCode: role, duties: duties, idem: idem))
    }

    private func removePerson(_ participantId: String) async {
        guard let momentId = trip?.id else { return }
        saving = true
        await finish(await repo.removeParticipant(momentId: momentId, participantId: participantId, idem: idem))
    }

    private func openCreate(_ family: String? = nil) {
        createChooser = true
        createFamily = family
        selectorOpen = false
        overlay = .none
    }

    private func startType(_ type: GroupMasterCatalog.TypeCard, family: String) {
        createChooser = false
        createFamily = nil
        switch type.id {
        case "trip":
            overlay = .setup
            setup = GroupSetupDraft()
        case "wedding":
            weddingCreate = true
        default:
            var draft = GroupFamilySetupDraft()
            draft.family = family
            draft.typeId = type.id
            draft.typeCode = type.typeCode
            draft.subtype = type.title
            familySetup = draft
        }
    }

    private func rememberDraft() {
        guard var draft = familySetup else { return }
        if draft.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && (draft.momentId ?? "").isEmpty { return }
        savedDrafts.removeAll { $0.typeId == draft.typeId && $0.momentId == draft.momentId }
        savedDrafts.append(draft)
    }

    private func isoOrEmpty(_ date: String) -> String { date.isEmpty ? "" : iso(date) }

    private func nextFamilySetup(activate: Bool) async {
        guard var draft = familySetup else { return }
        guard draft.nameOk else { writeError = "Enter a name to continue."; return }
        writeError = nil
        if draft.momentId == nil {
            saving = true
            let result = await repo.createDraftMoment(title: draft.name.trimmingCharacters(in: .whitespaces), typeCode: draft.typeCode, startAt: isoOrEmpty(draft.start), endAt: isoOrEmpty(draft.end), destinationText: draft.location, people: draft.people, currency: draft.currency, budgetAmount: draft.budget.isEmpty ? "0" : draft.budget, preferences: [
                "subtype": draft.subtype,
                "objective": draft.objective,
                "mode": draft.mode,
                "schedule": draft.schedule,
                "features": draft.features.sorted().joined(separator: ","),
                "extra": draft.extra,
            ], idem: idem)
            saving = false
            switch result {
            case .confirmed(let id, _):
                draft.momentId = id
                selectedId = id
                idem = repo.newIdempotencyKey()
                await refresh()
            case .failed(let message):
                writeError = message
                return
            }
        }
        if activate {
            guard let id = draft.momentId else { writeError = "Save the draft before activating."; return }
            saving = true
            await finish(await repo.activate(id, idem: idem))
            familySetup = nil
            selectedId = id
            await refresh()
        } else {
            draft.step = min(draft.step + 1, max(draft.steps.count - 1, 0))
            familySetup = draft
        }
        if !activate { familySetup = draft }
    }

    private func finish(_ result: GroupWriteResult) async {
        saving = false
        switch result {
        case .confirmed(let id, _):
            successId = id
            idem = repo.newIdempotencyKey()
            await refresh()
        case .failed(let message):
            writeError = message
        }
    }

    private func nextSetup() async {
        guard setup.datesOk else { writeError = "Enter your trip name and valid start and return dates"; return }
        writeError = nil
        if setup.momentId == nil {
            saving = true
            let result = await repo.createDraftTrip(title: setup.name.trimmingCharacters(in: .whitespaces), startAt: iso(setup.start), endAt: iso(setup.end), timezone: setup.zone, destinationText: setup.destinations.joined(separator: " · "), places: setup.destinations, currency: setup.currency, budgetAmount: setup.budget.isEmpty ? "0" : setup.budget, idem: idem)
            saving = false
            switch result {
            case .confirmed(let id, _):
                setup.momentId = id
                setup.step = min(setup.step + 1, 4)
                selectedId = id
                idem = repo.newIdempotencyKey()
                await refresh()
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

    private func activateTrip() async {
        guard let id = setup.momentId ?? trip?.id else { writeError = "Save the draft before activating."; return }
        saving = true
        await finish(await repo.activate(id, idem: idem))
        overlay = .none
    }

    private func previewInvite() async {
        if inviteCode.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            writeError = "Enter a /j/ invite code"
            return
        }
        do {
            let data = try await repo.previewInvite(inviteCode)
            invitePreview = (data["title"] as? String) ?? (data["momentTitle"] as? String) ?? "Invite preview ready"
            writeError = nil
        } catch {
            writeError = error.localizedDescription
        }
    }

    private func redeemInvite() async {
        if inviteCode.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            writeError = "Enter a /j/ invite code"
            return
        }
        saving = true
        await finish(await repo.redeemInvite(inviteCode, idem: idem))
    }

    private func mintInvite() async {
        saving = true
        let result = await repo.mintInvite(title: trip?.title ?? "Trip invite", momentId: trip?.id, idem: idem)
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
        guard let momentId = trip?.id else { return }
        saving = true
        writeError = nil
        successId = nil
        let peopleIds = repo.bundle.participants.map(\.id).filter { !$0.isEmpty }
        let payer = qa.personId.isEmpty ? (peopleIds.first ?? "") : qa.personId
        let splitIds = qa.selectedSplitIds.filter { !$0.isEmpty }.isEmpty ? (peopleIds.isEmpty && !payer.isEmpty ? [payer] : peopleIds) : qa.selectedSplitIds.filter { !$0.isEmpty }
        let shares = qa.shareValues.mapValues { wireAmount($0) }
        let result: GroupWriteResult
        switch qa.type {
        case "Expense":
            result = payer.isEmpty ? .failed("Add a traveller before saving an expense.") : await repo.saveExpense(momentId: momentId, amount: wireAmount(qa.amount), currency: qa.currency, description: qa.title, paidBy: payer, splitIds: splitIds, idem: idem, splitStrategy: GroupScreenCatalog.splitStrategy(qa.split), shareValues: shares, categoryCode: GroupScreenCatalog.categoryCode(qa.category), subcategoryCode: GroupScreenCatalog.subcategoryCode(qa.subcategory), effectiveAt: isoOrNil(qa.date), paymentMethodCode: GroupScreenCatalog.paymentCode(qa.payment), note: qa.notes.isEmpty ? nil : qa.notes)
        case "Contribute":
            result = await repo.saveContribution(momentId: momentId, amount: wireAmount(qa.amount), currency: qa.currency, label: qa.title, participantId: qa.personId.isEmpty ? nil : qa.personId, idem: idem, paymentMethodCode: GroupScreenCatalog.contributionPaymentCode(qa.payment))
        case "Settle up":
            let payee = qa.toId.isEmpty ? (peopleIds.dropFirst().first ?? payer) : qa.toId
            result = await repo.saveSettlement(momentId: momentId, payer: payer, payee: payee, amount: wireAmount(qa.amount), currency: qa.currency, idem: idem)
        case "Budget":
            result = await repo.patchBudget(momentId: momentId, amount: wireAmount(qa.amount.isEmpty ? "0" : qa.amount), currency: qa.currency, idem: idem)
        case "Booking":
            result = await repo.saveBooking(momentId: momentId, title: qa.title.isEmpty ? qa.type : qa.title, bookingType: bookingType(qa), startAt: isoOrNil(qa.date), reference: qa.reference, idem: idem, endAt: isoOrNil(qa.endDate), amount: qa.amount.isEmpty ? nil : wireAmount(qa.amount), currency: qa.currency, status: GroupScreenCatalog.bookingStatus(qa.status.isEmpty ? "Confirmed" : qa.status))
        case "Transport":
            let route = [qa.fromLoc, qa.toLoc].filter { !$0.isEmpty }.joined(separator: " → ")
            result = await repo.saveBooking(momentId: momentId, title: qa.title.isEmpty ? qa.type : qa.title, bookingType: "TRANSPORT", startAt: isoDateTime(qa.date, qa.time), reference: qa.reference.isEmpty ? route : qa.reference, idem: idem, currency: qa.currency, status: GroupScreenCatalog.bookingStatus(qa.status))
        case "Packing":
            result = await repo.savePlanning(momentId: momentId, title: qa.title, categoryCode: qa.packingScope.caseInsensitiveCompare("Personal") == .orderedSame ? "CLOTHING" : "TRAVEL_ESSENTIALS", dueAt: isoOrNil(qa.date), location: qa.destination.isEmpty ? nil : qa.destination, description: planNotes(qa), packingScope: qa.packingScope.caseInsensitiveCompare("Personal") == .orderedSame ? "PERSONAL" : "SHARED", assignedParticipantId: qa.personId.isEmpty ? nil : qa.personId, quantity: Int(qa.quantity) ?? 1, idem: idem)
        case "Task":
            result = await repo.saveTask(momentId: momentId, title: qa.title, dueAt: isoOrNil(qa.date), idem: idem)
        case "Poll":
            result = await repo.savePoll(momentId: momentId, question: qa.title, options: qa.options.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }, idem: idem, closesAt: isoOrNil(qa.date))
        case "Update":
            result = await repo.saveUpdate(momentId: momentId, message: qa.notes.isEmpty ? qa.title : qa.notes, idem: idem)
        case "Memory":
            result = await repo.saveMemory(momentId: momentId, title: qa.title, memoryType: "EXPERIENCE", idem: idem, capturedAt: isoOrNil(qa.date))
        case "Milestone":
            result = await repo.saveMemory(momentId: momentId, title: qa.title, memoryType: "MILESTONE", idem: idem, capturedAt: isoOrNil(qa.date))
        case "Attendance":
            result = await repo.saveAttendance(momentId: momentId, participantId: payer, status: GroupScreenCatalog.attendanceCode(qa.status.isEmpty ? "Present" : qa.status), idem: idem)
        case "Traveller":
            result = await repo.addTraveller(momentId: momentId, displayName: qa.title, roleCode: "MEMBER", idem: idem)
        default:
            result = await repo.savePlanning(momentId: momentId, title: qa.title.isEmpty ? qa.type : qa.title, categoryCode: categoryFor(qa.type), dueAt: qa.type == "Itinerary" ? isoDateTime(qa.date, qa.time) : isoOrNil(qa.date), location: qa.destination.isEmpty ? (qa.toLoc.isEmpty ? nil : qa.toLoc) : qa.destination, description: planNotes(qa), packingScope: nil, assignedParticipantId: qa.personId.isEmpty ? nil : qa.personId, quantity: nil, idem: idem)
        }
        await finish(result)
        if case .confirmed = result, !qa.attachmentName.isEmpty {
            writeError = "The attachment was not uploaded. Save keeps the record only."
        }
    }

    private func familyScreen(_ moment: GroupMomentCard) -> String {
        let template: String
        template = GroupMasterCatalog.familyTemplate(moment)
        let tab: String
        switch destination {
        case .moments: tab = "Moments"
        case .add: tab = "Add"
        case .life: tab = "Life"
        case .memory: tab = "Memory"
        case .pulse: tab = "Pulse"
        }
        return "\(template)-\(tab)"
    }

    private func iso(_ date: String) -> String { date.contains("T") ? date : "\(date)T00:00:00+05:30" }
    private func isoOrNil(_ date: String) -> String? { date.isEmpty ? nil : iso(date) }
    private func isoDateTime(_ date: String, _ time: String) -> String? {
        guard !date.isEmpty else { return nil }
        let clock = time.isEmpty ? "00:00" : time
        let padded = clock.filter { $0 == ":" }.count == 1 ? "\(clock):00" : clock
        return "\(String(date.prefix(10)))T\(padded)+05:30"
    }
    private func wireAmount(_ raw: String) -> String {
        var text = String(format: "%.4f", GroupLive.money(raw))
        while text.contains("."), text.hasSuffix("0") { text.removeLast() }
        if text.hasSuffix(".") { text.removeLast() }
        return text.isEmpty ? "0" : text
    }
    private func planNotes(_ draft: GroupQaDraft) -> String? {
        var bits: [String] = []
        if !draft.itemType.isEmpty && draft.type != "Packing" { bits.append(draft.itemType) }
        if !draft.status.isEmpty && draft.type != "Packing" { bits.append(draft.status) }
        let route = [draft.fromLoc, draft.toLoc].filter { !$0.isEmpty }.joined(separator: " → ")
        if !route.isEmpty { bits.append(route) }
        if !draft.contact.isEmpty { bits.append(draft.contact) }
        if !draft.link.isEmpty { bits.append(draft.link) }
        if !draft.reference.isEmpty { bits.append(draft.reference) }
        if !draft.notes.isEmpty { bits.append(draft.notes) }
        let joined = bits.joined(separator: " · ")
        return joined.isEmpty ? nil : joined
    }
    private func bookingType(_ draft: GroupQaDraft) -> String {
        switch draft.bookingType.uppercased() {
        case "HOTEL": return "HOTEL"
        case "FLIGHT": return "FLIGHT"
        case "TRAIN", "BUS", "TAXI", "CAR RENTAL", "SCOOTER": return "TRANSPORT"
        case "ACTIVITY": return "ACTIVITY"
        default: return draft.type == "Transport" ? "TRANSPORT" : "OTHER"
        }
    }
    private func categoryFor(_ type: String) -> String {
        switch type {
        case "Save place": return "PLACE"
        case "Document": return "DOCUMENT"
        case "Meeting point": return "EMERGENCY"
        default: return "ITINERARY"
        }
    }
}
