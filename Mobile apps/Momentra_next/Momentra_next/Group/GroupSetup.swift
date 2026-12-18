import SwiftUI

struct GroupSetupDraft {
    var step = 0
    var name = ""
    var style = "Friends"
    var scope = "Domestic"
    var destinations: [String] = []
    var destInput = ""
    var start = ""
    var end = ""
    var zone = "Asia/Kolkata"
    var currency = "INR"
    var budget = "0"
    var split = "Equal"
    var cover = "mountain"
    var role = "Member"
    var traveller = ""
    var travellers: [String] = []
    var momentId: String? = nil
    var datesOk: Bool { !name.trimmingCharacters(in: .whitespaces).isEmpty && !start.isEmpty && !end.isEmpty && end >= start }
}

struct GroupSetupSheet: View {
    @Binding var draft: GroupSetupDraft
    let people: [GroupNamedRow]
    var saving: Bool
    var error: String?
    var onNext: () -> Void
    var onBack: () -> Void
    var onSkip: () -> Void
    var onExit: () -> Void
    var onDiscard: () -> Void
    var onActivate: () -> Void
    var onInvite: () -> Void
    var onBudget: () -> Void
    var onTool: (String) -> Void = { _ in }
    var bookings: Int = 0
    var packing: Int = 0
    @State private var picker: String? = nil
    @State private var query = ""

