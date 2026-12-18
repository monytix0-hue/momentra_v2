import SwiftUI

struct GroupEmptyPage: View {
    var destination: ShellDestination
    var hasMoments: Bool
    var onCreate: () -> Void
    var onJoin: () -> Void
    var onOpenSelector: () -> Void
    var onFamily: (String) -> Void
    var body: some View {
        let core = GroupMasterCatalog.emptyCore(destination)
        GroupPage {
            GroupMuted(text: "GROUP · \(hasMoments ? "NO ACTIVE MOMENT" : "NO GROUP MOMENTS")")
            GroupH1(text: core.heading)
            GroupEmptyHero(art: core.art, kicker: GroupMasterCatalog.emptyKicker.uppercased(), title: hasMoments && destination == .moments ? "Choose a Group Moment" : core.title, copy: hasMoments ? "Select an existing Moment or create another one." : core.copy)
            if hasMoments {
                MomentraPrimaryButton(title: GroupMasterCatalog.openMoment, action: onOpenSelector)
            } else {
                MomentraPrimaryButton(title: GroupMasterCatalog.createMoment, action: onCreate)
            }
            MomentraSecondaryButton(title: GroupMasterCatalog.joinInvite, action: onJoin)
            if hasMoments {
                MomentraPrimaryButton(title: GroupMasterCatalog.createAnother, action: onCreate)
            }
            if destination == .pulse || destination == .moments {
                GroupH2(text: GroupMasterCatalog.findKind)
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                    ForEach(GroupMasterCatalog.familyTiles, id: \.0) { tile in
                        Button { onFamily(tile.2) } label: {
                            VStack(alignment: .leading) {
                                GroupHeroArt(kind: tile.1, size: 64).frame(maxWidth: .infinity, alignment: .trailing)
                                Text(tile.0).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                            }
                            .padding(12)
                            .background(MomentraTokens.sheet)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }
            } else if destination == .add {
                GroupH2(text: GroupMasterCatalog.availableAfter)
                GroupCard {
                    ForEach(GroupMasterCatalog.addLockedRows, id: \.0) { row in
                        GroupLockedAddRow(label: row.0, icon: row.1)
                    }
                }
            } else {
                GroupCard {
                    GroupHeroArt(kind: core.art, size: 88).frame(maxWidth: .infinity)
                    Text(destination == .life ? GroupMasterCatalog.noActivity : GroupMasterCatalog.noMemories)
                        .font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: GroupMasterCatalog.nothingMissing)
                }
            }
        }
    }
}

struct GroupDraftPage: View {
    let title: String
    var onContinue: () -> Void
    var onExit: () -> Void
    var body: some View {
        GroupPage {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    GroupMuted(text: "DRAFT TRIP")
                    GroupH1(text: title.isEmpty ? "Your new trip" : title)
                    GroupMuted(text: "Finish setup whenever you’re ready.")
                }
                Spacer()
                GroupHeroArt(kind: "trip", size: 108)
            }
            .padding(16)
            .background(LinearGradient(colors: [Color(hex: 0x35294E), Color(hex: 0x1C2B40)], startPoint: .topLeading, endPoint: .bottomTrailing))
            .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
            MomentraPrimaryButton(title: "Continue setup", action: onContinue)
            MomentraSecondaryButton(title: "Save & exit", action: onExit)
        }
    }
}

