import SwiftUI

private enum BusinessEmptySheetKind {
    case createCompany
    case createMoment
    case selectMoment
}

struct BusinessEmptyHost: View {
    let destination: ShellDestination
    let identity: BootstrapIdentity?
    var forcedScenario: BusinessEmptyScenario? = nil
    var companyReadyId: String? = nil
    var onRequestCreateCompany: (() -> Void)? = nil
    var onRequestJoinCompany: (() -> Void)? = nil
    var onRequestCreateMoment: (() -> Void)? = nil

    @State private var localCompanyId: String?
    @State private var selectedMomentId: String?
    @State private var sheet: BusinessEmptySheetKind?
    @State private var toast: String?

    private var bootstrapMoments: [BusinessEmptyMoment] {
        (identity?.businessMoments ?? []).map {
            BusinessEmptyMoment(
                id: $0.momentId,
                title: ($0.title?.isEmpty == false) ? ($0.title ?? "Business Moment") : "Business Moment",
                detail: [$0.momentTypeCode, $0.status].compactMap { $0 }.joined(separator: " · ")
            )
        }
    }

    private var hasCompany: Bool {
        !(localCompanyId ?? "").isEmpty
            || !(companyReadyId ?? "").isEmpty
            || !bootstrapMoments.isEmpty
            || forcedScenario == .noActiveMoment
    }

    private var scenario: BusinessEmptyScenario? {
        if let forcedScenario { return forcedScenario }
        return BusinessEmptyCatalog.resolveScenario(
            hasCompany: hasCompany,
            moments: bootstrapMoments,
            selectedMomentId: selectedMomentId
        )
    }

    var body: some View {
        ZStack {
            if let scenario {
                emptyContent(scenario)
            } else {
                activePlaceholder
            }
            if let sheet {
                switch sheet {
                case .createCompany:
                    if let onRequestCreateCompany {
                        Color.clear.onAppear {
                            sheet = nil
                            onRequestCreateCompany()
                        }
                    } else {
                        BusinessCreateCompanySheet(
                            onClose: { self.sheet = nil },
                            onFailClosed: { toast = $0 }
                        )
                    }
                case .createMoment:
                    if let onRequestCreateMoment {
                        Color.clear.onAppear {
                            sheet = nil
                            onRequestCreateMoment()
                        }
                    } else {
                        BusinessCreateMomentSheet(
                            onClose: { self.sheet = nil },
                            onFailClosed: { toast = $0 }
                        )
                    }
                case .selectMoment:
                    BusinessSelectMomentSheet(
                        moments: bootstrapMoments,
                        onSelect: {
                            selectedMomentId = $0
                            self.sheet = nil
                        },
                        onCreate: {
                            if let onRequestCreateMoment { onRequestCreateMoment() }
                            else { self.sheet = .createMoment }
                        },
                        onClose: { self.sheet = nil }
                    )
                }
            }
        }
    }

