import SwiftUI

// MARK: - Consumer Services palette (tokens only; no hex literals)

/// BrightCare (`CONSUMER_SERVICE`) colours, all drawn from `BusinessTokens.Colors.services*`,
/// the Consumer master palette and the shared V12 kit — mirrors `ServicesTealTokens.kt`.
enum ConsumerPalette {
    static let accent = BusinessTokens.Colors.servicesAccent
    static let accentSoft = BusinessTokens.Colors.servicesAccentSoft
    static let canvas = BusinessTokens.Colors.servicesCanvas
    static let surface = BusinessTokens.Colors.servicesSurface
    static let inset = BusinessTokens.Colors.servicesInset
    static let onAccent = BusinessTokens.Colors.servicesOnAccent
    static let ink = OperatingMasterPalette.consumerService.inkColor
    static let body = OperatingMasterPalette.consumerService.bodyColor
    static let border = OperatingMasterPalette.consumerService.borderColor
    static let negative = OperatingSheetTheme.consumerService.negative
    static let warning = OperatingV12.amber
}

// MARK: - Consumer P1 wire models (contract inputs, projection.consumerService, widget sources, invoice)

/// Numbers arrive as JSON numbers or numeric strings; unknown shapes read as nil (never throw).
private extension KeyedDecodingContainer {
    func svcString(_ key: Key) -> String? {
        if let s = try? decodeIfPresent(String.self, forKey: key) { return s }
        if let i = try? decodeIfPresent(Int.self, forKey: key) { return String(i) }
        if let d = try? decodeIfPresent(Double.self, forKey: key) { return NSDecimalNumber(value: d).stringValue }
        return nil
    }

    func svcInt(_ key: Key) -> Int? {
        if let i = try? decodeIfPresent(Int.self, forKey: key) { return i }
        if let d = try? decodeIfPresent(Double.self, forKey: key) { return Int(d) }
        if let s = try? decodeIfPresent(String.self, forKey: key) { return Int(s) ?? Double(s).map { Int($0) } }
        return nil
    }

    func svcDouble(_ key: Key) -> Double? {
        if let d = try? decodeIfPresent(Double.self, forKey: key) { return d }
        if let s = try? decodeIfPresent(String.self, forKey: key) { return Double(s.replacingOccurrences(of: ",", with: "")) }
        return nil
    }

    func svcBool(_ key: Key) -> Bool? {
        if let b = try? decodeIfPresent(Bool.self, forKey: key) { return b }
        if let s = try? decodeIfPresent(String.self, forKey: key) { return s.lowercased() == "true" }
        return nil
    }

    func svcList<T: Decodable>(_ type: T.Type, _ key: Key) -> [T] {
        (try? decodeIfPresent([T].self, forKey: key)) ?? []
    }

    func svcOptionalList<T: Decodable>(_ type: T.Type, _ key: Key) -> [T]? {
        (try? decodeIfPresent([T].self, forKey: key)) ?? nil
    }

    func svcObject<T: Decodable>(_ type: T.Type, _ key: Key) -> T? {
        (try? decodeIfPresent(T.self, forKey: key)) ?? nil
    }
}

struct ConsumerSplitPaymentInput: Codable, Equatable {
    var method: String
    var amount: String

    enum CodingKeys: String, CodingKey { case method, amount }

    init(method: String, amount: String) { self.method = method; self.amount = amount }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        method = c.svcString(.method) ?? ""
        amount = c.svcString(.amount) ?? ""
    }
}

struct ConsumerPackageGrantInput: Codable, Equatable {
    var packageMasterId: String? = nil
    var totalSessions: Int? = nil
    var validUntil: String? = nil

    enum CodingKeys: String, CodingKey { case packageMasterId, totalSessions, validUntil }

    init(packageMasterId: String? = nil, totalSessions: Int? = nil, validUntil: String? = nil) {
        self.packageMasterId = packageMasterId; self.totalSessions = totalSessions; self.validUntil = validUntil
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        packageMasterId = c.svcString(.packageMasterId)
        totalSessions = c.svcInt(.totalSessions)
        validUntil = c.svcString(.validUntil)
    }
}

struct ConsumerPackageRedemptionInput: Codable, Equatable {
    var grantEventId: String? = nil
    var sessionNumber: Int? = nil
    var totalSessions: Int? = nil

    enum CodingKeys: String, CodingKey { case grantEventId, sessionNumber, totalSessions }

    init(grantEventId: String? = nil, sessionNumber: Int? = nil, totalSessions: Int? = nil) {
        self.grantEventId = grantEventId; self.sessionNumber = sessionNumber; self.totalSessions = totalSessions
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        grantEventId = c.svcString(.grantEventId)
        sessionNumber = c.svcInt(.sessionNumber)
        totalSessions = c.svcInt(.totalSessions)
    }
}

struct ConsumerScheduleEntryPayload: Decodable, Equatable {
    var eventId = ""
    var title = ""
    var clientName: String? = nil
    var staffName: String? = nil
    var roomName: String? = nil
    var status = ""
    var startsAt = ""
    var endsAt = ""
    var startLabel = ""
    var endLabel = ""
    var durationMinutes = 0

    enum CodingKeys: String, CodingKey {
        case eventId, title, clientName, staffName, roomName, status, startsAt, endsAt, startLabel, endLabel, durationMinutes
    }

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        eventId = c.svcString(.eventId) ?? ""
        title = c.svcString(.title) ?? ""
        clientName = c.svcString(.clientName)
        staffName = c.svcString(.staffName)
        roomName = c.svcString(.roomName)
        status = c.svcString(.status) ?? ""
        startsAt = c.svcString(.startsAt) ?? ""
        endsAt = c.svcString(.endsAt) ?? ""
        startLabel = c.svcString(.startLabel) ?? ""
        endLabel = c.svcString(.endLabel) ?? ""
        durationMinutes = c.svcInt(.durationMinutes) ?? 0
    }
}

struct ConsumerSlotPayload: Decodable, Equatable {
    var startsAt = ""
    var endsAt = ""
    var label = ""
    var free = true
    var eventId: String? = nil

    enum CodingKeys: String, CodingKey { case startsAt, endsAt, label, free, eventId }

    init(startsAt: String, endsAt: String, label: String, free: Bool, eventId: String? = nil) {
        self.startsAt = startsAt; self.endsAt = endsAt; self.label = label; self.free = free; self.eventId = eventId
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        startsAt = c.svcString(.startsAt) ?? ""
        endsAt = c.svcString(.endsAt) ?? ""
        label = c.svcString(.label) ?? ""
        free = c.svcBool(.free) ?? true
        eventId = c.svcString(.eventId)
    }
}

struct ConsumerResourceSchedulePayload: Decodable, Equatable {
    var name = ""
    var masterId: String? = nil
    var bookedMinutes = 0
    var freeSlots = 0
    var slots: [ConsumerSlotPayload] = []

    enum CodingKeys: String, CodingKey { case name, masterId, bookedMinutes, freeSlots, slots }

    init(name: String, masterId: String? = nil, bookedMinutes: Int = 0, freeSlots: Int = 0, slots: [ConsumerSlotPayload] = []) {
        self.name = name; self.masterId = masterId; self.bookedMinutes = bookedMinutes; self.freeSlots = freeSlots; self.slots = slots
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        name = c.svcString(.name) ?? ""
        masterId = c.svcString(.masterId)
        bookedMinutes = c.svcInt(.bookedMinutes) ?? 0
        freeSlots = c.svcInt(.freeSlots) ?? 0
        slots = c.svcList(ConsumerSlotPayload.self, .slots)
    }
}

struct ConsumerSlotGridPayload: Decodable, Equatable {
    var day = ""
    var timeZone = ConsumerP1.timeZoneId
    var slotMinutes = 30
    var opensAt = ""
    var closesAt = ""
    var staff: [ConsumerResourceSchedulePayload] = []
    var rooms: [ConsumerResourceSchedulePayload] = []

    enum CodingKeys: String, CodingKey { case day, timeZone, slotMinutes, opensAt, closesAt, staff, rooms }

    init(day: String = "", staff: [ConsumerResourceSchedulePayload] = [], rooms: [ConsumerResourceSchedulePayload] = []) {
        self.day = day; self.staff = staff; self.rooms = rooms
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        day = c.svcString(.day) ?? ""
        timeZone = c.svcString(.timeZone) ?? ConsumerP1.timeZoneId
        slotMinutes = c.svcInt(.slotMinutes) ?? 30
        opensAt = c.svcString(.opensAt) ?? ""
        closesAt = c.svcString(.closesAt) ?? ""
        staff = c.svcList(ConsumerResourceSchedulePayload.self, .staff)
        rooms = c.svcList(ConsumerResourceSchedulePayload.self, .rooms)
    }
}

struct ConsumerStaffPerformancePayload: Decodable, Equatable {
    var staffName = ""
    var staffMasterId: String? = nil
    var bookedMinutes = 0
    var completedMinutes = 0
    var completionPct: Int? = nil
    var charges = 0
    var commissionBase: String? = nil
    var commissionRatePct: String? = nil
    var commissionEarned: String? = nil
    var tips: String? = nil

    enum CodingKeys: String, CodingKey {
        case staffName, staffMasterId, bookedMinutes, completedMinutes, completionPct, charges, commissionBase, commissionRatePct, commissionEarned, tips
    }

    init(staffName: String) { self.staffName = staffName }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        staffName = c.svcString(.staffName) ?? ""
        staffMasterId = c.svcString(.staffMasterId)
        bookedMinutes = c.svcInt(.bookedMinutes) ?? 0
        completedMinutes = c.svcInt(.completedMinutes) ?? 0
        completionPct = c.svcInt(.completionPct)
        charges = c.svcInt(.charges) ?? 0
        commissionBase = c.svcString(.commissionBase)
        commissionRatePct = c.svcString(.commissionRatePct)
        commissionEarned = c.svcString(.commissionEarned)
        tips = c.svcString(.tips)
    }
}

struct ConsumerLowStockPayload: Decodable, Equatable {
    var masterId = ""
    var itemName = ""
    var unit: String? = nil
    var onHand: Double = 0
    var reorderLevel: Double = 0
    var shortBy: Double = 0

