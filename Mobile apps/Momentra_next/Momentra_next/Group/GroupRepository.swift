import Combine
import Foundation

struct GroupMomentCard: Identifiable, Hashable {
    let id: String
    let title: String
    let status: String
    let typeCode: String
    let family: String
    let participantCount: Int
    var isTrip: Bool { typeCode.uppercased() == "TRIP" }
    var isWedding: Bool { typeCode.uppercased() == "WEDDING" }
}

struct GroupNamedRow: Identifiable, Hashable {
    let id: String
    let title: String
    let subtitle: String
    var status: String = ""
}

struct GroupBudgetCard: Hashable {
    let currency: String
    let amount: String
    let spent: String
}

struct GroupWeddingBundle {
    var base = GroupTripBundle()
    var vendors: [GroupNamedRow] = []
    var records: [String: [GroupNamedRow]] = [:]
    func kind(_ name: String) -> [GroupNamedRow] { records[name] ?? [] }
}

struct GroupFamilyBundle {
    var base = GroupTripBundle()
    var records: [String: [GroupNamedRow]] = [:]
    var livingRules: [GroupNamedRow] = []
    func kind(_ name: String) -> [GroupNamedRow] { records[name] ?? [] }
}

struct GroupTripBundle {
    var moments: [GroupMomentCard] = []
    var selected: GroupMomentCard? = nil
    var setup: [String: Any] = [:]
    var pulse: [String: Any] = [:]
    var life: [String: Any] = [:]
    var memory: [String: Any] = [:]
    var finance: [String: Any] = [:]
    var actions: [String: Any] = [:]
    var story: [String: Any] = [:]
    var budgets: [GroupBudgetCard] = []
    var participants: [GroupNamedRow] = []
    var planning: [GroupNamedRow] = []
    var packing: [GroupNamedRow] = []
    var bookings: [GroupNamedRow] = []
    var expenses: [GroupNamedRow] = []
    var contributions: [GroupNamedRow] = []
    var settlements: [GroupNamedRow] = []
    var tasks: [GroupNamedRow] = []
    var polls: [GroupNamedRow] = []
    var updates: [GroupNamedRow] = []
    var memories: [GroupNamedRow] = []
    var activity: [GroupNamedRow] = []
    var errors: [String] = []
    var loadError: String? = nil
}

@MainActor
final class GroupRepository: ObservableObject {
    @Published var home = GroupTripBundle()
    @Published var bundle = GroupTripBundle()
    @Published var wedding = GroupWeddingBundle()
    @Published var family = GroupFamilyBundle()
    @Published var loading = false

    func newIdempotencyKey() -> String { UUID().uuidString }

    func loadHome() async {
        loading = true
        let me = await labeled("me") { try await GroupAPI.getJSON("v1/me") }
        let list = await labeled("moments") { try await GroupAPI.getJSON("v1/group/moments?limit=50&lifecycle=active") }
        let errors = [me.1, list.1].compactMap { $0 }
        let fromList = items(list.0, "items").compactMap(parseMoment)
        let fromMe = ((me.0?["activeMoments"] as? [String: Any])?["group"] as? [[String: Any]] ?? []).compactMap(parseMoment)
        var seen = Set<String>()
        let moments = (fromList + fromMe).filter { seen.insert($0.id).inserted }
        home = GroupTripBundle(moments: moments, errors: errors, loadError: errors.first)
        loading = false
    }

