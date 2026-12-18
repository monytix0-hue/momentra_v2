import Foundation

/// V5 Trading & Distribution reporting periods for Memory & Story entry data contracts.
enum TradingReportingPeriod: String, CaseIterable, Identifiable, Equatable {
    case thisMonth = "THIS_MONTH"
    case lastMonth = "LAST_MONTH"
    case thisQuarter = "THIS_QUARTER"
    case fyCurrent = "FY_CURRENT"

    var id: String { rawValue }

    var label: String {
        switch self {
        case .thisMonth: return "This month"
        case .lastMonth: return "Last month"
        case .thisQuarter: return "This quarter"
        case .fyCurrent: return "FY 2026–27"
        }
    }

    var subtitle: String {
        switch self {
        case .thisMonth: return "Current operating month"
        case .lastMonth: return "Previous closed month"
        case .thisQuarter: return "Quarter to date"
        case .fyCurrent: return "Current financial year"
        }
    }
}

/// NXT-B09 live story preview. Snapshot persistence stays blocked.
struct TradingStoryEntryContract: Equatable {
    let companyId: String
    let momentId: String
    let period: TradingReportingPeriod
    var pageCount: Int = 8
    var available: Bool = true
    var eyebrow: String = "YOUR BUSINESS CHAPTER"
    var title: String = "Generate Business Story"
    var subtitle: String = "Eight pages · live preview"
    var unavailableReason: String = "Live preview from recorded projections. Saving a story snapshot is not available yet."
}

/// Explicit status for server-projected metrics so client code never invents numbers.
enum ProjectionAvailability: String, Equatable {
    case live = "LIVE"
    case insufficientData = "INSUFFICIENT_DATA"
    case projectionUnavailable = "PROJECTION_UNAVAILABLE"
    case restricted = "RESTRICTED"
}

struct TradingObligationBucket: Equatable {
    let availability: ProjectionAvailability
    var openCount: Int = 0
    var totalOutstanding: String? = nil
    var overdueCount: Int = 0
    var hasDueDates: Bool = false
}

struct TradingPartySummary: Identifiable, Equatable {
    let partyId: String
    let displayName: String
    let roles: [String]
    var id: String { partyId }
}

struct TradingProductSummary: Identifiable, Equatable {
    let productId: String
    let displayName: String
    let skuCode: String?
    var id: String { productId }
}

struct TradingCategorySummary: Identifiable, Equatable {
    let categoryId: String
    let displayName: String
    var id: String { categoryId }
}

struct TradingLocationSummary: Identifiable, Equatable {
    let locationId: String
    let displayName: String
    let locationKind: String?
    var id: String { locationId }
}

/// Optional server-provided projection DTOs. Stay nil when backend projection endpoints
/// are not yet mounted under /v1/biz/ so widgets show honest unavailable/insufficient-data states.
struct TradingFinanceProjection: Equatable {
    var recognisedSales: String?
    var purchases: String?
    var expenses: String?
    var collectedCash: String?
    var paidCash: String?
    var netCashMovement: String?
    var salesAvailability: String?
    var purchasesAvailability: String?
    var expensesAvailability: String?
    var collectionsAvailability: String?
    var paymentsAvailability: String?
    var cashAvailability: String?
}

struct TradingTargetBudgetProjection: Equatable {
    var targetConfigured: Bool = false
    var targetAmount: String?
    var targetProgress: String?
    var budgetConfigured: Bool = false
    var budgetAmount: String?
    var budgetSpent: String?
}

struct TradingGstProjection: Equatable {
    var outputGst: String?
    var inputGst: String?
    var netDifference: String?
    var availability: String?
}

struct TradingOrdersProjection: Equatable {
    var customerOpenCount: Int?
    var customerHeadline: String?
    var customerDeliveredPct: Int?
    var supplierOpenCount: Int?
    var supplierHeadline: String?
    var supplierReceivedPct: Int?
    var pendingDispatchLabel: String?
    var pendingReceiveLabel: String?
}

struct TradingStockProjection: Equatable {
    var receivedUnits: String?
    var dispatchedUnits: String?
    var openingStockRecorded: Bool = false
    var onHandQty: String?
    var availability: String?
}

struct TradingActivityRow: Identifiable, Equatable {
    let id: String
    let eventType: String
    let title: String
    let counterparty: String?
    let amount: String?
    let occurredLabel: String?
}

