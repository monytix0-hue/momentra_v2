import Combine
import Foundation

struct PersonalAccount: Identifiable, Hashable {
    let id: String
    let name: String
    let type: String
    let currency: String
    var balanceLabel: String? = nil
}

struct PersonalMomentCard: Identifiable, Hashable {
    let id: String
    let title: String
    let status: String
    let typeCode: String
    var progressPercent: Int? = nil
}

struct PersonalPulseSnapshot {
    var attentionCount = 0
    var spendLabel = "—"
    var moneyHint = "Room in your spending plan — loading or empty"
    var workoutMinutes = 0
    var sleepMinutes: Int? = nil
    var comingUpTitle = "Make a little plan"
    var comingUpDate = "Nothing scheduled"
    var journeys: [PersonalMomentCard] = []
    var todayActivity: [String] = []
    var loadError: String? = nil
    var cold = true
}

struct PersonalLoadBundle {
    var pulse = PersonalPulseSnapshot()
    var activity: [PersonalActivityRow] = []
    var accounts: [PersonalAccount] = []
    var categories: [PersonalCategory] = PersonalTaxonomy.productionLife
    var moments: [PersonalMomentCard] = []
    var setupMomentId: String? = nil
    var attentionItems: [String] = []
    var errors: [String] = []
    var life: [String: Any]? = nil
    var memory: [String: Any]? = nil
}

@MainActor
final class PersonalRepository: ObservableObject {
    @Published var bundle = PersonalLoadBundle()
    @Published var loading = false
    private var didCompleteLoad = false
    private var loadWaiters: [CheckedContinuation<Void, Never>] = []

    func load() async {
        await load(forceReload: false)
    }

    func reload() async {
        await load(forceReload: true)
    }

    private func load(forceReload: Bool) async {
        if !forceReload && didCompleteLoad { return }
        if loading {
            await withCheckedContinuation { loadWaiters.append($0) }
            if !forceReload { return }
        }
        loading = true
        var errors: [String] = []
        async let pulse = safe("pulse") { try await PersonalAPI.getJSON("v1/personal/pulse") }
        async let activity = safe("activity") { try await PersonalAPI.getJSON("v1/personal/activity?limit=100") }
        async let accountsAny = safeAny("accounts") { try await PersonalAPI.getJSONAny("v1/financial-accounts") }
        async let cats = safe("categories") { try await PersonalAPI.getJSON("v1/finance/expense-categories") }
        async let moments = safe("moments") { try await PersonalAPI.getJSON("v1/personal/moments") }
        async let experience = safe("experience") { try await PersonalAPI.getJSON("v1/personal/experience") }
        async let attention = safe("attention") { try await PersonalAPI.getJSON("v1/personal/attention") }
        async let life = safe("life") { try await PersonalAPI.getJSON("v1/personal/life") }
        async let memory = safe("memory") { try await PersonalAPI.getJSON("v1/personal/memory") }

        let pulseJson = await pulse
        let activityJson = await activity
        let accountsJson = await accountsAny
        let catsJson = await cats
        let momentsJson = await moments
        let experienceJson = await experience
        let attentionJson = await attention
        let lifeJson = await life
        let memoryJson = await memory

        var next = PersonalLoadBundle()
        next.life = lifeJson
        next.memory = memoryJson
        next.accounts = parseAccountsAny(accountsJson)
        let apiCats = parseCategories(catsJson)
        next.categories = apiCats.contains(where: { $0.code.range(of: "^P[1-8]$", options: .regularExpression) != nil }) ? apiCats : PersonalTaxonomy.productionLife
        next.moments = parseMoments(momentsJson)
        next.activity = parseActivity(activityJson)
        next.setupMomentId = next.moments.first?.id
        next.attentionItems = ((attentionJson?["items"] as? [[String: Any]]) ?? []).compactMap { $0["title"] as? String ?? $0["message"] as? String }
        next.pulse = mapPulse(pulseJson, experienceJson, next.moments, next.activity, errors.first)
        next.errors = errors
        bundle = next
        loading = false
        didCompleteLoad = true
        let waiters = loadWaiters
        loadWaiters.removeAll()
        waiters.forEach { $0.resume() }

        func safe(_ label: String, _ block: () async throws -> [String: Any]) async -> [String: Any]? {
            do { return try await block() } catch {
                errors.append("\(label) unavailable")
                return nil
            }
        }
        func safeAny(_ label: String, _ block: () async throws -> Any) async -> Any? {
            do { return try await block() } catch {
                errors.append("\(label) unavailable")
                return nil
            }
        }
    }

