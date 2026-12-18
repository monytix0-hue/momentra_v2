import SwiftUI

struct GroupMomentSelectorRow: View {
    let selected: GroupMomentCard?
    var onOpen: () -> Void
    var body: some View {
        Button(action: onOpen) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    if let selected {
                        Text("ACTIVE GROUP · \(GroupMasterCatalog.typeLabel(selected))")
                            .font(.jakarta(11))
                            .foregroundStyle(MomentraTokens.group)
                        Text(selected.title).font(.jakarta(16, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    } else {
                        Text(GroupMasterCatalog.chooseMoment).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    }
                }
                Spacer()
                Text("⌄").foregroundStyle(MomentraTokens.muted)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(UnifiedObsidian.control)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

struct GroupMomentSelectorSheet: View {
    let moments: [GroupMomentCard]
    var selectedId: String?
    var drafts: [GroupFamilySetupDraft]
    var onSelect: (GroupMomentCard) -> Void
    var onNew: () -> Void
    var onResume: (GroupFamilySetupDraft) -> Void
    var onClose: () -> Void
    var body: some View {
        GroupSheet(title: GroupMasterCatalog.selectorTitle, onClose: onClose) {
            MomentraPrimaryButton(title: GroupMasterCatalog.newMoment, action: onNew)
            if !drafts.isEmpty {
                Text(GroupMasterCatalog.savedSetups).font(.jakarta(15, weight: .bold)).foregroundStyle(MomentraTokens.text)
                GroupMuted(text: "\(drafts.count) unfinished")
                ForEach(Array(drafts.enumerated()), id: \.offset) { _, draft in
                    GroupCard(action: { onResume(draft) }) {
                        Text(draft.name.isEmpty ? (draft.subtype.isEmpty ? "Setup draft" : draft.subtype) : draft.name)
                            .font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                        GroupMuted(text: "\(draft.family) · Setup draft")
                        MomentraPrimaryButton(title: "Resume setup") { onResume(draft) }
                    }
                }
            }
            ForEach(["Shared Experience", "Shared Living", "Shared Pursuits", "Community"], id: \.self) { section in
                let rows = moments.filter { GroupMasterCatalog.selectorSection($0) == section }
                Text(section).font(.jakarta(15, weight: .bold)).foregroundStyle(MomentraTokens.text)
                if rows.isEmpty {
                    GroupMuted(text: "No live moments in this family yet.")
                } else {
                    ForEach(rows) { moment in
                        GroupCard(action: { onSelect(moment) }) {
                            HStack {
                                GroupHeroArt(kind: GroupMasterCatalog.selectorArt(section), size: 44)
                                VStack(alignment: .leading) {
                                    Text(moment.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                                    GroupMuted(text: GroupMasterCatalog.typeLabel(moment))
                                }
                                Spacer()
                                Text(moment.id == selectedId ? "✓" : "›").foregroundStyle(MomentraTokens.group)
                            }
                        }
                    }
                }
            }
            let communities = moments.filter { GroupMasterCatalog.selectorSection($0) == "Community" }
            if !communities.isEmpty {
                GroupCard {
                    Text(GroupMasterCatalog.myCommunities).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                    GroupMuted(text: "\(communities.count) communities · live membership")
                }
            }
        }
    }
}

struct GroupCreateChooser: View {
    var family: String?
    var drafts: [GroupFamilySetupDraft]
    var onFamily: (String) -> Void
    var onType: (GroupMasterCatalog.TypeCard) -> Void
    var onResume: (GroupFamilySetupDraft) -> Void
    var onBack: () -> Void
    var onClose: () -> Void
    var body: some View {
        if let family, !family.isEmpty {
            GroupSheet(title: GroupMasterCatalog.typePickerTitle(family), onClose: onClose) {
                GroupMuted(text: GroupMasterCatalog.typePickerKicker(family))
                GroupH2(text: GroupMasterCatalog.typePickerHeading(family))
                GroupMuted(text: GroupMasterCatalog.typePickerCopy(family))
                GroupHeroArt(kind: family == "Pursuits" ? "purchase" : family == "Living" ? "living" : "people", size: 88)
                ForEach(GroupMasterCatalog.typesFor(family)) { type in
                    GroupCard(action: { onType(type) }) {
                        HStack {
                            GroupHeroArt(kind: type.art, size: 48)
                            VStack(alignment: .leading) {
                                Text(type.title).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                                GroupMuted(text: type.blurb)
                            }
                            Spacer()
                            Text("›").foregroundStyle(MomentraTokens.muted)
                        }
                    }
                }
                MomentraSecondaryButton(title: "Back to families", action: onBack)
            }
        } else {
            GroupSheet(title: "Create a group moment", onClose: onClose) {
                GroupMuted(text: "GROUP · CREATE")
                GroupH2(text: "What are you doing together?")
                GroupMuted(text: "Choose the family that feels right.")
                GroupHeroArt(kind: "people", size: 96)
                if !drafts.isEmpty {
                    Text(GroupMasterCatalog.savedSetups).font(.jakarta(15, weight: .bold)).foregroundStyle(MomentraTokens.text)
                    ForEach(Array(drafts.enumerated()), id: \.offset) { _, draft in
                        GroupCard(action: { onResume(draft) }) {
                            Text(draft.name.isEmpty ? "Setup draft" : draft.name).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                            GroupMuted(text: "\(draft.family) · Setup draft")
                        }
                    }
                }
                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 9) {
                    ForEach(GroupMasterCatalog.createFamilies, id: \.id) { card in
                        Button { onFamily(card.id) } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                GroupHeroArt(kind: card.art, size: 64).frame(maxWidth: .infinity, alignment: .trailing)
                                Text(card.title).font(.jakarta(14, weight: .bold)).foregroundStyle(Color(hex: 0xF1F4FC))
                                GroupMuted(text: card.blurb)
                                GroupMuted(text: card.detail)
                            }
                            .padding(12)
                            .background(Color(hex: 0x17283B))
                            .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
                            .overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).stroke(Color(hex: 0x33465E), lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }
}

struct GroupEmptyHero: View {
    let art: String
    let kicker: String
    let title: String
    let copy: String
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(kicker).font(.jakarta(11)).foregroundStyle(Color(hex: 0x3B220F))
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(.jakarta(24, weight: .bold)).foregroundStyle(Color(hex: 0x3B220F))
                    Text(copy).font(.jakarta(13)).foregroundStyle(Color(hex: 0x3B220F))
                }
                Spacer()
                GroupHeroArt(kind: art, size: 88)
            }
        }
        .padding(16)
        .background(LinearGradient(colors: [Color(hex: 0xFFE1B3), Color(hex: 0xFFCA82), Color(hex: 0xF6A84A)], startPoint: .topLeading, endPoint: .bottomTrailing))
        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(Color(hex: 0xE9AB64), lineWidth: 1))
    }
}

struct GroupLockedAddRow: View {
    let label: String
    let icon: String
    var body: some View {
        HStack {
            GroupCatalogueIcon(key: icon, size: 18)
            VStack(alignment: .leading) {
                Text(label).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                GroupMuted(text: "Requires an active Group Moment")
            }
            Spacer()
        }
        .padding(.vertical, 8)
    }
}

struct GroupFamilySetupSheet: View {
    @Binding var draft: GroupFamilySetupDraft
    var saving: Bool
    var error: String?
    var onNext: () -> Void
    var onBack: () -> Void
    var onExit: () -> Void
    var onActivate: () -> Void
    var body: some View {
        let steps = draft.steps
        let n = min(max(draft.step, 0), max(steps.count - 1, 0))
        let art = draft.artKeys.indices.contains(n) ? draft.artKeys[n] : "people"
        GroupSheet(title: setupTitle, onClose: onExit, footer: {
            if let error { Text(error).font(.jakarta(13)).foregroundStyle(MomentraTokens.error) }
            HStack(spacing: 8) {
                MomentraSecondaryButton(title: n == 0 ? "Save & exit" : "Back", action: onBack)
                MomentraPrimaryButton(title: n == steps.count - 1 ? "Activate" : "Continue", enabled: !saving) {
                    if n == steps.count - 1 { onActivate() } else { onNext() }
                }
            }
        }) {
            Text("STEP \(n + 1) OF \(steps.count)").font(.jakarta(11)).foregroundStyle(MomentraTokens.muted)
            GroupH1(text: steps[n])
            GroupMuted(text: draft.blurbs.indices.contains(n) ? draft.blurbs[n] : "")
            GroupHeroArt(kind: art, size: 96)
            fields(n)
        }
    }

