import Foundation

enum BusinessAPIError: Error, LocalizedError {
    case runtimeInactive(String)
    case unauthorized(String)
    case notFound(String)
    case conflict(String)
    case failed(String)

    var errorDescription: String? {
        switch self {
        case .runtimeInactive(let m), .unauthorized(let m), .notFound(let m), .conflict(let m), .failed(let m):
            return m
        }
    }

    static func from(status: Int, message: String) -> BusinessAPIError {
        let cleaned = humanizeBizErrorBody(message, status: status)
        switch status {
        case 401, 403: return .unauthorized(cleaned.isEmpty ? "Access denied" : cleaned)
        case 404: return .notFound(cleaned.isEmpty ? "Not found" : cleaned)
        case 409: return .conflict(cleaned.isEmpty ? "Conflict" : cleaned)
        case 501, 503: return .runtimeInactive(cleaned.isEmpty ? "Business runtime unavailable" : cleaned)
        default: return .failed(cleaned.isEmpty ? "Business request failed (\(status))" : cleaned)
        }
    }
}

/// Never surface Express/HTML error pages in the Business shell.
private func humanizeBizErrorBody(_ raw: String, status: Int) -> String {
    let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !trimmed.isEmpty else { return "" }
    if trimmed.hasPrefix("{"),
       let data = trimmed.data(using: .utf8),
       let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
       let message = obj["message"] as? String,
       !message.isEmpty {
        return message
    }
    var plain = trimmed
    if let preRange = trimmed.range(of: #"(?is)<pre[^>]*>(.*?)</pre>"#, options: .regularExpression) {
        plain = String(trimmed[preRange])
            .replacingOccurrences(of: #"(?is)</?pre[^>]*>"#, with: "", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    } else if trimmed.localizedCaseInsensitiveContains("<html") || trimmed.localizedCaseInsensitiveContains("<!DOCTYPE") {
        plain = trimmed
            .replacingOccurrences(of: #"(?is)<[^>]+>"#, with: " ", options: .regularExpression)
            .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespacesAndNewlines)
    }
    if plain.localizedCaseInsensitiveContains("Cannot GET /v1/biz")
        || plain.localizedCaseInsensitiveContains("Cannot POST /v1/biz")
        || plain.localizedCaseInsensitiveContains("Cannot PATCH /v1/biz") {
        return "Business workspace API is not available on this server yet (HTTP \(status))."
    }
    if plain.count > 240 {
        return String(plain.prefix(240)).trimmingCharacters(in: .whitespacesAndNewlines) + "…"
    }
    return plain
}

struct BizCompanySummary: Identifiable, Equatable {
    let companyId: String
    let displayName: String?
    let baseCurrencyCode: String?
    let status: String?
    let version: Int?
    let viewerRoleCode: String?
    let membershipId: String?

    var id: String { companyId }

    static func parse(_ dict: [String: Any]) -> BizCompanySummary? {
        guard let companyId = dict["companyId"] as? String, !companyId.isEmpty else { return nil }
        return BizCompanySummary(
            companyId: companyId,
            displayName: dict["displayName"] as? String,
            baseCurrencyCode: dict["baseCurrencyCode"] as? String,
            status: dict["status"] as? String,
            version: dict["version"] as? Int,
            viewerRoleCode: dict["viewerRoleCode"] as? String,
            membershipId: dict["membershipId"] as? String
        )
    }
}

struct BizMembership: Identifiable, Equatable {
    let membershipId: String
    let companyId: String?
    let userId: String?
    let roleCode: String?
    let status: String?
    let version: Int?

    var id: String { membershipId }

    static func parse(_ dict: [String: Any]) -> BizMembership? {
        guard let membershipId = dict["membershipId"] as? String, !membershipId.isEmpty else { return nil }
        return BizMembership(
            membershipId: membershipId,
            companyId: dict["companyId"] as? String,
            userId: dict["userId"] as? String,
            roleCode: dict["roleCode"] as? String,
            status: dict["status"] as? String,
            version: dict["version"] as? Int
        )
    }
}

struct BizMoment: Identifiable, Equatable {
    let momentId: String
    let companyId: String?
    let momentType: String?
    let displayName: String?
    let lifecycleStatus: String?
    let setupStatus: String?
    let operatingModel: String?
    let version: Int?
    let setupConfig: [String: Any]?

    var id: String { momentId }

    static func == (lhs: BizMoment, rhs: BizMoment) -> Bool {
        lhs.momentId == rhs.momentId
            && lhs.companyId == rhs.companyId
            && lhs.momentType == rhs.momentType
            && lhs.displayName == rhs.displayName
            && lhs.lifecycleStatus == rhs.lifecycleStatus
            && lhs.setupStatus == rhs.setupStatus
            && lhs.operatingModel == rhs.operatingModel
            && lhs.version == rhs.version
    }

    static func parse(_ dict: [String: Any]) -> BizMoment? {
        guard let momentId = dict["momentId"] as? String, !momentId.isEmpty else { return nil }
        return BizMoment(
            momentId: momentId,
            companyId: dict["companyId"] as? String,
            momentType: dict["momentType"] as? String,
            displayName: dict["displayName"] as? String,
            lifecycleStatus: dict["lifecycleStatus"] as? String,
            setupStatus: dict["setupStatus"] as? String,
            operatingModel: dict["operatingModel"] as? String,
            version: dict["version"] as? Int,
            setupConfig: dict["setupConfig"] as? [String: Any]
        )
    }
}

struct BizSetupValidate: Equatable {
    let valid: Bool
    let errors: [String]

    static func parse(_ dict: [String: Any]) -> BizSetupValidate {
        BizSetupValidate(
            valid: (dict["valid"] as? Bool) ?? false,
            errors: dict["errors"] as? [String] ?? []
        )
    }
}

struct BizMomentCapabilities: Equatable {
    let momentId: String?
    let companyId: String?
    let momentType: String?
    let enabledCapabilities: [String]
    let availableActions: [String]
    let permittedActions: [String]

    static func parse(_ dict: [String: Any]) -> BizMomentCapabilities {
        BizMomentCapabilities(
            momentId: dict["momentId"] as? String,
            companyId: dict["companyId"] as? String,
            momentType: dict["momentType"] as? String,
            enabledCapabilities: dict["enabledCapabilities"] as? [String] ?? [],
            availableActions: dict["availableActions"] as? [String] ?? [],
            permittedActions: dict["permittedActions"] as? [String] ?? []
        )
    }
}

struct BizChannel: Identifiable, Equatable {
    let channelId: String
    let companyId: String?
    let displayName: String?
    let channelKind: String?
    let status: String?

    var id: String { channelId }

    static func parse(_ dict: [String: Any]) -> BizChannel? {
        guard let channelId = dict["channelId"] as? String, !channelId.isEmpty else { return nil }
        return BizChannel(
            channelId: channelId,
            companyId: dict["companyId"] as? String,
            displayName: dict["displayName"] as? String,
            channelKind: dict["channelKind"] as? String,
            status: dict["status"] as? String
        )
    }
}

struct BizObligation: Identifiable, Equatable {
    let obligationId: String
    let companyId: String?
    let momentId: String?
    let obligationKind: String?
    let partyId: String?
    let currencyCode: String?
    let originalAmount: String?
    let outstandingAmount: String?
    let status: String?
    let dueOn: String?
    let accountingCompleteness: String?
    let settlementEligible: Bool?

    var id: String { obligationId }

    static func parse(_ dict: [String: Any]) -> BizObligation? {
        guard let obligationId = dict["obligationId"] as? String, !obligationId.isEmpty else { return nil }
        return BizObligation(
            obligationId: obligationId,
            companyId: dict["companyId"] as? String,
            momentId: dict["momentId"] as? String,
            obligationKind: dict["obligationKind"] as? String,
            partyId: dict["partyId"] as? String,
            currencyCode: dict["currencyCode"] as? String,
            originalAmount: dict["originalAmount"] as? String,
            outstandingAmount: dict["outstandingAmount"] as? String,
            status: dict["status"] as? String,
            dueOn: dict["dueOn"] as? String,
            accountingCompleteness: dict["accountingCompleteness"] as? String,
            settlementEligible: dict["settlementEligible"] as? Bool
        )
    }
}

struct BizApprovalRequest: Identifiable, Equatable {
    let approvalRequestId: String
    let companyId: String?
    let momentId: String?
    let actionCode: String?
    let status: String?
    let submittedByUserId: String?
    let createdAt: String?
    let version: Int?

    var id: String { approvalRequestId }

    static func parse(_ dict: [String: Any]) -> BizApprovalRequest? {
        guard let id = dict["approvalRequestId"] as? String, !id.isEmpty else { return nil }
        return BizApprovalRequest(
            approvalRequestId: id,
            companyId: dict["companyId"] as? String,
            momentId: dict["momentId"] as? String,
            actionCode: dict["actionCode"] as? String,
            status: dict["status"] as? String,
            submittedByUserId: dict["submittedByUserId"] as? String,
            createdAt: dict["createdAt"] as? String,
            version: dict["version"] as? Int
        )
    }
}

enum BusinessAPI {
    static func foundation() async throws -> (runtimeEnabled: Bool, status: String?) {
        do {
            let data = try await getJSON("v1/biz/foundation")
            let enabled = (data["runtimeEnabled"] as? Bool) ?? true
            return (enabled, data["status"] as? String)
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func listCompanies() async throws -> [BizCompanySummary] {
        do {
            let data = try await getJSON("v1/biz/companies")
            let items = data["items"] as? [[String: Any]] ?? []
            return items.compactMap(BizCompanySummary.parse)
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func createCompany(
        displayName: String,
        baseCurrencyCode: String = "INR",
        countryCode: String? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> String {
        var settings: [String: Any] = [:]
        if let countryCode, !countryCode.isEmpty {
            settings["countryCode"] = countryCode.uppercased()
        }
        var body: [String: Any] = [
            "displayName": displayName.trimmingCharacters(in: .whitespacesAndNewlines),
            "baseCurrencyCode": baseCurrencyCode.uppercased(),
        ]
        if !settings.isEmpty { body["settings"] = settings }
        do {
            let data = try await PersonalAPI.postJSON("v1/biz/companies", body: body, idempotencyKey: idempotencyKey)
            guard let companyId = data["companyId"] as? String, !companyId.isEmpty else {
                throw BusinessAPIError.failed("Company create response missing companyId")
            }
            return companyId
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func selectContext(companyId: String) async throws {
        do {
            _ = try await PersonalAPI.postJSON(
                "v1/biz/companies/\(companyId)/context",
                body: [:],
                idempotencyKey: UUID().uuidString
            )
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func updateDisplayName(companyId: String, displayName: String, expectedVersion: Int) async throws {
        do {
            _ = try await PersonalAPI.patchJSON(
                "v1/biz/companies/\(companyId)/settings",
                body: [
                    "displayName": displayName.trimmingCharacters(in: .whitespacesAndNewlines),
                    "expectedVersion": expectedVersion,
                ],
                idempotencyKey: UUID().uuidString
            )
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func listMemberships(companyId: String) async throws -> [BizMembership] {
        do {
            let data = try await getJSON("v1/biz/companies/\(companyId)/memberships")
            let items = data["items"] as? [[String: Any]] ?? []
            return items.compactMap(BizMembership.parse)
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func inviteMember(companyId: String, roleCode: String = "ROLE-TPL-VIEWER") async throws -> String? {
        do {
            let data = try await PersonalAPI.postJSON(
                "v1/biz/companies/\(companyId)/invites",
                body: ["roleCode": roleCode, "expiresInHours": 168],
                idempotencyKey: UUID().uuidString
            )
            return data["inviteCode"] as? String
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func acceptInvite(code: String) async throws -> String {
        do {
            let data = try await PersonalAPI.postJSON(
                "v1/biz/company-invites/\(code.trimmingCharacters(in: .whitespacesAndNewlines))/accept",
                body: [:],
                idempotencyKey: UUID().uuidString
            )
            guard let companyId = data["companyId"] as? String, !companyId.isEmpty else {
                throw BusinessAPIError.failed("Invite accepted but company id missing")
            }
            return companyId
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func listMoments(companyId: String) async throws -> [BizMoment] {
        do {
            let data = try await getJSON("v1/biz/companies/\(companyId)/moments?limit=50")
            let items = data["items"] as? [[String: Any]] ?? []
            return items.compactMap(BizMoment.parse)
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func createSetupDraft(
        companyId: String,
        momentType: String,
        displayName: String,
        description: String? = nil,
        operatingModel: String? = nil,
        setupConfig: [String: Any] = [:],
        idempotencyKey: String = UUID().uuidString
    ) async throws -> BizMoment {
        var body: [String: Any] = [
            "momentType": momentType,
            "displayName": displayName.trimmingCharacters(in: .whitespacesAndNewlines),
            "accessMode": "COMPANY",
            "setupConfig": setupConfig,
        ]
        if let description, !description.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            body["description"] = description.trimmingCharacters(in: .whitespacesAndNewlines)
        }
        if let operatingModel, !operatingModel.isEmpty {
            body["operatingModel"] = operatingModel
        }
        do {
            let data = try await PersonalAPI.postJSON(
                "v1/biz/companies/\(companyId)/setup-drafts",
                body: body,
                idempotencyKey: idempotencyKey
            )
            guard let moment = BizMoment.parse(data) else {
                throw BusinessAPIError.failed("Setup draft response missing momentId")
            }
            return moment
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func updateSetup(
        momentId: String,
        companyId: String,
        displayName: String? = nil,
        description: String? = nil,
        operatingModel: String? = nil,
        setupConfig: [String: Any]? = nil,
        expectedVersion: Int? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> BizMoment {
        var body: [String: Any] = ["companyId": companyId]
        if let displayName {
            let trimmed = displayName.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty { body["displayName"] = trimmed }
        }
        if let description {
            let trimmed = description.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty { body["description"] = trimmed }
        }
        if let operatingModel {
            let trimmed = operatingModel.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty { body["operatingModel"] = trimmed }
        }
        if let setupConfig { body["setupConfig"] = setupConfig }
        if let expectedVersion { body["expectedVersion"] = expectedVersion }
        do {
            let data = try await PersonalAPI.patchJSON(
                "v1/biz/moments/\(momentId)/setup",
                body: body,
                idempotencyKey: idempotencyKey
            )
            guard let moment = BizMoment.parse(data) else {
                throw BusinessAPIError.failed("Setup update response missing momentId")
            }
            return moment
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func validateSetup(momentId: String, companyId: String) async throws -> BizSetupValidate {
        do {
            let data = try await PersonalAPI.postJSON(
                "v1/biz/moments/\(momentId)/setup/validate",
                body: ["companyId": companyId],
                idempotencyKey: UUID().uuidString
            )
            return BizSetupValidate.parse(data)
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    static func activateMoment(
        momentId: String,
        companyId: String,
        expectedVersion: Int? = nil,
        idempotencyKey: String = UUID().uuidString
    ) async throws -> BizMoment {
        var body: [String: Any] = ["companyId": companyId]
        if let expectedVersion { body["expectedVersion"] = expectedVersion }
        do {
            let data = try await PersonalAPI.postJSON(
                "v1/biz/moments/\(momentId)/activate",
                body: body,
                idempotencyKey: idempotencyKey
            )
            guard let moment = BizMoment.parse(data) else {
                throw BusinessAPIError.failed("Activation response missing momentId")
            }
            return moment
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    // MARK: - Master data & commands (NXT-B03)

    static func searchProducts(
        companyId: String,
        momentId: String,
        q: String? = nil,
        status: String? = "ACTIVE",
        categoryId: String? = nil
    ) async throws -> [[String: Any]] {
        var path = "v1/biz/moments/\(momentId)/products?companyId=\(companyId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? companyId)&limit=50"
        if let q, !q.isEmpty { path += "&q=\(q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? q)" }
        if let status { path += "&status=\(status)" }
        if let categoryId, !categoryId.isEmpty {
            path += "&categoryId=\(categoryId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? categoryId)"
        }
        let data = try await getJSON(path)
        return (data["items"] as? [[String: Any]]) ?? []
    }

    static func searchCategories(companyId: String, momentId: String, q: String? = nil, status: String? = "ACTIVE") async throws -> [[String: Any]] {
        var path = "v1/biz/moments/\(momentId)/categories?companyId=\(companyId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? companyId)&limit=50"
        if let q, !q.isEmpty { path += "&q=\(q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? q)" }
        if let status { path += "&status=\(status)" }
        let data = try await getJSON(path)
        return (data["items"] as? [[String: Any]]) ?? []
    }

    static func searchParties(companyId: String, momentId: String, q: String? = nil, role: String? = nil, status: String? = "ACTIVE") async throws -> [[String: Any]] {
        var path = "v1/biz/moments/\(momentId)/parties?companyId=\(companyId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? companyId)&limit=50"
        if let q, !q.isEmpty { path += "&q=\(q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? q)" }
        if let role { path += "&role=\(role)" }
        if let status { path += "&status=\(status)" }
        let data = try await getJSON(path)
        return (data["items"] as? [[String: Any]]) ?? []
    }

    static func searchLocations(companyId: String, momentId: String, q: String? = nil, status: String? = "ACTIVE") async throws -> [[String: Any]] {
        var path = "v1/biz/moments/\(momentId)/locations?companyId=\(companyId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? companyId)&limit=50"
        if let q, !q.isEmpty { path += "&q=\(q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? q)" }
        if let status { path += "&status=\(status)" }
        let data = try await getJSON(path)
        return (data["items"] as? [[String: Any]]) ?? []
    }

    static func listUoms(companyId: String) async throws -> [[String: Any]] {
        let data = try await getJSON("v1/biz/companies/\(companyId)/uoms?limit=100")
        return (data["items"] as? [[String: Any]]) ?? []
    }

    static func listAccounts(companyId: String, enabledOnly: Bool = true) async throws -> [[String: Any]] {
        let data = try await getJSON("v1/biz/companies/\(companyId)/accounts?enabledOnly=\(enabledOnly)")
        return (data["items"] as? [[String: Any]]) ?? []
    }

    // MARK: - Live Trading read projections (NXT-B04, existing /v1/biz routes only)

    static func getMomentCapabilities(companyId: String, momentId: String) async throws -> BizMomentCapabilities {
        let cid = companyId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? companyId
        let data = try await getJSON("v1/biz/moments/\(momentId)/capabilities?companyId=\(cid)")
        return BizMomentCapabilities.parse(data)
    }

    static func listChannels(companyId: String, momentId: String, status: String? = "ACTIVE") async throws -> [BizChannel] {
        let cid = companyId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? companyId
        var path = "v1/biz/moments/\(momentId)/channels?companyId=\(cid)&limit=50"
        if let status { path += "&status=\(status)" }
        let data = try await getJSON(path)
        let items = (data["items"] as? [[String: Any]]) ?? []
        return items.compactMap(BizChannel.parse)
    }

    static func listObligations(
        companyId: String,
        momentId: String? = nil,
        obligationKind: String? = nil,
        status: String? = nil
    ) async throws -> [BizObligation] {
        var query: [String] = []
        if let momentId { query.append("momentId=\(momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId)") }
        if let obligationKind { query.append("obligationKind=\(obligationKind)") }
        if let status { query.append("status=\(status)") }
        let suffix = query.isEmpty ? "" : "?\(query.joined(separator: "&"))"
        let data = try await getJSON("v1/biz/companies/\(companyId)/obligations\(suffix)")
        let items = (data["items"] as? [[String: Any]]) ?? []
        return items.compactMap(BizObligation.parse)
    }

    static func listApprovalQueue(
        companyId: String,
        momentId: String? = nil,
        status: String? = "PENDING"
    ) async throws -> [BizApprovalRequest] {
        var query: [String] = []
        if let momentId { query.append("momentId=\(momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId)") }
        if let status { query.append("status=\(status)") }
        let suffix = query.isEmpty ? "" : "?\(query.joined(separator: "&"))"
        let items = try await getJSONArray("v1/biz/companies/\(companyId)/approval-queue\(suffix)")
        return items.compactMap(BizApprovalRequest.parse)
    }

    static func getTradingPulse(companyId: String, momentId: String) async throws -> [String: Any] {
        let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
        return try await getJSON("v1/biz/companies/\(companyId)/trading-pulse?momentId=\(mid)")
    }

    static func getActionCenter(companyId: String, momentId: String? = nil) async throws -> [String: Any] {
        var path = "v1/biz/companies/\(companyId)/action-center"
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            path += "?momentId=\(mid)"
        }
        return try await getJSON(path)
    }

    static func getConnectedMoments(companyId: String, momentId: String? = nil) async throws -> [String: Any] {
        var path = "v1/biz/companies/\(companyId)/connected-moments"
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            path += "?momentId=\(mid)"
        }
        return try await getJSON(path)
    }

    static func companySearch(companyId: String, q: String, momentId: String? = nil) async throws -> [String: Any] {
        let encoded = q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? q
        var path = "v1/biz/companies/\(companyId)/search?q=\(encoded)"
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            path += "&momentId=\(mid)"
        }
        return try await getJSON(path)
    }

    static func getIntelligenceFacts(companyId: String, momentId: String? = nil) async throws -> [String: Any] {
        var path = "v1/biz/companies/\(companyId)/intelligence-facts"
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            path += "?momentId=\(mid)"
        }
        return try await getJSON(path)
    }

    /// NXT-B08.2/B08.3 — plans, targets, updates, documents, campaign execution.
    static func listBusinessPlans(companyId: String, momentId: String? = nil) async throws -> [String: Any] {
        var path = "v1/biz/companies/\(companyId)/plans"
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            path += "?momentId=\(mid)"
        }
        return try await getJSON(path)
    }

    static func listBusinessTargets(companyId: String, momentId: String? = nil, includeSuperseded: Bool = false) async throws -> [String: Any] {
        var path = "v1/biz/companies/\(companyId)/targets?includeSuperseded=\(includeSuperseded)"
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            path += "&momentId=\(mid)"
        }
        return try await getJSON(path)
    }

    static func listBusinessUpdates(companyId: String, momentId: String? = nil) async throws -> [String: Any] {
        var path = "v1/biz/companies/\(companyId)/updates"
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            path += "?momentId=\(mid)"
        }
        return try await getJSON(path)
    }

    static func listBusinessDocuments(companyId: String, momentId: String? = nil, categoryCode: String? = nil) async throws -> [String: Any] {
        var path = "v1/biz/companies/\(companyId)/documents"
        var q: [String] = []
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            q.append("momentId=\(mid)")
        }
        if let categoryCode {
            let c = categoryCode.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? categoryCode
            q.append("categoryCode=\(c)")
        }
        if !q.isEmpty { path += "?" + q.joined(separator: "&") }
        return try await getJSON(path)
    }

    static func getCampaignExecution(companyId: String, momentId: String? = nil) async throws -> [String: Any] {
        var path = "v1/biz/companies/\(companyId)/campaign-execution"
        if let momentId {
            let mid = momentId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? momentId
            path += "?momentId=\(mid)"
        }
        return try await getJSON(path)
    }

    static func postCommand(
        commandType: String,
        companyId: String,
        momentId: String?,
        payload: [String: Any] = [:],
        idempotencyKey: String = UUID().uuidString,
        clientCommandId: String? = nil
    ) async throws -> [String: Any] {
        var body: [String: Any] = [
            "commandType": commandType,
            "schemaVersion": "biz.v1",
            "companyId": companyId,
            "payload": payload,
        ]
        if let momentId { body["momentId"] = momentId }
        if let clientCommandId { body["clientCommandId"] = clientCommandId }
        do {
            return try await PersonalAPI.postJSON("v1/biz/commands", body: body, idempotencyKey: idempotencyKey)
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    private static func getJSON(_ path: String) async throws -> [String: Any] {
        do {
            return try await PersonalAPI.getJSON(path)
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    private static func getJSONArray(_ path: String) async throws -> [[String: Any]] {
        do {
            let any = try await PersonalAPI.getJSONAny(path)
            if let arr = any as? [[String: Any]] { return arr }
            if let dict = any as? [String: Any], let items = dict["items"] as? [[String: Any]] { return items }
            return []
        } catch let error as NSError {
            throw mapHTTP(error)
        }
    }

    private static func mapHTTP(_ error: NSError) -> Error {
        if error.domain == "MomentraNext" {
            return BusinessAPIError.from(status: error.code, message: error.localizedDescription)
        }
        if error.domain == NSURLErrorDomain {
            return BusinessAPIError.failed(error.localizedDescription)
        }
        return error
    }
}