    func loadTrip(_ momentId: String) async {
        loading = true
        async let setup = labeled("setup") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/setup") }
        async let pulse = labeled("pulse") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/pulse") }
        async let life = labeled("life") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/life") }
        async let memory = labeled("memory") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/memory") }
        async let finance = labeled("finance") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/finance") }
        async let actions = labeled("actions") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/actions") }
        async let budget = labeled("budget") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/budget") }
        async let people = labeled("participants") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/participants") }
        async let planning = labeled("planning") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/planning-items") }
        async let bookings = labeled("bookings") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/bookings") }
        async let expenses = labeled("expenses") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/group-expenses?limit=50") }
        async let contributions = labeled("contributions") { try await GroupAPI.getJSON("v1/moments/\(momentId)/contributions") }
        async let settlements = labeled("settlements") { try await GroupAPI.getJSON("v1/moments/\(momentId)/settlements") }
        async let tasks = labeled("tasks") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/tasks") }
        async let polls = labeled("polls") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/polls") }
        async let updates = labeled("updates") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/updates") }
        async let memories = labeled("memories") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/memories") }
        async let activity = labeled("activity") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/activity?limit=20") }
        async let story = labeled("story") { try await GroupAPI.getJSON("v1/moments/\(momentId)/story") }

        let setupPair = await setup
        let pulsePair = await pulse
        let lifePair = await life
        let memoryPair = await memory
        let financePair = await finance
        let actionsPair = await actions
        let budgetPair = await budget
        let peoplePair = await people
        let planningPair = await planning
        let bookingsPair = await bookings
        let expensesPair = await expenses
        let contributionsPair = await contributions
        let settlementsPair = await settlements
        let tasksPair = await tasks
        let pollsPair = await polls
        let updatesPair = await updates
        let memoriesPair = await memories
        let activityPair = await activity
        let storyPair = await story
        let errors = [setupPair.1, pulsePair.1, lifePair.1, memoryPair.1, financePair.1, actionsPair.1, budgetPair.1, peoplePair.1, planningPair.1, bookingsPair.1, expensesPair.1, contributionsPair.1, settlementsPair.1, tasksPair.1, pollsPair.1, updatesPair.1, memoriesPair.1, activityPair.1, storyPair.1].compactMap { $0 }
        let setupJson = setupPair.0
        let financeJson = financePair.0
        let budgetJson = budgetPair.0
        let planningRows = items(planningPair.0, "items")
        var next = GroupTripBundle(moments: home.moments, selected: home.moments.first { $0.id == momentId })
        next.setup = setupJson ?? [:]
        next.pulse = pulsePair.0 ?? [:]
        next.life = lifePair.0 ?? [:]
        next.memory = memoryPair.0 ?? [:]
        next.finance = financeJson ?? [:]
        next.actions = actionsPair.0 ?? [:]
        next.story = storyPair.0 ?? [:]
        next.budgets = items(budgetJson, "budgets").map {
            GroupBudgetCard(
                currency: (($0["budgetCurrencyCode"] as? String) ?? "").trimmingCharacters(in: .whitespaces),
                amount: GroupLive.jsonAmount($0["budgetAmount"]) ?? "0",
                spent: GroupLive.jsonAmount($0["expenseTotal"]) ?? "0"
            )
        }
        if next.budgets.isEmpty {
            next.budgets = (((financeJson?["payload"] as? [String: Any])?["totals"] as? [[String: Any]]) ?? []).map {
                GroupBudgetCard(
                    currency: (($0["currencyCode"] as? String) ?? "").trimmingCharacters(in: .whitespaces),
                    amount: GroupLive.jsonAmount($0["budgetTotal"]) ?? "0",
                    spent: GroupLive.jsonAmount($0["expenseTotal"]) ?? "0"
                )
            }
        }
        if next.budgets.isEmpty {
            let root = (setupJson?["payload"] as? [String: Any]) ?? setupJson ?? [:]
            let spent = GroupLive.jsonAmount((((financeJson?["payload"] as? [String: Any])?["totals"] as? [[String: Any]])?.first)?["expenseTotal"]) ?? "0"
            next.budgets = ((root["budgets"] as? [[String: Any]]) ?? []).map {
                GroupBudgetCard(
                    currency: ((($0["currencyCode"] as? String) ?? ($0["budgetCurrencyCode"] as? String)) ?? "").trimmingCharacters(in: .whitespaces),
                    amount: GroupLive.jsonAmount($0["amount"]) ?? GroupLive.jsonAmount($0["budgetAmount"]) ?? "0",
                    spent: spent
                )
            }
        }
        next.participants = items(peoplePair.0, "participants").map {
            let guest = ($0["isGuest"] as? Bool) == true
            let duties = (($0["duties"] as? [Any]) ?? []).compactMap { $0 as? String }.joined(separator: " · ")
            return GroupNamedRow(
                id: ($0["participantId"] as? String) ?? "",
                title: ($0["displayName"] as? String) ?? "Traveller",
                subtitle: [GroupRoles.displayLabel(($0["roleCode"] as? String) ?? ($0["roleLabel"] as? String), isGuest: guest), duties.isEmpty ? nil : duties]
                    .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "),
                status: ($0["status"] as? String) ?? ""
            )
        }
        let packingCats: Set<String> = ["TRAVEL_ESSENTIALS", "CLOTHING", "DOCUMENTS_MONEY", "MEDICINES_HEALTH"]
        next.packing = planningRows.filter { row in
            let cat = ((row["categoryCode"] as? String) ?? "").uppercased()
            return row["packingScope"] != nil || packingCats.contains(cat)
        }.map {
            GroupNamedRow(id: ($0["planningItemId"] as? String) ?? "", title: ($0["title"] as? String) ?? "", subtitle: [($0["packingScope"] as? String), ($0["quantity"]).map { "qty \($0)" }].compactMap { $0 }.joined(separator: " · "), status: ($0["status"] as? String) ?? "")
        }
        next.planning = planningRows.filter { row in
            let cat = ((row["categoryCode"] as? String) ?? "").uppercased()
            return row["packingScope"] == nil && !packingCats.contains(cat)
        }.map {
            GroupNamedRow(id: ($0["planningItemId"] as? String) ?? "", title: ($0["title"] as? String) ?? "", subtitle: [($0["categoryCode"] as? String), ($0["dueAt"] as? String)].compactMap { $0 }.joined(separator: " · "), status: ($0["status"] as? String) ?? "")
        }
        next.bookings = items(bookingsPair.0, "items").map {
            GroupNamedRow(id: ($0["bookingId"] as? String) ?? "", title: ($0["title"] as? String) ?? "Booking", subtitle: [($0["bookingType"] as? String), ($0["startAt"] as? String)].compactMap { $0 }.joined(separator: " · "), status: ($0["status"] as? String) ?? "")
        }
        next.expenses = items(expensesPair.0, "items").map {
            GroupNamedRow(id: ($0["expenseId"] as? String) ?? "", title: ($0["description"] as? String) ?? "Expense", subtitle: MoneyFormat.grouped(GroupLive.jsonAmount($0["amount"])), status: ($0["paidByDisplayName"] as? String) ?? "")
        }
        next.contributions = items(contributionsPair.0, "items").map {
            GroupNamedRow(id: ($0["contributionId"] as? String) ?? "", title: ($0["label"] as? String) ?? "Contribution", subtitle: MoneyFormat.grouped(GroupLive.jsonAmount($0["amount"])), status: ($0["status"] as? String) ?? "")
        }
        next.settlements = items(settlementsPair.0, "settlements").map {
            GroupNamedRow(id: ($0["settlementId"] as? String) ?? "", title: "Settlement", subtitle: MoneyFormat.grouped(GroupLive.jsonAmount($0["amount"])), status: ($0["status"] as? String) ?? "")
        }
        next.tasks = items(tasksPair.0, "tasks").map {
            GroupNamedRow(id: ($0["taskId"] as? String) ?? "", title: ($0["title"] as? String) ?? "", subtitle: ($0["dueAt"] as? String) ?? "", status: ($0["status"] as? String) ?? "")
        }
        next.polls = items(pollsPair.0, "items").map {
            GroupNamedRow(id: ($0["pollId"] as? String) ?? "", title: ($0["question"] as? String) ?? ($0["title"] as? String) ?? "Poll", subtitle: ($0["status"] as? String) ?? "", status: ($0["status"] as? String) ?? "")
        }
        next.updates = items(updatesPair.0, "items").map {
            GroupNamedRow(id: ($0["groupUpdateId"] as? String) ?? ($0["updateId"] as? String) ?? "", title: ($0["body"] as? String) ?? ($0["message"] as? String) ?? "Update", subtitle: ($0["createdAt"] as? String) ?? "")
        }
        next.memories = items(memoriesPair.0, "items").map {
            GroupNamedRow(id: ($0["memoryId"] as? String) ?? "", title: ($0["title"] as? String) ?? "", subtitle: ($0["capturedAt"] as? String) ?? "")
        }
        next.activity = items(activityPair.0, "items").map {
            GroupNamedRow(id: ($0["activityId"] as? String) ?? ($0["id"] as? String) ?? "", title: ($0["title"] as? String) ?? ($0["activityCode"] as? String) ?? "Activity", subtitle: ($0["occurredAt"] as? String) ?? ($0["createdAt"] as? String) ?? "")
        }
        next.errors = errors
        next.loadError = errors.first
        bundle = next
        loading = false
    }