    private var setupTitle: String {
        switch draft.family {
        case "Living": return "Shared living setup"
        case "Pursuits": return "Pursuit setup"
        case "Community": return "Community setup"
        default: return draft.typeId == "office" ? "Team offsite setup" : "Celebration setup"
        }
    }

    @ViewBuilder private func fields(_ step: Int) -> some View {
        switch draft.family {
        case "Living": livingFields(step)
        case "Pursuits": pursuitFields(step)
        case "Community": communityFields(step)
        default: draft.typeId == "office" ? AnyView(offsiteFields(step)) : AnyView(celebrationFields(step))
        }
    }

    @ViewBuilder private func celebrationFields(_ step: Int) -> some View {
        if step == 0 {
            Text("Celebration type").font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            GroupChipRow(labels: GroupMasterCatalog.celebrationTypes, selected: draft.subtype.isEmpty ? GroupMasterCatalog.celebrationTypes[0] : draft.subtype) {
                draft.subtype = $0
                if draft.name.isEmpty { draft.name = $0 }
            }
            GroupField(label: "Give it a name", value: $draft.name, placeholder: "Celebration name")
            GroupField(label: "When?", value: $draft.start, placeholder: "YYYY-MM-DD")
            GroupField(label: "Where?", value: $draft.location, placeholder: "Venue")
        } else if step == 1 {
            GroupField(label: "Your people", value: $draft.people, placeholder: "Names separated by commas")
        } else {
            GroupField(label: "Budget", value: $draft.budget, placeholder: "0")
            GroupField(label: "Currency", value: $draft.currency)
        }
    }

