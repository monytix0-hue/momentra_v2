import SwiftUI

struct GroupMoneyCircle: View {
    let bundle: GroupFamilyBundle
    var hideBalances: Bool
    @Binding var mode: String
    var body: some View {
        GroupH2(text: "Money")
        GroupChipRow(labels: GroupVerticalCatalog.moneyCircle, selected: mode) { mode = $0 }
        let spent = bundle.base.budgets.first?.spent ?? "0"
        let amount = bundle.base.budgets.first?.amount ?? "0"
        switch mode {
        case "Balances":
            GroupMuted(text: hideBalances ? "Balances are hidden." : "Posted expenses and contributions stay on this moment.")
            ForEach(bundle.base.settlements.prefix(6)) { row in
                GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: hideBalances ? "••••" : row.subtitle) }
            }
            if bundle.base.settlements.isEmpty { GroupMuted(text: "No settlements yet.") }
        case "Members":
            ForEach(bundle.base.participants.prefix(8)) { row in
                GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) }
            }
            if bundle.base.participants.isEmpty { GroupMuted(text: "No members yet.") }
        default:
            GroupCard {
                Text(hideBalances ? "••••" : MoneyFormat.grouped(amount)).font(.jakarta(18, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                GroupMuted(text: hideBalances ? "Spent hidden" : "Spent \(MoneyFormat.grouped(spent))")
                GroupMuted(text: GroupVerticalCatalog.payments)
            }
            ForEach(bundle.base.expenses.prefix(5)) { row in
                GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: hideBalances ? "••••" : row.subtitle) }
            }
        }
    }
}

struct GroupVerticalPulsePage: View {
    let adapter: GroupVerticalAdapter
    let bundle: GroupFamilyBundle
    var hideBalances: Bool
    @Binding var moneyMode: String
    var collection: [GroupMomentCard]
    var onSelect: (String) -> Void
    var onGear: () -> Void
    var onPeople: () -> Void
    var onInvite: () -> Void
    var onTool: (String) -> Void
    var body: some View {
        let moment = bundle.base.selected
        GroupPage {
            GroupHeading(title: adapter.heading, subtitle: moment?.title ?? adapter.pulseCopy, onGear: onGear)
            GroupMuted(text: adapter.kicker)
            GroupMuted(text: adapter.pulseCopy)
            if let title = adapter.collectionTitle, !title.isEmpty {
                GroupH2(text: title)
                if collection.isEmpty { GroupMuted(text: "No saved communities yet.") }
                ForEach(collection) { row in
                    GroupCard(action: { onSelect(row.id) }) {
                        Text(row.title).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: "\(GroupMasterCatalog.typeLabel(row)) · \(row.status)")
                    }
                }
            }
            GroupSurfaceStrip(items: [("people", GroupRoles.peopleTitle), ("invite", "Invite / QR")] + adapter.momentsTiles) { id in
                if id == "people" { onPeople() }
                else if id == "invite" { onInvite() }
                else { onTool(id) }
            }
            GroupH2(text: "Now")
            GroupCard {
                Text("\(bundle.base.participants.count) members · \(adapter.recordKinds.reduce(0) { $0 + bundle.kind($1).count }) specialist records · \(bundle.base.polls.count) polls")
                    .foregroundStyle(MomentraTokens.text)
                GroupMuted(text: bundle.base.activity.first?.title ?? "No group activity yet")
            }
            GroupMoneyCircle(bundle: bundle, hideBalances: hideBalances, mode: $moneyMode)
            GroupMuted(text: adapter.failClosed["Live maps"] ?? GroupVerticalCatalog.liveMaps)
            if moment?.status.uppercased() == "DRAFT" {
                GroupDraftBanner(title: moment?.title ?? "", onResume: onGear)
            }
        }
    }
}