    func loadWedding(_ momentId: String) async {
        await loadTrip(momentId)
        var errors = bundle.errors
        let vendorsPair = await labeled("vendors") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/vendors") }
        let recordsPair = await labeled("wedding-records") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/wedding-records") }
        if let err = vendorsPair.1 { errors.append(err) }
        if let err = recordsPair.1 { errors.append(err) }
        var next = GroupWeddingBundle(base: bundle)
        next.base.errors = errors
        next.base.loadError = errors.first
        next.vendors = items(vendorsPair.0, "items").map { row in
            let contact = row["contactDetails"] as? [String: Any]
            let statusLabel = (row["statusLabel"] as? String) ?? (contact?["statusLabel"] as? String) ?? (row["status"] as? String) ?? ""
            return GroupNamedRow(
                id: (row["groupVendorId"] as? String) ?? "",
                title: (row["vendorName"] as? String) ?? "Vendor",
                subtitle: [(row["vendorType"] as? String), statusLabel].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "),
                status: statusLabel
            )
        }
        var grouped: [String: [GroupNamedRow]] = [:]
        for row in items(recordsPair.0, "items") {
            let kind = (row["kind"] as? String) ?? ""
            if kind.isEmpty { continue }
            let payload = row["payload"] as? [String: Any] ?? [:]
            let amount = GroupLive.jsonAmount(payload["amount"]).map(MoneyFormat.grouped)
            grouped[kind, default: []].append(
                GroupNamedRow(
                    id: (row["weddingRecordId"] as? String) ?? "",
                    title: (row["title"] as? String) ?? kind,
                    subtitle: [(payload["venue"] as? String), (payload["rsvp"] as? String), amount, row["status"] as? String]
                        .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "),
                    status: (row["status"] as? String) ?? ""
                )
            )
        }
        next.records = grouped
        wedding = next
        bundle = next.base
    }

