import SwiftUI

struct BusinessGuidedSetupHost: View {
    let companyId: String
    let companyName: String?
    let type: BizMomentTypeId
    var existingDraft: BizMoment? = nil
    let onBack: () -> Void
    let onClose: () -> Void
    let onDiscarded: () -> Void
    let onActivated: (BizMoment) -> Void

    @State private var stageIndex = 0
    @State private var momentName: String = ""
    @State private var momentDescription: String = ""
    @State private var seeded = false
    @State private var operatingModel: String = ""
    @State private var capabilities: Set<String> = []
    @State private var fieldNotes: [String: String] = [:]
    @State private var draft: BizMoment?
    @State private var saving = false
    @State private var banner: String?
    @State private var showDiscard = false
    @State private var showMore = false

    private var spec: BizMomentTypeSpec { BusinessMomentCatalog.byApiCode(type.apiCode)! }
    private var stages: [BizSetupStage] { spec.stages }
    private var stage: BizSetupStage { stages[min(max(stageIndex, 0), stages.count - 1)] }
    private var isReview: Bool { stage.id == "review" }

    var body: some View {
        VStack(spacing: 0) {
            BizSetupTopBar(
                title: "Moment setup",
                onBack: {
                    if stageIndex > 0 { stageIndex -= 1 } else { onBack() }
                },
                onClose: { Task { await persistDraft { onClose() } } }
            )

            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text((companyName?.isEmpty == false ? companyName : nil) ?? "Company workspace")
                        .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                    BizSetupProgress(current: stageIndex, total: stages.count, accent: spec.accent)
                    Text(stage.title).font(.jakarta(22, weight: .bold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text("\(spec.category) · Step \(stageIndex + 1) of \(stages.count)")
                        .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                    Text(stage.subtitle).font(.jakarta(14)).foregroundStyle(UnifiedObsidian.textSecondary)
                    stageBody
                    if let banner {
                        Text(banner).font(.jakarta(13)).foregroundStyle(MomentraTokens.error)
                    }
                    if showDiscard {
                        Text("Discard this setup draft?").font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                        Text("Saved progress on this device flow will be cleared. Server draft remains until an admin archives it.")
                            .font(.jakarta(13)).foregroundStyle(UnifiedObsidian.textSecondary)
                        MomentraPrimaryButton(title: "Discard draft") {
                            showDiscard = false
                            onDiscarded()
                        }
                        MomentraSecondaryButton(title: "Keep editing") { showDiscard = false }
                    }
                }
                .padding(20)
            }

            VStack(spacing: 8) {
                MomentraSecondaryButton(title: "Save & exit", enabled: !saving) {
                    Task { await persistDraft { onClose() } }
                }
                MomentraSecondaryButton(title: "Discard draft", enabled: !saving) { showDiscard = true }
                MomentraPrimaryButton(
                    title: saving ? "Working…" : (isReview ? "Activate Moment" : "Continue →"),
                    enabled: !saving
                ) {
                    Task {
                        if stage.id == "identity", momentName.trimmingCharacters(in: .whitespaces).isEmpty {
                            banner = "Enter a Moment name"
                            return
                        }
                        if isReview {
                            await activate()
                        } else {
                            await persistDraft {
                                if stageIndex < stages.count - 1 { stageIndex += 1 }
                            }
                        }
                    }
                }
            }
            .padding(16)
            .background(UnifiedObsidian.topBar)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
        .onAppear(perform: seedFromDraft)
    }

    @ViewBuilder
    private var stageBody: some View {
        switch stage.id {
        case "identity", "brand":
            BizSetupField(
                label: "Moment name",
                value: $momentName,
                placeholder: "e.g. \(spec.shortName) workspace"
            )
            BizSetupField(
                label: "Description (optional)",
                value: $momentDescription,
                placeholder: "What is this Moment for?",
                singleLine: false
            )
        case "capabilities", "model":
            if !spec.capabilityChoices.isEmpty {
                Text("Capabilities").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                BizChipRow(
                    options: spec.capabilityChoices,
                    selected: capabilities,
                    onToggle: { code in
                        if capabilities.contains(code) { capabilities.remove(code) } else { capabilities.insert(code) }
                    },
                    accent: spec.accent
                )
            }
            if let model = spec.defaultOperatingModel {
                Text("Operating model").font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                BizChipRow(
                    options: [(model, model)] + spec.capabilityChoices,
                    selected: Set([operatingModel].filter { !$0.isEmpty }),
                    onToggle: { operatingModel = $0 },
                    accent: spec.accent
                )
            }
        case "client":
            noteField("clientName", label: "Client name", placeholder: "External client")
        case "review":
            BizReviewSummary(rows: [
                ("Moment", momentName),
                ("Type", spec.category),
                ("Operating model", operatingModel),
                ("Capabilities", capabilities.joined(separator: ", ")),
                ("Notes captured", capturedNoteKeys.isEmpty ? "Identity only" : capturedNoteKeys),
            ])
            Text("Activation is confirmed only after the server returns an authoritative Moment ID.")
                .font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
        default:
            ForEach(stage.fieldKeys, id: \.self) { key in
                if !["momentName", "description", "operatingModel", "capabilities", "reviewAck"].contains(key) {
                    noteField(
                        key,
                        label: bizSetupFieldLabel(key),
                        placeholder: "Add details for \(stage.title.lowercased())",
                        singleLine: false
                    )
                }
            }
            if showMore {
                noteField("moreDetails", label: "More details", placeholder: "Anything else for this stage", singleLine: false)
            } else {
                MomentraSecondaryButton(title: "More details") { showMore = true }
            }
        }
    }

    private var capturedNoteKeys: String {
        fieldNotes
            .filter { !$0.value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            .map(\.key)
            .joined(separator: ", ")
    }

    private func noteField(_ key: String, label: String, placeholder: String, singleLine: Bool = true) -> some View {
        BizSetupField(
            label: label,
            value: Binding(
                get: { fieldNotes[key] ?? "" },
                set: { fieldNotes[key] = $0 }
            ),
            placeholder: placeholder,
            singleLine: singleLine
        )
    }

    private func setupConfigSnapshot() -> [String: Any] {
        var map: [String: Any] = [:]
        for (key, value) in fieldNotes where !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            map[key] = value
        }
        if !capabilities.isEmpty { map["capabilities"] = Array(capabilities) }
        map["stageId"] = stage.id
        map["stageIndex"] = stageIndex
        return map
    }

    private func seedFromDraft() {
        guard !seeded else { return }
        seeded = true
        momentName = existingDraft?.displayName ?? ""
        operatingModel = existingDraft?.operatingModel ?? spec.defaultOperatingModel ?? ""
        draft = existingDraft
        guard let config = existingDraft?.setupConfig else { return }
        if let caps = config["capabilities"] as? [String] {
            capabilities = Set(caps)
        } else if let caps = config["capabilities"] as? [Any] {
            capabilities = Set(caps.compactMap { $0 as? String })
        }
        for (key, value) in config {
            let text = configDisplay(value)
            if !text.isEmpty { fieldNotes[key] = text }
        }
    }

    private func configDisplay(_ value: Any) -> String {
        if let text = value as? String { return text }
        if let values = value as? [String] { return values.joined(separator: ", ") }
        if let number = value as? NSNumber { return number.stringValue }
        return ""
    }

    @MainActor
    private func persistDraft(useDefaultModel: Bool = false, manageSaving: Bool = true, then: @escaping () -> Void = {}) async -> Bool {
        if manageSaving { saving = true }
        banner = nil
        let trimmedName = momentName.trimmingCharacters(in: .whitespacesAndNewlines)
        let name = trimmedName.isEmpty ? spec.shortName : trimmedName
        let trimmedModel = operatingModel.trimmingCharacters(in: .whitespacesAndNewlines)
        let model = trimmedModel.isEmpty ? (useDefaultModel ? spec.defaultOperatingModel : nil) : trimmedModel
        let note = momentDescription.trimmingCharacters(in: .whitespacesAndNewlines)
        do {
            if let draft {
                self.draft = try await BusinessAPI.updateSetup(
                    momentId: draft.momentId,
                    companyId: companyId,
                    displayName: name,
                    description: note.isEmpty ? nil : note,
                    operatingModel: model,
                    setupConfig: setupConfigSnapshot(),
                    expectedVersion: draft.version
                )
            } else {
                self.draft = try await BusinessAPI.createSetupDraft(
                    companyId: companyId,
                    momentType: type.apiCode,
                    displayName: name,
                    description: note.isEmpty ? nil : note,
                    operatingModel: model,
                    setupConfig: setupConfigSnapshot()
                )
            }
            if manageSaving { saving = false }
            then()
            return true
        } catch {
            banner = error.localizedDescription
            if manageSaving { saving = false }
            return false
        }
    }

    @MainActor
    private func activate() async {
        saving = true
        banner = nil
        let name = momentName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else {
            banner = "Enter a Moment name before activating."
            stageIndex = 0
            saving = false
            return
        }
        let saved = await persistDraft(useDefaultModel: true, manageSaving: false)
        guard saved, let ensured = draft else {
            if banner == nil { banner = "Draft update failed." }
            saving = false
            return
        }
        do {
            let validation = try await BusinessAPI.validateSetup(momentId: ensured.momentId, companyId: companyId)
            guard validation.valid else {
                let joined = validation.errors.joined(separator: " · ").trimmingCharacters(in: .whitespacesAndNewlines)
                banner = joined.isEmpty ? "Setup incomplete." : joined
                saving = false
                return
            }
            let activated = try await BusinessAPI.activateMoment(
                momentId: ensured.momentId,
                companyId: companyId,
                expectedVersion: ensured.version
            )
            saving = false
            onActivated(activated)
        } catch {
            banner = error.localizedDescription
            saving = false
        }
    }
}