struct TradingDistributionPatterns: Equatable {
    var avgFulfilmentDays: Int?
    var onTimePct: Int?
    var reorderDone: Int?
    var reorderTotal: Int?
}

struct TradingProjectionSnapshot: Equatable {
    let companyId: String
    let momentId: String
    let momentName: String
    let lifecycleStatus: String
    let operatingModel: String?
    let currencyCode: String
    var enabledCapabilities: Set<String> = []
    var hasDistributionCapability: Bool = false
    var hasTaxCapability: Bool = false
    // Live /v1/biz read-backed facts
    var receivables: TradingObligationBucket = TradingObligationBucket(availability: .projectionUnavailable)
    var payables: TradingObligationBucket = TradingObligationBucket(availability: .projectionUnavailable)
    var pendingApprovals: [BizApprovalRequest] = []
    var approvalsAvailability: ProjectionAvailability = .projectionUnavailable
    var parties: [TradingPartySummary] = []
    var dealers: [TradingPartySummary] = []
    var customers: [TradingPartySummary] = []
    var products: [TradingProductSummary] = []
    var categories: [TradingCategorySummary] = []
    var locations: [TradingLocationSummary] = []
    var channels: [BizChannel] = []
    // Server projection slots (nil = server projection endpoint not yet mounted)
    var financeProjection: TradingFinanceProjection? = nil
    var targetBudgetProjection: TradingTargetBudgetProjection? = nil
    var gstProjection: TradingGstProjection? = nil
    var ordersProjection: TradingOrdersProjection? = nil
    var stockProjection: TradingStockProjection? = nil
    var activityProjection: [TradingActivityRow]? = nil
    var distributionPatterns: TradingDistributionPatterns? = nil
    var loading: Bool = false
    var loadError: String? = nil

    func storyContract(period: TradingReportingPeriod) -> TradingStoryEntryContract {
        TradingStoryEntryContract(
            companyId: companyId,
            momentId: momentId,
            period: period,
            available: true,
            subtitle: "Eight pages · live preview",
            unavailableReason: "Live preview from recorded projections. Saving a story snapshot is not available yet."
        )
    }
}

enum TradingCapabilityResolver {
    private static let distributionCodes: Set<String> = ["DISTRIBUTE", "DEALERSHIP", "DISTRIBUTION_DEALERSHIP"]
    private static let taxCapabilityCodes: Set<String> = ["SETUP_GST", "TAX_PROFILE", "GST"]

    static func collectCapabilities(
        enabledCapabilities: [String],
        setupConfig: [String: Any]?
    ) -> Set<String> {
        var out: Set<String> = []
        for code in enabledCapabilities {
            let clean = code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            if !clean.isEmpty { out.insert(clean) }
        }
        if let raw = setupConfig?["capabilities"] as? [Any] {
            for item in raw {
                if let str = item as? String {
                    let clean = str.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
                    if !clean.isEmpty { out.insert(clean) }
                }
            }
        }
        return out
    }

    static func resolveDistributionCapability(
        enabledCapabilities: [String],
        setupConfig: [String: Any]?,
        operatingModel: String?
    ) -> Bool {
        let normalized = collectCapabilities(enabledCapabilities: enabledCapabilities, setupConfig: setupConfig)
        if !normalized.isDisjoint(with: distributionCodes) { return true }
        let model = (operatingModel ?? "").uppercased()
        return model.contains("DISTRIBUT") || model.contains("DEALER")
    }

    static func resolveTaxCapability(
        enabledCapabilities: [String],
        setupConfig: [String: Any]?
    ) -> Bool {
        let normalized = collectCapabilities(enabledCapabilities: enabledCapabilities, setupConfig: setupConfig)
        if !normalized.isDisjoint(with: taxCapabilityCodes) { return true }
        guard let setupConfig else { return false }
        if let gstRaw = setupConfig["gstTracking"] as? String {
            let gst = gstRaw.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            if gst == "YES" || gst == "TRUE" || gst == "ENABLED" { return true }
            if gst == "NO" || gst == "FALSE" || gst == "NONE" { return false }
        }
        if let taxFlag = setupConfig["tax"] as? Bool { return taxFlag }
        if let taxNote = setupConfig["taxNote"] as? String {
            let trimmed = taxNote.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty,
               trimmed.caseInsensitiveCompare("none") != .orderedSame,
               trimmed.caseInsensitiveCompare("no") != .orderedSame,
               trimmed.caseInsensitiveCompare("not applicable") != .orderedSame {
                return true
            }
        }
        return false
    }