    enum CodingKeys: String, CodingKey { case masterId, itemName, unit, onHand, reorderLevel, shortBy }

    init(masterId: String, itemName: String, unit: String? = nil, onHand: Double, reorderLevel: Double) {
        self.masterId = masterId; self.itemName = itemName; self.unit = unit; self.onHand = onHand
        self.reorderLevel = reorderLevel; self.shortBy = max(0, reorderLevel - onHand)
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        masterId = c.svcString(.masterId) ?? ""
        itemName = c.svcString(.itemName) ?? ""
        unit = c.svcString(.unit)
        onHand = c.svcDouble(.onHand) ?? 0
        reorderLevel = c.svcDouble(.reorderLevel) ?? 0
        shortBy = c.svcDouble(.shortBy) ?? 0
    }
}

struct ConsumerPackageBalancePayload: Decodable, Equatable {
    var grantEventId = ""
    var customer: String? = nil
    var title = ""
    var packageMasterId: String? = nil
    var totalSessions = 0
    var usedSessions = 0
    var remainingSessions = 0
    var validUntil: String? = nil
    var expired = false
    var label = ""

    enum CodingKeys: String, CodingKey {
        case grantEventId, customer, title, packageMasterId, totalSessions, usedSessions, remainingSessions, validUntil, expired, label
    }

    init(grantEventId: String, customer: String?, title: String, totalSessions: Int, usedSessions: Int, validUntil: String? = nil, expired: Bool = false) {
        self.grantEventId = grantEventId; self.customer = customer; self.title = title
        self.totalSessions = totalSessions; self.usedSessions = usedSessions
        self.remainingSessions = max(0, totalSessions - usedSessions)
        self.validUntil = validUntil; self.expired = expired
        self.label = "\(usedSessions) of \(totalSessions) used"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        grantEventId = c.svcString(.grantEventId) ?? ""
        customer = c.svcString(.customer)
        title = c.svcString(.title) ?? ""
        packageMasterId = c.svcString(.packageMasterId)
        totalSessions = c.svcInt(.totalSessions) ?? 0
        usedSessions = c.svcInt(.usedSessions) ?? 0
        remainingSessions = c.svcInt(.remainingSessions) ?? 0
        validUntil = c.svcString(.validUntil)
        expired = c.svcBool(.expired) ?? false
        label = c.svcString(.label) ?? ""
    }
}

struct ConsumerClientHistoryPayload: Decodable, Equatable {
    var clientName = ""
    var visits = 0
    var totalSpend: String? = nil
    var lastVisit: String? = nil
    var daysSinceLastVisit: Int? = nil
    var activePackages: [ConsumerPackageBalancePayload] = []
    var creditBalance: String? = nil

    enum CodingKeys: String, CodingKey { case clientName, visits, totalSpend, lastVisit, daysSinceLastVisit, activePackages, creditBalance }

    init(clientName: String, visits: Int, totalSpend: String? = nil, lastVisit: String? = nil, daysSinceLastVisit: Int? = nil) {
        self.clientName = clientName; self.visits = visits; self.totalSpend = totalSpend
        self.lastVisit = lastVisit; self.daysSinceLastVisit = daysSinceLastVisit
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        clientName = c.svcString(.clientName) ?? ""
        visits = c.svcInt(.visits) ?? 0
        totalSpend = c.svcString(.totalSpend)
        lastVisit = c.svcString(.lastVisit)
        daysSinceLastVisit = c.svcInt(.daysSinceLastVisit)
        activePackages = c.svcList(ConsumerPackageBalancePayload.self, .activePackages)
        creditBalance = c.svcString(.creditBalance)
    }
}

struct ConsumerWinBackPayload: Decodable, Equatable {
    var over30: [ConsumerClientHistoryPayload] = []
    var over60: [ConsumerClientHistoryPayload] = []

    enum CodingKeys: String, CodingKey { case over30, over60 }

    init(over30: [ConsumerClientHistoryPayload] = [], over60: [ConsumerClientHistoryPayload] = []) {
        self.over30 = over30; self.over60 = over60
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        over30 = c.svcList(ConsumerClientHistoryPayload.self, .over30)
        over60 = c.svcList(ConsumerClientHistoryPayload.self, .over60)
    }
}

struct ConsumerCreditPayload: Decodable, Equatable {
    var clientName = ""
    var balance = ""

    enum CodingKeys: String, CodingKey { case clientName, balance }

    init(clientName: String, balance: String) { self.clientName = clientName; self.balance = balance }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        clientName = c.svcString(.clientName) ?? ""
        balance = c.svcString(.balance) ?? ""
    }
}

struct ConsumerDepositSummaryPayload: Decodable, Equatable {
    var retained: String? = nil
    var refunded: String? = nil
    var credited: String? = nil
    var feesDue: String? = nil

    enum CodingKeys: String, CodingKey { case retained, refunded, credited, feesDue }

    init(retained: String? = nil, refunded: String? = nil, credited: String? = nil, feesDue: String? = nil) {
        self.retained = retained; self.refunded = refunded; self.credited = credited; self.feesDue = feesDue
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        retained = c.svcString(.retained)
        refunded = c.svcString(.refunded)
        credited = c.svcString(.credited)
        feesDue = c.svcString(.feesDue)
    }
}

struct ConsumerP1ProjectionPayload: Decodable, Equatable {
    var timeZone = ConsumerP1.timeZoneId
    var today = ""
    var schedule: [ConsumerScheduleEntryPayload] = []
    var slotGrid: ConsumerSlotGridPayload? = nil
    var staff: [ConsumerStaffPerformancePayload] = []
    var lowStock: [ConsumerLowStockPayload] = []
    var packages: [ConsumerPackageBalancePayload] = []
    var clients: [ConsumerClientHistoryPayload] = []
    var winBack: ConsumerWinBackPayload? = nil
    var credits: [ConsumerCreditPayload] = []
    var deposits: ConsumerDepositSummaryPayload? = nil

    enum CodingKeys: String, CodingKey { case timeZone, today, schedule, slotGrid, staff, lowStock, packages, clients, winBack, credits, deposits }

    init(packages: [ConsumerPackageBalancePayload] = [], credits: [ConsumerCreditPayload] = [], slotGrid: ConsumerSlotGridPayload? = nil) {
        self.packages = packages; self.credits = credits; self.slotGrid = slotGrid
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        timeZone = c.svcString(.timeZone) ?? ConsumerP1.timeZoneId
        today = c.svcString(.today) ?? ""
        schedule = c.svcList(ConsumerScheduleEntryPayload.self, .schedule)
        slotGrid = c.svcObject(ConsumerSlotGridPayload.self, .slotGrid)
        staff = c.svcList(ConsumerStaffPerformancePayload.self, .staff)
        lowStock = c.svcList(ConsumerLowStockPayload.self, .lowStock)
        packages = c.svcList(ConsumerPackageBalancePayload.self, .packages)
        clients = c.svcList(ConsumerClientHistoryPayload.self, .clients)
        winBack = c.svcObject(ConsumerWinBackPayload.self, .winBack)
        credits = c.svcList(ConsumerCreditPayload.self, .credits)
        deposits = c.svcObject(ConsumerDepositSummaryPayload.self, .deposits)
    }
}

struct ConsumerWidgetDetailPayload: Decodable, Equatable {
    var schedule: [ConsumerScheduleEntryPayload]? = nil
    var slotGrid: ConsumerSlotGridPayload? = nil
    var staff: [ConsumerStaffPerformancePayload]? = nil
    var lowStock: [ConsumerLowStockPayload]? = nil
    var packages: [ConsumerPackageBalancePayload]? = nil
    var clients: [ConsumerClientHistoryPayload]? = nil
    var winBack: ConsumerWinBackPayload? = nil
    var credits: [ConsumerCreditPayload]? = nil
    var deposits: ConsumerDepositSummaryPayload? = nil

    enum CodingKeys: String, CodingKey { case schedule, slotGrid, staff, lowStock, packages, clients, winBack, credits, deposits }

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        schedule = c.svcOptionalList(ConsumerScheduleEntryPayload.self, .schedule)
        slotGrid = c.svcObject(ConsumerSlotGridPayload.self, .slotGrid)
        staff = c.svcOptionalList(ConsumerStaffPerformancePayload.self, .staff)
        lowStock = c.svcOptionalList(ConsumerLowStockPayload.self, .lowStock)
        packages = c.svcOptionalList(ConsumerPackageBalancePayload.self, .packages)
        clients = c.svcOptionalList(ConsumerClientHistoryPayload.self, .clients)
        winBack = c.svcObject(ConsumerWinBackPayload.self, .winBack)
        credits = c.svcOptionalList(ConsumerCreditPayload.self, .credits)
        deposits = c.svcObject(ConsumerDepositSummaryPayload.self, .deposits)
    }
}

struct ConsumerInvoiceLineSacPayload: Decodable, Equatable {
    var itemName = ""
    var sacCode: String? = nil
    var lineKind: String? = nil

    enum CodingKeys: String, CodingKey { case itemName, sacCode, lineKind }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        itemName = c.svcString(.itemName) ?? ""
        sacCode = c.svcString(.sacCode)
        lineKind = c.svcString(.lineKind)
    }
}

struct ConsumerServiceInvoicePayload: Decodable, Equatable {
    var invoiceNumber: String? = nil
    var sacCode: String? = nil
    var lineSacCodes: [ConsumerInvoiceLineSacPayload] = []
    var grossAmount: String? = nil
    var billDiscountAmount: String? = nil
    var tipAmount: String? = nil
    var depositApplied: String? = nil
    var customerCreditApplied: String? = nil
    var splitPayments: [ConsumerSplitPaymentInput] = []
    var packageGrant: ConsumerPackageGrantInput? = nil
    var packageRedemption: ConsumerPackageRedemptionInput? = nil
    var refunded: String? = nil