struct GroupVerticalMomentsPage: View {
    let adapter: GroupVerticalAdapter
    let bundle: GroupFamilyBundle
    var onGear: () -> Void
    var onTool: (String) -> Void
    var onPeople: () -> Void
    var body: some View {
        GroupPage {
            GroupHeading(title: adapter.heading, subtitle: "Manage this moment", onGear: onGear)
            ForEach(Array(adapter.momentsTiles.enumerated()), id: \.offset) { _, tile in
                GroupCard(action: { tile.0 == "People" ? onPeople() : onTool(tile.0) }) {
                    Text(tile.0).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "\(count(tile.0)) saved")
                }
            }
        }
    }

    private func count(_ tile: String) -> Int {
        switch tile {
        case "Money": return bundle.base.expenses.count
        case "People": return bundle.base.participants.count
        case "Memories": return bundle.base.memories.count
        case "Rules": return bundle.livingRules.count
        default:
            let kind = GroupVerticalCatalog.recordKind(tile.hasSuffix("s") ? String(tile.dropLast()) : tile)
            return bundle.kind(kind.isEmpty ? tile.lowercased() : kind).count
        }
    }
}

struct GroupVerticalAddPage: View {
    let adapter: GroupVerticalAdapter
    @Binding var selectedFamily: Int
    var onAction: (String) -> Void
    var recent: [GroupNamedRow]
    var momentName: String
    var body: some View {
        GroupPage {
            GroupH1(text: adapter.heading)
            GroupMuted(text: "SMALL STEPS · \(momentName)")
            ForEach(Array(adapter.addFamilies.enumerated()), id: \.offset) { index, family in
                GroupCard(action: { selectedFamily = selectedFamily == index ? -1 : index }) {
                    Text(family.0).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: family.1)
                }
                if selectedFamily == index {
                    ForEach(family.2, id: \.self) { action in
                        GroupTicketRow(title: action, subtitle: family.0, action: { onAction(action) })
                    }
                }
            }
            if !recent.isEmpty {
                GroupH2(text: "Recent")
                ForEach(recent.prefix(4)) { row in
                    GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) }
                }
            }
        }
    }
}

struct GroupVerticalLifePage: View {
    let adapter: GroupVerticalAdapter
    let bundle: GroupFamilyBundle
    @Binding var period: String
    var hideBalances: Bool
    var onGear: () -> Void
    var onTool: (String) -> Void
    @State private var moneyMode = "Breakdown"
    var body: some View {
        GroupPage {
            GroupHeading(title: adapter.heading, subtitle: adapter.family == "community" ? "Current and upcoming activity" : "How it is going", onGear: onGear)
            GroupChipRow(labels: adapter.lifeChips, selected: period) { period = $0 }
            switch period {
            case "Money":
                GroupMoneyCircle(bundle: bundle, hideBalances: hideBalances, mode: $moneyMode)
            case "People":
                ForEach(bundle.base.participants) { row in
                    GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) }
                }
            case "Upcoming", "Current":
                let rows = bundle.kind("activities") + bundle.base.tasks + bundle.base.planning
                if rows.isEmpty { GroupMuted(text: "Saved activities and tasks appear here.") }
                ForEach(rows.prefix(8)) { row in
                    GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle.isEmpty ? row.status : row.subtitle) }
                }
            case "Attendance":
                GroupMuted(text: "RSVP stays independent of attendance.")
                ForEach(bundle.kind("rsvp")) { row in
                    GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) }
                }
            default:
                GroupMuted(text: adapter.pulseCopy)
                ForEach(bundle.base.activity.prefix(6)) { row in
                    GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) }
                }
            }
        }
    }
}

struct GroupVerticalMemoryPage: View {
    let adapter: GroupVerticalAdapter
    let bundle: GroupFamilyBundle
    @Binding var filter: String
    var onGear: () -> Void
    var onStory: () -> Void
    var onCapture: () -> Void
    var body: some View {
        GroupPage {
            GroupHeading(title: adapter.heading, subtitle: "THE MOMENTS WORTH KEEPING", onGear: onGear)
            GroupChipRow(labels: adapter.memoryChips, selected: filter) { filter = $0 }
            MomentraPrimaryButton(title: "Relive story", action: onStory)
            MomentraPrimaryButton(title: "Capture memory", action: onCapture)
            let rows = filter == "Feedback" ? bundle.kind("feedback") : bundle.base.memories
            if rows.isEmpty { GroupMuted(text: GroupMasterCatalog.noMemories) }
            ForEach(rows) { row in
                GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle) }
            }
        }
    }
}