    static func aggregateObligations(
        _ obligations: [BizObligation]?,
        kind: String,
        restricted: Bool = false
    ) -> TradingObligationBucket {
        if restricted { return TradingObligationBucket(availability: .restricted) }
        guard let obligations else { return TradingObligationBucket(availability: .projectionUnavailable) }
        let open = obligations.filter { row in
            guard let rowKind = row.obligationKind,
                  rowKind.caseInsensitiveCompare(kind) == .orderedSame else { return false }
            let status = (row.status ?? "").uppercased()
            return status != "SETTLED" && status != "CANCELLED" && status != "REVERSED"
        }
        if open.isEmpty {
            return TradingObligationBucket(availability: .insufficientData, openCount: 0, totalOutstanding: nil)
        }
        var sum = Decimal.zero
        var anyValid = false
        var hasDue = false
        for row in open {
            let raw = (row.outstandingAmount ?? row.originalAmount ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            if let value = Decimal(string: raw) {
                sum += value
                anyValid = true
            }
            if let due = row.dueOn, !due.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                hasDue = true
            }
        }
        return TradingObligationBucket(
            availability: anyValid ? .live : .insufficientData,
            openCount: open.count,
            totalOutstanding: anyValid ? NSDecimalNumber(decimal: sum).stringValue : nil,
            hasDueDates: hasDue
        )
    }

    static func formatMoney(_ raw: String?, currencyCode: String) -> String {
        let clean = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, let value = Decimal(string: clean) else { return "Not recorded" }
        let prefix: String
        switch currencyCode.uppercased() {
        case "INR": prefix = "₹"
        case "USD": prefix = "$"
        case "EUR": prefix = "€"
        case "GBP": prefix = "£"
        default: prefix = "\(currencyCode.uppercased()) "
        }
        let negative = value < 0
        let absDouble = NSDecimalNumber(decimal: negative ? -value : value).doubleValue
        let grouped = MoneyFormat.grouped(absDouble)
        return negative ? "-\(prefix)\(grouped)" : "\(prefix)\(grouped)"
    }

    static func filterDealers(_ parties: [TradingPartySummary]) -> [TradingPartySummary] {
        parties.filter { party in
            party.roles.contains { role in
                role.localizedCaseInsensitiveContains("DEALER")
                    || role.localizedCaseInsensitiveContains("DISTRIBUTOR")
                    || role.localizedCaseInsensitiveContains("STOCKIST")
            }
        }
    }

    static func filterCustomers(_ parties: [TradingPartySummary]) -> [TradingPartySummary] {
        parties.filter { party in
            party.roles.contains { role in
                role.localizedCaseInsensitiveContains("CUSTOMER")
                    || role.localizedCaseInsensitiveContains("BUYER")
                    || role.localizedCaseInsensitiveContains("DEALER")
            }
        }
    }
}

enum TradingProjectionLoader {
    private static func fetchCapabilities(companyId: String, momentId: String) async -> BizMomentCapabilities? {
        try? await BusinessAPI.getMomentCapabilities(companyId: companyId, momentId: momentId)
    }

    private static func fetchObligations(companyId: String, momentId: String) async -> Result<[BizObligation], Error> {
        do { return .success(try await BusinessAPI.listObligations(companyId: companyId, momentId: momentId)) }
        catch { return .failure(error) }
    }

    private static func fetchApprovals(companyId: String, momentId: String) async -> Result<[BizApprovalRequest], Error> {
        do { return .success(try await BusinessAPI.listApprovalQueue(companyId: companyId, momentId: momentId)) }
        catch { return .failure(error) }
    }

    private static func fetchParties(companyId: String, momentId: String) async -> [[String: Any]] {
        (try? await BusinessAPI.searchParties(companyId: companyId, momentId: momentId)) ?? []
    }

    private static func fetchProducts(companyId: String, momentId: String) async -> [[String: Any]] {
        (try? await BusinessAPI.searchProducts(companyId: companyId, momentId: momentId)) ?? []
    }

    private static func fetchCategories(companyId: String, momentId: String) async -> [[String: Any]] {
        (try? await BusinessAPI.searchCategories(companyId: companyId, momentId: momentId)) ?? []
    }

