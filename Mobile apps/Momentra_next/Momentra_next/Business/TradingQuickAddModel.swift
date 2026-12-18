import Foundation

// MARK: - NXT-B04.1 Trading Quick Add Pure Model & Decimal Engine (iOS parity with APK_NXT)

enum BizSalePurchaseMode: String, CaseIterable, Identifiable {
    case itemized
    case quickAmount

    var id: String { rawValue }
    var label: String {
        switch self {
        case .itemized: return "Add products"
        case .quickAmount: return "Quick amount"
        }
    }
    var subtitle: String {
        switch self {
        case .itemized: return "Pick products, qty, unit & price"
        case .quickAmount: return "Enter total value directly"
        }
    }
}

enum BizTaxTreatment: String, CaseIterable, Identifiable {
    case notRecorded = "NOT_RECORDED"
    case notApplicable = "NOT_APPLICABLE"
    case taxIncluded = "TAX_INCLUDED"
    case taxExtra = "TAX_EXTRA"

    var id: String { rawValue }
    var apiCode: String { rawValue }
    var label: String {
        switch self {
        case .notRecorded: return "Not recorded"
        case .notApplicable: return "Not applicable"
        case .taxIncluded: return "Tax included"
        case .taxExtra: return "Tax extra"
        }
    }
    var requiresExplicitTaxAmount: Bool {
        self == .taxIncluded || self == .taxExtra
    }
}

enum BizSaleReceiptMode: String, CaseIterable, Identifiable {
    case notYet
    case partly
    case all

    var id: String { rawValue }
    var label: String {
        switch self {
        case .notYet: return "Not yet"
        case .partly: return "Partly"
        case .all: return "All of it"
        }
    }
}

enum BizPurchaseMode: String, CaseIterable, Identifiable {
    case directAcquire = "DIRECT_ACQUIRE"
    case pendingReceipt = "PENDING_RECEIPT"
    case matchGrni = "MATCH_GRNI"

    var id: String { rawValue }
    var apiCode: String { rawValue }
    var label: String {
        switch self {
        case .directAcquire: return "Direct acquire"
        case .pendingReceipt: return "Pending receipt"
        case .matchGrni: return "Match GRNI"
        }
    }
    var subtitle: String {
        switch self {
        case .directAcquire: return "Goods already arrived — posts stock & AP payable"
        case .pendingReceipt: return "Invoice first — goods arriving later (IBR)"
        case .matchGrni: return "Match invoice to an existing GRNI receipt"
        }
    }
}

enum BizExpensePaymentMode: String, CaseIterable, Identifiable {
    case paidNow
    case payable

    var id: String { rawValue }
    var label: String {
        switch self {
        case .paidNow: return "Paid now"
        case .payable: return "Payable (AP)"
        }
    }
}

/// Last three hub tiles from V5 Trading Quick Add hub ("Keep business moving").
enum BizTradingHubUtilityAction: String, CaseIterable, Identifiable {
    case changePlan
    case shareUpdate
    case reviewRequests

    var id: String { rawValue }

    var title: String {
        switch self {
        case .changePlan: return "Change a plan"
        case .shareUpdate: return "Share an update"
        case .reviewRequests: return "Review requests"
        }
    }

    var subtitle: String {
        switch self {
        case .changePlan: return "Targets and budgets"
        case .shareUpdate: return "Keep everyone informed"
        case .reviewRequests: return "Approvals & reimbursements"
        }
    }

    var hasLiveBackend: Bool {
        self == .reviewRequests
    }

    var gatedReason: String? {
        switch self {
        case .changePlan:
            return "Budget & target plan updates are not yet enabled in /v1/biz commands. Available once budget commands ship."
        case .shareUpdate:
            return "Business update broadcasts are not yet enabled in /v1/biz commands. Available once team update commands ship."
        case .reviewRequests:
            return nil
        }
    }
}

struct BizQuickAddLineDraft: Identifiable, Equatable {
    var id: String = UUID().uuidString
    var productId: String = ""
    var productLabel: String = ""
    var skuCode: String = ""
    var uomId: String = ""
    var uomLabel: String = ""
    var quantity: String = "1"
    var unitPrice: String = ""
    var discountAmount: String = ""
}

struct BizObligationAllocationDraft: Identifiable, Equatable {
    var obligationId: String
    var label: String
    var outstandingAmount: String
    var allocatedAmount: String
    var id: String { obligationId }
}

/// Explicitly non-authoritative client preview. Authoritative numbers arrive ONLY from server response.
struct BizDraftPreviewSummary: Equatable {
    let productSubtotal: String?
    let taxPreview: String?
    let estimatedTotal: String?
    let validLineCount: Int
    let authoritative: Bool = false
}

struct BizServerConfirmedSummary: Equatable {
    let commandType: String
    let headlineAmount: String?
    let currencyCode: String
    let rows: [(String, String)]
    let createdOrderLineIds: [String]
    let createdMovementId: String?

    static func == (lhs: BizServerConfirmedSummary, rhs: BizServerConfirmedSummary) -> Bool {
        lhs.commandType == rhs.commandType &&
            lhs.headlineAmount == rhs.headlineAmount &&
            lhs.currencyCode == rhs.currencyCode &&
            lhs.createdOrderLineIds == rhs.createdOrderLineIds &&
            lhs.createdMovementId == rhs.createdMovementId &&
            lhs.rows.count == rhs.rows.count &&
            zip(lhs.rows, rhs.rows).allSatisfy { $0.0 == $1.0 && $0.1 == $1.1 }
    }
}