    enum CodingKeys: String, CodingKey {
        case invoiceNumber, sacCode, lineSacCodes, grossAmount, billDiscountAmount, tipAmount, depositApplied
        case customerCreditApplied, splitPayments, packageGrant, packageRedemption, refunded
    }

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        invoiceNumber = c.svcString(.invoiceNumber)
        sacCode = c.svcString(.sacCode)
        lineSacCodes = c.svcList(ConsumerInvoiceLineSacPayload.self, .lineSacCodes)
        grossAmount = c.svcString(.grossAmount)
        billDiscountAmount = c.svcString(.billDiscountAmount)
        tipAmount = c.svcString(.tipAmount)
        depositApplied = c.svcString(.depositApplied)
        customerCreditApplied = c.svcString(.customerCreditApplied)
        splitPayments = c.svcList(ConsumerSplitPaymentInput.self, .splitPayments)
        packageGrant = c.svcObject(ConsumerPackageGrantInput.self, .packageGrant)
        packageRedemption = c.svcObject(ConsumerPackageRedemptionInput.self, .packageRedemption)
        refunded = c.svcString(.refunded)
    }
}

// MARK: - Consumer P1 rules (pure, testable; APK twin `ConsumerP1.kt`)

/// Consumer Services (BrightCare) Phase 2 / P1 rules shared by the capture form, master sheets and
/// View-all cards. Mirrors `operating-consumer-service-p1.ts`: service duration / SAC / packages /
/// recipe on SERVICE masters, staff commission, tip + bill discount + split tender + package
/// redemption + retail add-ons on Finalize Charge, cancel / no-show fee with a deposit
/// disposition, RETURN refund / credit note, and the P1 View-all cards. The server stays
/// authoritative; these checks only stop an obviously invalid save and preview the numbers.
enum ConsumerP1 {
    static let timeZoneId = "Asia/Kolkata"
    static let defaultDurationMinutes = 60
    static let minDuration = 5
    static let maxDuration = 720
    static let maxSplits = 6

    static let fieldDuration = "durationMinutes"
    static let fieldSac = "sacCode"
    static let fieldPackageSessions = "packageSessions"
    static let fieldPackageValidity = "packageValidityDays"
    static let fieldRecipe = "consumablesRecipe"
    static let fieldCommission = "commissionRatePct"
    static let fieldReorder = "reorderLevel"
    static let fieldTip = "tipAmount"
    static let fieldDiscount = "billDiscountAmount"
    static let fieldSplit = "splitPayments"
    static let fieldCredit = "customerCreditApplied"
    static let fieldPackage = "packageRedemption"
    static let fieldGrant = "packageGrant"
    static let fieldDisposition = "depositDisposition"
    static let fieldFee = "cancellationFee"
    static let fieldRefundDisposition = "refundDisposition"
    static let fieldRefundAmount = "amount"
    static let fieldRefundParent = "parentEventId"
    static let fieldRetail = "retailLine"

    static let paymentMethods = ["CASH", "UPI", "BANK", "CHEQUE", "CARD", "OTHER"]
    static let reorderKinds: Set<String> = ["CONSUMABLE", "SKU", "PRODUCT", "ITEM", "MATERIAL"]
    static let retailKinds: Set<String> = ["SKU", "PRODUCT", "ITEM", "CONSUMABLE"]
    /// Consumer catalogue kinds (label order on the Services catalogue form).
    static let catalogueKinds = ["SERVICE", "PRODUCT", "CONSUMABLE"]

    /// Cancel / no-show deposit choices (label → wire), in display order.
    static let depositDispositions: [(label: String, wire: String)] = [
        ("Forfeit deposit", "FORFEIT"), ("Refund balance", "REFUND"), ("Keep as credit", "CREDIT"),
    ]
    /// Refund quick action (label → wire), in display order.
    static let refundDispositions: [(label: String, wire: String)] = [
        ("Cash refund", "CASH_REFUND"), ("Customer credit", "CUSTOMER_CREDIT"),
    ]

    static func catalogueKindLabel(_ kind: String) -> String {
        switch kind.uppercased() {
        case "SERVICE": return "Service"
        case "PRODUCT": return "Retail product"
        case "CONSUMABLE": return "Consumable"
        default: return kind.capitalized
        }
    }

    // MARK: Numbers

    static func decimal(_ raw: String?) -> Decimal? { ConsumerCapture.plainAmount(raw) }

    static func money(_ value: Decimal) -> String {
        let handler = NSDecimalNumberHandler(roundingMode: .plain, scale: 2, raiseOnExactness: false, raiseOnOverflow: false, raiseOnUnderflow: false, raiseOnDivideByZero: false)
        let rounded = NSDecimalNumber(decimal: value).rounding(accordingToBehavior: handler)
        let fmt = NumberFormatter()
        fmt.locale = Locale(identifier: "en_US_POSIX")
        fmt.minimumFractionDigits = 2
        fmt.maximumFractionDigits = 2
        fmt.minimumIntegerDigits = 1
        return fmt.string(from: rounded) ?? rounded.stringValue
    }

    /// Plain decimal text without trailing zeros ("1.5", "2").
    static func plain(_ value: Decimal) -> String { NSDecimalNumber(decimal: value).stringValue }

    static func plain(_ value: Double) -> String { NSDecimalNumber(value: value).stringValue }

    private static func isWholeNumber(_ value: Decimal) -> Bool {
        var v = value
        var r = Decimal()
        NSDecimalRound(&r, &v, 0, .plain)
        return r == value
    }

    private static func intValue(_ value: Decimal) -> Int { NSDecimalNumber(decimal: value).intValue }

    private static func blank(_ raw: String?) -> Bool { ConsumerCapture.blankToNil(raw) == nil }

    static func payloadText(_ payload: [String: Any]?, _ key: String) -> String? {
        guard let raw = payload?[key] else { return nil }
        switch raw {
        case let s as String:
            let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
            return t.isEmpty ? nil : t
        case let b as Bool: return b ? "true" : "false"
        case let i as Int: return String(i)
        case let d as Double: return plain(d)
        default: return nil
        }
    }

    static func payloadInt(_ payload: [String: Any]?, _ key: String) -> Int? {
        decimal(payloadText(payload, key)).map { intValue($0) }
    }

    static func masterPayload(_ master: OperatingMasterPayload?) -> [String: Any]? {
        master?.payload?.mapValues { $0.value }
    }

    // MARK: Masters

    struct RecipeLine: Equatable, Identifiable {
        var id = UUID()
        var itemMasterId: String
        var itemName: String
        var qtyPerService: String
        var unit: String? = nil

        static func == (a: RecipeLine, b: RecipeLine) -> Bool {
            a.itemMasterId == b.itemMasterId && a.itemName == b.itemName && a.qtyPerService == b.qtyPerService && a.unit == b.unit
        }
    }

    /// SERVICE / STAFF / stock master extras edited on the Consumer master sheets.
    struct MasterExtras: Equatable {
        var durationMinutes = ""
        var sacCode = ""
        var packageSessions = ""
        var packageValidityDays = ""
        var recipe: [RecipeLine] = []
        var commissionRatePct = ""
        var commissionOnTips = false
        var reorderLevel = ""
    }

    static func recipeFromPayload(_ payload: [String: Any]?) -> [RecipeLine] {
        guard let raw = payload?[fieldRecipe] as? [Any] else { return [] }
        return raw.compactMap { entry in
            guard let map = entry as? [String: Any], let id = payloadText(map, "itemMasterId") else { return nil }
            return RecipeLine(
                itemMasterId: id,
                itemName: payloadText(map, "itemName") ?? "",
                qtyPerService: payloadText(map, "qtyPerService") ?? "",
                unit: payloadText(map, "unit")
            )
        }
    }

    static func extrasFromPayload(_ payload: [String: Any]?) -> MasterExtras {
        MasterExtras(
            durationMinutes: payloadText(payload, fieldDuration) ?? "",
            sacCode: payloadText(payload, fieldSac) ?? "",
            packageSessions: payloadText(payload, fieldPackageSessions) ?? "",
            packageValidityDays: payloadText(payload, fieldPackageValidity) ?? "",
            recipe: recipeFromPayload(payload),
            commissionRatePct: payloadText(payload, fieldCommission) ?? "",
            commissionOnTips: payloadText(payload, "commissionOnTips") == "true",
            reorderLevel: payloadText(payload, fieldReorder) ?? ""
        )
    }

    /// Same rules as `consumerMasterPayloadCheck` on the server, keyed by payload field.
    static func validateMasterExtras(kind: String, extras: MasterExtras) -> [String: String] {
        var errors: [String: String] = [:]
        let k = kind.trimmingCharacters(in: .whitespaces).uppercased()
        let service = k == "SERVICE"
        func intIn(_ raw: String, _ lo: Int, _ hi: Int) -> Bool {
            guard let v = decimal(raw), isWholeNumber(v) else { return false }
            return v >= Decimal(lo) && v <= Decimal(hi)
        }
        if !blank(extras.durationMinutes) {
            if !service { errors[fieldDuration] = "Only a service has a duration." }
            else if !intIn(extras.durationMinutes, minDuration, maxDuration) { errors[fieldDuration] = "Duration must be 5 to 720 minutes." }
        }
        let sac = extras.sacCode.trimmingCharacters(in: .whitespaces)
        if !sac.isEmpty, sac.range(of: #"^\d{4,8}$"#, options: .regularExpression) == nil {
            errors[fieldSac] = "SAC must be 4 to 8 digits."
        }
        if !blank(extras.packageSessions) {
            if !service { errors[fieldPackageSessions] = "Only a service can be sold as a package." }
            else if !intIn(extras.packageSessions, 1, 500) { errors[fieldPackageSessions] = "A package needs 1 to 500 sessions." }
        }
        if !blank(extras.packageValidityDays) {
            if !service { errors[fieldPackageValidity] = "Only a service package has a validity." }
            else if !intIn(extras.packageValidityDays, 1, 3650) { errors[fieldPackageValidity] = "Validity must be 1 to 3650 days." }
        }
        let recipe = extras.recipe.filter { !blank($0.itemMasterId) || !blank($0.qtyPerService) }
        if !recipe.isEmpty {
            if !service { errors[fieldRecipe] = "Only a service carries a consumables recipe." }
            else if recipe.count > 30 { errors[fieldRecipe] = "A recipe can list at most 30 consumables." }
            else if recipe.contains(where: { blank($0.itemMasterId) }) { errors[fieldRecipe] = "Pick a consumable for every recipe line." }
            else if recipe.contains(where: { (decimal($0.qtyPerService) ?? 0) <= 0 }) { errors[fieldRecipe] = "Each recipe line needs a quantity above zero." }
            else if Set(recipe.map(\.itemMasterId)).count != recipe.count { errors[fieldRecipe] = "A consumable appears twice in the recipe." }
        }
        if !blank(extras.commissionRatePct) {
            let rate = decimal(extras.commissionRatePct)
            if k != "STAFF" { errors[fieldCommission] = "Only staff earn commission." }
            else if rate == nil || rate! < 0 || rate! > 100 { errors[fieldCommission] = "Commission must be 0 to 100%." }
        }
        if !blank(extras.reorderLevel) {
            let level = decimal(extras.reorderLevel)
            if !reorderKinds.contains(k) { errors[fieldReorder] = "Only stock items have a reorder level." }
            else if level == nil || level! < 0 { errors[fieldReorder] = "Reorder level must be zero or more." }
        }
        return errors
    }