    func createExpense(amount: String, currency: String, description: String, area: String, subcategory: String, effectiveAt: String, paymentSource: String?, note: String?, idem: String, accountId: String? = nil) async -> PersonalWriteResult {
        var body: [String: Any] = [
            "amount": amount,
            "currencyCode": currency.uppercased(),
            "lifeAreaCode": area,
            "lifeSubcategoryCode": subcategory,
            "effectiveAt": effectiveAt,
            "origin": "QUICK_ADD",
            "classificationSource": "manual",
        ]
        if !description.isEmpty { body["merchantName"] = String(description.prefix(500)) }
        if let paymentSource, !paymentSource.isEmpty { body["paymentSource"] = String(paymentSource.prefix(80)) }
        guard let accountId, accountId.count >= 32 else {
            return .failed("Select an account before saving this expense.")
        }
        body["financialAccountId"] = accountId
        if let note, !note.isEmpty { body["note"] = String(note.prefix(2000)) }
        do {
            let data = try await PersonalAPI.postJSON("v1/personal/expenses", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "expense")
        } catch {
            return .failed(PersonalAPI.writeMessage(error, label: "expense"))
        }
    }

    func createAccount(name: String, type: String, currency: String, idem: String) async -> PersonalWriteResult {
        do {
            let data = try await PersonalAPI.postJSON("v1/financial-accounts", body: [
                "accountName": name,
                "accountType": type,
                "currencyCode": currency.uppercased(),
            ], idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "account")
        } catch {
            return .failed("account could not be saved")
        }
    }

    func createIncome(momentId: String, amount: String, description: String, accountId: String?, idem: String) async -> PersonalWriteResult {
        guard let accountId, accountId.count >= 32 else {
            return .failed("Select an account before saving this income.")
        }
        var body: [String: Any] = ["amount": amount, "currencyCode": "INR", "financialAccountId": accountId]
        if !description.isEmpty { body["description"] = description }
        do {
            let data = try await PersonalAPI.postJSON("v1/moments/\(momentId)/income", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "income")
        } catch { return .failed(PersonalAPI.writeMessage(error, label: "income")) }
    }

    func createMovement(momentId: String, type: String, amount: String, accountId: String?, description: String, idem: String) async -> PersonalWriteResult {
        guard let accountId, accountId.count >= 32 else {
            return .failed("Select an account before saving this movement.")
        }
        var body: [String: Any] = ["movementType": type, "amount": amount, "currencyCode": "INR", "accountId": accountId]
        if !description.isEmpty { body["description"] = description }
        do {
            let data = try await PersonalAPI.postJSON("v1/moments/\(momentId)/movements", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "movement")
        } catch { return .failed(PersonalAPI.writeMessage(error, label: "movement")) }
    }

    func createObservation(momentId: String, observationType: String, activityTypeCode: String?, durationMinutes: Int?, feelingStateCode: String?, note: String?, idem: String) async -> PersonalWriteResult {
        var body: [String: Any] = ["observationType": observationType]
        if let activityTypeCode { body["activityTypeCode"] = activityTypeCode }
        if let durationMinutes { body["durationMinutes"] = durationMinutes }
        if let feelingStateCode { body["feelingStateCode"] = feelingStateCode }
        if let note, !note.isEmpty { body["note"] = note; body["textValue"] = note }
        do {
            let data = try await PersonalAPI.postJSON("v1/moments/\(momentId)/observations", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "observation")
        } catch { return .failed("observation could not be saved") }
    }

    func activateSetup(systemCode: String, title: String, idem: String) async -> PersonalWriteResult {
        do {
            let data = try await PersonalAPI.postJSON("v1/personal/setups/\(systemCode)/activate", body: ["title": title, "timezone": "UTC"], idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "setup")
        } catch { return .failed("setup could not be saved") }
    }

    func voidExpense(_ id: String, idem: String) async -> PersonalWriteResult {
        do {
            let data = try await PersonalAPI.postJSON("v1/personal/expenses/\(id)/void", body: [:], idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "void")
        } catch { return .failed("void could not be saved") }
    }