    func loadFamily(_ momentId: String) async {
        await loadTrip(momentId)
        var errors = bundle.errors
        let recordsPair = await labeledOptional("group-records") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/group-records") }
        let type = (home.moments.first { $0.id == momentId }?.typeCode ?? bundle.selected?.typeCode ?? "").uppercased()
        let rulesPair: ([String: Any]?, String?)
        if ["FLATMATES", "FAMILY_HOUSEHOLD", "CO_LIVING", "SHARED_LIVING", "SHARED_RENTAL", "COMMUNITY_LIVING"].contains(type) {
            rulesPair = await labeledOptional("living-rules") { try await GroupAPI.getJSON("v1/group/moments/\(momentId)/living-rules") }
        } else {
            rulesPair = (nil, nil)
        }
        if let err = recordsPair.1 { errors.append(err) }
        if let err = rulesPair.1 { errors.append(err) }
        var next = GroupFamilyBundle(base: bundle)
        next.base.errors = errors
        next.base.loadError = errors.first
        var grouped: [String: [GroupNamedRow]] = [:]
        for row in items(recordsPair.0, "items") {
            let kind = (row["kind"] as? String) ?? ""
            if kind.isEmpty { continue }
            let payload = row["payload"] as? [String: Any] ?? [:]
            let amount = GroupLive.jsonAmount(payload["amount"]).map(MoneyFormat.grouped)
            grouped[kind, default: []].append(
                GroupNamedRow(
                    id: (row["groupRecordId"] as? String) ?? "",
                    title: (row["title"] as? String) ?? kind,
                    subtitle: [(payload["venue"] as? String), amount, row["status"] as? String]
                        .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "),
                    status: (row["status"] as? String) ?? ""
                )
            )
        }
        next.records = grouped
        next.livingRules = items(rulesPair.0, "items").map {
            GroupNamedRow(
                id: ($0["livingRuleId"] as? String) ?? "",
                title: ($0["title"] as? String) ?? "Rule",
                subtitle: ($0["ruleText"] as? String) ?? "",
                status: ($0["status"] as? String) ?? ""
            )
        }
        family = next
        bundle = next.base
    }