    /// Payload extras merged over the stored payload; nil values clear their key.
    static func masterPayloadExtras(kind: String, extras: MasterExtras) -> [String: OperatingPayloadValue?] {
        let k = kind.trimmingCharacters(in: .whitespaces).uppercased()
        let service = k == "SERVICE"
        func number(_ raw: String) -> OperatingPayloadValue? {
            decimal(raw).map { .number(Double(intValue($0))) }
        }
        func text(_ raw: String) -> OperatingPayloadValue? {
            decimal(raw).map { .string(plain($0)) }
        }
        let recipe = extras.recipe.filter { !blank($0.itemMasterId) }
        let recipeObjects: [[String: String]] = recipe.map { line in
            var row: [String: String] = ["itemMasterId": line.itemMasterId.trimmingCharacters(in: .whitespaces)]
            if let name = ConsumerCapture.blankToNil(line.itemName) { row["itemName"] = name }
            if let qty = decimal(line.qtyPerService) { row["qtyPerService"] = plain(qty) }
            if let unit = ConsumerCapture.blankToNil(line.unit) { row["unit"] = unit }
            return row
        }
        let sac = extras.sacCode.trimmingCharacters(in: .whitespaces)
        return [
            fieldDuration: service ? number(extras.durationMinutes) : nil,
            fieldSac: sac.isEmpty ? nil : .string(sac),
            fieldPackageSessions: service ? number(extras.packageSessions) : nil,
            fieldPackageValidity: service ? number(extras.packageValidityDays) : nil,
            fieldRecipe: service && !recipeObjects.isEmpty ? .objects(recipeObjects) : nil,
            fieldCommission: k == "STAFF" ? text(extras.commissionRatePct) : nil,
            "commissionOnTips": k == "STAFF" && extras.commissionOnTips ? .bool(true) : nil,
            fieldReorder: reorderKinds.contains(k) ? text(extras.reorderLevel) : nil,
        ]
    }

    /// Stock items a service recipe or a retail add-on can draw from.
    static func stockMasters(_ masters: [OperatingMasterPayload]?) -> [OperatingMasterPayload] {
        (masters ?? []).filter { retailKinds.contains($0.kind.uppercased()) && ($0.status ?? "").uppercased() != "INACTIVE" }
    }

    static func serviceMasters(_ masters: [OperatingMasterPayload]?) -> [OperatingMasterPayload] {
        (masters ?? []).filter { $0.kind.uppercased() == "SERVICE" && ($0.status ?? "").uppercased() != "INACTIVE" }
    }

    static func serviceMaster(_ masters: [OperatingMasterPayload]?, masterId: String?, name: String?) -> OperatingMasterPayload? {
        let list = (masters ?? []).filter { $0.kind.uppercased() == "SERVICE" }
        if let id = ConsumerCapture.blankToNil(masterId), let hit = list.first(where: { $0.id == id }) { return hit }
        guard let n = ConsumerCapture.blankToNil(name) else { return nil }
        return list.first { $0.name.trimmingCharacters(in: .whitespaces).caseInsensitiveCompare(n) == .orderedSame }
    }

    /// Booking duration autofill: the SERVICE master's `durationMinutes`, else nil (keep current).
    static func durationForService(_ masters: [OperatingMasterPayload]?, masterId: String?, name: String?) -> Int? {
        guard let minutes = payloadInt(masterPayload(serviceMaster(masters, masterId: masterId, name: name)), fieldDuration),
              (minDuration...maxDuration).contains(minutes) else { return nil }
        return minutes
    }

    static func sacForService(_ masters: [OperatingMasterPayload]?, masterId: String?, name: String?) -> String? {
        payloadText(masterPayload(serviceMaster(masters, masterId: masterId, name: name)), fieldSac)
    }

    static func packageDefaults(_ master: OperatingMasterPayload?) -> (sessions: Int?, validityDays: Int?) {
        (payloadInt(masterPayload(master), fieldPackageSessions), payloadInt(masterPayload(master), fieldPackageValidity))
    }

    static func isPackageService(_ master: OperatingMasterPayload?) -> Bool { (packageDefaults(master).sessions ?? 0) > 0 }

    // MARK: Slot availability (IST grid)

    struct SlotCheck: Equatable {
        let free: Bool
        let message: String?
    }

    /// Free / busy against the IST slot grid for the chosen staff and room; nil when the grid does
    /// not cover the requested window (another day) — the server still checks overlaps.
    static func slotAvailability(_ grid: ConsumerSlotGridPayload?, staffName: String?, roomName: String?, start: Date?, minutes: Int) -> SlotCheck? {
        guard let grid, let start else { return nil }
        let end = start.addingTimeInterval(TimeInterval(max(1, minutes) * 60))
        func busy(_ slots: [ConsumerSlotPayload]) -> Bool? {
            let overlapping = slots.filter { slot in
                guard let s = ConsumerCapture.parseISO(slot.startsAt), let e = ConsumerCapture.parseISO(slot.endsAt) else { return false }
                return s < end && e > start
            }
            if overlapping.isEmpty { return nil }
            return overlapping.contains { !$0.free }
        }
        func find(_ list: [ConsumerResourceSchedulePayload], _ name: String?) -> Bool? {
            guard let n = ConsumerCapture.blankToNil(name),
                  let row = list.first(where: { $0.name.caseInsensitiveCompare(n) == .orderedSame }) else { return nil }
            return busy(row.slots)
        }
        let staff = find(grid.staff, staffName)
        let room = find(grid.rooms, roomName)
        if staff == true { return SlotCheck(free: false, message: ConsumerCapture.staffOverlap) }
        if room == true { return SlotCheck(free: false, message: "This room already has an overlapping appointment.") }
        if staff == false || room == false { return SlotCheck(free: true, message: "Slot is free (IST).") }
        return nil
    }

    /// Free IST slot labels (HH:mm) for one staff member, for the booking time hint.
    static func freeSlotLabels(_ grid: ConsumerSlotGridPayload?, staffName: String?, limit: Int = 8) -> [String] {
        guard let grid, let n = ConsumerCapture.blankToNil(staffName),
              let row = grid.staff.first(where: { $0.name.caseInsensitiveCompare(n) == .orderedSame }) else { return [] }
        return Array(row.slots.filter(\.free).map(\.label).prefix(limit))
    }

    // MARK: Finalize Charge extras

    struct SplitPart: Equatable {
        var method: String
        var amount: String
    }

    struct ChargeExtras: Equatable {
        var tipAmount = ""
        var billDiscountAmount = ""
        var split: [SplitPart] = []
        var customerCreditApplied = ""
        var redeemGrantEventId: String? = nil
        var redeemNextSession: Int? = nil
        var sellPackage = false
        var packageMasterId: String? = nil
        var packageSessions = ""
        var packageValidUntil = ""

        var redeeming: Bool { ConsumerCapture.blankToNil(redeemGrantEventId) != nil }
    }

    /// Line total before GST / discount / tip (quantity × unit price, or the quick amount).
    static func grossOf(amount: String?, lines: [OperatingLineInput]) -> Decimal? {
        if !lines.isEmpty {
            return lines.reduce(Decimal(0)) { total, line in
                total + (decimal(line.quantity) ?? 1) * (decimal(line.unitPrice) ?? 0)
            }
        }
        return decimal(amount)
    }

    /// Payable preview = gross − bill discount + tip (GST is added by the server on the taxable part).
    static func payablePreview(gross: Decimal?, extras: ChargeExtras) -> Decimal? {
        guard let gross else { return nil }
        let discount = decimal(extras.billDiscountAmount) ?? 0
        let tip = decimal(extras.tipAmount) ?? 0
        return max(0, gross - discount) + tip
    }

    /// Cash still to collect once a deposit and customer credit cover part of the bill.
    static func cashDue(payable: Decimal?, deposit: Decimal?, extras: ChargeExtras) -> Decimal? {
        guard let payable else { return nil }
        let credit = decimal(extras.customerCreditApplied) ?? 0
        return max(0, payable - (deposit ?? 0) - credit)
    }