    func patchExpense(_ expenseId: String, area: String, subcategory: String, description: String?, note: String?, idem: String) async -> PersonalWriteResult {
        var body: [String: Any] = ["lifeAreaCode": area, "lifeSubcategoryCode": subcategory]
        if let description, !description.isEmpty { body["merchantName"] = String(description.prefix(500)) }
        if let note, !note.isEmpty { body["note"] = String(note.prefix(2000)) }
        do {
            let data = try await PersonalAPI.patchJSON("v1/personal/expenses/\(expenseId)", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "correct")
        } catch { return .failed("correct could not be saved") }
    }

    func refundExpense(_ expenseId: String, amount: String?, idem: String) async -> PersonalWriteResult {
        var body: [String: Any] = [:]
        if let amount, !amount.isEmpty { body["amount"] = amount }
        do {
            let data = try await PersonalAPI.postJSON("v1/personal/expenses/\(expenseId)/refund", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "refund")
        } catch { return .failed("refund could not be saved") }
    }

    func createLifestyle(momentId: String, title: String, note: String?, occurredAt: String, idem: String) async -> PersonalWriteResult {
        var body: [String: Any] = ["lifestyleContext": "EXPERIENCE", "title": title.isEmpty ? "Experience" : title, "occurredAt": occurredAt]
        if let note, !note.isEmpty { body["description"] = note }
        do {
            let data = try await PersonalAPI.postJSON("v1/moments/\(momentId)/lifestyle-activities", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "lifestyle")
        } catch { return .failed("experience could not be saved") }
    }

    func createRelationship(momentId: String, displayName: String, note: String?, occurredAt: String, idem: String) async -> PersonalWriteResult {
        var body: [String: Any] = ["activityKind": "CONNECTION", "displayName": displayName.isEmpty ? "Connection" : displayName, "occurredAt": occurredAt]
        if let note, !note.isEmpty { body["note"] = note }
        do {
            let data = try await PersonalAPI.postJSON("v1/moments/\(momentId)/relationship-activities", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "relationship")
        } catch { return .failed("connection could not be saved") }
    }

    func createFutureItem(momentId: String, kind: String, title: String, note: String?, idem: String) async -> PersonalWriteResult {
        var body: [String: Any] = ["kind": kind, "title": title.isEmpty ? kind : title]
        if let note, !note.isEmpty { body["description"] = note }
        do {
            let data = try await PersonalAPI.postJSON("v1/moments/\(momentId)/future-items", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "future")
        } catch { return .failed("learning could not be saved") }
    }

    func createGoal(momentId: String, title: String, note: String?, idem: String) async -> PersonalWriteResult {
        var body: [String: Any] = ["title": title.isEmpty ? "Goal" : title]
        if let note, !note.isEmpty { body["description"] = note }
        do {
            let data = try await PersonalAPI.postJSON("v1/moments/\(momentId)/goals", body: body, idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "goal")
        } catch { return .failed("goal could not be saved") }
    }

    func createMilestone(momentId: String, title: String, idem: String) async -> PersonalWriteResult {
        do {
            let data = try await PersonalAPI.postJSON("v1/moments/\(momentId)/milestones", body: ["title": title.isEmpty ? "Milestone" : title], idempotencyKey: idem)
            return PersonalAPI.confirm(data, label: "milestone")
        } catch { return .failed("milestone could not be saved") }
    }

    private func parseAccountsAny(_ data: Any?) -> [PersonalAccount] {
        if let arr = data as? [[String: Any]] {
            return arr.compactMap { o in
                guard let id = o["financialAccountId"] as? String else { return nil }
                let balance = (o["currentBalance"] ?? o["balance"] ?? o["availableBalance"] ?? o["recordedBalance"]).map { "\($0)" }
                return PersonalAccount(id: id, name: o["accountName"] as? String ?? "Account", type: o["accountType"] as? String ?? "OTHER", currency: o["currencyCode"] as? String ?? "INR", balanceLabel: balance)
            }
        }
        return parseAccounts(data as? [String: Any])
    }