    func createDraftWedding(title: String, startAt: String, endAt: String, timezone: String, couple: String, tradition: String, creator: String, model: String, ownerName: String, currency: String, budgetAmount: String, idem: String) async -> GroupWriteResult {
        var setup: [String: Any] = [
            "budgetAmount": budgetAmount.isEmpty ? "0" : budgetAmount,
            "budgetCurrencyCode": currency.isEmpty ? "INR" : currency,
            "setupPreferences": [
                "couple": couple,
                "tradition": tradition,
                "creator": creator,
                "model": model,
                "ownerName": ownerName,
            ],
        ]
        var body: [String: Any] = [
            "domainCode": "GROUP",
            "momentTypeCode": "WEDDING",
            "title": title,
            "status": "DRAFT",
            "timezone": timezone.isEmpty ? "Asia/Kolkata" : timezone,
            "groupSetup": setup,
        ]
        if !startAt.isEmpty { body["startAt"] = startAt }
        if !endAt.isEmpty { body["endAt"] = endAt }
        return await write("wedding") { try await GroupAPI.postJSON("v1/moments", body: body, idempotencyKey: idem) }
    }

    func saveVendor(momentId: String, vendorName: String, vendorType: String?, statusLabel: String?, quotedPrice: String?, notes: String?, idem: String) async -> GroupWriteResult {
        var body: [String: Any] = ["vendorName": vendorName]
        if let vendorType, !vendorType.isEmpty { body["vendorType"] = vendorType }
        if let statusLabel, !statusLabel.isEmpty { body["statusLabel"] = statusLabel }
        if let quotedPrice, !quotedPrice.isEmpty { body["quotedPrice"] = quotedPrice }
        if let notes, !notes.isEmpty { body["notes"] = notes }
        return await write("vendor") { try await GroupAPI.postJSON("v1/moments/\(momentId)/vendors", body: body, idempotencyKey: idem) }
    }

    func saveWeddingRecord(momentId: String, kind: String, title: String, status: String?, payload: [String: String], idem: String) async -> GroupWriteResult {
        var body: [String: Any] = ["kind": kind, "title": title, "payload": payload.filter { !$0.value.isEmpty }]
        if let status, !status.isEmpty { body["status"] = status }
        return await write("wedding-record") { try await GroupAPI.postJSON("v1/moments/\(momentId)/wedding-records", body: body, idempotencyKey: idem) }
    }

    func patchWeddingRecord(momentId: String, weddingRecordId: String, title: String?, status: String?, payload: [String: String], idem: String) async -> GroupWriteResult {
        var body: [String: Any] = [:]
        if let title, !title.isEmpty { body["title"] = title }
        if let status, !status.isEmpty { body["status"] = status }
        if !payload.isEmpty { body["payload"] = payload }
        return await write("wedding-record-update") {
            try await GroupAPI.patchJSON("v1/moments/\(momentId)/wedding-records/\(weddingRecordId)", body: body, idempotencyKey: idem)
        }
    }

    func deleteWeddingRecord(momentId: String, weddingRecordId: String, idem: String) async -> GroupWriteResult {
        await write("wedding-record-delete") {
            try await GroupAPI.deleteJSON("v1/moments/\(momentId)/wedding-records/\(weddingRecordId)", idempotencyKey: idem)
        }
    }

    func createDraftTrip(title: String, startAt: String, endAt: String, timezone: String, destinationText: String, places: [String], currency: String, budgetAmount: String, idem: String) async -> GroupWriteResult {
        var setup: [String: Any] = [
            "budgetAmount": budgetAmount.isEmpty ? "0" : budgetAmount,
            "budgetCurrencyCode": currency.isEmpty ? "INR" : currency,
        ]
        if !destinationText.isEmpty { setup["destinationText"] = destinationText }
        if !places.isEmpty { setup["places"] = places.map { ["label": $0] } }
        var body: [String: Any] = [
            "domainCode": "GROUP",
            "momentTypeCode": "TRIP",
            "title": title,
            "status": "DRAFT",
            "timezone": timezone.isEmpty ? "Asia/Kolkata" : timezone,
            "groupSetup": setup,
        ]
        if !startAt.isEmpty { body["startAt"] = startAt }
        if !endAt.isEmpty { body["endAt"] = endAt }
        return await write("trip") { try await GroupAPI.postJSON("v1/moments", body: body, idempotencyKey: idem) }
    }

