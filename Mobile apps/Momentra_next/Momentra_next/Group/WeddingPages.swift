import SwiftUI

struct WeddingRings: View {
    var body: some View {
        ZStack {
            Circle().stroke(Color(hex: 0xE8A0C8), lineWidth: 5).frame(width: 42, height: 42).offset(x: -10)
            Circle().stroke(Color(hex: 0xF8D3A1), lineWidth: 5).frame(width: 42, height: 42).offset(x: 10)
        }
        .frame(width: 72, height: 72)
    }
}

struct WeddingLink: View {
    let title: String
    let subtitle: String
    var selected = false
    var action: () -> Void
    var body: some View {
        Button(action: action) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: subtitle)
                }
                Spacer()
                Text("›").foregroundStyle(MomentraTokens.muted)
            }
            .padding(14)
            .background(selected ? Color(hex: 0xE8A0C8).opacity(0.25) : UnifiedObsidian.control)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct WeddingPulsePage: View {
    let bundle: GroupWeddingBundle
    var hideBalances: Bool
    var onGear: () -> Void
    var onTool: (String) -> Void
    var onInvite: () -> Void
    var hosted: [(String, String)] = []
    var selectedId: String? = nil
    var onSelect: (String) -> Void = { _ in }
    var body: some View {
        GroupPage {
            if hosted.count > 1 {
                GroupChipRow(labels: hosted.map(\.1), selected: hosted.first(where: { $0.0 == selectedId })?.1 ?? hosted[0].1) { label in
                    if let id = hosted.first(where: { $0.1 == label })?.0 { onSelect(id) }
                }
            }
            GroupHeading(title: "Pulse", subtitle: "YOUR WEDDING JOURNEY", onGear: onGear)
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    GroupMuted(text: "THE BIG DAY")
                    Text(WeddingLive.couple(bundle)).font(.jakarta(24, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "\(bundle.kind("ceremonies").count) ceremonies · \((WeddingLive.prefs(bundle)["model"] as? String) ?? "Family managed")")
                }
                Spacer()
                WeddingRings()
            }
            HStack(spacing: 8) {
                stat("Available budget", GroupLive.hide(hideBalances, WeddingLive.available(bundle)), "After commitments") { onTool("budgets") }
                stat("Confirmed guests", "\(WeddingLive.confirmedGuests(bundle)) / \(bundle.kind("guests").count)", "Household headcount") { onTool("guests") }
            }
            HStack(spacing: 8) {
                stat("Readiness", "\(WeddingLive.readiness(bundle))%", "\(WeddingLive.taskDone(bundle)) of \(WeddingLive.taskTotal(bundle)) tasks") { onTool("tasks") }
                stat("Vendors booked", "\(WeddingLive.vendorsBooked(bundle)) / \(bundle.vendors.count)", "Confirmed") { onTool("vendors") }
            }
            MomentraPrimaryButton(title: "Wedding day", action: { onTool("day") })
            MomentraPrimaryButton(title: "Activity", action: { onTool("activity") })
            GroupH2(text: "Needs you")
            let pending = bundle.kind("approvals").filter { $0.status.caseInsensitiveCompare("Pending") == .orderedSame }
            let upcoming = (bundle.base.tasks + bundle.base.planning).filter { $0.status.caseInsensitiveCompare("DONE") != .orderedSame && $0.status.caseInsensitiveCompare("Done") != .orderedSame }
            if pending.isEmpty && upcoming.isEmpty { GroupMuted(text: "Nothing waiting. Saved tasks and approvals will appear here.") }
            ForEach(Array((pending.prefix(3) + upcoming.prefix(3)))) { row in
                WeddingLink(title: row.title, subtitle: row.subtitle) { onTool("tasks") }
            }
            GroupH2(text: "Celebration readiness")
            if bundle.kind("ceremonies").isEmpty { GroupMuted(text: "No celebrations saved yet.") }
            ForEach(bundle.kind("ceremonies")) { row in
                WeddingLink(title: row.title, subtitle: row.subtitle.isEmpty ? "Planned" : row.subtitle) { onTool("ceremonies") }
            }
            MomentraPrimaryButton(title: "View your wedding team", action: onInvite)
            GroupMuted(text: WeddingScreenCatalog.failClosed["Role preview"] ?? "")
            ForEach(bundle.base.updates.prefix(3)) { update in
                GroupCard { Text(update.title).font(.jakarta(13)).foregroundStyle(MomentraTokens.text) }
            }
        }
    }

    private func stat(_ title: String, _ value: String, _ caption: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 4) {
                GroupMuted(text: title)
                Text(value).font(.jakarta(20, weight: .bold)).foregroundStyle(MomentraTokens.text)
                GroupMuted(text: caption)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .background(MomentraTokens.card)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct WeddingMomentsPage: View {
    let bundle: GroupWeddingBundle
    var onGear: () -> Void
    var onTool: (String) -> Void
    var onSetup: () -> Void
    var body: some View {
        GroupPage {
            GroupHeading(title: "Moments", subtitle: "MANAGE YOUR WEDDING", onGear: onGear)
            MomentraPrimaryButton(title: "Find anything", action: { onTool("directory") })
            ForEach(WeddingScreenCatalog.momentTiles, id: \.0) { tile in
                WeddingLink(title: tile.0, subtitle: "\(tile.1) · \(WeddingLive.count(bundle, kinds: tile.2)) records") { onTool(tile.0) }
            }
            MomentraPrimaryButton(title: "Documents & contracts", action: { onTool("documents") })
            MomentraPrimaryButton(title: "Activity & changes", action: { onTool("activity") })
            MomentraPrimaryButton(title: "Team & permissions", action: { onTool("members") })
            MomentraPrimaryButton(title: "Wedding setup", action: onSetup)
            MomentraPrimaryButton(title: "Wedding day", action: { onTool("day") })
        }
    }
}

struct WeddingAddPage: View {
    let bundle: GroupWeddingBundle
    var selectedFamily: Int
    var onFamily: (Int) -> Void
    var onAction: (String) -> Void
    var justSaved: GroupNamedRow? = nil
    var body: some View {
        GroupPage {
            GroupH1(text: "Quick adds")
            GroupMuted(text: "SMALL STEPS, BIG DAY")
            HStack {
                VStack(alignment: .leading) {
                    Text("What shall we do?").font(.jakarta(20, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: WeddingLive.couple(bundle))
                }
                Spacer()
                WeddingRings()
            }
            if let justSaved { GroupMuted(text: "Saved \(justSaved.title)") }
            ForEach(Array(WeddingScreenCatalog.qaFamilies.enumerated()), id: \.offset) { index, tile in
                WeddingLink(title: tile.0, subtitle: tile.1, selected: selectedFamily == index) {
                    onFamily(index)
                    onAction(tile.2.first ?? "expenses")
                }
            }
            MomentraPrimaryButton(title: "Invite team", action: { onAction("members") })
            MomentraPrimaryButton(title: "Wedding day", action: { onAction("day") })
            MomentraPrimaryButton(title: "More actions", action: { onAction("settings") })
        }
    }
}

struct WeddingLifePage: View {
    let bundle: GroupWeddingBundle
    var hideBalances: Bool
    var onGear: () -> Void
    var onTool: (String) -> Void
    var body: some View {
        GroupPage {
            GroupHeading(title: "Life", subtitle: "HOW IT IS COMING TOGETHER", onGear: onGear)
            HStack {
                VStack(alignment: .leading) {
                    GroupMuted(text: "WEDDING READINESS")
                    Text("\(WeddingLive.readiness(bundle))%").font(.jakarta(28, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "\(WeddingLive.taskDone(bundle)) of \(WeddingLive.taskTotal(bundle)) tasks ready")
                }
                Spacer()
                GroupSpendRing(percent: CGFloat(WeddingLive.readiness(bundle)) / 100, caption: "ready")
            }
            GroupH2(text: "Budget")
            GroupMuted(text: "\(bundle.base.budgets.first?.currency ?? "INR") · \(GroupLive.hide(hideBalances, MoneyFormat.grouped(bundle.base.budgets.first?.amount)))")
            GroupMuted(text: "Paid \(GroupLive.hide(hideBalances, MoneyFormat.grouped(bundle.base.budgets.first?.spent))) · Available \(GroupLive.hide(hideBalances, WeddingLive.available(bundle)))")
            MomentraPrimaryButton(title: "See breakdown", action: { onTool("finance") })
            GroupH2(text: "Celebration balance")
            if bundle.kind("ceremonies").isEmpty { GroupMuted(text: "No celebrations saved yet.") }
            ForEach(bundle.kind("ceremonies")) { row in
                WeddingLink(title: row.title, subtitle: "\(WeddingLive.readiness(bundle))% tasks · \(WeddingLive.confirmedGuests(bundle))/\(bundle.kind("guests").count) guests") { onTool("ceremonies") }
            }
            GroupH2(text: "Momentra intelligence")
            GroupMuted(text: WeddingScreenCatalog.failClosed["Live AI"] ?? "")
            ForEach(Array((bundle.base.tasks + bundle.base.planning).prefix(4))) { row in
                WeddingLink(title: row.title, subtitle: row.subtitle) { onTool("tasks") }
            }
            MomentraPrimaryButton(title: "See insights", action: { onTool("insights") })
            MomentraPrimaryButton(title: "Upcoming payment schedule", action: { onTool("invoices") })
            MomentraPrimaryButton(title: "Check schedule conflicts", action: { onTool("conflicts") })
        }
    }
}

struct WeddingMemoryPage: View {
    let bundle: GroupWeddingBundle
    var album: String
    var onAlbum: (String) -> Void
    var onGear: () -> Void
    var onStory: () -> Void
    var onCapture: () -> Void
    var onTool: (String) -> Void
    var body: some View {
        GroupPage {
            GroupHeading(title: "Memory", subtitle: "THE MOMENTS WORTH KEEPING", onGear: onGear)
            WeddingLink(title: "Add story", subtitle: "Capture", action: onCapture)
            ForEach(bundle.base.memories.prefix(4)) { memory in
                WeddingLink(title: memory.title, subtitle: "Story", action: onStory)
            }
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    GroupMuted(text: "OUR FOREVER BEGINS")
                    Text(WeddingLive.couple(bundle)).font(.jakarta(24, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "\(bundle.base.memories.count) captured moments")
                    MomentraPrimaryButton(title: "▶ Relive story", action: onStory)
                }
                Spacer()
                WeddingRings()
            }
            GroupChipRow(labels: ["All"] + bundle.kind("ceremonies").map(\.title), selected: album.isEmpty ? "All" : album, onSelect: onAlbum)
            if bundle.base.memories.isEmpty { GroupMuted(text: "No memories saved yet.") }
            ForEach(bundle.base.memories) { memory in
                WeddingLink(title: memory.title, subtitle: memory.subtitle.isEmpty ? "Saved memory" : memory.subtitle, action: onStory)
            }
            WeddingLink(title: "Saved stories", subtitle: "Open gallery") { onTool("memories") }
            WeddingLink(title: "Wedding recap", subtitle: "Live story") { onTool("recap") }
            WeddingLink(title: "Guest album", subtitle: "Saved memories") { onTool("memories") }
            WeddingLink(title: "Capture memory", subtitle: "Photo · Story", action: onCapture)
        }
    }
}

struct WeddingDraftPage: View {
    let title: String
    var onContinue: () -> Void
    var onExit: () -> Void
    var body: some View {
        GroupPage {
            GroupMuted(text: "DRAFT WEDDING")
            GroupH1(text: title.isEmpty ? "Your wedding" : title)
            GroupMuted(text: "Finish setup whenever you’re ready.")
            MomentraPrimaryButton(title: "Continue setup", action: onContinue)
            MomentraSecondaryButton(title: "Save & exit", action: onExit)
        }
    }
}