    private func parseAccounts(_ data: [String: Any]?) -> [PersonalAccount] {
        let items = (data?["items"] as? [[String: Any]]) ?? (data?["accounts"] as? [[String: Any]]) ?? []
        return items.compactMap { o in
            guard let id = o["financialAccountId"] as? String else { return nil }
            let balance = (o["currentBalance"] ?? o["balance"] ?? o["availableBalance"] ?? o["recordedBalance"]).map { "\($0)" }
            return PersonalAccount(id: id, name: o["accountName"] as? String ?? "Account", type: o["accountType"] as? String ?? "OTHER", currency: o["currencyCode"] as? String ?? "INR", balanceLabel: balance)
        }
    }

    private func parseCategories(_ data: [String: Any]?) -> [PersonalCategory] {
        let cats = data?["categories"] as? [[String: Any]] ?? []
        return cats.compactMap { o in
            guard let code = o["categoryCode"] as? String else { return nil }
            let subs = (o["subcategories"] as? [[String: Any]] ?? []).compactMap { s -> PersonalSubcategory? in
                guard let sc = s["subcategoryCode"] as? String else { return nil }
                return PersonalSubcategory(code: sc, label: s["label"] as? String ?? sc, areaCode: code)
            }
            return PersonalCategory(code: code, label: o["label"] as? String ?? code, subcategories: subs)
        }
    }

    private func parseMoments(_ data: [String: Any]?) -> [PersonalMomentCard] {
        ((data?["items"] as? [[String: Any]]) ?? []).compactMap { o in
            guard let id = o["momentId"] as? String else { return nil }
            let progress = (o["progressPercent"] as? Int) ?? ((o["progress"] as? [String: Any])?["percent"] as? Int)
            return PersonalMomentCard(id: id, title: o["title"] as? String ?? "Moment", status: o["status"] as? String ?? "", typeCode: o["momentTypeCode"] as? String ?? "", progressPercent: progress)
        }
    }

    private func parseActivity(_ data: [String: Any]?) -> [PersonalActivityRow] {
        ((data?["items"] as? [[String: Any]]) ?? []).enumerated().map { idx, o in
            let payload = o["activityPayload"] as? [String: Any]
            let payloadStrings = (payload ?? [:]).reduce(into: [String: String]()) { acc, item in
                if let value = item.value as? String { acc[item.key] = value }
                else if let value = item.value as? NSNumber { acc[item.key] = value.stringValue }
            }
            return PersonalActivityRow(
                id: o["recentActivityId"] as? String ?? o["id"] as? String ?? "row-\(idx)",
                activityCode: o["activityCode"] as? String ?? "",
                title: o["title"] as? String ?? "Activity",
                occurredAt: o["occurredAt"] as? String ?? "",
                typeLabel: payload?["type"] as? String ?? o["activityCode"] as? String ?? "Record",
                amountLabel: payload?["amount"] as? String,
                payload: payloadStrings
            )
        }
    }

    private func mapPulse(_ pulse: [String: Any]?, _ experience: [String: Any]?, _ moments: [PersonalMomentCard], _ activity: [PersonalActivityRow], _ loadError: String?) -> PersonalPulseSnapshot {
        var snap = PersonalPulseSnapshot()
        snap.attentionCount = pulse?["attentionCount"] as? Int ?? 0
        let payload = pulse?["widgetPayload"] as? [String: Any]
        let spend = (payload?["lifeOpsSpendByCurrency"] as? [String: Any]) ?? (payload?["spendByCurrency"] as? [String: Any])
        let expPulse = experience?["pulse"] as? [String: Any]
        let snapshot = expPulse?["snapshot"] as? [String: Any]
        if let total = snapshot?["total"] as? String, !total.isEmpty {
            snap.spendLabel = total
        } else if let first = spend?.first {
            snap.spendLabel = "\(first.key) \(first.value)"
        }
        snap.moneyHint = snap.spendLabel == "—" ? "Room in your spending plan — no recorded spend yet" : "Room in your spending plan"
        snap.workoutMinutes = PersonalPulseMapper.workoutMinutesToday(activity)
        snap.sleepMinutes = PersonalPulseMapper.sleepMinutesToday(activity)
        let coming = PersonalPulseMapper.comingUp(activity)
        snap.comingUpTitle = coming.0
        snap.comingUpDate = coming.1
        snap.journeys = Array(moments.prefix(2))
        snap.todayActivity = PersonalPulseMapper.todayActivity(activity)
        snap.cold = activity.isEmpty && (pulse?["projectionVersion"] as? Int ?? 0) == 0
        snap.loadError = loadError
        return snap
    }
}