    func createDraftMoment(title: String, typeCode: String, startAt: String, endAt: String, destinationText: String, people: String, currency: String, budgetAmount: String, preferences: [String: String], idem: String) async -> GroupWriteResult {
        var prefs = preferences.filter { !$0.value.isEmpty }
        if !people.isEmpty { prefs["people"] = people }
        var setup: [String: Any] = [
            "budgetAmount": budgetAmount.isEmpty ? "0" : budgetAmount,
            "budgetCurrencyCode": currency.isEmpty ? "INR" : currency,
            "setupPreferences": prefs,
        ]
        if !destinationText.isEmpty { setup["destinationText"] = destinationText }
        var body: [String: Any] = [
            "domainCode": "GROUP",
            "momentTypeCode": typeCode,
            "title": title,
            "status": "DRAFT",
            "timezone": "Asia/Kolkata",
            "groupSetup": setup,
        ]
        if !startAt.isEmpty { body["startAt"] = startAt }
        if !endAt.isEmpty { body["endAt"] = endAt }
        return await write("group-moment") { try await GroupAPI.postJSON("v1/moments", body: body, idempotencyKey: idem) }
    }

    func activate(_ momentId: String, idem: String) async -> GroupWriteResult {
        await write("activate") { try await GroupAPI.postJSON("v1/moments/\(momentId)/activate", body: [:], idempotencyKey: idem) }
    }

    func discard(_ momentId: String, idem: String) async -> GroupWriteResult {
        await write("discard") { try await GroupAPI.postJSON("v1/moments/\(momentId)/discard-draft", body: [:], idempotencyKey: idem) }
    }

    func previewInvite(_ code: String) async throws -> [String: Any] {
        try await GroupAPI.getJSON("v1/group/invites/\(code.trimmingCharacters(in: .whitespacesAndNewlines))")
    }

    func redeemInvite(_ code: String, idem: String) async -> GroupWriteResult {
        await write("redeem") { try await GroupAPI.postJSON("v1/group/invites/\(code)/redeem", body: [:], idempotencyKey: idem) }
    }

    func mintInvite(title: String, momentId: String?, idem: String, momentTypeCode: String = "TRIP") async -> GroupWriteResult {
        var body: [String: Any] = ["title": title.isEmpty ? (momentTypeCode == "WEDDING" ? "Wedding invite" : "Trip invite") : title, "momentTypeCode": momentTypeCode]
        if let momentId, !momentId.isEmpty { body["momentId"] = momentId }
        return await write("invite") { try await GroupAPI.postJSON("v1/group/invites", body: body, idempotencyKey: idem) }
    }

    func saveExpense(momentId: String, amount: String, currency: String, description: String, paidBy: String, splitIds: [String], idem: String, splitStrategy: String = "EQUAL", shareValues: [String: String] = [:], categoryCode: String? = nil, subcategoryCode: String? = nil, effectiveAt: String? = nil, paymentMethodCode: String? = nil, note: String? = nil) async -> GroupWriteResult {
        let inputs: [[String: Any]] = splitIds.map { id in
            var row: [String: Any] = ["participantId": id]
            let raw = shareValues[id] ?? ""
            switch splitStrategy {
            case "EXACT": if !raw.isEmpty { row["amount"] = raw }
            case "PERCENTAGE": if !raw.isEmpty { row["percent"] = raw }
            case "SHARES": row["shares"] = Double(raw) ?? 1
            default: break
            }
            return row
        }
        var body: [String: Any] = [
            "amount": amount,
            "currencyCode": currency,
            "description": String(description.prefix(500)),
            "paidByParticipantId": paidBy,
            "splitStrategy": splitStrategy,
            "splitInputs": inputs,
        ]
        if let categoryCode, !categoryCode.isEmpty { body["categoryCode"] = categoryCode }
        if let subcategoryCode, !subcategoryCode.isEmpty { body["subcategoryCode"] = subcategoryCode }
        if let effectiveAt, !effectiveAt.isEmpty { body["effectiveAt"] = effectiveAt }
        if let paymentMethodCode, !paymentMethodCode.isEmpty { body["paymentMethodCode"] = paymentMethodCode }
        if let note, !note.isEmpty { body["note"] = String(note.prefix(2000)) }
        return await write("expense") { try await GroupAPI.postJSON("v1/moments/\(momentId)/group-expenses", body: body, idempotencyKey: idem) }
    }

    func saveContribution(momentId: String, amount: String, currency: String, label: String, participantId: String?, idem: String, paymentMethodCode: String? = nil) async -> GroupWriteResult {
        var body: [String: Any] = ["amount": amount, "currencyCode": currency]
        if !label.isEmpty { body["label"] = String(label.prefix(200)) }
        if let participantId, !participantId.isEmpty { body["participantId"] = participantId }
        if let paymentMethodCode, !paymentMethodCode.isEmpty { body["paymentMethodCode"] = paymentMethodCode }
        return await write("contribution") { try await GroupAPI.postJSON("v1/moments/\(momentId)/contributions", body: body, idempotencyKey: idem) }
    }

