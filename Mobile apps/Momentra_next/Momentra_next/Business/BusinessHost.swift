import Combine
import SwiftUI

/// Keeps selected company/moment/landing synchronized across RootShellView's per-tab BusinessHost instances.
@MainActor
private final class BusinessShellSelection: ObservableObject {
    static let shared = BusinessShellSelection()
    @Published var selectedCompanyId: String?
    @Published var selectedMomentId: String?
    @Published var showLanding: Bool = false
}

private enum BusinessOverlay: Equatable {
    case none
    case switcher
    case createCompany
    case joinCompany
    case settings
    case createMoment
    case guidedSetup
    case masterData
    case quickAdd
    case fastSell
    case stock
    case sharedModules
}

struct BusinessHost: View {
    let destination: ShellDestination
    let identity: BootstrapIdentity?
    var openInviteFromHeader: Bool = false
    var onHeaderInviteConsumed: () -> Void = {}

    @ObservedObject private var selection = BusinessShellSelection.shared
    @State private var loading = true
    @State private var offline = false
    @State private var runtimeInactive = false
    @State private var error: Error?
    @State private var companies: [BizCompanySummary] = []
    @State private var moments: [BizMoment] = []
    @State private var memberships: [BizMembership] = []
    @State private var generation: Int64 = 0
    @State private var overlay: BusinessOverlay = .none
    @State private var banner: String?
    @State private var createName = ""
    @State private var createCurrency = "INR"
    @State private var createCountry = "IN"
    @State private var joinCode = ""
    @State private var settingsName = ""
    @State private var settingsVersion = 1
    @State private var inviteCodeOnce: String?
    @State private var saving = false
    @State private var setupType: BizMomentTypeId?
    @State private var resumeDraft: BizMoment?
    @State private var quickAddInitialAction: BizQuickAddAction?
    @State private var quickAddPreferredMode: BizSalePurchaseMode?

    private var selectedCompanyId: String? {
        get { selection.selectedCompanyId }
        nonmutating set { selection.selectedCompanyId = newValue }
    }

    private var selectedMomentId: String? {
        get { selection.selectedMomentId }
        nonmutating set { selection.selectedMomentId = newValue }
    }

    private var showLanding: Bool {
        get { selection.showLanding }
        nonmutating set { selection.showLanding = newValue }
    }

    private var snapshot: BusinessWorkspaceSnapshot {
        BusinessEntryResolver.resolve(
            loading: loading,
            offline: offline,
            sessionExpired: false,
            runtimeInactive: runtimeInactive,
            error: error,
            companies: companies,
            selectedCompanyId: selectedCompanyId,
            moments: moments,
            generation: generation
        )
    }

    var body: some View {
        Group {
            if overlay == .createMoment || overlay == .guidedSetup {
                setupFlow
            } else if overlay == .masterData {
                masterDataFlow
            } else if overlay == .quickAdd {
                quickAddFlow
            } else if overlay == .fastSell {
                fastSellFlow
            } else if overlay == .stock {
                stockFlow
            } else if overlay == .sharedModules {
                sharedModulesFlow
            } else {
                VStack(spacing: 0) {
                    chrome
                    content
                }
                .overlay { workspaceSheets }
            }
        }
        .momentraTheme(.business)
        .background(UnifiedObsidian.canvas)
        .task(id: identity?.userId) { await refresh() }
        .onChange(of: openInviteFromHeader) { _, open in
            if open {
                overlay = .joinCompany
                onHeaderInviteConsumed()
            }
        }
    }

    @ViewBuilder
    private var masterDataFlow: some View {
        let mid = selectedMomentId
            ?? moments.first(where: { $0.lifecycleStatus?.caseInsensitiveCompare("ACTIVE") == .orderedSame })?.momentId
        if let cid = selectedCompanyId, let mid {
            BusinessMasterDataHost(
                companyId: cid,
                companyName: snapshot.selected?.displayName,
                momentId: mid,
                onBack: { overlay = .none }
            )
        } else {
            Color.clear.onAppear {
                banner = "Select an active Moment before opening master data."
                overlay = .none
            }
        }
    }

