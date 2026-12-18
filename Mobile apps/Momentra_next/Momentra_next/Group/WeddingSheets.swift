import SwiftUI

struct WeddingQaSheet: View {
    @Binding var draft: WeddingQaDraft
    var familyKinds: [String]
    var saving: Bool
    var error: String?
    var successId: String?
    var onKind: (String) -> Void
    var onSubmit: () -> Void
    var onClose: () -> Void
    var returnToSetup: (() -> Void)? = nil
    var body: some View {
        let title = WeddingScreenCatalog.kindTitles[draft.kind] ?? draft.kind
        GroupSheet(title: title, returnToSetup: returnToSetup, onClose: onClose, footer: {
            if let error { Text(error).font(.jakarta(13)).foregroundStyle(Color(hex: 0xFF9CAE)) }
            if successId != nil { GroupMuted(text: "Saved") }
            MomentraPrimaryButton(title: saving ? "Saving…" : "Save \(title)", enabled: !saving, action: onSubmit)
        }) {
            if familyKinds.count > 1 {
                GroupChipRow(labels: familyKinds.map { WeddingScreenCatalog.kindTitles[$0] ?? $0 }, selected: title) { label in
                    if let kind = familyKinds.first(where: { (WeddingScreenCatalog.kindTitles[$0] ?? $0) == label }) { onKind(kind) }
                }
            }
            GroupField(label: "Title", value: $draft.title, placeholder: title)
            if ["expenses", "contributions", "payments", "budgets", "invoices", "quotations"].contains(draft.kind) {
                GroupField(label: "Amount", value: $draft.amount, placeholder: "0")
                GroupField(label: "Currency", value: $draft.currency)
            }
            GroupField(label: "Date", value: $draft.date, placeholder: "YYYY-MM-DD")
            if draft.kind == "vendors" {
                GroupChipRow(labels: WeddingScreenCatalog.vendorStatuses, selected: draft.status.isEmpty ? "Prospect" : draft.status) { draft.status = $0 }
            } else {
                GroupField(label: "Status", value: $draft.status, placeholder: "Open")
            }
            GroupField(label: "Notes", value: $draft.notes)
            if draft.kind == "guests" {
                GroupChipRow(labels: ["Pending", "Confirmed", "Declined"], selected: draft.extra.isEmpty ? "Pending" : draft.extra) { draft.extra = $0; draft.status = $0 }
            }
            if draft.kind == "ceremonies" {
                GroupField(label: "Venue", value: $draft.extra)
            }
            GroupMuted(text: "Records save to this wedding. Empty fields stay empty.")
        }
    }
}