    @ViewBuilder private func offsiteFields(_ step: Int) -> some View {
        if step == 0 {
            Text("Offsite type").font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            GroupChipRow(labels: GroupMasterCatalog.offsiteTypes, selected: draft.subtype.isEmpty ? GroupMasterCatalog.offsiteTypes[0] : draft.subtype) {
                draft.subtype = $0
                if draft.name.isEmpty { draft.name = $0 }
            }
            GroupField(label: "Name *", value: $draft.name)
            GroupField(label: "Start date", value: $draft.start, placeholder: "YYYY-MM-DD")
            GroupField(label: "End date", value: $draft.end, placeholder: "YYYY-MM-DD")
            GroupField(label: "Venue / destination", value: $draft.location)
            GroupField(label: "Main objective", value: $draft.objective)
        } else if step == 1 {
            GroupField(label: "Your people", value: $draft.people, placeholder: "Names separated by commas")
        } else {
            Text("Funding").font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            GroupChipRow(labels: GroupMasterCatalog.offsiteFunds, selected: draft.mode.isEmpty ? GroupMasterCatalog.offsiteFunds[0] : draft.mode) { draft.mode = $0 }
            GroupField(label: "Budget", value: $draft.budget, placeholder: "0")
            GroupField(label: "Currency", value: $draft.currency)
        }
    }