struct BizQuickAddFormDraft: Equatable {
    var currencyCode: String = "INR"
    var salePurchaseMode: BizSalePurchaseMode = .itemized
    var partyId: String? = nil
    var partyLabel: String? = nil
    var lines: [BizQuickAddLineDraft] = []
    var quickAmount: String = ""
    var taxTreatment: BizTaxTreatment = .notRecorded
    var taxAmount: String = ""
    var saleReceiptMode: BizSaleReceiptMode = .notYet
    var amountReceivedNow: String = ""
    var accountId: String? = nil
    var accountLabel: String? = nil
    var accountCode: String = "CASH"
    var purchaseMode: BizPurchaseMode = .directAcquire
    var recognitionId: String = ""
    var invoiceDocumentId: String = ""
    var invoiceLineId: String = ""
    var locationId: String? = nil
    var locationLabel: String? = nil
    var destinationLocationId: String? = nil
    var destinationLocationLabel: String? = nil
    var destinationMomentId: String? = nil
    var destinationMomentLabel: String? = nil
    var singleProductId: String? = nil
    var singleProductLabel: String? = nil
    var singleUomId: String? = nil
    var singleUomLabel: String? = nil
    var physicalQuantity: String = ""
    var orderLineId: String = ""
    var receiveCostStatus: String = "UNKNOWN"
    var receiveCostAmount: String = ""
    var pendingRecognitionId: String = ""
    var reservationId: String = ""
    var sourceMovementId: String = ""
    var stockAdjustDirection: String = "ADD"
    var stockReasonCode: String = "STOCK_COUNT"
    var stockConditionCode: String = "USABLE"
    var unknownCostAcknowledged: Bool = false
    var postFinancialWriteOff: Bool = false
    var postFinancialGain: Bool = false
    var gainAmount: String = ""
    var gainEvidence: String = ""
    var paymentMethod: String = "CASH"
    var obligations: [BizObligationAllocationDraft] = []
    var confirmExcessToAdvance: Bool = false
    var expensePaymentMode: BizExpensePaymentMode = .paidNow
    var expenseCategoryCode: String = "OTHER"
    var expenseSubcategoryCode: String = ""
    var expenseDescription: String = ""
    var effectiveDateChoice: String = "TODAY"
    var customDateIso: String = ""
    var notes: String = ""
    var productionBatchId: String = ""
    var custodyOwnershipMode: String = "OWNED"
}