struct GroupPulsePage: View {
    let bundle: GroupTripBundle
    var hideBalances: Bool
    var onGear: () -> Void
    var onQa: (String) -> Void
    var onTool: (String) -> Void
    var onInvite: () -> Void
    var draftBanner: String? = nil
    var onResumeDraft: () -> Void = {}
    @Binding var moneyMode: String
    var hosted: [(String, String)] = []
    var selectedId: String? = nil
    var onSelect: (String) -> Void = { _ in }
    var body: some View {
        let start = GroupLive.start(bundle)
        let end = GroupLive.end(bundle)
        let phase = GroupLive.phase(start: start, end: end, status: bundle.selected?.status ?? "")
        let budget = bundle.budgets.first
        let remaining = budget.map { GroupLive.hide(hideBalances, GroupLive.remaining(amount: $0.amount, spent: $0.spent)) } ?? "—"
        let days = GroupLive.dayCount(start: start, end: end)
        let dayIndex = GroupLive.dayIndex(start: start, end: end)
        let stage = GroupLive.stage(status: bundle.selected?.status ?? "", start: start, end: end)
        let packed = bundle.packing.filter { $0.status.uppercased() == "DONE" }.count
        GroupPage {
            if hosted.count > 1 {
                GroupChipRow(labels: hosted.map(\.1), selected: hosted.first(where: { $0.0 == selectedId })?.1 ?? hosted[0].1) { label in
                    if let id = hosted.first(where: { $0.1 == label })?.0 { onSelect(id) }
                }
            }
            if let draftBanner, !draftBanner.isEmpty { GroupDraftBanner(title: draftBanner, onResume: onResumeDraft) }
            GroupHeading(title: "Pulse", subtitle: "Your trip at a glance", onGear: onGear)
            if ["Before trip", "Final preparation", "Departure day"].contains(phase) {
                GroupCard(action: { onQa("Packing") }) {
                    HStack {
                        GroupCatalogueIcon(key: "packing", size: 18)
                        Text("Group packing").foregroundStyle(MomentraTokens.text)
                        Spacer()
                        Text("\(packed) / \(bundle.packing.count)").foregroundStyle(MomentraTokens.text)
                    }
                    GroupProgressBar(progress: bundle.packing.isEmpty ? 0 : CGFloat(packed) / CGFloat(bundle.packing.count))
                    GroupMuted(text: "\(max(0, bundle.packing.count - packed)) remaining")
                }
            }
            VStack(alignment: .leading, spacing: 6) {
                HStack {
                    GroupCatalogueIcon(key: "custom", size: 16)
                    Text(phase).font(.jakarta(14, weight: .semibold)).foregroundStyle(MomentraTokens.group)
                    Spacer()
                    GroupMuted(text: GroupLive.todayKey())
                }
                Text(GroupLive.headline(phase)).font(.jakarta(22, weight: .bold)).foregroundStyle(MomentraTokens.text)
                GroupMuted(text: bundle.selected?.title ?? "Trip")
            }
            .padding(14)
            .background(LinearGradient(colors: [Color(hex: 0x3B305A), Color(hex: 0x19273E)], startPoint: .topLeading, endPoint: .bottomTrailing))
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            GroupSurfaceStrip(items: GroupScreenCatalog.pulseStrip) { id in
                switch id {
                case "packing": onQa("Packing")
                case "wallet": onTool("Tickets")
                case "fund": onTool("Group Fund")
                case "activity": onTool("Activity")
                case "intelligence": onTool("Trip intelligence")
                case "brief": onTool("Daily briefing")
                case "day pass": onTool("Day pass")
                case "coordination": onTool("Group check-in")
                default: onTool(id)
                }
            }
            ZStack(alignment: .topLeading) {
                if GroupLive.cover(bundle) == "mountain" {
                    GroupDestinationScene(variant: 23).frame(height: 210)
                } else {
                    Color(hex: 0x1C2B40).frame(height: 210)
                    HStack { Spacer(); GroupHeroArt(kind: GroupArt.coverArt(GroupLive.cover(bundle)), size: 132) }
                }
                VStack(alignment: .leading, spacing: 4) {
                    Text("● \(stage)").font(.jakarta(12)).foregroundStyle(Color(hex: 0x8DE6C0))
                    Text(bundle.selected?.title ?? "Trip").font(.jakarta(24, weight: .bold)).foregroundStyle(.white)
                    Text("\(destinationText) · \(bundle.participants.count) travellers").font(.jakarta(12)).foregroundStyle(Color(hex: 0xD6EEE5))
                    Text(dateLine(start, end)).font(.jakarta(12)).foregroundStyle(Color(hex: 0xD6EEE5))
                    Text(stage == "Completed" ? "Trip complete" : (stage == "Upcoming" || dayIndex == 0 ? "Ready to explore" : "Day \(dayIndex) of \(days)"))
                        .font(.jakarta(18, weight: .semibold)).foregroundStyle(.white)
                }
                .padding(16)
            }
            .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
            GroupProgressBar(progress: stage == "Completed" ? 1 : (days <= 0 || dayIndex == 0 ? 0 : CGFloat(dayIndex) / CGFloat(days)))
            HStack {
                ForEach(bundle.participants.prefix(4)) { person in
                    Text(String(person.title.prefix(2)).uppercased())
                        .font(.jakarta(10)).foregroundStyle(MomentraTokens.inkOnAccent)
                        .frame(width: 28, height: 28).background(MomentraTokens.group).clipShape(Circle())
                }
                Spacer()
                Button("Trip details ›", action: onGear).font(.jakarta(13)).foregroundStyle(MomentraTokens.group)
            }
            GroupH2(text: "Trip budgets")
            if bundle.budgets.isEmpty { GroupMuted(text: "No group budget saved yet.") }
            ForEach(Array(bundle.budgets.enumerated()), id: \.offset) { _, card in
                GroupCard(action: { onQa("Budget") }) {
                    Text(GroupLive.hide(hideBalances, card.amount)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "Spent \(GroupLive.hide(hideBalances, card.spent))")
                    GroupProgressBar(progress: GroupLive.fraction(amount: card.amount, spent: card.spent))
                }
            }
            GroupCard {
                GroupMuted(text: "Budget remaining")
                Text(remaining).font(.jakarta(22, weight: .bold)).foregroundStyle(MomentraTokens.group)
                GroupMuted(text: "Spent \(budget.map { GroupLive.hide(hideBalances, $0.spent) } ?? "—")")
                GroupProgressBar(progress: budget.map { GroupLive.fraction(amount: $0.amount, spent: $0.spent) } ?? 0)
            }
            HStack {
                actionTile("Expense", "Expense") { onQa("Expense") }
                actionTile("Itinerary", "Itinerary") { onQa("Itinerary") }
                actionTile("Document", "Tickets") { onTool("Tickets") }
                actionTile("Memory", "Capture") { onQa("Memory") }
            }
            GroupH2(text: "Up next")
            if let next = bundle.planning.first {
                GroupCard { Text(next.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: next.subtitle) }
            } else { GroupMuted(text: "No upcoming activities") }
            GroupH2(text: "Trip itinerary")
            ForEach(bundle.planning.prefix(6)) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            GroupH2(text: "Needs attention")
            let open = bundle.tasks.filter { !["DONE", "COMPLETED"].contains($0.status.uppercased()) }
            if open.isEmpty { GroupMuted(text: "No open actions.") }
            ForEach(open.prefix(4)) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.status) } }
            GroupH2(text: "Money circle")
            GroupChipRow(labels: GroupScreenCatalog.moneyCircleChips, selected: moneyMode, onSelect: { moneyMode = $0 })
            if moneyMode == "Balances" {
                ForEach(bundle.settlements.prefix(6)) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
                if bundle.settlements.isEmpty { GroupMuted(text: "No settlements saved yet.") }
            } else if moneyMode == "Members" {
                ForEach(bundle.participants) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            } else {
                ForEach(bundle.expenses.prefix(4)) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
                if bundle.expenses.isEmpty { GroupMuted(text: "No shared expenses yet.") }
            }
            GroupH2(text: "Trip intelligence")
            GroupCard(action: { onTool("Trip intelligence") }) {
                HStack {
                    GroupHeroArt(kind: "plan", size: 72)
                    VStack(alignment: .leading) {
                        Text("\(remaining) remaining").foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: "Review upcoming bookings before adding more costs.")
                        GroupMuted(text: GroupScreenCatalog.failClosed["Live AI"] ?? "")
                    }
                }
            }
            GroupH2(text: "Travel wallet")
            if bundle.bookings.isEmpty {
                GroupTicketRow(title: "No saved tickets yet", subtitle: "Attach travel documents after a booking is saved") { onTool("Tickets") }
            } else {
                ForEach(bundle.bookings.prefix(4)) { row in GroupTicketRow(title: row.title, subtitle: row.subtitle.isEmpty ? "Saved booking" : row.subtitle) { onTool("Tickets") } }
            }
            GroupH2(text: "Recent activity")
            ForEach(bundle.activity.prefix(5)) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            GroupCard(action: onInvite) {
                HStack { GroupCatalogueIcon(key: "invite", size: 18); Text("Invite / QR").foregroundStyle(MomentraTokens.group) }
            }
            GroupCard(action: { onTool("Trip tools") }) { Text("Trip tools").foregroundStyle(MomentraTokens.text) }
            if let err = GroupLive.visibleError(bundle) { Text(err).font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
        }
    }

    private var destinationText: String {
        let root = GroupLive.setupRoot(bundle)
        if let text = (root["destinationText"] as? String) ?? (bundle.setup["destinationText"] as? String), !text.isEmpty { return text }
        let places = (root["places"] as? [[String: Any]]) ?? (bundle.setup["places"] as? [[String: Any]]) ?? []
        let labels = places.compactMap { ($0["label"] as? String) ?? ($0["name"] as? String) }
        return labels.isEmpty ? "Destinations appear after setup" : labels.joined(separator: " · ")
    }

    private func dateLine(_ start: String, _ end: String) -> String {
        let parts = [GroupLive.dayKey(start), GroupLive.dayKey(end)].filter { !$0.isEmpty }
        return parts.isEmpty ? "Dates not set" : parts.joined(separator: " – ")
    }

    private func actionTile(_ key: String, _ label: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack {
                GroupCatalogueIcon(key: key, size: 20)
                Text(label).font(.jakarta(12)).foregroundStyle(MomentraTokens.text)
            }
            .frame(maxWidth: .infinity)
            .padding(10)
            .background(Color(hex: 0x16283C))
            .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
        }.buttonStyle(.plain)
    }
}