    @ViewBuilder
    private var quickAddFlow: some View {
        let moment = moments.first(where: { $0.momentId == selectedMomentId })
            ?? moments.first(where: { $0.lifecycleStatus?.caseInsensitiveCompare("ACTIVE") == .orderedSame })
        if let cid = selectedCompanyId, let moment {
            let preferred: BizSalePurchaseMode? = {
                if let quickAddPreferredMode { return quickAddPreferredMode }
                if moment.momentType?.caseInsensitiveCompare("RETAIL_STORE") == .orderedSame,
                   quickAddInitialAction == .recordSale {
                    return .quickAmount
                }
                return nil
            }()
            BusinessQuickAddHost(
                companyId: cid,
                momentId: moment.momentId,
                momentType: moment.momentType,
                companyName: snapshot.selected?.displayName,
                initialAction: quickAddInitialAction,
                preferredSalePurchaseMode: preferred,
                onBack: {
                    quickAddInitialAction = nil
                    quickAddPreferredMode = nil
                    overlay = .none
                },
                onOpenMasterData: {
                    quickAddInitialAction = nil
                    quickAddPreferredMode = nil
                    overlay = .masterData
                }
            )
        } else {
            Color.clear.onAppear {
                banner = "Select an active Moment before Quick Add."
                quickAddPreferredMode = nil
                overlay = .none
            }
        }
    }

    @ViewBuilder
    private var fastSellFlow: some View {
        let moment = moments.first(where: { $0.momentId == selectedMomentId })
            ?? moments.first(where: { $0.lifecycleStatus?.caseInsensitiveCompare("ACTIVE") == .orderedSame })
        if let cid = selectedCompanyId, let moment {
            RetailFastSellHost(
                companyId: cid,
                momentId: moment.momentId,
                currencyCode: snapshot.selected?.baseCurrencyCode ?? "INR",
                onBack: { overlay = .none },
                onOpenMasterData: { overlay = .masterData }
            )
        } else {
            Color.clear.onAppear {
                banner = "Select an active Retail Moment before Fast Sell."
                overlay = .none
            }
        }
    }

    @ViewBuilder
    private var sharedModulesFlow: some View {
        if let cid = selectedCompanyId {
            BusinessSharedModulesHost(
                companyId: cid,
                companyName: snapshot.selected?.displayName,
                momentId: selectedMomentId,
                onBack: { overlay = .none }
            )
        } else {
            Color.clear.onAppear { overlay = .none }
        }
    }

    @ViewBuilder
    private var stockFlow: some View {
        RetailStockHost(
            onBack: { overlay = .none },
            onAction: { action in
                quickAddInitialAction = action
                quickAddPreferredMode = nil
                overlay = .quickAdd
            }
        )
    }