    private static func fetchLocations(companyId: String, momentId: String) async -> [[String: Any]] {
        (try? await BusinessAPI.searchLocations(companyId: companyId, momentId: momentId)) ?? []
    }

    private static func fetchChannels(companyId: String, momentId: String) async -> [BizChannel] {
        (try? await BusinessAPI.listChannels(companyId: companyId, momentId: momentId)) ?? []
    }

    static func load(
        companyId: String,
        moment: BizMoment,
        currencyCode: String = "INR"
    ) async -> TradingProjectionSnapshot {
        async let capsTask = fetchCapabilities(companyId: companyId, momentId: moment.momentId)
        async let pulseTask = fetchPulse(companyId: companyId, momentId: moment.momentId)
        async let obligationsTask = fetchObligations(companyId: companyId, momentId: moment.momentId)
        async let approvalsTask = fetchApprovals(companyId: companyId, momentId: moment.momentId)
        async let partiesTask = fetchParties(companyId: companyId, momentId: moment.momentId)
        async let productsTask = fetchProducts(companyId: companyId, momentId: moment.momentId)
        async let categoriesTask = fetchCategories(companyId: companyId, momentId: moment.momentId)
        async let locationsTask = fetchLocations(companyId: companyId, momentId: moment.momentId)
        async let channelsTask = fetchChannels(companyId: companyId, momentId: moment.momentId)
        async let targetsTask = fetchTargets(companyId: companyId, momentId: moment.momentId)

        let caps = await capsTask
        let pulse = await pulseTask
        let obligationsResult = await obligationsTask
        let approvalsResult = await approvalsTask
        let rawParties = await partiesTask
        let rawProducts = await productsTask
        let rawCategories = await categoriesTask
        let rawLocations = await locationsTask
        let channels = await channelsTask
        let targetBudgetFromRegistry = mapTargetsToBudget(await targetsTask)

        let parties: [TradingPartySummary] = rawParties.compactMap { dict in
            guard let id = dict["partyId"] as? String else { return nil }
            return TradingPartySummary(
                partyId: id,
                displayName: (dict["displayName"] as? String) ?? "Party",
                roles: (dict["roles"] as? [String]) ?? []
            )
        }
        let products: [TradingProductSummary] = rawProducts.compactMap { dict in
            guard let id = dict["productId"] as? String else { return nil }
            return TradingProductSummary(
                productId: id,
                displayName: (dict["displayName"] as? String) ?? "Product",
                skuCode: dict["skuCode"] as? String
            )
        }
        let categories: [TradingCategorySummary] = rawCategories.compactMap { dict in
            guard let id = dict["categoryId"] as? String else { return nil }
            return TradingCategorySummary(
                categoryId: id,
                displayName: (dict["displayName"] as? String) ?? "Category"
            )
        }
        let locations: [TradingLocationSummary] = rawLocations.compactMap { dict in
            guard let id = dict["locationId"] as? String else { return nil }
            return TradingLocationSummary(
                locationId: id,
                displayName: (dict["displayName"] as? String) ?? "Location",
                locationKind: dict["locationKind"] as? String
            )
        }

        let enabledCaps = TradingCapabilityResolver.collectCapabilities(
            enabledCapabilities: caps?.enabledCapabilities ?? [],
            setupConfig: moment.setupConfig
        )
        let hasDistribution = TradingCapabilityResolver.resolveDistributionCapability(
            enabledCapabilities: Array(enabledCaps),
            setupConfig: moment.setupConfig,
            operatingModel: moment.operatingModel
        )
        let hasTax = TradingCapabilityResolver.resolveTaxCapability(
            enabledCapabilities: Array(enabledCaps),
            setupConfig: moment.setupConfig
        )

        var obligationsRestricted = false
        var obligationsList: [BizObligation]? = nil
        switch obligationsResult {
        case .success(let list):
            obligationsList = list
        case .failure(let error):
            if case BusinessAPIError.unauthorized = error { obligationsRestricted = true }
        }

        var approvalsRestricted = false
        var approvalsList: [BizApprovalRequest]? = nil
        switch approvalsResult {
        case .success(let list):
            approvalsList = list
        case .failure(let error):
            if case BusinessAPIError.unauthorized = error { approvalsRestricted = true }
        }
        let approvalsAvailability: ProjectionAvailability = {
            if approvalsRestricted { return .restricted }
            guard let list = approvalsList else { return .projectionUnavailable }
            return list.isEmpty ? .insufficientData : .live
        }()

        return TradingProjectionSnapshot(
            companyId: companyId,
            momentId: moment.momentId,
            momentName: (moment.displayName?.isEmpty == false ? moment.displayName! : "Trading & Distribution"),
            lifecycleStatus: moment.lifecycleStatus ?? "ACTIVE",
            operatingModel: moment.operatingModel,
            currencyCode: currencyCode.isEmpty ? "INR" : currencyCode,
            enabledCapabilities: enabledCaps,
            hasDistributionCapability: hasDistribution,
            hasTaxCapability: hasTax,
            receivables: pulseObligation(pulse?["receivables"] as? [String: Any])
                ?? TradingCapabilityResolver.aggregateObligations(obligationsList, kind: "RECEIVABLE", restricted: obligationsRestricted),
            payables: pulseObligation(pulse?["payables"] as? [String: Any])
                ?? TradingCapabilityResolver.aggregateObligations(obligationsList, kind: "PAYABLE", restricted: obligationsRestricted),
            pendingApprovals: approvalsList ?? [],
            approvalsAvailability: approvalsAvailability,
            parties: parties,
            dealers: TradingCapabilityResolver.filterDealers(parties),
            customers: TradingCapabilityResolver.filterCustomers(parties),
            products: products,
            categories: categories,
            locations: locations,
            channels: channels,
            financeProjection: pulseFinance(pulse),
            targetBudgetProjection: targetBudgetFromRegistry,
            gstProjection: pulseGst(pulse?["gst"] as? [String: Any]),
            ordersProjection: pulseOrders(pulse?["orders"] as? [String: Any]),
            stockProjection: pulseStock(pulse?["stock"] as? [String: Any]),
            activityProjection: pulseActivity(pulse?["activity"] as? [String: Any]),
            loading: false,
            loadError: nil
        )
    }