struct GroupMomentsPage: View {
    let bundle: GroupTripBundle
    @Binding var filter: String
    var onGear: () -> Void
    var onModule: (String) -> Void
    var onOpenAdd: () -> Void = {}
    var onSetup: () -> Void = {}
    @Binding var query: String
    var body: some View {
        let days = GroupLive.dayCount(start: GroupLive.start(bundle), end: GroupLive.end(bundle))
        GroupPage {
            GroupSurfaceStrip(items: [("packing", "Packing"), ("schedule", "Itinerary"), ("bookings", "Bookings"), ("wallet", "Wallet"), ("directory", "Directory")]) { id in
                switch id {
                case "packing": onModule("Packing")
                case "schedule": onModule("Itinerary")
                case "bookings": onModule("Bookings")
                case "wallet": onModule("Tickets")
                default: onModule("Trip directory")
                }
            }
            GroupHeading(title: "Moments", subtitle: bundle.selected?.title ?? "Trip workspace", onGear: onGear)
            HStack {
                GroupCard(action: { onModule("Activity") }) { HStack { GroupCatalogueIcon(key: "history", size: 16); Text("Activity").foregroundStyle(MomentraTokens.text) } }
                GroupCard(action: { onModule("Trip directory") }) { HStack { GroupCatalogueIcon(key: "search", size: 16); Text("Find any trip record").font(.jakarta(12)).foregroundStyle(MomentraTokens.text) } }
            }
            HStack {
                VStack(alignment: .leading) {
                    Text("TRIP WORKSPACE").font(.jakarta(11)).foregroundStyle(MomentraTokens.group)
                    Text("Manage every detail.").font(.jakarta(22, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "\(destinationCount) destinations · \(max(days, 0)) days")
                }
                Spacer()
                GroupHeroArt(kind: "plan", size: 96)
            }
            .padding(14)
            .background(LinearGradient(colors: [Color(hex: 0x3B305A), Color(hex: 0x19273E)], startPoint: .topLeading, endPoint: .bottomTrailing))
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            HStack {
                MomentraPrimaryButton(title: "＋ Quick add", action: onOpenAdd)
                GroupCard(action: onSetup) { Text("Trip setup").foregroundStyle(MomentraTokens.text) }
            }
            GroupChipRow(labels: GroupScreenCatalog.momentsChips, selected: filter, onSelect: { filter = $0 })
            if filter == "All" || filter == "Money", let budget = bundle.budgets.first {
                GroupCard {
                    GroupMuted(text: "Travel budget")
                    Text(GroupLive.grouped(budget.amount)).font(.jakarta(22, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    GroupProgressBar(progress: GroupLive.fraction(amount: budget.amount, spent: budget.spent))
                    GroupMuted(text: "\(GroupLive.grouped(budget.spent)) spent")
                }
            }
            momentsTiles
            if filter == "All" || filter == "Trip plans" {
                GroupH2(text: "Day-wise itinerary")
                ForEach(bundle.planning) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            }
            GroupH2(text: "Recently saved")
            GroupField(label: "Search saved entries", value: $query, placeholder: "Search saved entries")
            ForEach(Array((bundle.expenses + bundle.memories + bundle.bookings + bundle.planning).filter { query.isEmpty || $0.title.localizedCaseInsensitiveContains(query) }.prefix(6))) { row in
                GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) }
            }
            GroupH2(text: "Trip closure")
            MomentraPrimaryButton(title: GroupLive.stage(status: bundle.selected?.status ?? "", start: GroupLive.start(bundle), end: GroupLive.end(bundle)) == "Completed" ? "View trip summary" : "Finish & settle trip") { onModule("Trip closure") }
        }
    }

    private var destinationCount: Int {
        let root = GroupLive.setupRoot(bundle)
        if let text = (root["destinationText"] as? String) ?? (bundle.setup["destinationText"] as? String), !text.isEmpty {
            return text.split(separator: "·").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }.count
        }
        return ((root["places"] as? [[String: Any]]) ?? (bundle.setup["places"] as? [[String: Any]]))?.count ?? 0
    }