struct GroupPeopleSheet: View {
    let people: [GroupNamedRow]
    var saving: Bool
    var error: String?
    var onClose: () -> Void
    var onRole: (String, String, [String]) -> Void
    var onRemove: (String) -> Void
    var onInvite: () -> Void
    @State private var step = GroupRoles.peopleSteps[0]
    @State private var selected: GroupNamedRow?
    @State private var role = "Member"
    @State private var duty = GroupRoles.duties[0]
    var body: some View {
        let members = people.filter { !$0.subtitle.contains("Guest") }
        let guests = people.filter { $0.subtitle.contains("Guest") }
        GroupSheet(title: GroupRoles.peopleTitle, scene: "people", onClose: onClose) {
            GroupChipRow(labels: GroupRoles.peopleSteps, selected: step) { next in
                step = next
                if next == "Member details" { hydrateMemberDetails(members: members) }
            }
            GroupMuted(text: "Owner · Moderator · Member · Viewer. \(GroupRoles.guestCopy)")
            GroupMuted(text: GroupRoles.viewerCopy)
            switch step {
            case "Guests":
                GroupMuted(text: GroupRoles.guestPortal)
                if guests.isEmpty { GroupMuted(text: "No named guests yet.") }
                ForEach(guests) { row in
                    GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: "Guest") }
                }
            case "Privileges":
                ForEach(GroupRoles.writeRoles, id: \.self) { label in
                    GroupCard {
                        Text(label).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: blurb(label))
                    }
                }
                GroupH2(text: "Duties")
                ForEach(GroupRoles.duties, id: \.self) { GroupMuted(text: $0) }
            case "Member details":
                if let row = selected ?? people.first {
                    Text(row.title).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: row.subtitle)
                    GroupChipRow(labels: GroupRoles.writeRoles, selected: role) { role = $0 }
                    if role != "Viewer" { GroupChipRow(labels: GroupRoles.duties, selected: duty) { duty = $0 } }
                    MomentraPrimaryButton(title: saving ? "Saving…" : "Save role and duties", enabled: !saving) {
                        onRole(row.id, GroupRoles.storedCode(role), role == "Viewer" ? [] : [GroupRoles.dutyCode(duty)])
                    }
                    MomentraPrimaryButton(title: "Remove access", enabled: !saving) { onRemove(row.id) }
                    GroupMuted(text: GroupRoles.ownerOnly)
                } else {
                    GroupMuted(text: "Select a person from People.")
                }
            default:
                ForEach(members) { row in
                    GroupCard(action: {
                        selected = row
                        role = shownRole(row)
                        duty = shownDuty(row)
                        step = "Member details"
                    }) {
                        Text(row.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: row.subtitle.isEmpty ? "Member" : row.subtitle)
                    }
                }
                MomentraPrimaryButton(title: "Invite / QR", action: onInvite)
            }
            if let error, !error.isEmpty { Text(error).font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
        }
        .onAppear { if step == "Member details" { hydrateMemberDetails(members: members) } }
    }

    private func shownRole(_ row: GroupNamedRow) -> String {
        let shown = row.subtitle.split(separator: "·").first.map { $0.trimmingCharacters(in: .whitespaces) } ?? row.subtitle
        return GroupRoles.labels.contains(shown) ? shown : GroupRoles.displayLabel(shown)
    }

    private func shownDuty(_ row: GroupNamedRow) -> String {
        row.subtitle.split(separator: "·").map { $0.trimmingCharacters(in: .whitespaces) }.first(where: { GroupRoles.duties.contains($0) }) ?? GroupRoles.duties[0]
    }

    private func hydrateMemberDetails(members: [GroupNamedRow]) {
        let row = selected ?? members.first ?? people.first
        guard let row else { return }
        selected = row
        role = shownRole(row)
        duty = shownDuty(row)
    }

    private func blurb(_ label: String) -> String {
        switch label {
        case "Owner": return "Role, duty, remove, and archive stay owner-only."
        case "Moderator": return "Helps run the moment. Cannot change roles."
        case "Viewer": return GroupRoles.viewerCopy
        default: return "Adds and edits shared records."
        }
    }
}