struct WeddingToolSheet: View {
    let kind: String
    let bundle: GroupWeddingBundle
    @Binding var query: String
    var onClose: () -> Void
    var onQa: (String) -> Void
    var onChooseAnother: () -> Void = {}
    var returnToSetup: (() -> Void)? = nil
    var body: some View {
        let tile = WeddingScreenCatalog.momentTiles.first(where: { $0.0 == kind })
        let kinds = tile?.2 ?? [kind]
        GroupSheet(title: tile?.0 ?? (WeddingScreenCatalog.kindTitles[kind] ?? kind), returnToSetup: returnToSetup, onClose: onClose) {
            switch kind {
            case "day":
                GroupMuted(text: "EXECUTION MODE")
                GroupH2(text: bundle.kind("run").first(where: { $0.status.caseInsensitiveCompare("In progress") == .orderedSame })?.title ?? "Make every moment count")
                GroupMuted(text: "\(bundle.kind("run").filter { $0.status.caseInsensitiveCompare("Done") == .orderedSame }.count) / \(bundle.kind("run").count) completed")
                ForEach(bundle.kind("run")) { row in WeddingLink(title: row.title, subtitle: row.subtitle) {} }
                if bundle.kind("run").isEmpty { GroupMuted(text: "No run-sheet items saved yet.") }
                MomentraPrimaryButton(title: "＋ Schedule activity", action: { onQa("run") })
                GroupMuted(text: WeddingScreenCatalog.failClosed["Live maps"] ?? "")
            case "insights":
                GroupMuted(text: WeddingScreenCatalog.failClosed["Live AI"] ?? "")
                ForEach(Array((bundle.base.tasks + bundle.base.planning).prefix(8))) { row in
                    WeddingLink(title: row.title, subtitle: row.subtitle) {}
                }
            case "finance":
                ForEach(Array(bundle.base.budgets.enumerated()), id: \.offset) { _, budget in
                    GroupMuted(text: "\(budget.currency) · \(MoneyFormat.grouped(budget.amount))")
                    GroupMuted(text: "Spent \(MoneyFormat.grouped(budget.spent))")
                }
                if bundle.base.budgets.isEmpty { GroupMuted(text: "No live budget yet.") }
                ForEach(bundle.base.expenses + bundle.base.contributions + bundle.kind("payments")) { row in
                    WeddingLink(title: row.title, subtitle: row.subtitle) {}
                }
            case "conflicts":
                let rows = bundle.kind("run")
                let grouped = Dictionary(grouping: rows, by: { String($0.subtitle.prefix(10)) })
                let overlaps = grouped.filter { $0.value.count > 1 && !$0.key.isEmpty }
                if overlaps.isEmpty { GroupH2(text: "No assignment conflicts") }
                ForEach(overlaps.values.flatMap { $0 }) { row in WeddingLink(title: row.title, subtitle: row.subtitle) {} }
            case "directory":
                GroupField(label: "Find records", value: $query, placeholder: "Search saved records")
                let all = WeddingScreenCatalog.kindTitles.keys.flatMap { WeddingLive.rows(bundle, kind: $0) }
                ForEach(all.filter { query.isEmpty || $0.title.localizedCaseInsensitiveContains(query) }.prefix(40).map { $0 }) { row in
                    WeddingLink(title: row.title, subtitle: row.subtitle) {}
                }
                if all.isEmpty { GroupMuted(text: "No saved records yet.") }
            case "activity":
                ForEach(bundle.base.activity) { row in WeddingLink(title: row.title, subtitle: row.subtitle) {} }
                if bundle.base.activity.isEmpty { GroupMuted(text: "No activity saved yet.") }
            case "settings", "policy":
                GroupMuted(text: "Wedding settings stay on live setup and membership.")
                GroupMuted(text: WeddingScreenCatalog.failClosed["Guest portal"] ?? "")
                MomentraPrimaryButton(title: "Invite team", action: { onQa("members") })
                MomentraPrimaryButton(title: GroupMasterCatalog.chooseAnother, action: onChooseAnother)
            case "recap":
                GroupH2(text: WeddingLive.couple(bundle))
                GroupMuted(text: "\(bundle.base.memories.count) captured moments")
                ForEach(bundle.base.memories) { row in WeddingLink(title: row.title, subtitle: row.subtitle) {} }
            case "members":
                GroupMuted(text: "Invite your wedding team with /j/{code}.")
                ForEach(bundle.base.participants) { row in WeddingLink(title: row.title, subtitle: row.subtitle) {} }
                MomentraPrimaryButton(title: "Invite team", action: { onQa("invite") })
                GroupMuted(text: WeddingScreenCatalog.failClosed["Guest portal"] ?? "")
            default:
                ForEach(kinds, id: \.self) { child in
                    let rows = WeddingLive.rows(bundle, kind: child)
                    GroupH2(text: WeddingScreenCatalog.kindTitles[child] ?? child)
                    if rows.isEmpty { GroupMuted(text: "No \(WeddingScreenCatalog.kindTitles[child] ?? child) saved yet.") }
                    ForEach(rows) { row in WeddingLink(title: row.title, subtitle: [row.subtitle, row.status].filter { !$0.isEmpty }.joined(separator: " · ")) {} }
                    MomentraPrimaryButton(title: "＋ Add \(WeddingScreenCatalog.kindTitles[child] ?? child)", action: { onQa(child) })
                }
            }
        }
    }
}

struct WeddingCreateChooser: View {
    var onTrip: () -> Void
    var onWedding: () -> Void
    var onClose: () -> Void
    var body: some View {
        GroupSheet(title: "Create a group moment", onClose: onClose) {
            GroupMuted(text: "Start with a trip or a wedding.")
            MomentraPrimaryButton(title: "Create a trip", action: onTrip)
            MomentraPrimaryButton(title: "Create a wedding", action: onWedding)
        }
    }
}