    @ViewBuilder private var momentsTiles: some View {
        let sections: [(String, [(String, Int)])] = [
            ("Money", [("Expenses", bundle.expenses.count), ("Contribute", bundle.contributions.count), ("Balances", bundle.settlements.count)]),
            ("Trip plans", [("Itinerary", bundle.planning.count), ("Bookings", bundle.bookings.count), ("Packing", bundle.packing.count), ("Tasks", bundle.tasks.count), ("Polls", bundle.polls.count)]),
            ("People & documents", [("People", bundle.participants.count), ("Tickets", bundle.bookings.count)]),
            ("Updates & memories", [("Updates", bundle.updates.count), ("Memories", bundle.memories.count)]),
        ]
        ForEach(sections.filter { filter == "All" || $0.0 == filter }, id: \.0) { title, tiles in
            GroupH2(text: title)
            ForEach(Array(stride(from: 0, to: tiles.count, by: 2)), id: \.self) { i in
                HStack {
                    tile(tiles[i])
                    if i + 1 < tiles.count { tile(tiles[i + 1]) }
                }
            }
        }
    }

    private func tile(_ item: (String, Int)) -> some View {
        GroupCard(action: { onModule(item.0) }) {
            GroupCatalogueIcon(key: item.0, size: 18)
            Text(item.0).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
            GroupMuted(text: "\(item.1) saved")
        }
    }
}