    static func validateChargeExtras(
        _ extras: ChargeExtras,
        gross: Decimal?,
        paymentState: String?,
        counterpartyName: String?,
        creditBalance: Decimal? = nil,
        lines: [OperatingLineInput] = [],
        itemized: Bool = true
    ) -> [String: String] {
        var errors: [String: String] = [:]
        if !blank(extras.tipAmount) {
            let tip = decimal(extras.tipAmount)
            if tip == nil || tip! < 0 { errors[fieldTip] = "Tip cannot be negative." }
        }
        if !blank(extras.billDiscountAmount) {
            let discount = decimal(extras.billDiscountAmount)
            if discount == nil || discount! < 0 { errors[fieldDiscount] = "Bill discount cannot be negative." }
            else if let gross, discount! > gross { errors[fieldDiscount] = "Bill discount cannot be more than the bill." }
        }
        let retail = lines.filter { $0.lineKind == "RETAIL" }
        if !retail.isEmpty && !itemized { errors[fieldRetail] = "Retail add-ons need an itemized charge." }
        if retail.contains(where: { blank($0.itemMasterId) || (decimal($0.quantity) ?? 0) <= 0 }) {
            errors[fieldRetail] = "Pick the retail product and a quantity."
        }
        let named = !blank(counterpartyName)
        if !blank(extras.customerCreditApplied) {
            let credit = decimal(extras.customerCreditApplied)
            if credit == nil || credit! < 0 { errors[fieldCredit] = "Customer credit cannot be negative." }
            else if !named { errors[fieldCredit] = "A named client is required to apply customer credit." }
            else if let creditBalance, credit! > creditBalance { errors[fieldCredit] = "Customer credit is more than the client balance." }
        }
        if extras.redeeming && extras.sellPackage { errors[fieldPackage] = "Sell a package or redeem one, not both." }
        if extras.redeeming && !named { errors[fieldPackage] = "Choose the client whose package is redeemed." }
        if extras.sellPackage {
            if !named { errors[fieldGrant] = "A named client is required to sell a package." }
            if !blank(extras.packageSessions) {
                let sessions = decimal(extras.packageSessions)
                if sessions == nil || sessions! < 1 || sessions! > 500 { errors[fieldGrant] = "A package needs 1 to 500 sessions." }
            }
            let until = extras.packageValidUntil.trimmingCharacters(in: .whitespaces)
            if !until.isEmpty, until.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) == nil {
                errors[fieldGrant] = "Package validity must be a date (YYYY-MM-DD)."
            }
        }
        let parts = extras.split.filter { !blank($0.amount) }
        if !parts.isEmpty {
            let pay = ConsumerCapture.paymentState(paymentState)
            if parts.count > maxSplits { errors[fieldSplit] = "Use at most \(maxSplits) payment methods." }
            else if parts.contains(where: { !paymentMethods.contains($0.method.uppercased()) }) { errors[fieldSplit] = "Choose a payment method for every split." }
            else if parts.contains(where: { (decimal($0.amount) ?? 0) <= 0 }) { errors[fieldSplit] = "Each split needs an amount above zero." }
            else if pay == "PAY_LATER" { errors[fieldSplit] = "Pay later takes no payment now." }
        }
        return errors
    }

    /// Split total must match the cash taken now (the server re-checks against the posted total).
    static func splitMismatch(_ extras: ChargeExtras, cashNow: Decimal?) -> String? {
        let parts = extras.split.filter { !blank($0.amount) }
        guard !parts.isEmpty, let cashNow else { return nil }
        let sum = parts.reduce(Decimal(0)) { $0 + (decimal($1.amount) ?? 0) }
        let diff = sum - cashNow
        return (diff > Decimal(string: "0.005")! || diff < Decimal(string: "-0.005")!) ? "Split payments must add up to the amount received." : nil
    }

    /// Merge the P1 charge extras into the Finalize Charge contract (only keys that are set).
    static func applyChargeExtras(_ contract: inout OperatingContractInput, _ extras: ChargeExtras?, serviceMasterId: String? = nil, sacCode: String? = nil) {
        if let id = ConsumerCapture.blankToNil(serviceMasterId) { contract.serviceMasterId = id }
        if let sac = ConsumerCapture.blankToNil(sacCode) { contract.sacCode = sac }
        guard let extras else { return }
        func positive(_ raw: String) -> String? { decimal(raw).flatMap { $0 > 0 ? plain($0) : nil } }
        let split = extras.split.filter { !blank($0.amount) }.map {
            ConsumerSplitPaymentInput(method: $0.method.uppercased(), amount: decimal($0.amount).map { plain($0) } ?? $0.amount)
        }
        contract.tipAmount = positive(extras.tipAmount)
        contract.billDiscountAmount = positive(extras.billDiscountAmount)
        contract.splitPayments = split.isEmpty ? nil : split
        if split.count == 1 { contract.paymentMethod = split[0].method }
        contract.customerCreditApplied = positive(extras.customerCreditApplied)
        if let grant = ConsumerCapture.blankToNil(extras.redeemGrantEventId) {
            contract.packageRedemption = ConsumerPackageRedemptionInput(grantEventId: grant, sessionNumber: extras.redeemNextSession)
        } else {
            contract.packageRedemption = nil
        }
        contract.packageGrant = extras.sellPackage
            ? ConsumerPackageGrantInput(
                packageMasterId: ConsumerCapture.blankToNil(extras.packageMasterId),
                totalSessions: decimal(extras.packageSessions).map { intValue($0) },
                validUntil: ConsumerCapture.blankToNil(extras.packageValidUntil)
            )
            : nil
    }

    /// Retail add-on line on an itemized charge (posts one ISSUE from the product's stock).
    static func retailLine(_ master: OperatingMasterPayload, quantity: String, unitPrice: String?) -> OperatingLineInput {
        var line = OperatingLineInput(itemName: master.name)
        line.quantity = decimal(quantity).map { plain($0) } ?? "1"
        line.unit = ConsumerCapture.blankToNil(master.unit) ?? "pc"
        line.unitPrice = decimal(unitPrice).map { plain($0) } ?? master.sellPrice
        line.lineKind = "RETAIL"
        line.itemMasterId = master.id
        return line
    }

    /// Active, unexpired packages with sessions left for the client.
    static func redeemablePackages(_ block: ConsumerP1ProjectionPayload?, client: String?) -> [ConsumerPackageBalancePayload] {
        guard let who = ConsumerCapture.blankToNil(client)?.lowercased() else { return [] }
        return (block?.packages ?? []).filter {
            ($0.customer ?? "").trimmingCharacters(in: .whitespaces).lowercased() == who && !$0.expired && $0.remainingSessions > 0
        }
    }

    static func nextSession(_ pkg: ConsumerPackageBalancePayload) -> Int { pkg.usedSessions + 1 }

    static func packageLabel(_ pkg: ConsumerPackageBalancePayload) -> String {
        "\(pkg.title) · session \(nextSession(pkg)) of \(pkg.totalSessions)" + (pkg.validUntil.map { " · until \($0.prefix(10))" } ?? "")
    }

    static func creditBalance(_ block: ConsumerP1ProjectionPayload?, client: String?) -> Decimal? {
        guard let who = ConsumerCapture.blankToNil(client)?.lowercased(), let block else { return nil }
        guard let row = block.credits.first(where: { $0.clientName.trimmingCharacters(in: .whitespaces).lowercased() == who }) else { return 0 }
        return decimal(row.balance) ?? 0
    }

    // MARK: Cancel / no-show

    struct CancelExtras: Equatable {
        var disposition: String? = nil
        var fee = ""
    }

    struct FeePreview: Equatable {
        let retained: Decimal
        let refunded: Decimal
        let credited: Decimal
        let feeDue: Decimal
    }

    static func dispositionWire(_ label: String?) -> String? {
        guard let t = ConsumerCapture.blankToNil(label) else { return nil }
        if let hit = depositDispositions.first(where: { $0.label == t }) { return hit.wire }
        let up = t.uppercased()
        return depositDispositions.contains { $0.wire == up } ? up : nil
    }

    /// Mirrors `applyConsumerDepositDisposition`: what the deposit does with this fee.
    static func feePreview(deposit: Decimal?, fee: Decimal?, disposition: String?) -> FeePreview {
        let held = max(0, deposit ?? 0)
        let wire = dispositionWire(disposition)
        let charge: Decimal = (wire == "FORFEIT" && (fee == nil || fee! <= 0)) ? held : max(0, fee ?? 0)
        if held <= 0 { return FeePreview(retained: 0, refunded: 0, credited: 0, feeDue: charge) }
        switch wire {
        case "FORFEIT":
            return FeePreview(retained: held, refunded: 0, credited: 0, feeDue: max(0, charge - held))
        case "REFUND":
            let kept = min(charge, held)
            return FeePreview(retained: kept, refunded: held - kept, credited: 0, feeDue: max(0, charge - kept))
        case "CREDIT":
            let kept = min(charge, held)
            return FeePreview(retained: kept, refunded: 0, credited: held - kept, feeDue: max(0, charge - kept))
        default:
            return FeePreview(retained: 0, refunded: 0, credited: 0, feeDue: charge)
        }
    }

    static func isCancelAction(_ action: String?) -> Bool {
        let wire = ConsumerCapture.statusAction(action)
        return wire == "CANCEL" || wire == "NO_SHOW"
    }

    static func validateCancel(action: String?, extras: CancelExtras, hasDeposit: Bool) -> [String: String] {
        var errors: [String: String] = [:]
        guard isCancelAction(action) else { return errors }
        if !blank(extras.fee) {
            let fee = decimal(extras.fee)
            if fee == nil || fee! < 0 { errors[fieldFee] = "The fee cannot be negative." }
        }
        if hasDeposit && dispositionWire(extras.disposition) == nil {
            errors[fieldDisposition] = "Choose forfeit, refund or credit for the deposit."
        }
        return errors
    }

    static func applyCancel(_ contract: inout OperatingContractInput, action: String?, extras: CancelExtras?) {
        guard let extras, isCancelAction(action) else { return }
        let wire = ConsumerCapture.statusAction(action)
        let fee = decimal(extras.fee).flatMap { $0 >= 0 ? plain($0) : nil }
        contract.depositDisposition = dispositionWire(extras.disposition)
        contract.cancellationFee = wire == "CANCEL" ? fee : nil
        contract.noShowFee = wire == "NO_SHOW" ? fee : nil
    }

    private static let deadStatuses: Set<String> = ["VOIDED", "VOID", "CANCELLED", "REVERSED"]

    /// Live deposits (COLLECTION) sitting on a booking.
    static func depositOn(_ activity: [OperatingActivityPayload], bookingId: String?) -> Decimal {
        guard let id = ConsumerCapture.blankToNil(bookingId) else { return 0 }
        return activity.filter {
            $0.eventType.uppercased() == "COLLECTION" && $0.parentEventId == id
                && ($0.approvalStatus ?? "").uppercased() != "REJECTED"
                && !deadStatuses.contains(($0.status ?? "").uppercased())
        }.reduce(Decimal(0)) { $0 + (decimal($1.amount) ?? 0) }
    }

    // MARK: RETURN refund / credit note

    struct RefundInput {
        var parentEventId: String?
        var parent: OperatingActivityPayload? = nil
        var amount: String?
        var disposition: String?
        var reason: String? = nil
        var counterpartyName: String? = nil
        var method: String? = nil
        var idempotencyKey: String? = nil
        var occurredAt: String? = nil
    }

    /// Refund targets: posted SERVICE charges and bookings that hold a deposit.
    static func refundTargets(_ activity: [OperatingActivityPayload]) -> [OperatingActivityPayload] {
        let dead: Set<String> = ["VOIDED", "VOID", "REVERSED", "SUPERSEDED"]
        return activity.filter { row in
            let live = (row.approvalStatus ?? "").uppercased() != "REJECTED" && !dead.contains((row.status ?? "").uppercased())
            guard live else { return false }
            let type = row.eventType.uppercased()
            return type == "SERVICE" || (type == "APPOINTMENT" && depositOn(activity, bookingId: row.id) > 0)
        }
    }

    static func refundDispositionWire(_ label: String?) -> String? {
        guard let t = ConsumerCapture.blankToNil(label) else { return nil }
        if let hit = refundDispositions.first(where: { $0.label == t }) { return hit.wire }
        let up = t.uppercased()
        return refundDispositions.contains { $0.wire == up } ? up : nil
    }

    private static func refundClient(_ input: RefundInput) -> String? {
        ConsumerCapture.blankToNil(input.counterpartyName) ?? ConsumerCapture.blankToNil(input.parent?.counterpartyName)
    }

    static func validateRefund(_ input: RefundInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blank(input.parentEventId) { errors[fieldRefundParent] = "Choose the charge or booking to refund." }
        let amount = decimal(input.amount)
        if amount == nil || amount! <= 0 { errors[fieldRefundAmount] = "Enter a refund amount above zero." }
        if let amount, let cap = decimal(input.parent?.amount), input.parent?.eventType.uppercased() == "SERVICE", amount > cap {
            errors[fieldRefundAmount] = "Refund cannot be more than the refundable amount."
        }
        let wire = refundDispositionWire(input.disposition)
        if wire == nil { errors[fieldRefundDisposition] = "Choose cash refund or customer credit." }
        if wire == "CUSTOMER_CREDIT" && refundClient(input) == nil {
            errors[ConsumerCapture.fieldCounterparty] = "A named client is required for customer credit."
        }
        return errors
    }

    /// SVC Refund quick action → RETURN against the charge / booking (never a stock return).
    static func refundDraft(_ input: RefundInput) -> ConsumerWriteDraft? {
        guard validateRefund(input).isEmpty, let wire = refundDispositionWire(input.disposition), let amount = decimal(input.amount) else { return nil }
        let cash = wire == "CASH_REFUND"
        var contract = OperatingContractInput()
        contract.refundDisposition = wire
        contract.returnDirection = "CUSTOMER"
        contract.goodsOutcome = "NOT_RETURNED"
        contract.returnReason = ConsumerCapture.blankToNil(input.reason).map { String($0.prefix(80)) }
        let method = ConsumerCapture.blankToNil(input.method)?.uppercased()
        contract.paymentMethod = cash && method.map { paymentMethods.contains($0) } == true ? method : nil
        return ConsumerWriteDraft(
            eventType: "RETURN",
            title: cash ? "Refund" : "Credit note",
            amount: plain(amount),
            note: ConsumerCapture.blankToNil(input.reason),
            channelName: ConsumerCapture.blankToNil(input.parent?.channelName) ?? ConsumerCapture.defaultChannel,
            counterpartyName: refundClient(input),
            paymentStatus: cash ? "PAID" : "NONE",
            parentEventId: ConsumerCapture.blankToNil(input.parentEventId),
            contract: contract,
            idempotencyKey: ConsumerCapture.preservedIdempotencyKey(input.idempotencyKey),
            occurredAt: ConsumerCapture.blankToNil(input.occurredAt) ?? ConsumerCapture.isoString(Date())
        )
    }

    // MARK: Invoice + View-all cards

    struct Row: Equatable {
        let label: String
        let value: String
    }

    struct Card: Equatable, Identifiable {
        var id: String { title }
        let title: String
        let rows: [Row]
        var tone: String = "NEUTRAL"
    }

    static func amountText(_ currency: String?, _ raw: String?) -> String {
        guard let value = decimal(raw) else { return "—" }
        let symbol = (currency ?? "").isEmpty || currency == "INR" ? "₹" : "\(currency!) "
        return symbol + money(value)
    }

    /// Reprint extras rendered under the invoice lines (only the parts the invoice carries).
    static func invoiceRows(_ invoice: ConsumerServiceInvoicePayload?, currency: String?) -> [Row] {
        guard let invoice else { return [] }
        var rows: [Row] = []
        if let v = invoice.invoiceNumber { rows.append(Row(label: "Invoice", value: v)) }
        if let v = invoice.sacCode { rows.append(Row(label: "SAC", value: v)) }
        if let v = invoice.grossAmount { rows.append(Row(label: "Gross", value: amountText(currency, v))) }
        if let v = invoice.billDiscountAmount { rows.append(Row(label: "Bill discount", value: "−" + amountText(currency, v))) }
        if let v = invoice.tipAmount { rows.append(Row(label: "Tip (not taxed)", value: amountText(currency, v))) }
        if let v = invoice.depositApplied { rows.append(Row(label: "Deposit applied", value: amountText(currency, v))) }
        if let v = invoice.customerCreditApplied { rows.append(Row(label: "Credit applied", value: amountText(currency, v))) }
        for split in invoice.splitPayments { rows.append(Row(label: "Paid · \(split.method)", value: amountText(currency, split.amount))) }
        if let r = invoice.packageRedemption {
            rows.append(Row(label: "Package session", value: "\(r.sessionNumber.map(String.init) ?? "—") of \(r.totalSessions.map(String.init) ?? "—")"))
        }
        if let g = invoice.packageGrant {
            rows.append(Row(label: "Package sold", value: "\(g.totalSessions.map(String.init) ?? "—") sessions" + (g.validUntil.map { " · until \($0)" } ?? "")))
        }
        if let v = invoice.refunded { rows.append(Row(label: "Refunded", value: amountText(currency, v))) }
        return rows
    }

    private static func clientRow(_ c: ConsumerClientHistoryPayload, _ currency: String?) -> Row {
        var parts = ["\(c.visits) visit" + (c.visits == 1 ? "" : "s")]
        if let v = c.lastVisit { parts.append("last \(v)") }
        if let d = c.daysSinceLastVisit { parts.append("\(d) d ago") }
        if let s = c.totalSpend { parts.append(amountText(currency, s)) }
        return Row(label: c.clientName, value: parts.joined(separator: " · "))
    }

    /// P1 View-all cards for one widget; empty when the widget has no P1 extras.
    static func viewAllCards(_ detail: ConsumerWidgetDetailPayload?, currency: String?) -> [Card] {
        guard let detail else { return [] }
        var cards: [Card] = []
        if let schedule = detail.schedule {
            cards.append(Card(
                title: "Today's schedule (IST)",
                rows: schedule.isEmpty
                    ? [Row(label: "No bookings today", value: "")]
                    : schedule.map { s in
                        Row(label: "\(s.startLabel)–\(s.endLabel) · \(s.title)",
                            value: [s.clientName, s.staffName, s.roomName].compactMap { $0 }.joined(separator: " · "))
                    }
            ))
        }
        if let grid = detail.slotGrid {
            let rows = grid.staff.map { Row(label: "Staff · \($0.name)", value: "\($0.freeSlots) free · \($0.bookedMinutes) min booked") }
                + grid.rooms.map { Row(label: "Room · \($0.name)", value: "\($0.freeSlots) free · \($0.bookedMinutes) min booked") }
            if !rows.isEmpty { cards.append(Card(title: "Slot availability · \(grid.day)", rows: rows)) }
        }
        if let staff = detail.staff, !staff.isEmpty {
            cards.append(Card(title: "Staff utilization & commission", rows: staff.map { s in
                var parts = ["\(s.completedMinutes)/\(s.bookedMinutes) min"]
                if let p = s.completionPct { parts.append("\(p)% done") }
                if let c = s.commissionEarned { parts.append("commission \(amountText(currency, c))" + (s.commissionRatePct.map { " @ \($0)%" } ?? "")) }
                if let t = s.tips, (decimal(t) ?? 0) > 0 { parts.append("tips \(amountText(currency, t))") }
                return Row(label: s.staffName, value: parts.joined(separator: " · "))
            }))
        }
        if let low = detail.lowStock, !low.isEmpty {
            cards.append(Card(title: "Low stock (reorder level)", rows: low.map {
                Row(label: $0.itemName, value: "on hand \(plain($0.onHand))\($0.unit.map { " \($0)" } ?? "") · reorder at \(plain($0.reorderLevel))")
            }, tone: "WARNING"))
        }
        if let packages = detail.packages, !packages.isEmpty {
            cards.append(Card(title: "Packages", rows: packages.map { p in
                Row(label: "\(p.customer ?? "—") · \(p.title)",
                    value: p.label + (p.expired ? " · expired" : (p.validUntil.map { " · until \($0.prefix(10))" } ?? "")))
            }))
        }
        if let credits = detail.credits, !credits.isEmpty {
            cards.append(Card(title: "Customer credit", rows: credits.map { Row(label: $0.clientName, value: amountText(currency, $0.balance)) }))
        }
        if let d = detail.deposits {
            var rows: [Row] = []
            if let v = d.retained { rows.append(Row(label: "Deposits retained", value: amountText(currency, v))) }
            if let v = d.refunded { rows.append(Row(label: "Deposits refunded", value: amountText(currency, v))) }
            if let v = d.credited { rows.append(Row(label: "Deposits credited", value: amountText(currency, v))) }
            if let v = d.feesDue { rows.append(Row(label: "Fees due", value: amountText(currency, v))) }
            if !rows.isEmpty { cards.append(Card(title: "Cancel / no-show deposits", rows: rows)) }
        }
        if let clients = detail.clients, !clients.isEmpty {
            cards.append(Card(title: "Client visit history", rows: clients.prefix(20).map { clientRow($0, currency) }))
        }
        if let wb = detail.winBack {
            if !wb.over30.isEmpty { cards.append(Card(title: "Win-back · 30+ days", rows: wb.over30.map { clientRow($0, currency) }, tone: "WARNING")) }
            if !wb.over60.isEmpty { cards.append(Card(title: "Win-back · 60+ days", rows: wb.over60.map { clientRow($0, currency) }, tone: "NEGATIVE")) }
        }
        return cards
    }

    /// True when an ISO instant is today on the IST calendar.
    static func isIstToday(_ iso: String?, now: Date = Date()) -> Bool {
        guard let at = ConsumerCapture.parseISO(iso), let zone = TimeZone(identifier: timeZoneId) else { return false }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = zone
        return cal.isDate(at, inSameDayAs: now)
    }
}