    @ViewBuilder
    private func emptyContent(_ scenario: BusinessEmptyScenario) -> some View {
        let copy = BusinessEmptyCatalog.copyFor(destination, scenario: scenario)
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(copy.eyebrow)
                    .font(.jakarta(12, weight: .medium))
                    .foregroundStyle(MomentraTokens.muted)
                Text(copy.pageTitle)
                    .font(.jakarta(28, weight: .bold))
                    .foregroundStyle(MomentraTokens.text)

                if (!(localCompanyId ?? "").isEmpty || !(companyReadyId ?? "").isEmpty) {
                    Text("COMPANY READY")
                        .font(.jakarta(11, weight: .semibold))
                        .foregroundStyle(MomentraTokens.business)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(MomentraTokens.business.opacity(0.16))
                        .clipShape(Capsule())
                }

                heroCard(copy)

                switch scenario {
                case .noCompany:
                    if destination == .pulse { pulseTiles }
                    if destination == .add { lockedAdds }
                    MomentraPrimaryButton(title: copy.primaryCta) {
                        if let onRequestCreateCompany { onRequestCreateCompany() }
                        else { sheet = .createCompany }
                    }
                    if let onRequestJoinCompany {
                        MomentraSecondaryButton(title: "Join with invite code", action: onRequestJoinCompany)
                    }
                case .noActiveMoment:
                    if destination == .pulse || destination == .moments {
                        kindChooser
                    }
                    if destination == .add { lockedAdds }
                    MomentraPrimaryButton(title: copy.primaryCta) {
                        if let onRequestCreateMoment { onRequestCreateMoment() }
                        else { sheet = .createMoment }
                    }
                case .momentsUnselected:
                    MomentraPrimaryButton(title: copy.primaryCta) { sheet = .selectMoment }
                    MomentraSecondaryButton(title: "Create another Moment") {
                        if let onRequestCreateMoment { onRequestCreateMoment() }
                        else { sheet = .createMoment }
                    }
                }

                if let toast {
                    Text(toast)
                        .font(.jakarta(12))
                        .foregroundStyle(MomentraTokens.muted)
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }

                if identity?.businessRuntimeActive != true {
                    Text("Business runtime is inactive. Writes stay fail-closed — empty UI only.")
                        .font(.jakarta(11))
                        .foregroundStyle(MomentraTokens.muted)
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 12)
        }
    }

    private func heroCard(_ copy: BusinessEmptyTabCopy) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            GlobalV11Art(kind: BusinessEmptyCatalog.artKind(copy.art), size: 96)
                .frame(maxWidth: .infinity)
                .frame(height: 96)
            Text(copy.headline)
                .font(.jakarta(22, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text(copy.body)
                .font(.jakarta(14))
                .foregroundStyle(MomentraTokens.muted)
        }
        .padding(16)
        .background {
            AmbientDefaultCardBackground(appearance: AmbientDarkC.of(.business))
        }
    }

    private var pulseTiles: some View {
        HStack(spacing: 9) {
            ForEach(Array(BusinessEmptyCatalog.pulseNoCompanyTiles.enumerated()), id: \.offset) { index, label in
                VStack(alignment: .leading, spacing: 6) {
                    GlobalV11Art(
                        kind: BusinessEmptyCatalog.pulseTileArts.indices.contains(index)
                            ? BusinessEmptyCatalog.pulseTileArts[index]
                            : "goal",
                        size: 48
                    )
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    Text(label).font(.jakarta(13, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                }
                .padding(12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(UnifiedObsidian.raised)
                .overlay(
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(MomentraTokens.business.opacity(0.12), lineWidth: 1)
                )
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            }
        }
    }

    private var kindChooser: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("What are you building?")
                .font(.jakarta(16, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 9) {
                ForEach(BusinessEmptyCatalog.kinds) { kind in
                    Button {
                        if let onRequestCreateMoment { onRequestCreateMoment() }
                        else { sheet = .createMoment }
                    } label: {
                        VStack(alignment: .leading, spacing: 4) {
                            GlobalV11Art(kind: BusinessEmptyCatalog.artKind(kind.icon), size: 56)
                                .frame(maxWidth: .infinity, alignment: .trailing)
                            Text(kind.shortName).font(.jakarta(15, weight: .semibold)).foregroundStyle(MomentraTokens.text)
                            Text(kind.title).font(.jakarta(12)).foregroundStyle(MomentraTokens.muted)
                        }
                        .padding(12)
                        .frame(maxWidth: .infinity, minHeight: 132, alignment: .topLeading)
                        .background(UnifiedObsidian.raised)
                        .overlay(
                            RoundedRectangle(cornerRadius: 16, style: .continuous)
                                .stroke(kind.accent.opacity(0.35), lineWidth: 1)
                        )
                        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var lockedAdds: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Available after setup")
                .font(.jakarta(15, weight: .semibold))
                .foregroundStyle(MomentraTokens.text)
            ForEach(["Record a sale", "Record expense", "Add product", "Collect money"], id: \.self) { label in
                HStack {
                    Text(label).font(.jakarta(14)).foregroundStyle(MomentraTokens.muted)
                    Spacer()
                    Text("Locked")
                        .font(.jakarta(11))
                        .foregroundStyle(MomentraTokens.business.opacity(0.7))
                }
            }
        }
        .padding(14)
        .background(UnifiedObsidian.raised)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private var activePlaceholder: some View {
        VStack(spacing: 8) {
            Text(bootstrapMoments.first(where: { $0.id == selectedMomentId })?.title ?? "Business Moment")
                .font(.jakarta(22, weight: .bold))
                .foregroundStyle(MomentraTokens.text)
            Text("Operating hubs ship in a later pass. No sample balances or invented metrics.")
                .font(.jakarta(14))
                .foregroundStyle(MomentraTokens.muted)
                .multilineTextAlignment(.center)
            if let localCompanyId, !localCompanyId.isEmpty {
                Text("Company \(localCompanyId)")
                    .font(.jakarta(12, weight: .medium))
                    .foregroundStyle(MomentraTokens.muted)
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