    var body: some View {
        let n = min(max(draft.step, 0), 4)
        let title = GroupScreenCatalog.setupSteps[n]
        let intro = ["Where are we headed?", "Bring your people along.", "Plan what you want to spend.", "Make the journey easier.", "Your trip, all in one place."][n]
        let art = ["trip", "people", "money", "plan", "memory"][n]
        if let picker {
            GroupSheet(title: "Choose", onClose: { self.picker = nil; query = "" }) {
                GroupField(label: "Search", value: $query, placeholder: "Search")
                ForEach((picker == "zone" ? GroupScreenCatalog.zones : GroupScreenCatalog.currencies).filter { query.isEmpty || $0.localizedCaseInsensitiveContains(query) }, id: \.self) { value in
                    GroupCard(action: {
                        if picker == "zone" { draft.zone = value } else { draft.currency = value }
                        self.picker = nil
                        query = ""
                    }) { Text(value).foregroundStyle(MomentraTokens.text) }
                }
            }
        } else {
            GroupSheet(title: "Trip setup", onClose: onExit, footer: {
                HStack(spacing: 8) {
                    GroupCard(action: onBack) { Text(n == 0 ? "Save & exit" : "Back").foregroundStyle(MomentraTokens.text) }
                    GroupCard(action: { n == 4 ? onActivate() : onNext() }) {
                        Text(n == 4 ? "Activate trip" : "Continue").foregroundStyle(MomentraTokens.group).font(.jakarta(15, weight: .semibold))
                    }
                }
            }) {
                HStack {
                    GroupMuted(text: "STEP \(n + 1) OF 5")
                    Spacer()
                    Button("Save & exit", action: onExit).font(.jakarta(13)).foregroundStyle(MomentraTokens.group)
                }
                HStack(spacing: 6) {
                    ForEach(0..<5, id: \.self) { i in
                        Capsule().fill(i <= n ? MomentraTokens.group : Color(hex: 0x285853)).frame(height: 6)
                    }
                }
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("TRIP / VACATION").font(.jakarta(11)).foregroundStyle(MomentraTokens.muted)
                        GroupH1(text: title)
                        GroupMuted(text: intro)
                    }
                    Spacer()
                    GroupHeroArt(kind: art, size: 96)
                }
                .padding(14)
                .background(LinearGradient(colors: [Color(hex: 0x35294E), Color(hex: 0x1C2B40)], startPoint: .topLeading, endPoint: .bottomTrailing))
                .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                stepBody(n)
                if (1...3).contains(n) { GroupCard(action: onSkip) { Text("Skip for now").foregroundStyle(MomentraTokens.muted) } }
                GroupCard(action: onDiscard) { Text("Discard draft").foregroundStyle(MomentraTokens.muted) }
                if saving { GroupMuted(text: "Saving…") }
                if let error { Text(error).font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
            }
        }
    }

    @ViewBuilder private func stepBody(_ n: Int) -> some View {
        switch n {
        case 0:
            GroupField(label: "Trip name *", value: $draft.name, placeholder: "e.g. Japan with friends")
            GroupMuted(text: "Trip style")
            styleChips(GroupScreenCatalog.setupStyles, selected: draft.style) { draft.style = $0 }
            GroupMuted(text: "Where are you travelling?")
            styleChips([("Domestic", "domestic"), ("International", "international")], selected: draft.scope) { draft.scope = $0 }
            GroupMuted(text: "Destinations · Optional · add as many as you like")
            HStack {
                GroupField(label: "City or place", value: $draft.destInput)
                Button {
                    let next = draft.destInput.trimmingCharacters(in: .whitespaces)
                    if !next.isEmpty && !draft.destinations.contains(where: { $0.caseInsensitiveCompare(next) == .orderedSame }) {
                        draft.destinations.append(next)
                        draft.destInput = ""
                    }
                } label: {
                    GroupCatalogueIcon(key: "add", tint: MomentraTokens.inkOnAccent, size: 18)
                        .frame(width: 48, height: 48)
                        .background(MomentraTokens.group)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }.buttonStyle(.plain)
            }
            ForEach(draft.destinations, id: \.self) { place in
                GroupCard(action: { draft.destinations.removeAll { $0 == place } }) {
                    HStack { GroupCatalogueIcon(key: "place", size: 16); Text("\(place) ×").foregroundStyle(MomentraTokens.text) }
                }
            }
            HStack {
                GroupField(label: "Start date *", value: $draft.start, placeholder: "YYYY-MM-DD")
                GroupField(label: "Return date *", value: $draft.end, placeholder: "YYYY-MM-DD")
            }
            GroupSelector(label: "Trip time zone", value: draft.zone, icon: "history") { picker = "zone" }
            GroupMuted(text: "Cover style")
            HStack {
                ForEach([("mountain", "Mountain"), ("city", "City"), ("people", "Together")], id: \.0) { key, label in
                    Button { draft.cover = key } label: {
                        VStack {
                            GroupHeroArt(kind: GroupArt.coverArt(key), size: 72)
                            Text(label).font(.jakarta(12)).foregroundStyle(MomentraTokens.text)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(8)
                        .background(draft.cover == key ? Color(hex: 0x193B50) : UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }.buttonStyle(.plain)
                }
            }
        case 1:
            HStack {
                GroupCatalogueIcon(key: "people", size: 22)
                VStack(alignment: .leading) {
                    Text("\(people.count + draft.travellers.count) travellers").font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "Including guests")
                }
            }
            setupTile("Invite / QR", "Share a /j/ link and manage roles", "invite", onInvite)
            GroupField(label: "Add a traveller", value: $draft.traveller, placeholder: "Name")
            GroupChipRow(labels: GroupScreenCatalog.setupRoles, selected: draft.role, onSelect: { draft.role = $0 })
            GroupCard(action: {
                let name = draft.traveller.trimmingCharacters(in: .whitespaces)
                if !name.isEmpty { draft.travellers.append(name); draft.traveller = "" }
            }) { Text("Add traveller").foregroundStyle(MomentraTokens.group) }
            ForEach(Array(people.enumerated()), id: \.offset) { i, row in
                HStack {
                    Text(String(row.title.prefix(2)).uppercased()).font(.jakarta(11)).foregroundStyle(MomentraTokens.inkOnAccent)
                        .frame(width: 36, height: 36).background(MomentraTokens.group).clipShape(Circle())
                    VStack(alignment: .leading) {
                        Text(row.title + (i == 0 ? " · You" : "")).foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: row.subtitle.isEmpty ? "Member" : row.subtitle)
                    }
                }
            }
            ForEach(draft.travellers, id: \.self) { name in
                HStack {
                    Text(String(name.prefix(2)).uppercased()).font(.jakarta(11)).foregroundStyle(MomentraTokens.inkOnAccent)
                        .frame(width: 36, height: 36).background(MomentraTokens.group).clipShape(Circle())
                    VStack(alignment: .leading) {
                        Text(name).foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: "Local until saved")
                    }
                }
            }
            setupTile("My packing profile", "Private age band and dependents", "lock") { onTool("Packing profile") }
        case 2:
            GroupSelector(label: "Base currency", value: draft.currency, icon: "money") { picker = "currency" }
            setupTile("Group budgets", draft.budget.isEmpty || draft.budget == "0" ? "Set limits in multiple currencies" : MoneyFormat.grouped(draft.budget), "budget", onBudget)
            setupTile("My budget", "Private · only you can see this", "lock") { onTool("My budget") }
            GroupMuted(text: "Default split style")
            HStack {
                ForEach(["Equal", "Exact", "Percentage", "Shares"], id: \.self) { split in
                    Button { draft.split = split } label: {
                        VStack {
                            GroupSplitArt(kind: split, tint: draft.split == split ? MomentraTokens.inkOnAccent : MomentraTokens.text).frame(width: 24, height: 24)
                            Text(split).font(.jakarta(11)).foregroundStyle(draft.split == split ? MomentraTokens.inkOnAccent : MomentraTokens.text)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(8)
                        .background(draft.split == split ? MomentraTokens.group : UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }.buttonStyle(.plain)
                }
            }
            setupTile("Group Fund", "Optional shared cash pool", "money") { onTool("Group Fund") }
            GroupMuted(text: "Different currencies stay separate. Adding a booking does not automatically record an expense.")
        case 3:
            setupTile("Add a booking", "\(bookings) saved · Flights, hotels and more", "booking") { onTool("Booking") }
            setupTile("Tickets & travel documents", "Attach multiple PDFs or images", "document") { onTool("Tickets") }
            setupTile("Packing preferences", "Age band and trip conditions · private", "people") { onTool("Packing profile") }
            setupTile("My packing", "Private checklist and suggestions", "lock") { onTool("My packing") }
            setupTile("Group packing", "\(packing) shared items", "packing") { onTool("Packing") }
            setupTile("Plan a day", "Itinerary entries", "itinerary") { onTool("Itinerary") }
            setupTile("Reminders", "In-app check-in and checkout reminders", "history") { onTool("Travel reminders") }
            GroupMuted(text: "All optional. Add or change these after activation.")
        default:
            VStack {
                GroupHeroArt(kind: GroupArt.coverArt(draft.cover), size: 108)
                Text(draft.name.isEmpty ? "Your new trip" : draft.name).font(.jakarta(20, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                GroupMuted(text: "\(draft.style) · \(draft.scope)")
                Text("\(draft.start) → \(draft.end)").foregroundStyle(MomentraTokens.text)
                GroupMuted(text: draft.destinations.isEmpty ? "No destinations yet" : draft.destinations.joined(separator: " · "))
            }
            setupTile("Travellers", "\(people.count + draft.travellers.count) people", "people") { draft.step = 1 }
            setupTile("Group budgets", draft.budget.isEmpty ? "Not set" : MoneyFormat.grouped(draft.budget), "budget") { draft.step = 2 }
            setupTile("Bookings", "\(bookings) saved", "booking") { draft.step = 3 }
            setupTile("Shared packing", "\(packing) items", "packing") { draft.step = 3 }
            GroupCard(action: { draft.step = 0 }) { Text("Edit trip details").foregroundStyle(MomentraTokens.text) }
            GroupMuted(text: "Your private budget and personal packing will never appear in this group review.")
        }
    }

    private func styleChips(_ items: [(String, String)], selected: String, onSelect: @escaping (String) -> Void) -> some View {
        ForEach(Array(stride(from: 0, to: items.count, by: 2)), id: \.self) { i in
            HStack {
                ForEach(items[i..<min(i + 2, items.count)], id: \.0) { label, icon in
                    let on = label == selected
                    Button { onSelect(label) } label: {
                        HStack {
                            GroupCatalogueIcon(key: icon, tint: on ? MomentraTokens.inkOnAccent : MomentraTokens.group, size: 16)
                            Text(label).font(.jakarta(12)).foregroundStyle(on ? MomentraTokens.inkOnAccent : MomentraTokens.text)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(10)
                        .background(on ? MomentraTokens.group : UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }.buttonStyle(.plain)
                }
            }
        }
    }

    private func setupTile(_ title: String, _ subtitle: String, _ icon: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                GroupCatalogueIcon(key: icon, size: 18)
                    .frame(width: 40, height: 40)
                    .background(Color(hex: 0x223346))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                VStack(alignment: .leading) {
                    Text(title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: subtitle)
                }
                Spacer()
                Text("›").foregroundStyle(MomentraTokens.muted)
            }
            .padding(12)
            .background(MomentraTokens.sheet)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }.buttonStyle(.plain)
    }
}