    @ViewBuilder private func livingFields(_ step: Int) -> some View {
        if step == 0 {
            Text("Living type").font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            GroupChipRow(labels: GroupMasterCatalog.livingTypes.map(\.title), selected: draft.subtype.isEmpty ? (GroupMasterCatalog.livingTypes.first { $0.id == draft.typeId }?.title ?? "Flatmates") : draft.subtype) { title in
                if let type = GroupMasterCatalog.livingTypes.first(where: { $0.title == title }) {
                    draft.subtype = type.title
                    draft.typeId = type.id
                    draft.typeCode = type.typeCode
                }
            }
            GroupField(label: "Household name *", value: $draft.name)
            GroupField(label: "Location (optional)", value: $draft.location)
            GroupMuted(text: "A household is ongoing. Your monthly cycles repeat without recreating your home.")
        } else if step == 1 {
            GroupField(label: "Household members", value: $draft.people, placeholder: "Names separated by commas")
        } else {
            GroupField(label: "Monthly budget", value: $draft.budget, placeholder: "0")
            GroupField(label: "Currency", value: $draft.currency)
        }
    }

    @ViewBuilder private func pursuitFields(_ step: Int) -> some View {
        switch step {
        case 0:
            GroupMuted(text: "Change subtype · \(draft.subtype.isEmpty ? draft.typeId : draft.subtype)")
            GroupField(label: "Name your pursuit", value: $draft.name)
            GroupField(label: "What do you want to achieve?", value: $draft.objective)
            GroupField(label: "Location (optional)", value: $draft.location)
            GroupField(label: "Target date (optional)", value: $draft.start, placeholder: "YYYY-MM-DD")
            if ["group-purchase", "shared-asset", "gift-pool"].contains(draft.typeId) {
                GroupField(label: "What are you buying?", value: $draft.extra)
            }
        case 1:
            Text("Progress mode").font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            GroupChipRow(labels: GroupMasterCatalog.pursuitModes, selected: draft.mode) { draft.mode = $0 }
            GroupField(label: "Budget / target", value: $draft.budget, placeholder: "0")
            GroupField(label: "Currency", value: $draft.currency)
        case 2:
            GroupField(label: "People", value: $draft.people, placeholder: "Names separated by commas")
        default:
            GroupMuted(text: draft.name.isEmpty ? "Untitled pursuit" : draft.name)
            GroupMuted(text: draft.objective.isEmpty ? "No objective yet" : draft.objective)
            GroupMuted(text: "Budget \(draft.budget.isEmpty ? "0" : draft.budget) \(draft.currency)")
        }
    }

    @ViewBuilder private func communityFields(_ step: Int) -> some View {
        switch step {
        case 0:
            GroupMuted(text: "COMMUNITY TYPE · \(draft.subtype.isEmpty ? draft.typeId : draft.subtype)")
            GroupField(label: "Community name", value: $draft.name)
            GroupField(label: "What brings you together?", value: $draft.objective)
            GroupField(label: "Locality / venue (optional)", value: $draft.location)
        case 1:
            GroupMuted(text: "Turn on only what you need.")
            ForEach(GroupMasterCatalog.communityFeatures, id: \.self) { feature in
                let on = draft.features.contains(feature)
                GroupCard(action: {
                    if on { draft.features.remove(feature) } else { draft.features.insert(feature) }
                }) {
                    HStack {
                        Text(feature).foregroundStyle(MomentraTokens.text)
                        Spacer()
                        Text(on ? "On" : "Off").foregroundStyle(MomentraTokens.group)
                    }
                }
            }
            GroupField(label: "Currency", value: $draft.currency)
            Text("Default recurrence").font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
            GroupChipRow(labels: GroupMasterCatalog.communitySchedules, selected: draft.schedule) { draft.schedule = $0 }
        case 2:
            GroupMuted(text: "You · Organiser · joined")
            GroupField(label: "Invite names (optional)", value: $draft.people, placeholder: "Comma separated")
        default:
            GroupMuted(text: draft.name.isEmpty ? "Untitled community" : draft.name)
            GroupMuted(text: draft.objective.isEmpty ? "No purpose yet" : draft.objective)
            GroupMuted(text: "People: \(draft.people.isEmpty ? "Invite later" : draft.people)")
        }
    }
}