    func saveSettlement(momentId: String, payer: String, payee: String, amount: String, currency: String, idem: String) async -> GroupWriteResult {
        let body: [String: Any] = ["payerParticipantId": payer, "payeeParticipantId": payee, "amount": amount, "currencyCode": currency]
        return await write("settlement") { try await GroupAPI.postJSON("v1/moments/\(momentId)/settlements", body: body, idempotencyKey: idem) }
    }

    func patchBudget(momentId: String, amount: String, currency: String, idem: String) async -> GroupWriteResult {
        await write("budget") { try await GroupAPI.patchJSON("v1/group/moments/\(momentId)/budget", body: ["budgetAmount": amount, "budgetCurrencyCode": currency], idempotencyKey: idem) }
    }

    func savePlanning(momentId: String, title: String, categoryCode: String?, dueAt: String?, location: String?, description: String?, packingScope: String?, assignedParticipantId: String?, quantity: Int?, idem: String) async -> GroupWriteResult {
        var body: [String: Any] = ["title": title]
        if let categoryCode { body["categoryCode"] = categoryCode }
        if let dueAt { body["dueAt"] = dueAt }
        if let location { body["location"] = location }
        if let description { body["description"] = description }
        if let packingScope { body["packingScope"] = packingScope }
        if let assignedParticipantId { body["assignedParticipantId"] = assignedParticipantId }
        if let quantity { body["quantity"] = quantity }
        return await write("planning") { try await GroupAPI.postJSON("v1/moments/\(momentId)/planning-items", body: body, idempotencyKey: idem) }
    }

    func saveBooking(momentId: String, title: String, bookingType: String, startAt: String?, reference: String?, idem: String, endAt: String? = nil, amount: String? = nil, currency: String? = nil, status: String? = nil) async -> GroupWriteResult {
        var body: [String: Any] = ["title": title, "bookingType": bookingType, "linkExpense": false]
        if let startAt { body["startAt"] = startAt }
        if let endAt, !endAt.isEmpty { body["endAt"] = endAt }
        if let amount, !amount.isEmpty { body["amount"] = amount }
        if let currency, !currency.isEmpty { body["currencyCode"] = currency }
        if let status, !status.isEmpty { body["status"] = status }
        if let reference, !reference.isEmpty { body["referenceCode"] = reference }
        return await write("booking") { try await GroupAPI.postJSON("v1/moments/\(momentId)/bookings", body: body, idempotencyKey: idem) }
    }

    func patchBooking(momentId: String, bookingId: String, startAt: String?, idem: String) async -> GroupWriteResult {
        var body: [String: Any] = [:]
        if let startAt { body["startAt"] = startAt }
        return await write("booking-update") { try await GroupAPI.patchJSON("v1/moments/\(momentId)/bookings/\(bookingId)", body: body, idempotencyKey: idem) }
    }

    func cancelBooking(momentId: String, bookingId: String, idem: String) async -> GroupWriteResult {
        await write("booking-cancel") { try await GroupAPI.deleteJSON("v1/moments/\(momentId)/bookings/\(bookingId)", idempotencyKey: idem) }
    }

    func saveTask(momentId: String, title: String, dueAt: String?, idem: String) async -> GroupWriteResult {
        var body: [String: Any] = ["title": title]
        if let dueAt { body["dueAt"] = dueAt }
        return await write("task") { try await GroupAPI.postJSON("v1/moments/\(momentId)/tasks", body: body, idempotencyKey: idem) }
    }

    func savePoll(momentId: String, question: String, options: [String], idem: String, closesAt: String? = nil) async -> GroupWriteResult {
        var body: [String: Any] = ["question": question, "options": options]
        if let closesAt, !closesAt.isEmpty { body["closesAt"] = closesAt }
        return await write("poll") { try await GroupAPI.postJSON("v1/moments/\(momentId)/polls", body: body, idempotencyKey: idem) }
    }

    func saveUpdate(momentId: String, message: String, idem: String) async -> GroupWriteResult {
        await write("update") { try await GroupAPI.postJSON("v1/moments/\(momentId)/updates", body: ["message": message], idempotencyKey: idem) }
    }