// MARK: - Form state (Consumer capture only)

/// P1 capture extras held by `ConsumerCaptureForm` (value type so it lives in one `@State`).
struct ConsumerP1FormState: Equatable {
    var serviceMasterId: String? = nil
    var tipAmount = ""
    var billDiscountAmount = ""
    var splitOn = false
    var split: [ConsumerP1.SplitPart] = [ConsumerP1.SplitPart(method: "UPI", amount: ""), ConsumerP1.SplitPart(method: "CASH", amount: "")]
    var customerCreditApplied = ""
    var redeemGrantEventId: String? = nil
    var redeemNextSession: Int? = nil
    var sellPackage = false
    var packageSessions = ""
    var packageValidUntil = ""
    var retailOn = false
    var retailMasterId: String? = nil
    var retailQty = "1"
    var retailPrice = ""
    var disposition: String? = nil
    var fee = ""
    var refundDisposition = "Cash refund"
    var refundMethod = "CASH"
    var refundReason = ""

    func chargeExtras() -> ConsumerP1.ChargeExtras {
        ConsumerP1.ChargeExtras(
            tipAmount: tipAmount,
            billDiscountAmount: billDiscountAmount,
            split: splitOn ? split : [],
            customerCreditApplied: customerCreditApplied,
            redeemGrantEventId: redeemGrantEventId,
            redeemNextSession: redeemNextSession,
            sellPackage: sellPackage,
            packageMasterId: serviceMasterId,
            packageSessions: packageSessions,
            packageValidUntil: packageValidUntil
        )
    }