    @ViewBuilder
    private var workspaceSheets: some View {
        switch overlay {
            case .createCompany:
                BusinessWorkspaceCreateSheet(
                    name: $createName,
                    currency: $createCurrency,
                    country: $createCountry,
                    saving: saving,
                    error: banner,
                    onClose: { overlay = .none; banner = nil },
                    onSubmit: { Task { await submitCreate() } }
                )
            case .joinCompany:
                BusinessWorkspaceJoinSheet(
                    code: $joinCode,
                    saving: saving,
                    error: banner,
                    onClose: { overlay = .none; banner = nil },
                    onSubmit: { Task { await submitJoin() } }
                )
            case .switcher:
                BusinessSwitcherSheet(
                    companies: companies,
                    selectedId: selectedCompanyId,
                    onSelect: { id in
                        if id != selectedCompanyId {
                            bumpGeneration()
                            selectedCompanyId = id
                            overlay = .none
                            Task { await refresh(selectId: id) }
                        } else {
                            overlay = .none
                        }
                    },
                    onCreate: { overlay = .createCompany },
                    onJoin: { overlay = .joinCompany },
                    onSettings: { overlay = .settings },
                    onClose: { overlay = .none }
                )
            case .settings:
                BusinessSettingsSheet(
                    company: snapshot.selected,
                    displayName: $settingsName,
                    memberships: memberships,
                    inviteCodeOnce: inviteCodeOnce,
                    saving: saving,
                    error: banner,
                    canAdmin: isOwnerOrAdmin(snapshot.selected?.viewerRoleCode),
                    onInvite: { Task { await submitInvite() } },
                    onSave: { Task { await submitSettings() } },
                    onClose: { overlay = .none; banner = nil; inviteCodeOnce = nil }
                )
            case .createMoment, .guidedSetup, .masterData, .quickAdd, .fastSell, .stock, .none:
                EmptyView()
            }
    }

    @ViewBuilder
    private var setupFlow: some View {
        if overlay == .guidedSetup, let cid = selectedCompanyId, let type = setupType {
            BusinessGuidedSetupHost(
                companyId: cid,
                companyName: snapshot.selected?.displayName,
                type: type,
                existingDraft: resumeDraft.flatMap {
                    $0.momentType?.caseInsensitiveCompare(type.apiCode) == .orderedSame ? $0 : nil
                },
                onBack: { overlay = .createMoment },
                onClose: {
                    overlay = .none
                    setupType = nil
                    Task { await refresh(selectId: cid) }
                },
                onDiscarded: {
                    resumeDraft = nil
                    setupType = nil
                    overlay = .none
                },
                onActivated: { activated in
                    selectedMomentId = activated.momentId
                    showLanding = true
                    setupType = nil
                    resumeDraft = nil
                    overlay = .none
                    Task { await refresh(selectId: cid) }
                }
            )
            .id(type.apiCode + (resumeDraft?.momentId ?? "new"))
        } else if overlay == .createMoment, selectedCompanyId != nil {
            BusinessCreateMomentHost(
                companyName: snapshot.selected?.displayName,
                canCreate: isOwnerOrAdmin(snapshot.selected?.viewerRoleCode),
                resumeDraftType: resumeDraft.flatMap { BusinessMomentCatalog.byApiCode($0.momentType ?? "")?.type },
                resumeDraftName: resumeDraft?.displayName,
                onBack: { overlay = .none },
                onClose: { overlay = .none; setupType = nil },
                onSelectType: { type in
                    setupType = type
                    resumeDraft = nil
                    overlay = .guidedSetup
                },
                onResumeDraft: {
                    if let draft = resumeDraft {
                        setupType = BusinessMomentCatalog.byApiCode(draft.momentType ?? "")?.type ?? .tradingDistribution
                        overlay = .guidedSetup
                    }
                }
            )
        } else {
            Color.clear.onAppear {
                overlay = overlay == .guidedSetup ? .createMoment : .none
            }
        }
    }