    func saveMemory(momentId: String, title: String, memoryType: String, idem: String, capturedAt: String? = nil) async -> GroupWriteResult {
        var body: [String: Any] = ["title": title, "memoryType": memoryType]
        if let capturedAt, !capturedAt.isEmpty { body["capturedAt"] = capturedAt }
        return await write("memory") { try await GroupAPI.postJSON("v1/moments/\(momentId)/memories", body: body, idempotencyKey: idem) }
    }

    func saveAttendance(momentId: String, participantId: String, status: String, idem: String) async -> GroupWriteResult {
        await write("attendance") { try await GroupAPI.postJSON("v1/moments/\(momentId)/attendance", body: ["participantId": participantId, "attendanceStatus": status], idempotencyKey: idem) }
    }

    func saveMilestone(momentId: String, title: String, idem: String) async -> GroupWriteResult {
        await write("milestone") { try await GroupAPI.postJSON("v1/moments/\(momentId)/milestones", body: ["title": title], idempotencyKey: idem) }
    }

    func addTraveller(momentId: String, displayName: String, roleCode: String, idem: String) async -> GroupWriteResult {
        await write("participant") { try await GroupAPI.postJSON("v1/moments/\(momentId)/participants", body: ["displayName": displayName, "roleCode": roleCode], idempotencyKey: idem) }
    }

    func patchParticipantRole(momentId: String, participantId: String, roleCode: String, duties: [String], idem: String) async -> GroupWriteResult {
        await write("role") {
            try await GroupAPI.patchJSON("v1/group/moments/\(momentId)/participants/\(participantId)", body: ["roleCode": roleCode, "duties": duties], idempotencyKey: idem)
        }
    }

    func removeParticipant(momentId: String, participantId: String, idem: String) async -> GroupWriteResult {
        await write("remove") {
            try await GroupAPI.postJSON("v1/group/moments/\(momentId)/participants/\(participantId)/remove", body: [:], idempotencyKey: idem)
        }
    }

    func saveGroupRecord(momentId: String, kind: String, title: String, status: String?, payload: [String: String], idem: String) async -> GroupWriteResult {
        var body: [String: Any] = ["kind": kind, "title": title, "payload": payload.filter { !$0.value.isEmpty }]
        if let status, !status.isEmpty { body["status"] = status }
        return await write("group-record") { try await GroupAPI.postJSON("v1/moments/\(momentId)/group-records", body: body, idempotencyKey: idem) }
    }

    func saveLivingRule(momentId: String, title: String, ruleText: String, idem: String) async -> GroupWriteResult {
        await write("living-rule") {
            try await GroupAPI.postJSON("v1/moments/\(momentId)/living-rules", body: ["title": title, "ruleText": ruleText], idempotencyKey: idem)
        }
    }

    private func write(_ label: String, _ block: () async throws -> [String: Any]) async -> GroupWriteResult {
        do { return GroupAPI.confirm(try await block(), label: label) }
        catch { return .failed(GroupAPI.writeMessage(error, label: label)) }
    }

    private func labeled(_ label: String, _ block: () async throws -> [String: Any]) async -> ([String: Any]?, String?) {
        do { return (try await block(), nil) } catch { return (nil, "\(label) unavailable") }
    }

    private func labeledOptional(_ label: String, _ block: () async throws -> [String: Any]) async -> ([String: Any]?, String?) {
        do { return (try await block(), nil) }
        catch {
            let message = error.localizedDescription
            if message.contains("404") { return (nil, nil) }
            return (nil, "\(label) unavailable")
        }
    }

    private func items(_ json: [String: Any]?, _ key: String) -> [[String: Any]] {
        if let rows = json?[key] as? [[String: Any]] { return rows }
        if let payload = json?["payload"] as? [String: Any], let rows = payload[key] as? [[String: Any]] { return rows }
        return (json?["items"] as? [[String: Any]]) ?? []
    }

    private func parseMoment(_ row: [String: Any]) -> GroupMomentCard? {
        guard let id = row["momentId"] as? String else { return nil }
        return GroupMomentCard(
            id: id,
            title: (row["title"] as? String) ?? "Group moment",
            status: (row["status"] as? String) ?? "",
            typeCode: (row["momentTypeCode"] as? String) ?? "",
            family: (row["groupFamily"] as? String) ?? "",
            participantCount: row["participantCount"] as? Int ?? 0
        )
    }
}