    private static func fetchPulse(companyId: String, momentId: String) async -> [String: Any]? {
        try? await BusinessAPI.getTradingPulse(companyId: companyId, momentId: momentId)
    }

    private static func fetchTargets(companyId: String, momentId: String) async -> [[String: Any]] {
        guard let data = try? await BusinessAPI.listBusinessTargets(companyId: companyId, momentId: momentId) else {
            return []
        }
        return (data["items"] as? [[String: Any]]) ?? []
    }

    /// Bind V141 ACTIVE targets. Progress stays nil — never invent 0%.
    private static func mapTargetsToBudget(_ items: [[String: Any]]) -> TradingTargetBudgetProjection? {
        let active = items.filter { (($0["status"] as? String) ?? "").uppercased() == "ACTIVE" }
        guard !active.isEmpty else { return nil }
        func metric(_ row: [String: Any]) -> String {
            (row["metric_code"] as? String) ?? (row["metricCode"] as? String) ?? ""
        }
        func value(_ row: [String: Any]) -> String? {
            (row["target_value"] as? String) ?? (row["targetValue"] as? String)
        }
        let sales = active.first { metric($0).uppercased() == "SALES_REVENUE" }
        let expenseCap = active.first { metric($0).uppercased() == "EXPENSE_CAP" }
        let any = sales ?? expenseCap ?? active.first!
        return TradingTargetBudgetProjection(
            targetConfigured: true,
            targetAmount: value(any),
            targetProgress: nil,
            budgetConfigured: expenseCap != nil,
            budgetAmount: expenseCap.flatMap(value),
            budgetSpent: nil
        )
    }

    private static func recordedAmount(_ slot: [String: Any]?) -> String? {
        guard let slot else { return nil }
        let availability = slot["availability"] as? String
        guard availability == "live" || availability == "zero" else { return nil }
        return slot["amount"] as? String
    }