    private var chrome: some View {
        HStack(spacing: 8) {
            Button { overlay = .switcher } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text("COMPANY WORKSPACE")
                        .font(.jakarta(11, weight: .medium))
                        .foregroundStyle(MomentraTokens.muted)
                    Text(snapshot.selected?.displayName?.nilIfEmpty ?? (companies.isEmpty ? "No company yet" : "Select company"))
                        .font(.jakarta(15, weight: .semibold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    if let role = snapshot.selected?.viewerRoleCode, !role.isEmpty {
                        Text(role)
                            .font(.jakarta(11))
                            .foregroundStyle(MomentraTokens.business)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(.plain)

            chromeChip("Switch") { overlay = .switcher }
            chromeChip("Settings") {
                if snapshot.selected != nil { overlay = .settings }
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(UnifiedObsidian.topBar)
    }

    private func chromeChip(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.jakarta(12, weight: .semibold))
                .foregroundStyle(title == "Switch" ? MomentraTokens.business : UnifiedObsidian.textSecondary)
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(UnifiedObsidian.control)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    @ViewBuilder
    private var content: some View {
        switch snapshot.kind {
        case .loading:
            VStack(spacing: 12) {
                ProgressView().tint(MomentraTokens.business)
                Text("Loading company workspace…")
                    .font(.jakarta(13))
                    .foregroundStyle(MomentraTokens.muted)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        case .runtimeUnavailable, .recoverableError, .unauthorized, .offline, .sessionExpired,
             .companySuspended, .companyArchivedUnavailable:
            BusinessStatusPanel(
                title: statusTitle(snapshot.kind),
                detail: snapshot.message ?? "This is not an empty company state. Fix the cause and retry.",
                retryLabel: "Retry",
                onRetry: { Task { await refresh() } },
                onCreate: nil,
                onJoin: nil
            )
        case .multiCompanyNoSelection:
            BusinessStatusPanel(
                title: "Choose a company",
                detail: "You belong to more than one company. Select a workspace to continue.",
                retryLabel: "Open company switcher",
                onRetry: { overlay = .switcher },
                onCreate: { overlay = .createCompany },
                onJoin: { overlay = .joinCompany }
            )
        case .noCompany, .pendingInvitationHint:
            BusinessEmptyHost(
                destination: destination,
                identity: identity,
                onRequestCreateCompany: { overlay = .createCompany },
                onRequestJoinCompany: { overlay = .joinCompany }
            )
        case .singleCompanyNoMoments, .multiCompanySelectedNoMoments:
            BusinessEmptyHost(
                destination: destination,
                identity: identity,
                forcedScenario: .noActiveMoment,
                companyReadyId: snapshot.selected?.companyId,
                onRequestCreateMoment: {
                    resumeDraft = snapshot.moments.first {
                        $0.lifecycleStatus?.caseInsensitiveCompare("DRAFT") == .orderedSame
                            || $0.setupStatus?.caseInsensitiveCompare("DRAFT") == .orderedSame
                    }
                    overlay = .createMoment
                }
            )
        case .singleCompanyWithMoments, .multiCompanySelectedWithMoments:
            let active = snapshot.moments.first { $0.momentId == selectedMomentId }
                ?? snapshot.moments.first { $0.lifecycleStatus?.caseInsensitiveCompare("ACTIVE") == .orderedSame }
            if showLanding, let active {
                BusinessMomentLanding(
                    companyId: snapshot.selected?.companyId ?? selectedCompanyId ?? "",
                    companyName: snapshot.selected?.displayName,
                    currencyCode: snapshot.selected?.baseCurrencyCode ?? "INR",
                    moment: active,
                    moments: snapshot.moments,
                    destination: destination,
                    onSwitchMoment: {
                        selectedMomentId = $0
                        showLanding = true
                    },
                    onCreateAnother: {
                        showLanding = false
                        resumeDraft = nil
                        overlay = .createMoment
                    },
                    onQuickAdd: {
                        selectedMomentId = active.momentId
                        quickAddInitialAction = nil
                        quickAddPreferredMode = nil
                        overlay = .quickAdd
                    },
                    onQuickAddAction: { action in
                        selectedMomentId = active.momentId
                        quickAddInitialAction = action
                        quickAddPreferredMode = nil
                        overlay = .quickAdd
                    },
                    onRetailQuickAdd: { action, mode in
                        selectedMomentId = active.momentId
                        quickAddInitialAction = action
                        quickAddPreferredMode = mode
                        overlay = .quickAdd
                    },
                    onFastSell: {
                        selectedMomentId = active.momentId
                        overlay = .fastSell
                    },
                    onStock: {
                        selectedMomentId = active.momentId
                        overlay = .stock
                    },
                    onMasterData: {
                        selectedMomentId = active.momentId
                        overlay = .masterData
                    },
                    onBackToCompany: { showLanding = false }
                )
            } else {
                BusinessCompanyOverview(
                    company: snapshot.selected,
                    moments: snapshot.moments,
                    destination: destination,
                    selectedMomentId: selectedMomentId,
                    note: banner,
                    onOpenMoment: {
                        selectedMomentId = $0
                        showLanding = true
                    },
                    onOpenSharedModules: { overlay = .sharedModules }
                )
            }
        }
    }

    private func statusTitle(_ kind: BusinessEntryKind) -> String {
        switch kind {
        case .runtimeUnavailable: return "Business unavailable"
        case .unauthorized: return "Access denied"
        case .offline: return "Offline"
        case .sessionExpired: return "Session expired"
        case .companySuspended: return "Membership suspended"
        case .companyArchivedUnavailable: return "Company unavailable"
        default: return "Something went wrong"
        }
    }

    private func bumpGeneration() {
        generation += 1
        moments = []
        memberships = []
        selectedMomentId = nil
        inviteCodeOnce = nil
        banner = nil
        showLanding = false
        setupType = nil
        resumeDraft = nil
    }

    @MainActor
    private func refresh(selectId: String? = nil) async {
        let genAtStart = generation
        loading = true
        error = nil
        offline = false
        do {
            let foundation = try await BusinessAPI.foundation()
            if genAtStart != generation { return }
            runtimeInactive = foundation.runtimeEnabled == false
            if runtimeInactive {
                loading = false
                return
            }
            let items = try await BusinessAPI.listCompanies()
            if genAtStart != generation { return }
            companies = items
            let pick = (selectId ?? selectedCompanyId).flatMap { id in items.first { $0.companyId == id }?.companyId }
                ?? items.first?.companyId
            selectedCompanyId = pick
            if let pick {
                try? await BusinessAPI.selectContext(companyId: pick)
                if genAtStart != generation { return }
                moments = (try? await BusinessAPI.listMoments(companyId: pick)) ?? []
                memberships = (try? await BusinessAPI.listMemberships(companyId: pick)) ?? []
                if let company = items.first(where: { $0.companyId == pick }) {
                    settingsName = company.displayName ?? ""
                    settingsVersion = company.version ?? 1
                }
            } else {
                moments = []
                memberships = []
            }
        } catch {
            if genAtStart != generation { return }
            if let biz = error as? BusinessAPIError, case .runtimeInactive = biz {
                runtimeInactive = true
            }
            self.error = error
        }
        loading = false
    }

    @MainActor
    private func submitCreate() async {
        saving = true
        banner = nil
        defer { saving = false }
        do {
            let companyId = try await BusinessAPI.createCompany(
                displayName: createName,
                baseCurrencyCode: createCurrency,
                countryCode: createCountry
            )
            overlay = .none
            createName = ""
            bumpGeneration()
            await refresh(selectId: companyId)
        } catch {
            banner = error.localizedDescription
        }
    }

    @MainActor
    private func submitJoin() async {
        saving = true
        banner = nil
        defer { saving = false }
        do {
            let companyId = try await BusinessAPI.acceptInvite(code: joinCode)
            overlay = .none
            joinCode = ""
            bumpGeneration()
            await refresh(selectId: companyId)
        } catch {
            banner = error.localizedDescription
        }
    }

    @MainActor
    private func submitInvite() async {
        guard let companyId = selectedCompanyId else { return }
        saving = true
        banner = nil
        defer { saving = false }
        do {
            let code = try await BusinessAPI.inviteMember(companyId: companyId)
            inviteCodeOnce = code
            banner = (code?.isEmpty == false)
                ? "Invite code (copy now): \(code!)"
                : "Invite created. Code is only shown once; replay responses redact it."
        } catch {
            banner = error.localizedDescription
        }
    }

    @MainActor
    private func submitSettings() async {
        guard let companyId = selectedCompanyId else { return }
        saving = true
        banner = nil
        defer { saving = false }
        do {
            try await BusinessAPI.updateDisplayName(
                companyId: companyId,
                displayName: settingsName,
                expectedVersion: settingsVersion
            )
            banner = "Settings saved."
            await refresh(selectId: companyId)
        } catch {
            banner = error.localizedDescription
        }
    }
}

private func isOwnerOrAdmin(_ role: String?) -> Bool {
    let r = (role ?? "").uppercased()
    return r.contains("OWNER") || r.contains("ADMIN")
}

private extension String {
    var nilIfEmpty: String? { isEmpty ? nil : self }
}

private struct BusinessStatusPanel: View {
    let title: String
    let detail: String
    var retryLabel: String = "Retry"
    let onRetry: () -> Void
    let onCreate: (() -> Void)?
    let onJoin: (() -> Void)?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(title)
                    .font(.jakarta(22, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text(detail)
                    .font(.jakarta(14))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                MomentraPrimaryButton(title: retryLabel, action: onRetry)
                if let onCreate {
                    MomentraSecondaryButton(title: "Create company", action: onCreate)
                }
                if let onJoin {
                    MomentraSecondaryButton(title: "Join with invite code", action: onJoin)
                }
            }
            .padding(16)
        }
    }
}

private struct BusinessCompanyOverview: View {
    let company: BizCompanySummary?
    let moments: [BizMoment]
    let destination: ShellDestination
    let selectedMomentId: String?
    let note: String?
    let onOpenMoment: (String) -> Void
    var onOpenSharedModules: (() -> Void)? = nil

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("COMPANY OVERVIEW")
                    .font(.jakarta(11, weight: .medium))
                    .foregroundStyle(MomentraTokens.muted)
                Text(company?.displayName ?? "Company")
                    .font(.jakarta(24, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text("Company-level overview stays separate from Moment Pulse. No invented balances.")
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                if let onOpenSharedModules {
                    Button("Shared modules", action: onOpenSharedModules)
                        .font(.jakarta(13, weight: .semibold))
                        .foregroundStyle(UnifiedObsidian.canvas)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .background(MomentraTokens.business)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    Text("Action Center · Search · Connected · Reports · Documents · Intelligence")
                        .font(.jakarta(11))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
                Text("Active Moments")
                    .font(.jakarta(15, weight: .semibold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                if moments.isEmpty {
                    Text("No Moments in this company.")
                        .font(.jakarta(13))
                        .foregroundStyle(MomentraTokens.muted)
                } else {
                    ForEach(moments) { moment in
                        let selected = moment.momentId == selectedMomentId
                        Button { onOpenMoment(moment.momentId) } label: {
                            VStack(alignment: .leading, spacing: 4) {
                                Text(moment.displayName ?? "Moment")
                                    .font(.jakarta(15, weight: .semibold))
                                    .foregroundStyle(UnifiedObsidian.textPrimary)
                                Text([moment.momentType, moment.lifecycleStatus].compactMap { $0 }.joined(separator: " · "))
                                    .font(.jakarta(12))
                                    .foregroundStyle(MomentraTokens.muted)
                            }
                            .padding(14)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(selected ? MomentraTokens.business.opacity(0.16) : UnifiedObsidian.raised)
                            .overlay(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(selected ? MomentraTokens.business : UnifiedObsidian.border, lineWidth: 1)
                            )
                            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                        }
                        .buttonStyle(.plain)
                    }
                }
                Text("Shell tab: \(destination.rawValue). Industry hubs ship from NXT-B02 onward.")
                    .font(.jakarta(12))
                    .foregroundStyle(MomentraTokens.muted)
                if let note {
                    Text(note)
                        .font(.jakarta(12))
                        .foregroundStyle(MomentraTokens.business)
                }
            }
            .padding(12)
        }
    }
}