struct GroupAddPage: View {
    @Binding var selectedFamily: Int
    var onAction: (String) -> Void
    let recent: [GroupNamedRow]
    var tripName: String = "Trip"
    var justSaved: GroupNamedRow? = nil
    var body: some View {
        GroupPage {
            GroupSurfaceStrip(items: [("packing", "Packing"), ("booking", "Add booking"), ("inbox", "Travel Inbox"), ("fund", "Group Fund"), ("expense", "Expense"), ("capture", "Capture")]) { id in
                switch id {
                case "packing": onAction("Packing")
                case "booking": onAction("Booking")
                case "inbox": onAction("Document")
                case "fund": onAction("Contribute")
                case "expense": onAction("Expense")
                default: onAction("Memory")
                }
            }
            GroupH1(text: "Quick adds")
            GroupMuted(text: tripName)
            HStack {
                VStack(alignment: .leading) {
                    Text("MAKE IT EASY").font(.jakarta(11)).foregroundStyle(MomentraTokens.group)
                    Text("What happened together?").font(.jakarta(20, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "Choose an action. Save it to your trip.")
                }
                Spacer()
                GroupHeroArt(kind: "people", size: 96)
            }
            .padding(14)
            .background(MomentraTokens.sheet)
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            ForEach(Array(stride(from: 0, to: GroupScreenCatalog.qaFamilies.count, by: 2)), id: \.self) { i in
                HStack(alignment: .top) {
                    familyCard(i)
                    if i + 1 < GroupScreenCatalog.qaFamilies.count { familyCard(i + 1) }
                }
            }
            GroupH2(text: "Trip shortcuts")
            ForEach(Array(stride(from: 0, to: GroupScreenCatalog.shortcuts.count, by: 3)), id: \.self) { i in
                HStack {
                    ForEach(GroupScreenCatalog.shortcuts[i..<min(i + 3, GroupScreenCatalog.shortcuts.count)], id: \.0) { action, label in
                        Button { onAction(action) } label: {
                            VStack {
                                GroupCatalogueIcon(key: action, tint: Color(hex: 0x172438), size: 18)
                                    .frame(width: 42, height: 42)
                                    .background(GroupArt.tone[i % GroupArt.tone.count])
                                    .clipShape(Circle())
                                Text(label).font(.jakarta(12)).foregroundStyle(MomentraTokens.text)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(10)
                            .background(MomentraTokens.card)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        }.buttonStyle(.plain)
                    }
                }
            }
            GroupH2(text: "Recently saved")
            ForEach(recent.prefix(3)) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            if let justSaved {
                GroupCard {
                    GroupMuted(text: "JUST SAVED")
                    Text(justSaved.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                }
            }
        }
    }

    private func familyCard(_ index: Int) -> some View {
        let fam = GroupScreenCatalog.qaFamilies[index]
        return Button {
            selectedFamily = index
            onAction(fam.2.first ?? "Expense")
        } label: {
            VStack(alignment: .leading, spacing: 6) {
                PersonalFloatIllustration(id: GroupArt.familyScene(fam.0)).frame(height: 72)
                Text(fam.0).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                GroupMuted(text: fam.1)
                Text("›").foregroundStyle(GroupArt.familyTone(index)).frame(maxWidth: .infinity, alignment: .trailing)
            }
            .padding(12)
            .background(GroupArt.familyTone(index).opacity(0.18))
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        }.buttonStyle(.plain)
    }
}

struct GroupLifePage: View {
    let bundle: GroupTripBundle
    @Binding var period: String
    var onGear: () -> Void
    var onTool: (String) -> Void
    var hideBalances: Bool = false
    var body: some View {
        let done = bundle.planning.filter { ["DONE", "COMPLETED"].contains($0.status.uppercased()) }.count
        let packed = bundle.packing.filter { $0.status.uppercased() == "DONE" }.count
        GroupPage {
            GroupHeading(title: "Life", subtitle: "Your trip in perspective", onGear: onGear)
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("TRAVEL JOURNEY").font(.jakarta(11)).foregroundStyle(MomentraTokens.group)
                    Text("Every day counts.").font(.jakarta(22, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    Text("\(done) / \(bundle.planning.count)").font(.jakarta(28, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "Activities completed")
                    GroupProgressBar(progress: bundle.planning.isEmpty ? 0 : CGFloat(done) / CGFloat(bundle.planning.count))
                }
                Spacer()
                GroupHeroArt(kind: "trip", size: 96)
            }
            .padding(14)
            .background(LinearGradient(colors: [Color(hex: 0x21483F), Color(hex: 0x142C3A)], startPoint: .topLeading, endPoint: .bottomTrailing))
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            if !bundle.budgets.isEmpty {
                GroupH2(text: "Trip budgets")
                ForEach(Array(bundle.budgets.enumerated()), id: \.offset) { _, card in
                    GroupCard {
                    Text(GroupLive.hide(hideBalances, card.amount)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "Spent \(GroupLive.hide(hideBalances, card.spent))")
                        GroupProgressBar(progress: GroupLive.fraction(amount: card.amount, spent: card.spent))
                    }
                }
            }
            GroupChipRow(labels: GroupScreenCatalog.lifeChips, selected: period, onSelect: { period = $0 })
            if period == "Money" {
                GroupH2(text: "Planned vs actual")
                ForEach(Array(bundle.budgets.enumerated()), id: \.offset) { _, card in
                    GroupCard {
                        Text(card.currency).foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: "\(GroupLive.hide(hideBalances, card.spent)) spent of \(GroupLive.hide(hideBalances, card.amount))")
                        GroupProgressBar(progress: GroupLive.fraction(amount: card.amount, spent: card.spent))
                    }
                }
                GroupH2(text: "Money circle")
                ForEach(bundle.expenses.prefix(6)) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            } else if period == "People" {
                GroupH2(text: "Participation")
                ForEach(bundle.participants) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            } else if period == "Journey" {
                GroupH2(text: "Day-wise progress")
                let days = GroupLive.dayCount(start: GroupLive.start(bundle), end: GroupLive.end(bundle))
                if days > 0 {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            ForEach(1...min(days, 7), id: \.self) { day in
                                Text("Day \(day)").font(.jakarta(12)).foregroundStyle(MomentraTokens.text)
                                    .padding(.horizontal, 10).padding(.vertical, 8)
                                    .background(UnifiedObsidian.control)
                                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                            }
                        }
                    }
                }
                ForEach(bundle.planning) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
                GroupH2(text: "Places explored")
                let dest = destinationPlaces
                if dest.isEmpty { GroupMuted(text: "Saved places stay on this trip.") }
                else {
                    ForEach(Array(dest.enumerated()), id: \.offset) { i, place in
                        ZStack(alignment: .topLeading) {
                            GroupDestinationScene(variant: 60 + i).frame(height: 120)
                            Text(place).font(.jakarta(15, weight: .semibold)).foregroundStyle(.white).padding(12)
                        }
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                }
                GroupMuted(text: GroupScreenCatalog.failClosed["Live maps"] ?? "")
            } else {
                GroupH2(text: "At a glance")
                GroupCard {
                    Text("\(bundle.expenses.count) expenses").font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "\(bundle.planning.count) plans · \(bundle.tasks.count) tasks · \(bundle.bookings.count) bookings")
                }
                GroupH2(text: "Travel reminders")
                ForEach(bundle.bookings.prefix(4)) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
                GroupMuted(text: GroupScreenCatalog.failClosed["Live maps"] ?? "")
                GroupMuted(text: GroupScreenCatalog.failClosed["Live flight status"] ?? "")
            }
            GroupH2(text: "Trip directory")
            GroupCard(action: { onTool("Trip directory") }) { Text("Find any trip record").foregroundStyle(MomentraTokens.group) }
            GroupH2(text: "Packing progress")
            GroupCard(action: { onTool("Packing") }) {
                HStack { Text("Group packing").foregroundStyle(MomentraTokens.text); Spacer(); Text("\(packed) / \(bundle.packing.count)").foregroundStyle(MomentraTokens.text) }
                GroupProgressBar(progress: bundle.packing.isEmpty ? 0 : CGFloat(packed) / CGFloat(bundle.packing.count))
            }
            GroupCard(action: { onTool("Travel reminders") }) { Text("Open reminders").foregroundStyle(MomentraTokens.group) }
        }
    }

    private var destinationPlaces: [String] {
        let root = GroupLive.setupRoot(bundle)
        if let text = (root["destinationText"] as? String) ?? (bundle.setup["destinationText"] as? String), !text.isEmpty {
            return text.split(separator: "·").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
        }
        return ((root["places"] as? [[String: Any]]) ?? (bundle.setup["places"] as? [[String: Any]]))?.compactMap { ($0["label"] as? String) ?? ($0["name"] as? String) } ?? []
    }
}

struct GroupMemoryPage: View {
    let bundle: GroupTripBundle
    @Binding var filter: String
    var onGear: () -> Void
    var onStory: () -> Void
    var onCapture: () -> Void
    var hideBalances: Bool = false
    var onTool: (String) -> Void = { _ in }
    var body: some View {
        let days = GroupLive.dayCount(start: GroupLive.start(bundle), end: GroupLive.end(bundle))
        let budget = bundle.budgets.first
        GroupPage {
            GroupHeading(title: "Memory", subtitle: "Your travel journal", onGear: onGear)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    storyCircle("Capture", "capture", true, onCapture)
                    storyCircle("Our trip", "heart", false, onStory)
                    if days > 0 {
                        ForEach(1...min(days, 4), id: \.self) { day in
                            storyCircle("Day \(day)", day == 1 ? "flight" : "place", false, onStory)
                        }
                    }
                    storyCircle("Money", "money", false, onStory)
                }
            }
            ZStack(alignment: .topLeading) {
                GroupDestinationScene(variant: 72).frame(height: 168)
                VStack(alignment: .leading, spacing: 6) {
                    Text("YOUR TRAVEL STORY").font(.jakarta(11)).foregroundStyle(MomentraTokens.group)
                    Text(bundle.selected?.title ?? "Trip").font(.jakarta(22, weight: .bold)).foregroundStyle(.white)
                    Text("\(days > 0 ? "\(days) days" : "Dates not set") · \(bundle.participants.count) travellers · \(bundle.memories.count) memories").font(.jakarta(12)).foregroundStyle(Color(hex: 0xD6EEE5))
                    MomentraPrimaryButton(title: "▶ Relive our trip", action: onStory)
                }
                .padding(14)
            }
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            GroupChipRow(labels: GroupScreenCatalog.memoryChips, selected: filter, onSelect: { filter = $0 })
            let rows: [GroupNamedRow] = {
                switch filter {
                case "Milestones": return bundle.memories.filter { $0.subtitle.localizedCaseInsensitiveContains("MILESTONE") || $0.title.localizedCaseInsensitiveContains("milestone") }
                case "Gallery": return bundle.memories
                case "Saved stories": return bundle.story.isEmpty ? [] : [GroupNamedRow(id: "story", title: bundle.selected?.title ?? "Trip", subtitle: "Saved story")]
                default: return bundle.memories
                }
            }()
            if filter == "All" || filter == "Gallery" {
                GroupH2(text: "Albums")
                if bundle.memories.isEmpty { GroupMuted(text: "No memories saved yet.") }
            }
            ForEach(rows) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            if filter == "All" {
                GroupH2(text: "Milestones")
                let miles = bundle.memories.filter { $0.subtitle.localizedCaseInsensitiveContains("MILESTONE") || $0.title.localizedCaseInsensitiveContains("milestone") }
                if miles.isEmpty { GroupMuted(text: "No milestones saved yet.") }
                ForEach(miles) { row in GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) } }
            }
            GroupH2(text: "Trip reflection")
            ForEach(Array(bundle.budgets.enumerated()), id: \.offset) { _, card in
                GroupCard {
                    Text(GroupLive.hide(hideBalances, card.amount)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "Spent \(GroupLive.hide(hideBalances, card.spent))")
                }
            }
            HStack {
                GroupSpendRing(percent: budget.map { GroupLive.fraction(amount: $0.amount, spent: $0.spent) } ?? 0, caption: "spent")
                VStack(alignment: .leading) {
                    GroupMuted(text: "Total spent")
                    Text(GroupLive.hide(hideBalances, budget?.spent ?? "—")).font(.jakarta(20)).foregroundStyle(MomentraTokens.text)
                    MomentraPrimaryButton(title: "Relive money story", action: onStory)
                }
            }
            GroupH2(text: "Trip directory")
            GroupCard(action: { onTool("Trip directory") }) { Text("Find any trip record").foregroundStyle(MomentraTokens.group) }
        }
    }

    private func storyCircle(_ label: String, _ icon: String, _ dashed: Bool, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack {
                GroupCatalogueIcon(key: icon, tint: dashed ? MomentraTokens.group : Color(hex: 0x182B40), size: 20)
                    .frame(width: 52, height: 52)
                    .background(dashed ? Color.clear : MomentraTokens.group)
                    .clipShape(Circle())
                    .overlay(Circle().stroke(MomentraTokens.group, style: StrokeStyle(lineWidth: 1, dash: dashed ? [4] : [])))
                Text(label).font(.jakarta(11)).foregroundStyle(MomentraTokens.text)
            }
        }.buttonStyle(.plain)
    }
}

struct GroupFamilyListPage: View {
    let moments: [GroupMomentCard]
    var onOpen: (GroupMomentCard) -> Void
    var onCreate: () -> Void
    var onOpenSelector: () -> Void
    var body: some View {
        GroupPage {
            GroupH1(text: "Your Group Moments")
            GroupMuted(text: "Select an existing Moment or create another one.")
            ForEach(moments) { moment in
                GroupCard(action: { onOpen(moment) }) {
                    Text(moment.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "\(GroupMasterCatalog.typeLabel(moment)) · \(moment.status) · \(moment.participantCount) people")
                }
            }
            MomentraPrimaryButton(title: GroupMasterCatalog.openMoment, action: onOpenSelector)
            MomentraPrimaryButton(title: GroupMasterCatalog.createAnother, action: onCreate)
        }
    }
}