    func cancelExtras() -> ConsumerP1.CancelExtras { ConsumerP1.CancelExtras(disposition: disposition, fee: fee) }

    /// The RETAIL add-on line when one is picked (needs an itemized charge).
    func retailLine(_ masters: [OperatingMasterPayload]) -> OperatingLineInput? {
        guard retailOn, let id = retailMasterId, let master = masters.first(where: { $0.id == id }) else { return nil }
        return ConsumerP1.retailLine(master, quantity: retailQty, unitPrice: ConsumerCapture.blankToNil(retailPrice))
    }
}

// MARK: - SwiftUI pieces (Consumer capture, masters, View-all)

/// Shared field chrome for the P1 sections (same look as `ConsumerCaptureForm.field`).
enum ConsumerP1UI {
    static func label(_ text: String) -> some View {
        Text(text).font(.system(size: 11)).foregroundStyle(ConsumerPalette.body)
    }

    static func input(_ placeholder: String, text: Binding<String>, keyboard: UIKeyboardType = .decimalPad, error: String? = nil) -> some View {
        TextField(placeholder, text: text)
            .keyboardType(keyboard)
            .textFieldStyle(.plain)
            .padding(10)
            .foregroundStyle(ConsumerPalette.ink)
            .background(ConsumerPalette.surface)
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(error == nil ? ConsumerPalette.border : ConsumerPalette.negative, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 10))
    }

    @ViewBuilder
    static func error(_ message: String?) -> some View {
        if let message { Text(message).font(.system(size: 11)).foregroundStyle(ConsumerPalette.negative) }
    }

    static func chips(_ options: [String], selected: String?, onSelect: @escaping (String) -> Void) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(options, id: \.self) { option in
                    let on = option == selected
                    Button { onSelect(option) } label: {
                        Text(option)
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(on ? ConsumerPalette.onAccent : ConsumerPalette.body)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 7)
                            .background(on ? ConsumerPalette.accent : ConsumerPalette.surface)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    static func toggle(_ title: String, isOn: Binding<Bool>) -> some View {
        Toggle(isOn: isOn) {
            Text(title).font(.system(size: 13, weight: .semibold)).foregroundStyle(ConsumerPalette.ink)
        }
        .tint(ConsumerPalette.accent)
    }

    static func hint(_ text: String, tone: Color = ConsumerPalette.accentSoft) -> some View {
        Text(text).font(.system(size: 12, weight: .semibold)).foregroundStyle(tone)
    }
}

/// Finalize Charge P1 extras: package redeem / sell, retail add-on, bill discount, tip, customer
/// credit, split tender and the payable preview. APK twin `ConsumerChargeP1`.
struct ConsumerChargeP1Section: View {
    @Binding var state: ConsumerP1FormState
    let packages: [ConsumerPackageBalancePayload]
    let creditBalance: Decimal?
    var currency: String? = nil
    let stock: [OperatingMasterPayload]
    let canSellPackage: Bool
    let previewText: String?
    let errors: [String: String]
    var onChange: () -> Void = {}

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if !packages.isEmpty {
                ConsumerP1UI.label("Redeem a package session")
                ConsumerP1UI.chips(["None"] + packages.map { ConsumerP1.packageLabel($0) },
                                   selected: packages.first(where: { $0.grantEventId == state.redeemGrantEventId }).map { ConsumerP1.packageLabel($0) } ?? "None") { picked in
                    if let pkg = packages.first(where: { ConsumerP1.packageLabel($0) == picked }) {
                        state.redeemGrantEventId = pkg.grantEventId
                        state.redeemNextSession = ConsumerP1.nextSession(pkg)
                        state.sellPackage = false
                    } else {
                        state.redeemGrantEventId = nil
                        state.redeemNextSession = nil
                    }
                    onChange()
                }
            }
            ConsumerP1UI.error(errors[ConsumerP1.fieldPackage])
            if canSellPackage && state.redeemGrantEventId == nil {
                ConsumerP1UI.toggle("Sell as a package", isOn: Binding(get: { state.sellPackage }, set: { state.sellPackage = $0; onChange() }))
                if state.sellPackage {
                    HStack(spacing: 8) {
                        VStack(alignment: .leading, spacing: 4) {
                            ConsumerP1UI.label("Sessions")
                            ConsumerP1UI.input("e.g. 6", text: Binding(get: { state.packageSessions }, set: { state.packageSessions = $0; onChange() }), keyboard: .numberPad)
                        }
                        VStack(alignment: .leading, spacing: 4) {
                            ConsumerP1UI.label("Valid until (YYYY-MM-DD)")
                            ConsumerP1UI.input("Optional", text: Binding(get: { state.packageValidUntil }, set: { state.packageValidUntil = $0; onChange() }), keyboard: .numbersAndPunctuation)
                        }
                    }
                    ConsumerP1UI.error(errors[ConsumerP1.fieldGrant])
                }
            }
            if !stock.isEmpty {
                ConsumerP1UI.toggle("Add a retail product", isOn: Binding(get: { state.retailOn }, set: { state.retailOn = $0; onChange() }))
                if state.retailOn {
                    ConsumerP1UI.chips(stock.map(\.name), selected: stock.first(where: { $0.id == state.retailMasterId })?.name) { picked in
                        if let master = stock.first(where: { $0.name == picked }) {
                            state.retailMasterId = master.id
                            if state.retailPrice.isEmpty { state.retailPrice = master.sellPrice ?? "" }
                        }
                        onChange()
                    }
                    HStack(spacing: 8) {
                        ConsumerP1UI.input("Qty", text: Binding(get: { state.retailQty }, set: { state.retailQty = $0; onChange() }))
                        ConsumerP1UI.input("Price", text: Binding(get: { state.retailPrice }, set: { state.retailPrice = $0; onChange() }))
                    }
                    ConsumerP1UI.error(errors[ConsumerP1.fieldRetail])
                }
            }
            HStack(alignment: .top, spacing: 8) {
                VStack(alignment: .leading, spacing: 4) {
                    ConsumerP1UI.label("Bill discount")
                    ConsumerP1UI.input("0", text: Binding(get: { state.billDiscountAmount }, set: { state.billDiscountAmount = $0; onChange() }), error: errors[ConsumerP1.fieldDiscount])
                    ConsumerP1UI.error(errors[ConsumerP1.fieldDiscount])
                }
                VStack(alignment: .leading, spacing: 4) {
                    ConsumerP1UI.label("Tip (not taxed)")
                    ConsumerP1UI.input("0", text: Binding(get: { state.tipAmount }, set: { state.tipAmount = $0; onChange() }), error: errors[ConsumerP1.fieldTip])
                    ConsumerP1UI.error(errors[ConsumerP1.fieldTip])
                }
            }
            if let creditBalance, creditBalance > 0 {
                ConsumerP1UI.label("Apply customer credit · balance \(ConsumerP1.amountText(currency, ConsumerP1.plain(creditBalance)))")
                ConsumerP1UI.input("0", text: Binding(get: { state.customerCreditApplied }, set: { state.customerCreditApplied = $0; onChange() }), error: errors[ConsumerP1.fieldCredit])
            }
            ConsumerP1UI.error(errors[ConsumerP1.fieldCredit])
            ConsumerP1UI.toggle("Split payment", isOn: Binding(get: { state.splitOn }, set: { state.splitOn = $0; onChange() }))
            if state.splitOn {
                ForEach(state.split.indices, id: \.self) { index in
                    HStack(spacing: 8) {
                        ConsumerP1UI.chips(ConsumerP1.paymentMethods, selected: state.split[index].method) { picked in
                            state.split[index].method = picked
                            onChange()
                        }
                        ConsumerP1UI.input("Amount", text: Binding(get: { state.split[index].amount }, set: { state.split[index].amount = $0; onChange() }))
                            .frame(width: 110)
                    }
                }
                if state.split.count < ConsumerP1.maxSplits {
                    Button("Add method") {
                        state.split.append(ConsumerP1.SplitPart(method: "CARD", amount: ""))
                        onChange()
                    }
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(ConsumerPalette.accent)
                }
                ConsumerP1UI.error(errors[ConsumerP1.fieldSplit])
            }
            if let previewText { ConsumerP1UI.hint(previewText) }
        }
    }
}