    private static func pulseFinance(_ pulse: [String: Any]?) -> TradingFinanceProjection? {
        guard let pulse else { return nil }
        let sales = recordedAmount(pulse["sales"] as? [String: Any])
        let purchases = recordedAmount(pulse["purchases"] as? [String: Any])
        let expenses = recordedAmount(pulse["expenses"] as? [String: Any])
        let collected = recordedAmount(pulse["collections"] as? [String: Any])
        let paid = recordedAmount(pulse["payments"] as? [String: Any])
        let cash = recordedAmount(pulse["cashPosition"] as? [String: Any])
        if sales == nil && purchases == nil && expenses == nil && collected == nil && paid == nil && cash == nil {
            return nil
        }
        return TradingFinanceProjection(
            recognisedSales: sales,
            purchases: purchases,
            expenses: expenses,
            collectedCash: collected,
            paidCash: paid,
            netCashMovement: cash,
            salesAvailability: (pulse["sales"] as? [String: Any])?["availability"] as? String,
            purchasesAvailability: (pulse["purchases"] as? [String: Any])?["availability"] as? String,
            expensesAvailability: (pulse["expenses"] as? [String: Any])?["availability"] as? String,
            collectionsAvailability: (pulse["collections"] as? [String: Any])?["availability"] as? String,
            paymentsAvailability: (pulse["payments"] as? [String: Any])?["availability"] as? String,
            cashAvailability: (pulse["cashPosition"] as? [String: Any])?["availability"] as? String
        )
    }

    private static func pulseObligation(_ slot: [String: Any]?) -> TradingObligationBucket? {
        guard let slot, let availability = slot["availability"] as? String else { return nil }
        switch availability {
        case "live":
            return TradingObligationBucket(
                availability: .live,
                openCount: jsonInt(slot["openCount"]) ?? 0,
                totalOutstanding: slot["outstandingAmount"] as? String,
                overdueCount: jsonInt(slot["overdueCount"]) ?? 0
            )
        case "zero":
            return TradingObligationBucket(
                availability: .insufficientData,
                openCount: 0,
                totalOutstanding: slot["outstandingAmount"] as? String
            )
        case "insufficient_data":
            return TradingObligationBucket(
                availability: .insufficientData,
                openCount: jsonInt(slot["openCount"]) ?? 0
            )
        case "forbidden":
            return TradingObligationBucket(availability: .restricted)
        default:
            return nil
        }
    }

    private static func pulseGst(_ slot: [String: Any]?) -> TradingGstProjection? {
        guard let slot, let availability = slot["availability"] as? String,
              availability == "live" || availability == "zero" else { return nil }
        return TradingGstProjection(
            outputGst: slot["outputGst"] as? String,
            inputGst: slot["inputGst"] as? String,
            netDifference: slot["netGst"] as? String,
            availability: availability
        )
    }

    private static func pulseOrders(_ slot: [String: Any]?) -> TradingOrdersProjection? {
        guard let slot, let availability = slot["availability"] as? String,
              availability == "live" || availability == "zero" else { return nil }
        let ratio = slot["ratioAvailability"] as? String
        let ratioKnown = ratio == "live" || ratio == "zero"
        return TradingOrdersProjection(
            customerOpenCount: jsonInt(slot["customerOpenCount"]),
            customerDeliveredPct: ratioKnown ? jsonInt(slot["customerDeliveredPct"]) : nil,
            supplierOpenCount: jsonInt(slot["supplierOpenCount"]),
            supplierReceivedPct: ratioKnown ? jsonInt(slot["supplierReceivedPct"]) : nil
        )
    }

    private static func pulseStock(_ slot: [String: Any]?) -> TradingStockProjection? {
        guard let slot, let availability = slot["availability"] as? String,
              availability == "live" || availability == "zero" else { return nil }
        return TradingStockProjection(
            receivedUnits: slot["receivedUnits"] as? String,
            dispatchedUnits: slot["dispatchedUnits"] as? String,
            openingStockRecorded: (slot["openingStockRecorded"] as? Bool) ?? false,
            onHandQty: slot["onHandQty"] as? String,
            availability: availability
        )
    }

    private static func pulseActivity(_ slot: [String: Any]?) -> [TradingActivityRow]? {
        guard let slot, let availability = slot["availability"] as? String,
              availability == "live" || availability == "zero" else { return nil }
        let items = (slot["items"] as? [[String: Any]]) ?? []
        return items.compactMap { row in
            guard let id = row["id"] as? String else { return nil }
            return TradingActivityRow(
                id: id,
                eventType: (row["eventType"] as? String) ?? "EVENT",
                title: (row["title"] as? String) ?? (row["eventType"] as? String) ?? "Activity",
                counterparty: row["counterparty"] as? String,
                amount: row["amount"] as? String,
                occurredLabel: row["occurredAt"] as? String
            )
        }
    }

    private static func jsonInt(_ value: Any?) -> Int? {
        if let n = value as? Int { return n }
        if let n = value as? NSNumber { return n.intValue }
        return nil
    }
}