enum TradingQuickAddEngine {
    static func parseDecimal(_ raw: String?) -> Decimal? {
        guard let raw else { return nil }
        let clean = raw.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: ",", with: "")
        guard !clean.isEmpty, let value = Decimal(string: clean, locale: Locale(identifier: "en_US_POSIX")), !value.isNaN else {
            return nil
        }
        return value
    }

    static func roundDecimal(_ value: Decimal, scale: Int) -> Decimal {
        var input = value
        var result = Decimal()
        NSDecimalRound(&result, &input, scale, .plain)
        return result
    }

    static func formatMoney(_ value: Decimal) -> String {
        let rounded = roundDecimal(value, scale: 2)
        let formatter = NumberFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.numberStyle = .decimal
        formatter.usesGroupingSeparator = false
        formatter.minimumFractionDigits = 2
        formatter.maximumFractionDigits = 2
        return formatter.string(from: rounded as NSDecimalNumber) ?? "0.00"
    }

    static func formatQty(_ value: Decimal) -> String {
        let rounded = roundDecimal(value, scale: 4)
        let formatter = NumberFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.numberStyle = .decimal
        formatter.usesGroupingSeparator = false
        formatter.minimumFractionDigits = 0
        formatter.maximumFractionDigits = 4
        return formatter.string(from: rounded as NSDecimalNumber) ?? "0"
    }

    static func stepQuantity(_ current: String, delta: Int) -> String {
        let base = parseDecimal(current) ?? Decimal(0)
        let next = base + Decimal(delta)
        return next > Decimal(0) ? formatQty(next) : "1"
    }

    static func isUuid(_ value: String) -> Bool {
        UUID(uuidString: value.trimmingCharacters(in: .whitespacesAndNewlines)) != nil
    }

    static func isIsoDate(_ value: String) -> Bool {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard trimmed.count == 10 else { return false }
        let df = DateFormatter()
        df.locale = Locale(identifier: "en_US_POSIX")
        df.dateFormat = "yyyy-MM-dd"
        return df.date(from: trimmed) != nil
    }

    static func resolveEffectiveDateIso(choice: String, customIso: String, today: Date = Date()) -> String? {
        let df = DateFormatter()
        df.locale = Locale(identifier: "en_US_POSIX")
        df.dateFormat = "yyyy-MM-dd"
        switch choice {
        case "TODAY":
            return df.string(from: today)
        case "YESTERDAY":
            let y = Calendar.current.date(byAdding: .day, value: -1, to: today) ?? today
            return df.string(from: y)
        case "CUSTOM":
            return isIsoDate(customIso) ? customIso.trimmingCharacters(in: .whitespacesAndNewlines) : nil
        default:
            return nil
        }
    }

    static func computeDraftLineTotal(_ line: BizQuickAddLineDraft) -> Decimal? {
        guard let qty = parseDecimal(line.quantity), qty > 0 else { return nil }
        guard let price = parseDecimal(line.unitPrice), price >= 0 else { return nil }
        let discount = parseDecimal(line.discountAmount) ?? Decimal(0)
        if discount < 0 { return nil }
        let raw = (qty * price) - discount
        return raw >= 0 ? roundDecimal(raw, scale: 2) : nil
    }

    static func computeDraftPreview(action: BizQuickAddAction, draft: BizQuickAddFormDraft) -> BizDraftPreviewSummary {
        let allowsGst = BusinessCommandEligibility.showGstFields(action)
        let usesItemizedLines = action == .customerOrder ||
            action == .supplierOrder ||
            ((action == .recordSale || action == .recordPurchase) && draft.salePurchaseMode == .itemized)

        if usesItemizedLines {
            var subtotal = Decimal(0)
            var validCount = 0
            for line in draft.lines {
                if !line.productId.isEmpty, let lt = computeDraftLineTotal(line) {
                    subtotal += lt
                    validCount += 1
                }
            }
            let tax = (allowsGst && draft.taxTreatment.requiresExplicitTaxAmount) ? parseDecimal(draft.taxAmount) : nil
            let total: Decimal? = {
                guard validCount > 0 else { return nil }
                if allowsGst && draft.taxTreatment == .taxExtra, let tax {
                    return subtotal + tax
                }
                return subtotal
            }()
            return BizDraftPreviewSummary(
                productSubtotal: validCount > 0 ? formatMoney(subtotal) : nil,
                taxPreview: tax.map(formatMoney),
                estimatedTotal: total.map(formatMoney),
                validLineCount: validCount
            )
        }

        let entered: Decimal? = {
            switch action {
            case .receiveGoods:
                return draft.receiveCostStatus == "KNOWN" ? parseDecimal(draft.receiveCostAmount) : nil
            case .adjustStock:
                return draft.postFinancialGain ? parseDecimal(draft.gainAmount) : nil
            case .issueStock, .transferStock, .returnGoods,
                 .recordMaterialConsumption, .recordProductionOutput,
                 .dispatchCustody, .receiveCustody:
                return nil
            default:
                return parseDecimal(draft.quickAmount)
            }
        }()
        let tax = (allowsGst && draft.taxTreatment.requiresExplicitTaxAmount) ? parseDecimal(draft.taxAmount) : nil
        let total: Decimal? = {
            guard let entered else { return nil }
            if allowsGst && draft.taxTreatment == .taxExtra, let tax {
                return entered + tax
            }
            return entered
        }()
        return BizDraftPreviewSummary(
            productSubtotal: entered.map(formatMoney),
            taxPreview: tax.map(formatMoney),
            estimatedTotal: total.map(formatMoney),
            validLineCount: 0
        )
    }

    static func validateDraft(momentType: String?, action: BizQuickAddAction, draft: BizQuickAddFormDraft) -> String? {
        guard BusinessCommandEligibility.isEligible(momentType: momentType, action: action) else {
            return "Action \(action.title) is not eligible for this Moment type."
        }
        if draft.effectiveDateChoice == "CUSTOM" && !isIsoDate(draft.customDateIso) {
            return "Enter a valid date in YYYY-MM-DD format."
        }

        switch action {
        case .recordSale:
            return validateSale(draft)
        case .recordPurchase:
            return validatePurchase(draft)
        case .collectMoney, .paySomeone:
            return validateSettlement(action: action, draft: draft)
        case .recordExpense:
            return validateExpense(draft)
        case .customerOrder, .supplierOrder:
            return validateOrder(action: action, draft: draft)
        case .receiveGoods:
            return validateReceiveGoods(draft)
        case .issueStock:
            return validateDispatchGoods(draft)
        case .adjustStock:
            return validateAdjustStock(draft)
        case .transferStock:
            return validateTransferStock(draft)
        case .returnGoods:
            return validateReturnGoods(draft)
        case .recordMaterialConsumption, .recordProductionOutput:
            if (draft.locationId ?? "").isEmpty { return "Select a manufacturing location." }
            if (draft.singleProductId ?? "").isEmpty { return "Select a material or product." }
            if (draft.singleUomId ?? "").isEmpty { return "Select a unit." }
            guard let qty = parseDecimal(draft.physicalQuantity), qty > 0 else {
                return "Enter a quantity greater than zero."
            }
            return nil
        case .dispatchCustody, .receiveCustody:
            if (draft.locationId ?? "").isEmpty { return "Select a location." }
            if (draft.partyId ?? "").isEmpty { return "Select a processor or customer." }
            if (draft.singleProductId ?? "").isEmpty { return "Select a product or material." }
            if (draft.singleUomId ?? "").isEmpty { return "Select a unit." }
            guard let qty = parseDecimal(draft.physicalQuantity), qty > 0 else {
                return "Enter a custody quantity greater than zero."
            }
            return nil
        case .allocateProductionCost:
            let source = draft.productionBatchId.isEmpty ? draft.recognitionId : draft.productionBatchId
            guard isUuid(source) else { return "Enter the source expense journal entry UUID." }
            guard let amount = parseDecimal(draft.quickAmount), amount > 0 else {
                return "Enter an allocation amount greater than zero."
            }
            return nil
        }
    }

    private static func validateSale(_ draft: BizQuickAddFormDraft) -> String? {
        guard let partyId = draft.partyId, !partyId.isEmpty else { return "Select a customer or buyer." }
        let preview = computeDraftPreview(action: .recordSale, draft: draft)
        let gross = parseDecimal(preview.estimatedTotal)
        if draft.salePurchaseMode == .itemized {
            if draft.lines.isEmpty { return "Add at least one product line, or switch to Quick amount." }
            for (idx, line) in draft.lines.enumerated() {
                if line.productId.isEmpty || computeDraftLineTotal(line) == nil {
                    return "Complete product, quantity (> 0), and unit price on line \(idx + 1)."
                }
            }
        }
        guard let gross, gross > 0 else { return "Sale total must be greater than zero." }
        if draft.taxTreatment.requiresExplicitTaxAmount {
            guard let tax = parseDecimal(draft.taxAmount) else {
                return "Enter an explicit tax amount when tax treatment is \(draft.taxTreatment.label)."
            }
            if tax < 0 || tax > gross {
                return "Tax amount must be between 0 and the gross sale amount."
            }
        }
        if draft.saleReceiptMode != .notYet {
            let received = draft.saleReceiptMode == .all ? gross : parseDecimal(draft.amountReceivedNow)
            guard let received, received > 0 else { return "Enter the amount received now." }
            if received > gross { return "Amount received now cannot exceed the sale total." }
            if draft.accountId?.isEmpty ?? true {
                return "Select a Cash or Bank settlement account for the amount received now."
            }
        }
        return nil
    }

    private static func validatePurchase(_ draft: BizQuickAddFormDraft) -> String? {
        guard let partyId = draft.partyId, !partyId.isEmpty else { return "Select a supplier." }
        if draft.taxTreatment.requiresExplicitTaxAmount {
            return "Purchase TAX_INCLUDED / TAX_EXTRA paths stay fail-closed on the server while REL-STAT-01 is open. Choose Not recorded or Not applicable."
        }
        let preview = computeDraftPreview(action: .recordPurchase, draft: draft)
        guard let gross = parseDecimal(preview.estimatedTotal), gross > 0 else {
            return "Purchase amount must be greater than zero."
        }
        switch draft.purchaseMode {
        case .matchGrni:
            if !isUuid(draft.recognitionId) { return "Enter a valid GRNI recognition UUID." }
            if !isUuid(draft.invoiceDocumentId) { return "Enter a valid invoice document UUID." }
            if !isUuid(draft.invoiceLineId) { return "Enter a valid invoice line UUID." }
            guard let qty = firstLineOrPhysicalQty(draft), qty > 0 else {
                return "Enter a matched quantity greater than zero."
            }
        case .directAcquire, .pendingReceipt:
            if draft.salePurchaseMode == .itemized {
                if draft.lines.isEmpty { return "Add at least one product line, or switch to Quick amount." }
                for (idx, line) in draft.lines.enumerated() {
                    if line.productId.isEmpty || line.uomId.isEmpty || computeDraftLineTotal(line) == nil {
                        return "Complete product, unit, quantity (> 0), and unit price on line \(idx + 1)."
                    }
                }
            } else {
                if draft.singleProductId?.isEmpty ?? true { return "Select a product for this purchase." }
                if draft.singleUomId?.isEmpty ?? true { return "Select a unit of measure (UOM)." }
                guard let qty = parseDecimal(draft.physicalQuantity), qty > 0 else {
                    return "Enter a purchase quantity greater than zero."
                }
            }
            if draft.purchaseMode == .directAcquire && (draft.locationId?.isEmpty ?? true) {
                return "Select a receiving warehouse / location for Direct acquire."
            }
        }
        return nil
    }

    private static func validateSettlement(action: BizQuickAddAction, draft: BizQuickAddFormDraft) -> String? {
        guard let total = parseDecimal(draft.quickAmount), total > 0 else {
            return "Enter a settlement amount greater than zero."
        }
        if draft.obligations.isEmpty {
            return action == .collectMoney
                ? "Select at least one open receivable obligation."
                : "Select at least one open payable obligation."
        }
        if draft.obligations.count > 1 {
            var sum = Decimal(0)
            for alloc in draft.obligations {
                guard let amt = parseDecimal(alloc.allocatedAmount), amt > 0 else {
                    return "Each selected obligation requires a positive allocated amount."
                }
                sum += amt
            }
            if sum > total { return "Allocated sum exceeds total settlement amount." }
        }
        if draft.paymentMethod == "BANK" && (draft.accountId?.isEmpty ?? true) {
            return "Select a Bank account when paying or collecting by Bank."
        }
        return nil
    }

    private static func validateExpense(_ draft: BizQuickAddFormDraft) -> String? {
        guard let amt = parseDecimal(draft.quickAmount), amt > 0 else {
            return "Enter an expense amount greater than zero."
        }
        switch draft.expensePaymentMode {
        case .paidNow:
            if draft.accountId?.isEmpty ?? true {
                return "Select a Cash or Bank account for a paid-now expense."
            }
        case .payable:
            if draft.partyId?.isEmpty ?? true {
                return "Select a payee / supplier to record an unpaid payable expense."
            }
        }
        return nil
    }

    private static func validateOrder(action: BizQuickAddAction, draft: BizQuickAddFormDraft) -> String? {
        if draft.partyId?.isEmpty ?? true {
            return action == .customerOrder ? "Select a customer." : "Select a supplier."
        }
        if draft.lines.isEmpty { return "Add at least one order line." }
        for (idx, line) in draft.lines.enumerated() {
            let qty = parseDecimal(line.quantity)
            if line.productId.isEmpty || line.uomId.isEmpty || qty == nil || qty! <= 0 {
                return "Select product, unit, and positive quantity on line \(idx + 1)."
            }
        }
        if draft.taxTreatment.requiresExplicitTaxAmount {
            guard let tax = parseDecimal(draft.taxAmount), tax >= 0 else {
                return "Enter a valid non-negative tax amount."
            }
        }
        return nil
    }

    private static func validateReceiveGoods(_ draft: BizQuickAddFormDraft) -> String? {
        if !isUuid(draft.orderLineId) { return "Enter a valid supplier order line UUID." }
        if draft.locationId?.isEmpty ?? true { return "Select a receiving location." }
        guard let qty = parseDecimal(draft.physicalQuantity), qty > 0 else {
            return "Enter a received quantity greater than zero."
        }
        if draft.receiveCostStatus == "KNOWN" {
            guard let amt = parseDecimal(draft.receiveCostAmount), amt > 0 else {
                return "Enter a known receipt cost amount greater than zero."
            }
        }
        return nil
    }

    private static func validateDispatchGoods(_ draft: BizQuickAddFormDraft) -> String? {
        if !isUuid(draft.orderLineId) { return "Enter a valid customer order line UUID." }
        if draft.locationId?.isEmpty ?? true { return "Select a dispatch location." }
        guard let qty = parseDecimal(draft.physicalQuantity), qty > 0 else {
            return "Enter a dispatch quantity greater than zero."
        }
        return nil
    }

    private static func validateAdjustStock(_ draft: BizQuickAddFormDraft) -> String? {
        if draft.singleProductId?.isEmpty ?? true { return "Select a product." }
        if draft.singleUomId?.isEmpty ?? true { return "Select a unit of measure." }
        if draft.locationId?.isEmpty ?? true { return "Select a stock location." }
        guard let qty = parseDecimal(draft.physicalQuantity), qty > 0 else {
            return "Enter an adjustment quantity greater than zero."
        }
        if draft.postFinancialWriteOff && draft.postFinancialGain {
            return "Choose either financial write-off or financial gain, not both."
        }
        if draft.postFinancialGain {
            guard let gAmt = parseDecimal(draft.gainAmount), gAmt > 0 else {
                return "Enter a positive gain amount."
            }
            if draft.gainEvidence.trimmingCharacters(in: .whitespacesAndNewlines).count < 3 {
                return "Provide gain evidence (at least 3 characters)."
            }
        }
        return nil
    }

    private static func validateTransferStock(_ draft: BizQuickAddFormDraft) -> String? {
        if draft.singleProductId?.isEmpty ?? true { return "Select a product to move." }
        if draft.singleUomId?.isEmpty ?? true { return "Select a unit of measure." }
        if draft.locationId?.isEmpty ?? true { return "Select a source location." }
        if draft.destinationLocationId?.isEmpty ?? true { return "Select a destination location." }
        if draft.locationId == draft.destinationLocationId && (draft.destinationMomentId?.isEmpty ?? true) {
            return "Choose a different destination location (or destination moment)."
        }
        guard let qty = parseDecimal(draft.physicalQuantity), qty > 0 else {
            return "Enter a transfer quantity greater than zero."
        }
        return nil
    }

    private static func validateReturnGoods(_ draft: BizQuickAddFormDraft) -> String? {
        if !isUuid(draft.sourceMovementId) { return "Enter a valid source movement UUID." }
        guard let qty = parseDecimal(draft.physicalQuantity), qty > 0 else {
            return "Enter a return quantity greater than zero."
        }
        return nil
    }

    private static func firstLineOrPhysicalQty(_ draft: BizQuickAddFormDraft) -> Decimal? {
        if draft.salePurchaseMode == .itemized, let first = draft.lines.first {
            return parseDecimal(first.quantity)
        }
        return parseDecimal(draft.physicalQuantity)
    }

    private static func serializeCommercialLines(_ lines: [BizQuickAddLineDraft]) -> [[String: Any]] {
        lines.filter { !$0.productId.isEmpty }.map { line in
            var obj: [String: Any] = [
                "productId": line.productId,
                "quantity": formatQty(parseDecimal(line.quantity) ?? Decimal(1)),
                "unitPrice": formatMoney(parseDecimal(line.unitPrice) ?? Decimal(0)),
            ]
            if !line.productLabel.isEmpty { obj["productLabel"] = line.productLabel }
            if !line.uomId.isEmpty { obj["uomId"] = line.uomId }
            if !line.uomLabel.isEmpty { obj["uomLabel"] = line.uomLabel }
            if let disc = parseDecimal(line.discountAmount), disc > 0 {
                obj["discountAmount"] = formatMoney(disc)
            }
            if let total = computeDraftLineTotal(line) {
                obj["lineTotal"] = formatMoney(total)
            }
            return obj
        }
    }

    /// Strict /v1/biz/commands payload builder. NEVER emits taxTreatment/taxAmount on non-GST actions.
    static func buildCommandPayload(
        action: BizQuickAddAction,
        momentId: String,
        draft: BizQuickAddFormDraft,
        today: Date = Date()
    ) -> [String: Any] {
        let currency = (draft.currencyCode.isEmpty ? "INR" : draft.currencyCode).uppercased()
        let effectiveOn = resolveEffectiveDateIso(choice: draft.effectiveDateChoice, customIso: draft.customDateIso, today: today)
        let trimmedNotes = draft.notes.trimmingCharacters(in: .whitespacesAndNewlines)

        switch action {
        case .recordSale:
            let preview = computeDraftPreview(action: .recordSale, draft: draft)
            let gross = preview.estimatedTotal ?? formatMoney(parseDecimal(draft.quickAmount) ?? Decimal(0))
            var body: [String: Any] = [
                "partyId": draft.partyId ?? "",
                "amount": gross,
                "currencyCode": currency,
                "taxTreatment": draft.taxTreatment.apiCode,
            ]
            if draft.taxTreatment.requiresExplicitTaxAmount {
                body["taxAmount"] = formatMoney(parseDecimal(draft.taxAmount) ?? Decimal(0))
            }
            if draft.salePurchaseMode == .itemized && !draft.lines.isEmpty {
                body["lines"] = serializeCommercialLines(draft.lines)
                let first = draft.lines[0]
                body["productId"] = first.productId
                body["quantity"] = formatQty(parseDecimal(first.quantity) ?? Decimal(1))
                if !first.uomId.isEmpty { body["uomId"] = first.uomId }
            }
            switch draft.saleReceiptMode {
            case .all:
                body["amountReceivedNow"] = gross
                if let acct = draft.accountId { body["settlementCompanyAccountId"] = acct }
            case .partly:
                if let rec = parseDecimal(draft.amountReceivedNow), rec > 0 {
                    body["amountReceivedNow"] = formatMoney(rec)
                    if let acct = draft.accountId { body["settlementCompanyAccountId"] = acct }
                }
            case .notYet:
                break
            }
            if !trimmedNotes.isEmpty { body["notes"] = trimmedNotes }
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            return body

        case .recordPurchase:
            let preview = computeDraftPreview(action: .recordPurchase, draft: draft)
            let gross = preview.estimatedTotal ?? formatMoney(parseDecimal(draft.quickAmount) ?? Decimal(0))
            var body: [String: Any] = [
                "mode": draft.purchaseMode.apiCode,
                "partyId": draft.partyId ?? "",
                "amount": gross,
                "currencyCode": currency,
                "taxTreatment": draft.taxTreatment.apiCode,
            ]
            if draft.salePurchaseMode == .itemized && !draft.lines.isEmpty {
                body["lines"] = serializeCommercialLines(draft.lines)
            }
            if draft.purchaseMode == .matchGrni {
                body["recognitionId"] = draft.recognitionId.trimmingCharacters(in: .whitespacesAndNewlines)
                body["invoiceDocumentId"] = draft.invoiceDocumentId.trimmingCharacters(in: .whitespacesAndNewlines)
                body["invoiceLineId"] = draft.invoiceLineId.trimmingCharacters(in: .whitespacesAndNewlines)
                if let qty = firstLineOrPhysicalQty(draft) { body["quantity"] = formatQty(qty) }
            } else {
                let first = draft.salePurchaseMode == .itemized ? draft.lines.first : nil
                let prodId = first?.productId.isEmpty == false ? first?.productId : draft.singleProductId
                let uomId = first?.uomId.isEmpty == false ? first?.uomId : draft.singleUomId
                let qty = first.flatMap { parseDecimal($0.quantity) } ?? parseDecimal(draft.physicalQuantity)
                if let prodId { body["productId"] = prodId }
                if let uomId { body["uomId"] = uomId }
                if let qty { body["quantity"] = formatQty(qty) }
                if draft.purchaseMode == .directAcquire, let loc = draft.locationId {
                    body["locationId"] = loc
                }
            }
            if !trimmedNotes.isEmpty { body["notes"] = trimmedNotes }
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            return body

        case .collectMoney, .paySomeone:
            var body: [String: Any] = [
                "amount": formatMoney(parseDecimal(draft.quickAmount) ?? Decimal(0)),
                "currencyCode": currency,
                "paymentAccountCode": draft.paymentMethod,
            ]
            if draft.paymentMethod == "BANK", let acct = draft.accountId {
                body["companyAccountId"] = acct
            }
            if draft.obligations.count == 1 {
                body["obligationId"] = draft.obligations[0].obligationId
            } else {
                body["allocations"] = draft.obligations.map {
                    [
                        "obligationId": $0.obligationId,
                        "amount": formatMoney(parseDecimal($0.allocatedAmount) ?? Decimal(0)),
                    ]
                }
            }
            if draft.confirmExcessToAdvance { body["confirmExcessToAdvance"] = true }
            if !trimmedNotes.isEmpty { body["memo"] = trimmedNotes }
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            return body

        case .recordExpense:
            var body: [String: Any] = [
                "amount": formatMoney(parseDecimal(draft.quickAmount) ?? Decimal(0)),
                "currencyCode": currency,
            ]
            switch draft.expensePaymentMode {
            case .paidNow:
                if let acct = draft.accountId { body["companyAccountId"] = acct }
                if let pid = draft.partyId, !pid.isEmpty { body["partyId"] = pid }
            case .payable:
                if let pid = draft.partyId { body["partyId"] = pid }
            }
            let cat = draft.expenseCategoryCode.trimmingCharacters(in: .whitespacesAndNewlines)
            if !cat.isEmpty { body["categoryCode"] = cat }
            let sub = draft.expenseSubcategoryCode.trimmingCharacters(in: .whitespacesAndNewlines)
            if !sub.isEmpty { body["subcategoryCode"] = sub }
            let desc = draft.expenseDescription.trimmingCharacters(in: .whitespacesAndNewlines)
            if !desc.isEmpty { body["description"] = desc }
            if !trimmedNotes.isEmpty { body["notes"] = trimmedNotes }
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            return body

        case .customerOrder, .supplierOrder:
            let orderLines: [[String: Any]] = draft.lines.map { line in
                var obj: [String: Any] = [
                    "productId": line.productId,
                    "quantity": formatQty(parseDecimal(line.quantity) ?? Decimal(1)),
                    "uomId": line.uomId,
                ]
                if let up = parseDecimal(line.unitPrice) {
                    obj["unitPriceTxn"] = formatMoney(up)
                }
                return obj
            }
            var body: [String: Any] = [
                "partyId": draft.partyId ?? "",
                "currencyCode": currency,
                "lines": orderLines,
                "taxTreatment": draft.taxTreatment.apiCode,
            ]
            if draft.taxTreatment.requiresExplicitTaxAmount, let tax = parseDecimal(draft.taxAmount) {
                body["taxAmount"] = formatMoney(tax)
            }
            if !trimmedNotes.isEmpty { body["notes"] = trimmedNotes }
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            return body

        case .receiveGoods:
            var body: [String: Any] = [
                "orderLineId": draft.orderLineId.trimmingCharacters(in: .whitespacesAndNewlines),
                "locationId": draft.locationId ?? "",
                "quantity": formatQty(parseDecimal(draft.physicalQuantity) ?? Decimal(0)),
                "costStatus": draft.receiveCostStatus,
            ]
            if draft.receiveCostStatus == "KNOWN" {
                body["amount"] = formatMoney(parseDecimal(draft.receiveCostAmount) ?? Decimal(0))
                body["currencyCode"] = currency
            }
            if isUuid(draft.pendingRecognitionId) {
                body["pendingRecognitionId"] = draft.pendingRecognitionId.trimmingCharacters(in: .whitespacesAndNewlines)
            }
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            return body

        case .issueStock:
            var body: [String: Any] = [
                "orderLineId": draft.orderLineId.trimmingCharacters(in: .whitespacesAndNewlines),
                "locationId": draft.locationId ?? "",
                "quantity": formatQty(parseDecimal(draft.physicalQuantity) ?? Decimal(0)),
            ]
            if isUuid(draft.reservationId) {
                body["reservationId"] = draft.reservationId.trimmingCharacters(in: .whitespacesAndNewlines)
            }
            if draft.unknownCostAcknowledged { body["unknownCostAcknowledged"] = true }
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            return body

        case .adjustStock:
            let absQty = parseDecimal(draft.physicalQuantity) ?? Decimal(0)
            let signed = draft.stockAdjustDirection == "REDUCE" ? -absQty : absQty
            var body: [String: Any] = [
                "productId": draft.singleProductId ?? "",
                "locationId": draft.locationId ?? "",
                "quantityDelta": formatQty(signed),
                "uomId": draft.singleUomId ?? "",
                "reasonCode": draft.stockReasonCode,
                "conditionCode": draft.stockConditionCode,
            ]
            if draft.unknownCostAcknowledged { body["unknownCostAcknowledged"] = true }
            if draft.postFinancialWriteOff { body["postFinancialWriteOff"] = true }
            if draft.postFinancialGain {
                body["postFinancialGain"] = true
                body["gainAmount"] = formatMoney(parseDecimal(draft.gainAmount) ?? Decimal(0))
                body["gainCurrencyCode"] = currency
                let ev = draft.gainEvidence.trimmingCharacters(in: .whitespacesAndNewlines)
                if !ev.isEmpty { body["gainEvidence"] = ev }
            }
            return body

        case .transferStock:
            return [
                "sourceMomentId": momentId,
                "destinationMomentId": draft.destinationMomentId ?? momentId,
                "productId": draft.singleProductId ?? "",
                "sourceLocationId": draft.locationId ?? "",
                "destinationLocationId": draft.destinationLocationId ?? "",
                "quantity": formatQty(parseDecimal(draft.physicalQuantity) ?? Decimal(0)),
                "uomId": draft.singleUomId ?? "",
            ]

        case .returnGoods:
            var body: [String: Any] = [
                "sourceMovementId": draft.sourceMovementId.trimmingCharacters(in: .whitespacesAndNewlines),
                "quantity": formatQty(parseDecimal(draft.physicalQuantity) ?? Decimal(0)),
                "conditionCode": draft.stockConditionCode,
            ]
            if let loc = draft.locationId, !loc.isEmpty { body["locationId"] = loc }
            if draft.unknownCostAcknowledged { body["unknownCostAcknowledged"] = true }
            return body

        case .recordMaterialConsumption:
            return buildProductionLinesPayload(draft: draft, effectiveOn: effectiveOn, consume: true)

        case .recordProductionOutput:
            return buildProductionLinesPayload(draft: draft, effectiveOn: effectiveOn, consume: false)

        case .dispatchCustody, .receiveCustody:
            var body: [String: Any] = [
                "productId": draft.singleProductId ?? "",
                "quantity": formatQty(parseDecimal(draft.physicalQuantity) ?? Decimal(0)),
                "uomId": draft.singleUomId ?? "",
                "locationId": draft.locationId ?? "",
                "partyId": draft.partyId ?? "",
                "ownershipMode": draft.custodyOwnershipMode,
            ]
            let batch = draft.productionBatchId.trimmingCharacters(in: .whitespacesAndNewlines)
            if isUuid(batch) { body["productionBatchId"] = batch }
            body["unknownCostAcknowledged"] = draft.unknownCostAcknowledged
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            let notes = draft.notes.trimmingCharacters(in: .whitespacesAndNewlines)
            if !notes.isEmpty { body["notes"] = notes }
            return body

        case .allocateProductionCost:
            let source = draft.productionBatchId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                ? draft.recognitionId.trimmingCharacters(in: .whitespacesAndNewlines)
                : draft.productionBatchId.trimmingCharacters(in: .whitespacesAndNewlines)
            var body: [String: Any] = [
                "sourceJournalEntryId": source,
                "amount": formatMoney(parseDecimal(draft.quickAmount) ?? Decimal(0)),
                "currencyCode": currency,
            ]
            if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
            return body
        }
    }

    private static func buildProductionLinesPayload(
        draft: BizQuickAddFormDraft,
        effectiveOn: String?,
        consume: Bool
    ) -> [String: Any] {
        var body: [String: Any] = [:]
        if let loc = draft.locationId, !loc.isEmpty { body["locationId"] = loc }
        let lines: [[String: Any]] = {
            let filtered = draft.lines.filter { !$0.productId.isEmpty }
            if !filtered.isEmpty {
                return filtered.map { line in
                    [
                        "productId": line.productId,
                        "quantity": formatQty(parseDecimal(line.quantity) ?? Decimal(1)),
                        "uomId": line.uomId,
                    ]
                }
            }
            return [[
                "productId": draft.singleProductId ?? "",
                "quantity": formatQty(parseDecimal(draft.physicalQuantity) ?? Decimal(1)),
                "uomId": draft.singleUomId ?? "",
            ]]
        }()
        body["lines"] = lines
        let batch = draft.productionBatchId.trimmingCharacters(in: .whitespacesAndNewlines)
        if isUuid(batch) { body["productionBatchId"] = batch }
        if consume { body["unknownCostAcknowledged"] = draft.unknownCostAcknowledged }
        if let effectiveOn { body["businessEffectiveOn"] = effectiveOn }
        let notes = draft.notes.trimmingCharacters(in: .whitespacesAndNewlines)
        if !notes.isEmpty { body["notes"] = notes }
        return body
    }

    static func parseServerConfirmed(
        commandType: String,
        response: [String: Any],
        fallbackCurrency: String = "INR"
    ) -> BizServerConfirmedSummary {
        let body = (response["result"] as? [String: Any]) ?? response
        func str(_ key: String) -> String? {
            let val = body[key] ?? response[key]
            if let s = val as? String, !s.isEmpty { return s }
            if let n = val as? NSNumber { return n.stringValue }
            return nil
        }

        let currency = str("currencyCode") ?? fallbackCurrency
        var rows: [(String, String)] = []
        func addIfPresent(_ label: String, _ key: String, money: Bool = false) {
            guard let v = str(key) else { return }
            rows.append((label, money ? "\(currency) \(v)" : v))
        }

        addIfPresent("Gross amount", "grossAmount", money: true)
        addIfPresent("Amount", "amount", money: true)
        addIfPresent("Net amount", "netAmount", money: true)
        addIfPresent("Tax amount", "taxAmount", money: true)
        addIfPresent("Tax treatment", "taxTreatment")
        addIfPresent("Received now", "amountReceivedNow", money: true)
        addIfPresent("Allocated", "allocatedAmount", money: true)
        addIfPresent("Excess to advance", "excessAmount", money: true)
        addIfPresent("Outstanding", "outstandingAmount", money: true)
        addIfPresent("Remaining balance", "obligationOutstandingAmount", money: true)
        addIfPresent("Lines confirmed", "lineCount")
        addIfPresent("Status", "status")
        if str("postingTemplateId") != nil {
            addIfPresent("Posting template", "postingTemplateId")
        } else {
            addIfPresent("Posting template", "postingTemplateCode")
        }
        addIfPresent("Document ID", "saleDocumentId")
        addIfPresent("Expense ID", "expenseDocumentId")
        addIfPresent("Order ID", "orderId")
        addIfPresent("Obligation ID", "obligationId")
        addIfPresent("Settlement ID", "settlementId")
        addIfPresent("Movement ID", "movementId")
        addIfPresent("Transfer ID", "transferId")
        addIfPresent("Journal entry", "journalEntryId")

        var lineIds: [String] = []
        if let arr = body["lineIds"] as? [String] {
            lineIds.append(contentsOf: arr)
        }
        if let linesArr = body["lines"] as? [[String: Any]] {
            for item in linesArr {
                if let ol = item["orderLineId"] as? String, !lineIds.contains(ol) {
                    lineIds.append(ol)
                }
            }
        }
        let headline = str("grossAmount") ?? str("amount") ?? str("allocatedAmount")

        return BizServerConfirmedSummary(
            commandType: commandType,
            headlineAmount: headline.map { "\(currency) \($0)" },
            currencyCode: currency,
            rows: rows,
            createdOrderLineIds: lineIds,
            createdMovementId: str("movementId")
        )
    }
}