/// Cancel / no-show fee + deposit disposition with the live preview. APK twin `ConsumerCancelP1`.
struct ConsumerCancelP1Section: View {
    @Binding var state: ConsumerP1FormState
    let deposit: Decimal
    var currency: String? = nil
    let errors: [String: String]
    var onChange: () -> Void = {}

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ConsumerP1UI.label("Cancellation / no-show fee")
            ConsumerP1UI.input("Optional", text: Binding(get: { state.fee }, set: { state.fee = $0; onChange() }), error: errors[ConsumerP1.fieldFee])
            ConsumerP1UI.error(errors[ConsumerP1.fieldFee])
            if deposit > 0 {
                ConsumerP1UI.label("Deposit held · \(ConsumerP1.amountText(currency, ConsumerP1.plain(deposit)))")
                ConsumerP1UI.chips(ConsumerP1.depositDispositions.map(\.label), selected: state.disposition) { picked in
                    state.disposition = picked
                    onChange()
                }
                ConsumerP1UI.error(errors[ConsumerP1.fieldDisposition])
                let p = ConsumerP1.feePreview(deposit: deposit, fee: ConsumerP1.decimal(state.fee), disposition: state.disposition)
                ConsumerP1UI.hint("Kept \(ConsumerP1.money(p.retained)) · refund \(ConsumerP1.money(p.refunded)) · credit \(ConsumerP1.money(p.credited)) · fee due \(ConsumerP1.money(p.feeDue))")
            }
        }
    }
}

/// SVC Refund: RETURN against a posted charge or a booking deposit (cash refund or customer credit).
struct ConsumerRefundP1Section: View {
    @Binding var state: ConsumerP1FormState
    @Binding var parentId: String
    @Binding var amount: String
    @Binding var client: String
    let targets: [OperatingActivityPayload]
    let errors: [String: String]
    var onChange: () -> Void = {}

    private func title(_ row: OperatingActivityPayload) -> String {
        [row.title.isEmpty ? row.eventType.capitalized : row.title, row.counterpartyName, row.amount]
            .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ConsumerP1UI.label("Refund against")
            if targets.isEmpty {
                Text("No posted charge or booking deposit to refund.").font(.system(size: 12)).foregroundStyle(ConsumerPalette.body)
            }
            ForEach(Array(targets.prefix(12))) { row in
                let on = parentId == row.id
                Button {
                    parentId = row.id
                    if client.isEmpty { client = row.counterpartyName ?? "" }
                    onChange()
                } label: {
                    Text(title(row))
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundStyle(ConsumerPalette.ink)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(10)
                        .background(on ? ConsumerPalette.accent.opacity(0.22) : ConsumerPalette.surface)
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(on ? ConsumerPalette.accent : ConsumerPalette.border, lineWidth: 1))
                }
                .buttonStyle(.plain)
            }
            ConsumerP1UI.error(errors[ConsumerP1.fieldRefundParent])
            ConsumerP1UI.label("Refund amount")
            ConsumerP1UI.input("0", text: Binding(get: { amount }, set: { amount = $0; onChange() }), error: errors[ConsumerP1.fieldRefundAmount])
            ConsumerP1UI.error(errors[ConsumerP1.fieldRefundAmount])
            ConsumerP1UI.chips(ConsumerP1.refundDispositions.map(\.label), selected: state.refundDisposition) { picked in
                state.refundDisposition = picked
                onChange()
            }
            ConsumerP1UI.error(errors[ConsumerP1.fieldRefundDisposition])
            if ConsumerP1.refundDispositionWire(state.refundDisposition) == "CASH_REFUND" {
                ConsumerP1UI.label("Paid back by")
                ConsumerP1UI.chips(ConsumerP1.paymentMethods, selected: state.refundMethod) { state.refundMethod = $0; onChange() }
            }
            ConsumerP1UI.label("Client")
            ConsumerP1UI.input("Client name", text: Binding(get: { client }, set: { client = $0; onChange() }), keyboard: .default, error: errors[ConsumerCapture.fieldCounterparty])
            ConsumerP1UI.error(errors[ConsumerCapture.fieldCounterparty])
            ConsumerP1UI.label("Reason")
            ConsumerP1UI.input("Optional", text: Binding(get: { state.refundReason }, set: { state.refundReason = $0; onChange() }), keyboard: .default)
            Text("A refund never returns stock and never changes revenue already posted.")
                .font(.system(size: 11)).foregroundStyle(ConsumerPalette.body)
        }
    }
}

/// Consumer master extras: SERVICE duration / SAC / package / consumables recipe, STAFF
/// commission, stock reorder level. Stored in `operating_master.payload` — no migration.
struct ConsumerMasterExtrasCard: View {
    let palette: OperatingMasterPalette
    let kind: String
    @Binding var extras: ConsumerP1.MasterExtras
    let stock: [OperatingMasterPayload]
    let errors: [String: String]

    private var k: String { kind.uppercased() }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(k == "STAFF" ? "Staff commission" : (k == "SERVICE" ? "Service details" : "Stock"))
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(palette.accentColor)
            if k == "SERVICE" {
                HStack(alignment: .top, spacing: 8) {
                    field("Duration (min)", $extras.durationMinutes, ConsumerP1.fieldDuration, keyboard: .numberPad)
                    field("SAC code", $extras.sacCode, ConsumerP1.fieldSac, keyboard: .numberPad)
                }
                HStack(alignment: .top, spacing: 8) {
                    field("Package sessions", $extras.packageSessions, ConsumerP1.fieldPackageSessions, keyboard: .numberPad)
                    field("Validity (days)", $extras.packageValidityDays, ConsumerP1.fieldPackageValidity, keyboard: .numberPad)
                }
                recipeEditor
            } else if k == "STAFF" {
                field("Commission %", $extras.commissionRatePct, ConsumerP1.fieldCommission)
                ConsumerP1UI.toggle("Commission on tips", isOn: $extras.commissionOnTips)
            } else if ConsumerP1.reorderKinds.contains(k) {
                field("Reorder level", $extras.reorderLevel, ConsumerP1.fieldReorder)
                Text("Low stock shows on Pulse when on-hand drops to this level.")
                    .font(.system(size: 11)).foregroundStyle(palette.bodyColor)
            }
        }
        .padding(14)
        .background(palette.surfaceColor)
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(palette.borderColor, lineWidth: 1))
    }

    private func field(_ title: String, _ text: Binding<String>, _ key: String, keyboard: UIKeyboardType = .decimalPad) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.system(size: 11)).foregroundStyle(palette.bodyColor)
            TextField("Optional", text: text)
                .keyboardType(keyboard)
                .textFieldStyle(.plain)
                .padding(10)
                .background(palette.insetColor)
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .foregroundStyle(palette.inkColor)
            if let message = errors[key] {
                Text(message).font(.system(size: 11)).foregroundStyle(ConsumerPalette.negative)
            }
        }
    }

    @ViewBuilder
    private var recipeEditor: some View {
        Text("Consumables per service").font(.system(size: 11)).foregroundStyle(palette.bodyColor)
        ForEach($extras.recipe) { $line in
            HStack(spacing: 8) {
                Menu {
                    ForEach(stock) { master in
                        Button(master.name) {
                            line.itemMasterId = master.id
                            line.itemName = master.name
                            line.unit = master.unit
                        }
                    }
                } label: {
                    Text(line.itemName.isEmpty ? "Pick consumable" : line.itemName)
                        .font(.system(size: 13))
                        .foregroundStyle(palette.inkColor)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(10)
                        .background(palette.insetColor)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                }
                TextField("Qty", text: $line.qtyPerService)
                    .keyboardType(.decimalPad)
                    .textFieldStyle(.plain)
                    .padding(10)
                    .frame(width: 70)
                    .background(palette.insetColor)
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .foregroundStyle(palette.inkColor)
                Button {
                    extras.recipe.removeAll { $0.id == line.id }
                } label: {
                    Image(systemName: "minus.circle").foregroundStyle(ConsumerPalette.negative)
                }
                .buttonStyle(.plain)
            }
        }
        if !stock.isEmpty && extras.recipe.count < 30 {
            Button("Add consumable") {
                extras.recipe.append(ConsumerP1.RecipeLine(itemMasterId: "", itemName: "", qtyPerService: "1"))
            }
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(palette.accentColor)
        }
        if let message = errors[ConsumerP1.fieldRecipe] {
            Text(message).font(.system(size: 11)).foregroundStyle(ConsumerPalette.negative)
        }
    }
}

/// P1 cards (View-all drill-down and invoice extras).
struct ConsumerP1CardsView: View {
    let cards: [ConsumerP1.Card]

    private func tone(_ card: ConsumerP1.Card) -> Color {
        switch card.tone {
        case "WARNING": return ConsumerPalette.warning
        case "NEGATIVE": return ConsumerPalette.negative
        default: return ConsumerPalette.accentSoft
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(cards) { card in
                VStack(alignment: .leading, spacing: 6) {
                    Text(card.title).font(.system(size: 13, weight: .semibold)).foregroundStyle(tone(card))
                    ForEach(Array(card.rows.enumerated()), id: \.offset) { _, row in
                        HStack(alignment: .top) {
                            Text(row.label).font(.system(size: 12)).foregroundStyle(ConsumerPalette.ink)
                            Spacer(minLength: 8)
                            Text(row.value).font(.system(size: 12)).foregroundStyle(ConsumerPalette.body).multilineTextAlignment(.trailing)
                        }
                    }
                }
                .padding(12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(ConsumerPalette.surface)
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(ConsumerPalette.border, lineWidth: 1))
            }
        }
    }
}