struct GroupVerticalQaSheet: View {
    let action: String
    @Binding var title: String
    @Binding var amount: String
    @Binding var notes: String
    var saving: Bool
    var error: String?
    var successId: String?
    var onSubmit: () -> Void
    var onClose: () -> Void
    var body: some View {
        GroupSheet(title: action, scene: "plan", onClose: onClose) {
            GroupField(label: "Title", value: $title, placeholder: action)
            if ["Expense", "Contribute", "Settle up", "Budget", "Fund", "Fee", "Claim", "Bill", "Quotation"].contains(action) {
                GroupField(label: "Amount", value: $amount, placeholder: "0")
                GroupMuted(text: GroupVerticalCatalog.payments)
            }
            GroupField(label: "Notes", value: $notes, placeholder: "Saved on this moment")
            MomentraPrimaryButton(title: saving ? "Saving…" : "Save", enabled: !saving, action: onSubmit)
            if let successId, !successId.isEmpty { GroupMuted(text: "Saved") }
            if let error, !error.isEmpty { Text(error).font(.jakarta(13)).foregroundStyle(MomentraTokens.group) }
        }
    }
}

struct GroupVerticalToolSheet: View {
    let kind: String
    let adapter: GroupVerticalAdapter
    let bundle: GroupFamilyBundle
    var onClose: () -> Void
    var onAdd: (String) -> Void
    var body: some View {
        GroupSheet(title: kind, scene: "plan", onClose: onClose) {
            if let fail = adapter.failClosed[kind] {
                GroupMuted(text: fail)
            } else {
                let rows = rowsFor(kind)
                if rows.isEmpty { GroupMuted(text: "No saved \(kind) records.") }
                ForEach(rows) { row in
                    GroupCard { Text(row.title).foregroundStyle(MomentraTokens.text); GroupMuted(text: row.subtitle.isEmpty ? row.status : row.subtitle) }
                }
                let add = adapter.addFamilies.flatMap(\.2).first(where: { !GroupVerticalCatalog.recordKind($0).isEmpty && kind.localizedCaseInsensitiveContains($0) })
                    ?? adapter.addFamilies.first?.2.first
                    ?? "Update"
                MomentraPrimaryButton(title: "Add \(add)") { onAdd(add) }
                if adapter.agreementOwnerOnly && ["Ownership", "Quotations", "Milestones"].contains(kind) {
                    GroupMuted(text: "Agreement and finalisation stay owner-only.")
                }
            }
        }
    }

    private func rowsFor(_ kind: String) -> [GroupNamedRow] {
        switch kind {
        case "Money": return bundle.base.expenses
        case "People", "Guests", "Residents", "Registration": return bundle.base.participants
        case "Memories": return bundle.base.memories
        case "Rules": return bundle.livingRules
        case "Activities": return bundle.kind("activities")
        case "Issues": return bundle.kind("issues")
        case "Bills": return bundle.kind("bills")
        case "Chores": return bundle.kind("chores")
        case "Rooms": return bundle.kind("rooms")
        case "Options": return bundle.kind("options")
        case "Quotations": return bundle.kind("quotations")
        case "Delivery": return bundle.kind("delivery")
        case "Milestones": return bundle.kind("milestones")
        case "Agenda": return bundle.kind("agenda")
        case "Sessions": return bundle.kind("sessions")
        case "Claims": return bundle.kind("claims")
        case "Coordinate": return bundle.base.polls + bundle.kind("issues") + bundle.base.tasks
        default: return bundle.kind(kind.lowercased()) + bundle.base.planning
        }
    }
}