struct WeddingSetupSheet: View {
    @Binding var draft: WeddingSetupDraft
    let bundle: GroupWeddingBundle
    var saving: Bool
    var error: String?
    var onNext: () -> Void
    var onBack: () -> Void
    var onSkip: () -> Void
    var onExit: () -> Void
    var onDiscard: () -> Void
    var onActivate: () -> Void
    var onInvite: () -> Void
    var onTool: (String) -> Void
    var body: some View {
        let step = min(max(draft.step, 0), 4)
        GroupSheet(title: "Wedding setup", onClose: onExit, footer: {
            if let error { Text(error).font(.jakarta(13)).foregroundStyle(MomentraTokens.error) }
            HStack(spacing: 8) {
                MomentraSecondaryButton(title: step == 0 ? "Save & exit" : "Back", action: onBack)
                MomentraPrimaryButton(title: step == 4 ? "Activate wedding" : "Continue", enabled: !saving, action: { if step == 4 { onActivate() } else { onNext() } })
            }
            if (1...3).contains(step) { MomentraSecondaryButton(title: "Skip for now", action: onSkip) }
            Button(action: onDiscard) {
                Text("Discard draft")
                    .font(.jakarta(15, weight: .semibold))
                    .foregroundStyle(MomentraTokens.error)
                    .frame(maxWidth: .infinity)
                    .frame(height: 48)
                    .background(MomentraTokens.error.opacity(0.16))
                    .overlay(
                        RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous)
                            .stroke(MomentraTokens.error, lineWidth: 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: MomentraTokens.Radius.control, style: .continuous))
            }
            .buttonStyle(.plain)
        }) {
            Text("STEP \(step + 1) OF 5").font(.jakarta(11)).foregroundStyle(MomentraTokens.muted)
            GroupH1(text: WeddingScreenCatalog.setupSteps[step])
            GroupMuted(text: WeddingScreenCatalog.setupBlurbs[step])
            WeddingRings()
            switch step {
            case 0:
                GroupField(label: "Wedding name *", value: $draft.name, placeholder: "Names of the wedding")
                GroupField(label: "Couple names *", value: $draft.couple, placeholder: "Names of both partners")
                Text("Tradition").font(.jakarta(12, weight: .medium)).foregroundStyle(MomentraTokens.muted)
                GroupChipRow(labels: WeddingScreenCatalog.traditions, selected: draft.tradition) { draft.tradition = $0 }
                GroupField(label: "Start date *", value: $draft.start, placeholder: "YYYY-MM-DD")
                GroupField(label: "End date *", value: $draft.end, placeholder: "YYYY-MM-DD")
                GroupField(label: "Time zone", value: $draft.zone)
            case 1:
                GroupMuted(text: "Suggested celebrations stay empty until you add them. Nothing is seeded.")
                ForEach(bundle.kind("ceremonies")) { row in WeddingLink(title: row.title, subtitle: [row.subtitle, row.status].filter { !$0.isEmpty }.joined(separator: " · ")) { onTool("ceremonies") } }
                MomentraPrimaryButton(title: "＋ Add ceremony", action: { onTool("ceremonies") })
            case 2:
                Text("Who is creating this wedding?").font(.jakarta(12, weight: .medium)).foregroundStyle(MomentraTokens.muted)
                GroupChipRow(labels: WeddingScreenCatalog.creators, selected: draft.creator) { draft.creator = $0 }
                GroupField(label: "Designated family owner", value: $draft.ownerName)
                Text("Planning model").font(.jakarta(12, weight: .medium)).foregroundStyle(MomentraTokens.muted)
                GroupChipRow(labels: WeddingScreenCatalog.models, selected: draft.model) { draft.model = $0 }
                if draft.creator == "Wedding planner" { GroupMuted(text: WeddingScreenCatalog.failClosed["Ownership simulation"] ?? "") }
                ForEach(bundle.kind("families")) { row in WeddingLink(title: row.title, subtitle: [row.subtitle, row.status].filter { !$0.isEmpty }.joined(separator: " · ")) { onTool("families") } }
                MomentraPrimaryButton(title: "＋ Family group", action: { onTool("families") })
                ForEach(bundle.base.participants) { row in WeddingLink(title: row.title, subtitle: [row.subtitle, row.status].filter { !$0.isEmpty }.joined(separator: " · "), action: onInvite) }
                MomentraPrimaryButton(title: "Invite team", action: onInvite)
                MomentraPrimaryButton(title: "＋ Add guest / household", action: { onTool("guests") })
            case 3:
                GroupField(label: "Base currency", value: $draft.currency)
                GroupField(label: "Budget", value: $draft.budget)
                MomentraPrimaryButton(title: "Approval limits", action: { onTool("policy") })
                MomentraPrimaryButton(title: "＋ Add vendor", action: { onTool("vendors") })
                GroupMuted(text: "\(WeddingLive.taskTotal(bundle)) checklist items · \(bundle.vendors.count) vendors")
            default:
                GroupH2(text: "Review your wedding")
                GroupMuted(text: "Ceremonies · \(bundle.kind("ceremonies").count)")
                GroupMuted(text: "Family groups · \(bundle.kind("families").count)")
                GroupMuted(text: "People · \(bundle.base.participants.count)")
                GroupMuted(text: "Guests · \(bundle.kind("guests").count)")
                GroupMuted(text: "Budgets · \(bundle.base.budgets.count)")
                GroupMuted(text: "Tasks · \(WeddingLive.taskTotal(bundle))")
                GroupMuted(text: "Family ownership is the signed-in creator on the live membership record.")
            }
        }
    }
}
