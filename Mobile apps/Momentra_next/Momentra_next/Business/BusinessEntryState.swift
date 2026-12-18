import Foundation

enum BusinessEntryKind: Equatable {
    case loading
    case offline
    case sessionExpired
    case runtimeUnavailable
    case recoverableError
    case unauthorized
    case noCompany
    case pendingInvitationHint
    case singleCompanyNoMoments
    case singleCompanyWithMoments
    case multiCompanyNoSelection
    case multiCompanySelectedNoMoments
    case multiCompanySelectedWithMoments
    case companySuspended
    case companyArchivedUnavailable
}

struct BusinessWorkspaceSnapshot: Equatable {
    var kind: BusinessEntryKind
    var companies: [BizCompanySummary] = []
    var selected: BizCompanySummary? = nil
    var moments: [BizMoment] = []
    var message: String? = nil
    var generation: Int64 = 0
}

enum BusinessEntryResolver {
    static func resolve(
        loading: Bool,
        offline: Bool,
        sessionExpired: Bool,
        runtimeInactive: Bool,
        error: Error?,
        companies: [BizCompanySummary],
        selectedCompanyId: String?,
        moments: [BizMoment],
        generation: Int64
    ) -> BusinessWorkspaceSnapshot {
        if loading {
            return BusinessWorkspaceSnapshot(kind: .loading, generation: generation)
        }
        if sessionExpired {
            return BusinessWorkspaceSnapshot(
                kind: .sessionExpired,
                message: "Session expired. Sign in again.",
                generation: generation
            )
        }
        if offline {
            return BusinessWorkspaceSnapshot(
                kind: .offline,
                message: "You appear offline. Business workspace needs a connection.",
                generation: generation
            )
        }
        if let bizError = error as? BusinessAPIError {
            switch bizError {
            case .runtimeInactive(let message):
                return BusinessWorkspaceSnapshot(kind: .runtimeUnavailable, message: message, generation: generation)
            case .unauthorized(let message):
                return BusinessWorkspaceSnapshot(kind: .unauthorized, message: message, generation: generation)
            case .notFound(let message), .conflict(let message), .failed(let message):
                return BusinessWorkspaceSnapshot(kind: .recoverableError, message: message, generation: generation)
            }
        } else if let error {
            return BusinessWorkspaceSnapshot(
                kind: .recoverableError,
                message: error.localizedDescription,
                generation: generation
            )
        }
        if runtimeInactive {
            return BusinessWorkspaceSnapshot(
                kind: .runtimeUnavailable,
                message: "Business runtime is inactive. Capabilities fail closed.",
                generation: generation
            )
        }
        if companies.isEmpty {
            return BusinessWorkspaceSnapshot(kind: .noCompany, companies: companies, generation: generation)
        }
        let selected = selectedCompanyId.flatMap { id in companies.first { $0.companyId == id } }
        if companies.count > 1 && selected == nil {
            return BusinessWorkspaceSnapshot(
                kind: .multiCompanyNoSelection,
                companies: companies,
                generation: generation
            )
        }
        let company = selected ?? companies[0]
        switch company.status?.uppercased() {
        case "SUSPENDED":
            return BusinessWorkspaceSnapshot(
                kind: .companySuspended,
                companies: companies,
                selected: company,
                message: "This company membership is suspended.",
                generation: generation
            )
        case "CLOSED":
            return BusinessWorkspaceSnapshot(
                kind: .companyArchivedUnavailable,
                companies: companies,
                selected: company,
                message: "This company is closed or unavailable.",
                generation: generation
            )
        default:
            break
        }
        let activeMoments = moments.filter {
            let life = ($0.lifecycleStatus ?? "").uppercased()
            return !["ARCHIVED", "CLOSED", "CANCELLED", "DELETED"].contains(life)
        }
        let kind: BusinessEntryKind
        if companies.count == 1 {
            kind = activeMoments.isEmpty ? .singleCompanyNoMoments : .singleCompanyWithMoments
        } else {
            kind = activeMoments.isEmpty ? .multiCompanySelectedNoMoments : .multiCompanySelectedWithMoments
        }
        return BusinessWorkspaceSnapshot(
            kind: kind,
            companies: companies,
            selected: company,
            moments: moments,
            generation: generation
        )
    }
}
