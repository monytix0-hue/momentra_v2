import SwiftUI

private enum BizActivePicker: Equatable {
    case party(roleFilter: String?)
    case lineProduct(lineIndex: Int?) // nil = append new line
    case lineUom(lineIndex: Int)
    case singleProduct
    case singleUom
    case account(cashBankOnly: Bool, bankOnly: Bool)
    case location(forDestination: Bool)
    case destinationMoment
    case obligation(kind: String)
}

/// NXT-B04.1 — Full itemized Trading Quick Add hub & progressive-disclosure forms (SwiftUI parity with APK_NXT).
/// - Multi-line basket for RecordSale, RecordPurchase, CreateCustomerOrder, CreateSupplierOrder.
/// - Conditional GST ONLY for sale/purchase/orders (NEVER on Collect/Pay/Expense/stock/return/plan).
/// - Sticky summary footer shows non-authoritative preview pre-save and server-confirmed totals post-save.
/// - Retains idempotency key and preserves draft on failure/retry.
/// - Honest gated chrome for Change a plan & Share an update; live approval queue for Review requests.
struct BusinessQuickAddHost: View {
    let companyId: String
    let momentId: String
    let momentType: String?
    let companyName: String?
    var initialAction: BizQuickAddAction? = nil
    var preferredSalePurchaseMode: BizSalePurchaseMode? = nil
    let onBack: () -> Void
    let onOpenMasterData: () -> Void

    @State private var selected: BizQuickAddAction?
    @State private var selectedUtility: BizTradingHubUtilityAction?
    @State private var hubQuery = ""

    @State private var draft: BizQuickAddFormDraft
    @State private var activePicker: BizActivePicker?
    @State private var selectedProductCategoryId: String?
    @State private var categories: [(id: String, name: String)] = []
    @State private var uoms: [(id: String, code: String, name: String)] = []
    @State private var showMore = false
    @State private var expandedDiscountLineIds: Set<String> = []

    @State private var saving = false
    @State private var serverConfirmed: BizServerConfirmedSummary?
    @State private var banner: String?
    @State private var idem = UUID().uuidString

    // Session-only server-confirmed reference helpers (never invented)
    @State private var recentOrderLineIds: [String] = []
    @State private var recentMovementIds: [String] = []

    // Live approval queue state for "Review requests"
    @State private var approvalsLoading = false
    @State private var approvalsError: String?
    @State private var approvalsRestricted = false
    @State private var approvalQueue: [BizApprovalRequest] = []
    @State private var approvalDecisionNote = ""
    @State private var approvalActionId: String?
    @State private var approvalBanner: String?
    @State private var approvalIdem = UUID().uuidString

    init(
        companyId: String,
        momentId: String,
        momentType: String?,
        companyName: String?,
        initialAction: BizQuickAddAction? = nil,
        preferredSalePurchaseMode: BizSalePurchaseMode? = nil,
        onBack: @escaping () -> Void,
        onOpenMasterData: @escaping () -> Void
    ) {
        self.companyId = companyId
        self.momentId = momentId
        self.momentType = momentType
        self.companyName = companyName
        self.initialAction = initialAction
        self.preferredSalePurchaseMode = preferredSalePurchaseMode
        self.onBack = onBack
        self.onOpenMasterData = onOpenMasterData
        let eligibleInitial = initialAction.flatMap {
            BusinessCommandEligibility.isEligible(momentType: momentType, action: $0) ? $0 : nil
        }
        _selected = State(initialValue: eligibleInitial)
        let isRetail = momentType?.caseInsensitiveCompare("RETAIL_STORE") == .orderedSame
        let mode: BizSalePurchaseMode = {
            if let preferredSalePurchaseMode,
               eligibleInitial == .recordSale || eligibleInitial == .recordPurchase {
                return preferredSalePurchaseMode
            }
            if isRetail, eligibleInitial == .recordSale { return .quickAmount }
            return .itemized
        }()
        _draft = State(initialValue: BizQuickAddFormDraft(
            currencyCode: "INR",
            salePurchaseMode: mode,
            destinationMomentId: momentId,
            destinationMomentLabel: "Current Moment"
        ))
    }

    private var actions: [BizQuickAddAction] { BusinessCommandEligibility.quickAdds(for: momentType) }
    private var isTrading: Bool { momentType?.caseInsensitiveCompare("TRADING_DISTRIBUTION") == .orderedSame }
    private var isRetail: Bool { momentType?.caseInsensitiveCompare("RETAIL_STORE") == .orderedSame }

    private var topTitle: String {
        if let util = selectedUtility { return util.title }
        if let action = selected { return action.title }
        return "Quick Add"
    }

    var body: some View {
        VStack(spacing: 0) {
            BizSetupTopBar(
                title: topTitle,
                onBack: handleBack,
                onClose: onBack
            )

            if let picker = activePicker {
                pickerOverlay(for: picker)
            } else if let util = selectedUtility {
                switch util {
                case .reviewRequests:
                    approvalQueuePanel
                        .task(id: "\(companyId)-\(momentId)") {
                            await loadApprovalQueue()
                        }
                case .changePlan:
                    ChangePlanPanel(
                        companyId: companyId,
                        momentId: momentId,
                        companyName: companyName,
                        momentType: momentType,
                        onBack: { selectedUtility = nil }
                    )
                case .shareUpdate:
                    ShareUpdatePanel(
                        companyId: companyId,
                        momentId: momentId,
                        companyName: companyName,
                        onBack: { selectedUtility = nil }
                    )
                }
            } else if let action = selected {
                activeFormView(for: action)
            } else {
                chooserHub
            }
        }
        .background(UnifiedObsidian.canvas.ignoresSafeArea())
        .task(id: "\(companyId)-\(momentId)") {
            await preloadReferenceData()
        }
    }

    private func handleBack() {
        if activePicker != nil {
            activePicker = nil
            selectedProductCategoryId = nil
        } else if selectedUtility != nil {
            selectedUtility = nil
            approvalBanner = nil
        } else if selected != nil {
            selected = nil
            serverConfirmed = nil
            banner = nil
        } else {
            onBack()
        }
    }

    private func preloadReferenceData() async {
        if let rawUoms = try? await BusinessAPI.listUoms(companyId: companyId) {
            uoms = rawUoms.compactMap { dict in
                guard let id = dict["uomId"] as? String else { return nil }
                return (
                    id: id,
                    code: (dict["code"] as? String) ?? "",
                    name: (dict["displayName"] as? String) ?? "Unit"
                )
            }
        }
        if let rawCats = try? await BusinessAPI.searchCategories(companyId: companyId, momentId: momentId) {
            categories = rawCats.compactMap { dict in
                guard let id = dict["categoryId"] as? String else { return nil }
                return (id: id, name: (dict["displayName"] as? String) ?? "Category")
            }
        }
    }

    private func uomLabel(for uomId: String?) -> String {
        guard let uomId, !uomId.isEmpty else { return "" }
        if let match = uoms.first(where: { $0.id == uomId }) {
            return match.code.isEmpty ? match.name : match.code
        }
        return "unit"
    }

    private func resetForm(for action: BizQuickAddAction) {
        selected = action
        selectedUtility = nil
        let mode: BizSalePurchaseMode = {
            if let preferredSalePurchaseMode,
               action == .recordSale || action == .recordPurchase {
                return preferredSalePurchaseMode
            }
            if isRetail, action == .recordSale { return .quickAmount }
            return .itemized
        }()
        draft = BizQuickAddFormDraft(
            currencyCode: "INR",
            salePurchaseMode: mode,
            destinationMomentId: momentId,
            destinationMomentLabel: "Current Moment"
        )
        showMore = false
        expandedDiscountLineIds = []
        serverConfirmed = nil
        banner = nil
        idem = UUID().uuidString
    }

    // MARK: - Chooser Hub

    private var chooserHub: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(companyName ?? "Company")
                    .font(.jakarta(12))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                Text("Make a move.")
                    .font(.jakarta(24, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text("What happened in your business today?")
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)

                BizSetupField(
                    label: "Filter actions",
                    value: $hubQuery,
                    placeholder: "What would you like to record?"
                )

                if actions.isEmpty {
                    Text("No Quick Adds for this Moment type yet, or Moment is not active.")
                        .font(.jakarta(13))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                } else if isTrading {
                    let filtered = actions.filter { matchesHubQuery($0.title, $0.subtitle) }
                    let heroActions = filtered.filter { $0 == .recordSale || $0 == .recordPurchase }
                    let moneyActions = filtered.filter { $0 == .collectMoney || $0 == .paySomeone || $0 == .recordExpense }
                    let opsActions = filtered.filter { !heroActions.contains($0) && !moneyActions.contains($0) }
                    let movingActions = BizTradingHubUtilityAction.allCases.filter {
                        matchesHubQuery($0.title, $0.subtitle)
                    }

                    if !heroActions.isEmpty {
                        HStack(spacing: 10) {
                            ForEach(heroActions) { action in
                                let tint = action == .recordSale ? MomentraTokens.business : MomentraTokens.warning
                                Button { resetForm(for: action) } label: {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(action.title)
                                            .font(.jakarta(15, weight: .bold))
                                            .foregroundStyle(UnifiedObsidian.textPrimary)
                                        Text(action.subtitle)
                                            .font(.jakarta(11))
                                            .foregroundStyle(UnifiedObsidian.textSecondary)
                                    }
                                    .padding(14)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .background(tint.opacity(0.14))
                                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(tint.opacity(0.45), lineWidth: 1))
                                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }

                    if !moneyActions.isEmpty {
                        Text("Manage your money")
                            .font(.jakarta(15, weight: .semibold))
                            .foregroundStyle(UnifiedObsidian.textPrimary)
                        ForEach(moneyActions) { action in
                            hubTile(title: action.title, subtitle: action.subtitle) { resetForm(for: action) }
                        }
                    }

                    if !opsActions.isEmpty {
                        Text("Orders & products")
                            .font(.jakarta(15, weight: .semibold))
                            .foregroundStyle(UnifiedObsidian.textPrimary)
                        ForEach(opsActions) { action in
                            hubTile(title: action.title, subtitle: action.subtitle) { resetForm(for: action) }
                        }
                    }

                    if !movingActions.isEmpty {
                        Text("Keep business moving")
                            .font(.jakarta(15, weight: .semibold))
                            .foregroundStyle(UnifiedObsidian.textPrimary)
                        ForEach(movingActions) { util in
                            hubTile(
                                title: util.title,
                                subtitle: util.subtitle,
                                badge: util.hasLiveBackend ? "Live queue" : "Unavailable",
                                badgeAccent: util.hasLiveBackend ? MomentraTokens.business : MomentraTokens.warning
                            ) {
                                selectedUtility = util
                                approvalBanner = nil
                            }
                        }
                    }
                } else {
                    ForEach(actions.filter { matchesHubQuery($0.title, $0.subtitle) }) { action in
                        hubTile(title: action.title, subtitle: action.subtitle) { resetForm(for: action) }
                    }
                }

                Text("Your business essentials")
                    .font(.jakarta(15, weight: .semibold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                MomentraSecondaryButton(title: "Manage master data", action: onOpenMasterData)
            }
            .padding(20)
        }
    }

    private func matchesHubQuery(_ title: String, _ subtitle: String) -> Bool {
        let q = hubQuery.trimmingCharacters(in: .whitespacesAndNewlines)
        if q.isEmpty { return true }
        return title.localizedCaseInsensitiveContains(q) || subtitle.localizedCaseInsensitiveContains(q)
    }

    // MARK: - Active Typed Form + Sticky Footer

    private func activeFormView(for action: BizQuickAddAction) -> some View {
        let preview = TradingQuickAddEngine.computeDraftPreview(action: action, draft: draft)
        return VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text([companyName, action.commandType].compactMap { $0 }.joined(separator: " · "))
                        .font(.jakarta(12))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                    Text(action.subtitle)
                        .font(.jakarta(13))
                        .foregroundStyle(UnifiedObsidian.textSecondary)

                    formFields(for: action)

                    if supportsEffectiveDate(action) {
                        effectiveDateSection
                    }

                    if showMore {
                        moreDetailsSection(for: action)
                    } else {
                        MomentraSecondaryButton(title: "More details (notes & references)") {
                            showMore = true
                        }
                    }
                }
                .padding(.horizontal, 20)
                .padding(.vertical, 14)
            }

            Divider().background(UnifiedObsidian.border)
            stickySummaryFooter(for: action, preview: preview)
        }
    }

    private func supportsEffectiveDate(_ action: BizQuickAddAction) -> Bool {
        switch action {
        case .recordSale, .recordPurchase, .collectMoney, .paySomeone, .recordExpense,
             .customerOrder, .supplierOrder, .receiveGoods, .issueStock,
             .recordMaterialConsumption, .recordProductionOutput,
             .dispatchCustody, .receiveCustody, .allocateProductionCost:
            return true
        case .adjustStock, .transferStock, .returnGoods:
            return false
        }
    }

    @ViewBuilder
    private func formFields(for action: BizQuickAddAction) -> some View {
        switch action {
        case .recordSale:
            saleFormSection
        case .recordPurchase:
            purchaseFormSection
        case .collectMoney, .paySomeone:
            settlementFormSection(for: action)
        case .recordExpense:
            expenseFormSection
        case .customerOrder, .supplierOrder:
            orderFormSection(for: action)
        case .receiveGoods:
            receiveGoodsFormSection
        case .issueStock:
            dispatchGoodsFormSection
        case .adjustStock:
            adjustStockFormSection
        case .transferStock:
            transferStockFormSection
        case .returnGoods:
            returnGoodsFormSection
        case .recordMaterialConsumption, .recordProductionOutput:
            manufacturingProductionFormSection(for: action)
        case .dispatchCustody, .receiveCustody:
            manufacturingCustodyFormSection(for: action)
        case .allocateProductionCost:
            manufacturingCostFormSection
        }
    }

    // MARK: - Sticky Summary Footer (Non-Authoritative Preview -> Server Confirmed)

    private func stickySummaryFooter(for action: BizQuickAddAction, preview: BizDraftPreviewSummary) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            if let conf = serverConfirmed {
                HStack {
                    TradingStatusPill("SERVER CONFIRMED", accent: MomentraTokens.business)
                    Spacer()
                    if let headline = conf.headlineAmount {
                        Text(headline)
                            .font(.jakarta(18, weight: .bold))
                            .foregroundStyle(MomentraTokens.business)
                    }
                }
                VStack(alignment: .leading, spacing: 4) {
                    ForEach(Array(conf.rows.prefix(6).enumerated()), id: \.offset) { _, row in
                        HStack {
                            Text(row.0).font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
                            Spacer()
                            Text(row.1).font(.jakarta(11, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                        }
                    }
                }
                .padding(10)
                .background(UnifiedObsidian.raised)
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))

                HStack(spacing: 10) {
                    MomentraSecondaryButton(title: "Record another") {
                        resetForm(for: action)
                    }
                    MomentraPrimaryButton(title: "Done", action: onBack)
                }
            } else {
                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("DRAFT PREVIEW · NON-AUTHORITATIVE")
                            .font(.jakarta(10, weight: .semibold))
                            .foregroundStyle(UnifiedObsidian.textSecondary)
                        if let sub = preview.productSubtotal, BusinessCommandEligibility.showGstFields(action) {
                            let taxPart = preview.taxPreview.map { " · Tax \(draft.currencyCode) \($0)" } ?? ""
                            Text("Lines \(draft.currencyCode) \(sub)\(taxPart)")
                                .font(.jakarta(11))
                                .foregroundStyle(UnifiedObsidian.textSecondary)
                        } else {
                            Text("Authoritative totals confirmed by server on save")
                                .font(.jakarta(11))
                                .foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                    Spacer()
                    Text(preview.estimatedTotal.map { "\(draft.currencyCode) \($0)" } ?? "—")
                        .font(.jakarta(18, weight: .bold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                }

                if let banner {
                    Text(banner)
                        .font(.jakarta(12, weight: .medium))
                        .foregroundStyle(MomentraTokens.error)
                }

                MomentraPrimaryButton(
                    title: saving ? "Saving…" : "Save \(action.title.lowercased())",
                    enabled: !saving && serverConfirmed == nil
                ) {
                    Task { await submit(action) }
                }

                if banner != nil {
                    MomentraSecondaryButton(
                        title: "Retry with same submission ID",
                        enabled: !saving
                    ) {
                        Task { await submit(action) }
                    }
                }
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .background(UnifiedObsidian.topBar)
    }

    // MARK: - Sale Form (RecordSale)

    private var saleFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            modeToggleBar
            pickerRow(
                label: "Customer or buyer *",
                value: draft.partyLabel ?? "Choose customer or buyer",
                isPlaceholder: draft.partyLabel == nil
            ) { activePicker = .party(roleFilter: "CUSTOMER") }

            gatedSourceLinkCard(
                title: "Open customer orders (optional)",
                detail: "Source order selection is unavailable — /v1/biz does not expose an open orders list projection yet. Add products manually below."
            )

            if draft.salePurchaseMode == .itemized {
                itemizedBasketSection(title: "Build your basket", allowDiscount: true)
            } else {
                BizSetupField(
                    label: "Sale value (\(draft.currencyCode)) *",
                    value: decimalBinding(\.quickAmount),
                    placeholder: "0.00"
                )
            }

            gstSection(purchaseFailClosedNotice: false)

            sectionCard("Did you receive money now?") {
                BizChipRow(
                    options: BizSaleReceiptMode.allCases.map { ($0.rawValue, $0.label) },
                    selected: [draft.saleReceiptMode.rawValue],
                    onToggle: { code in
                        if let mode = BizSaleReceiptMode(rawValue: code) {
                            draft.saleReceiptMode = mode
                        }
                    }
                )
                if draft.saleReceiptMode == .partly {
                    BizSetupField(
                        label: "Amount received now (\(draft.currencyCode)) *",
                        value: decimalBinding(\.amountReceivedNow),
                        placeholder: "0.00"
                    )
                }
                if draft.saleReceiptMode != .notYet {
                    pickerRow(
                        label: "Settlement account (Cash or Bank) *",
                        value: draft.accountLabel ?? "Select Cash or Bank account",
                        isPlaceholder: draft.accountLabel == nil
                    ) { activePicker = .account(cashBankOnly: true, bankOnly: false) }
                }
            }

            infoNoticeCard(
                "Physical separation: RecordSale posts AR accrual (JT_SALE_ACCRUAL) only. Stock is dispatched separately via Dispatch goods."
            )
        }
    }

    // MARK: - Purchase Form (RecordPurchase)

    private var purchaseFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            modeToggleBar

            sectionCard("Have the goods arrived? (Acquisition mode)") {
                BizChipRow(
                    options: BizPurchaseMode.allCases.map { ($0.apiCode, $0.label) },
                    selected: [draft.purchaseMode.apiCode],
                    onToggle: { code in
                        if let mode = BizPurchaseMode(rawValue: code) {
                            draft.purchaseMode = mode
                        }
                    },
                    accent: MomentraTokens.warning
                )
                Text(draft.purchaseMode.subtitle)
                    .font(.jakarta(11))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }

            pickerRow(
                label: "Supplier *",
                value: draft.partyLabel ?? "Choose supplier",
                isPlaceholder: draft.partyLabel == nil
            ) { activePicker = .party(roleFilter: "SUPPLIER") }

            gatedSourceLinkCard(
                title: "Open supplier orders (optional)",
                detail: "Source order selection is unavailable — /v1/biz does not expose an open supplier orders list projection yet. Add products manually below."
            )

            if draft.purchaseMode == .matchGrni {
                sectionCard("GRNI match references (explicit source-line link)") {
                    Text("GRNI recognition list API is not yet exposed; enter the server UUIDs to match an existing GRNI receipt.")
                        .font(.jakarta(11))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                    BizSetupField(label: "Recognition UUID *", value: $draft.recognitionId, placeholder: "GRNI recognition UUID")
                    BizSetupField(label: "Invoice document UUID *", value: $draft.invoiceDocumentId, placeholder: "Supplier invoice document UUID")
                    BizSetupField(label: "Invoice line UUID *", value: $draft.invoiceLineId, placeholder: "Supplier invoice line UUID")
                }
            }

            if draft.salePurchaseMode == .itemized {
                itemizedBasketSection(title: "Build your basket", allowDiscount: true)
            } else {
                BizSetupField(
                    label: "Purchase value (\(draft.currencyCode)) *",
                    value: decimalBinding(\.quickAmount),
                    placeholder: "0.00"
                )
                if draft.purchaseMode != .matchGrni {
                    pickerRow(
                        label: "Product *",
                        value: draft.singleProductLabel ?? "Choose product",
                        isPlaceholder: draft.singleProductLabel == nil
                    ) { activePicker = .singleProduct }
                    HStack(alignment: .bottom, spacing: 10) {
                        BizSetupField(
                            label: "Quantity *",
                            value: decimalBinding(\.physicalQuantity),
                            placeholder: "1"
                        )
                        pickerRow(
                            label: "Unit (UOM) *",
                            value: draft.singleUomLabel ?? "Select unit",
                            isPlaceholder: draft.singleUomLabel == nil
                        ) { activePicker = .singleUom }
                    }
                } else {
                    BizSetupField(
                        label: "Matched quantity *",
                        value: decimalBinding(\.physicalQuantity),
                        placeholder: "1"
                    )
                }
            }

            if draft.purchaseMode == .directAcquire {
                pickerRow(
                    label: "Receiving warehouse / location *",
                    value: draft.locationLabel ?? "Choose receiving location",
                    isPlaceholder: draft.locationLabel == nil
                ) { activePicker = .location(forDestination: false) }
            }

            gstSection(purchaseFailClosedNotice: true)

            infoNoticeCard(
                "RecordPurchase posts a supplier payable (AP). To record cash/bank payment against this purchase, use Pay someone."
            )
        }
    }

    // MARK: - CollectMoney / PaySomeone (NO GST)

    private func settlementFormSection(for action: BizQuickAddAction) -> some View {
        let isCollection = action == .collectMoney
        return VStack(alignment: .leading, spacing: 14) {
            pickerRow(
                label: isCollection ? "Filter by customer (optional)" : "Filter by supplier (optional)",
                value: draft.partyLabel ?? (isCollection ? "All customers" : "All suppliers"),
                isPlaceholder: draft.partyLabel == nil
            ) { activePicker = .party(roleFilter: isCollection ? "CUSTOMER" : "SUPPLIER") }

            sectionCard(isCollection ? "Receivable obligations *" : "Payable obligations *") {
                Text("Explicit obligation allocation is required (no automatic oldest-first allocation).")
                    .font(.jakarta(11))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                if draft.obligations.isEmpty {
                    Text(isCollection ? "No receivable selected yet." : "No payable selected yet.")
                        .font(.jakarta(12))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                } else {
                    ForEach(Array(draft.obligations.enumerated()), id: \.element.id) { idx, alloc in
                        VStack(alignment: .leading, spacing: 6) {
                            HStack {
                                Text(alloc.label)
                                    .font(.jakarta(13, weight: .semibold))
                                    .foregroundStyle(UnifiedObsidian.textPrimary)
                                Spacer()
                                Button("Remove") {
                                    draft.obligations.remove(at: idx)
                                }
                                .font(.jakarta(12))
                                .foregroundStyle(MomentraTokens.error)
                            }
                            Text("ID \(String(alloc.obligationId.prefix(12)))…")
                                .font(.jakarta(11))
                                .foregroundStyle(UnifiedObsidian.textSecondary)
                            if draft.obligations.count > 1 {
                                BizSetupField(
                                    label: "Allocated amount (\(draft.currencyCode))",
                                    value: Binding(
                                        get: { idx < draft.obligations.count ? draft.obligations[idx].allocatedAmount : "" },
                                        set: { val in
                                            if idx < draft.obligations.count {
                                                draft.obligations[idx].allocatedAmount = sanitizeDecimal(val)
                                            }
                                        }
                                    ),
                                    placeholder: alloc.outstandingAmount
                                )
                            }
                        }
                        .padding(10)
                        .background(UnifiedObsidian.control)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                }
                MomentraSecondaryButton(title: isCollection ? "+ Select open receivable" : "+ Select open payable") {
                    activePicker = .obligation(kind: isCollection ? "RECEIVABLE" : "PAYABLE")
                }
            }

            BizSetupField(
                label: "Settlement amount (\(draft.currencyCode)) *",
                value: decimalBinding(\.quickAmount),
                placeholder: "0.00"
            )

            sectionCard("Payment method") {
                BizChipRow(
                    options: [("CASH", "Cash"), ("BANK", "Bank")],
                    selected: [draft.paymentMethod],
                    onToggle: { draft.paymentMethod = $0 }
                )
                if draft.paymentMethod == "BANK" {
                    pickerRow(
                        label: "Bank account *",
                        value: draft.accountLabel ?? "Select Bank account",
                        isPlaceholder: draft.accountLabel == nil
                    ) { activePicker = .account(cashBankOnly: true, bankOnly: true) }
                }
            }

            toggleRow(
                title: "Record excess as advance",
                subtitle: "Explicitly confirm converting overpayment into a party advance (DEC-FIN-OVERPAY-01).",
                checked: draft.confirmExcessToAdvance
            ) { draft.confirmExcessToAdvance.toggle() }
        }
    }

    // MARK: - RecordExpense (NO GST)

    private var expenseFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            BizSetupField(
                label: "Expense amount (\(draft.currencyCode)) *",
                value: decimalBinding(\.quickAmount),
                placeholder: "0.00"
            )

            sectionCard("What was it for?") {
                BizChipRow(
                    options: [
                        ("TRANSPORT", "Transport"),
                        ("RENT", "Rent"),
                        ("UTILITIES", "Utilities"),
                        ("SUPPLIES", "Supplies"),
                        ("FOOD", "Food"),
                        ("SALARY", "Salary"),
                        ("OTHER", "Other"),
                    ],
                    selected: [draft.expenseCategoryCode],
                    onToggle: { draft.expenseCategoryCode = $0 }
                )
                BizSetupField(
                    label: "Description",
                    value: $draft.expenseDescription,
                    placeholder: "e.g. Freight delivery to warehouse"
                )
            }

            sectionCard("How was it paid?") {
                BizChipRow(
                    options: BizExpensePaymentMode.allCases.map { ($0.rawValue, $0.label) },
                    selected: [draft.expensePaymentMode.rawValue],
                    onToggle: { code in
                        if let mode = BizExpensePaymentMode(rawValue: code) {
                            draft.expensePaymentMode = mode
                        }
                    }
                )
                if draft.expensePaymentMode == .paidNow {
                    pickerRow(
                        label: "Cash / Bank account *",
                        value: draft.accountLabel ?? "Select Cash or Bank account",
                        isPlaceholder: draft.accountLabel == nil
                    ) { activePicker = .account(cashBankOnly: true, bankOnly: false) }
                    pickerRow(
                        label: "Payee / vendor (optional)",
                        value: draft.partyLabel ?? "Choose payee (optional)",
                        isPlaceholder: draft.partyLabel == nil
                    ) { activePicker = .party(roleFilter: nil) }
                } else {
                    pickerRow(
                        label: "Payee / supplier (opens AP payable) *",
                        value: draft.partyLabel ?? "Choose supplier or payee",
                        isPlaceholder: draft.partyLabel == nil
                    ) { activePicker = .party(roleFilter: nil) }
                }
            }
        }
    }

    // MARK: - Customer / Supplier Orders (Itemized + Conditional GST)

    private func orderFormSection(for action: BizQuickAddAction) -> some View {
        let isCustomer = action == .customerOrder
        return VStack(alignment: .leading, spacing: 14) {
            pickerRow(
                label: isCustomer ? "Customer *" : "Supplier *",
                value: draft.partyLabel ?? (isCustomer ? "Choose customer" : "Choose supplier"),
                isPlaceholder: draft.partyLabel == nil
            ) { activePicker = .party(roleFilter: isCustomer ? "CUSTOMER" : "SUPPLIER") }

            itemizedBasketSection(title: "Order lines", allowDiscount: false)

            gstSection(purchaseFailClosedNotice: false)

            infoNoticeCard(
                "Commitment only — orders do not post AR, AP, cash, GST, or inventory until fulfilled/invoiced."
            )
        }
    }

    // MARK: - Physical Movements (NO GST)

    private var receiveGoodsFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            infoNoticeCard(
                "Open supplier order-line lookup is not yet exposed on /v1/biz. Enter the orderLineId UUID (or tap a line created in this session)."
            )
            if !recentOrderLineIds.isEmpty {
                BizChipRow(
                    options: recentOrderLineIds.map { ($0, "Line \(String($0.prefix(8)))…") },
                    selected: [draft.orderLineId],
                    onToggle: { draft.orderLineId = $0 }
                )
            }
            BizSetupField(label: "Supplier order line UUID *", value: $draft.orderLineId, placeholder: "Order line UUID")
            pickerRow(
                label: "Receiving location *",
                value: draft.locationLabel ?? "Choose warehouse or location",
                isPlaceholder: draft.locationLabel == nil
            ) { activePicker = .location(forDestination: false) }
            BizSetupField(label: "Received quantity *", value: decimalBinding(\.physicalQuantity), placeholder: "0")
            sectionCard("Cost status on receipt") {
                BizChipRow(
                    options: [("UNKNOWN", "Unknown cost"), ("KNOWN", "Known cost (GRNI / IBR)")],
                    selected: [draft.receiveCostStatus],
                    onToggle: { draft.receiveCostStatus = $0 }
                )
                if draft.receiveCostStatus == "KNOWN" {
                    BizSetupField(
                        label: "Known receipt amount (\(draft.currencyCode)) *",
                        value: decimalBinding(\.receiveCostAmount),
                        placeholder: "0.00"
                    )
                }
            }
        }
    }

    private var dispatchGoodsFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            infoNoticeCard(
                "Open customer order-line lookup is not yet exposed on /v1/biz. Enter the orderLineId UUID (or tap a line created in this session)."
            )
            if !recentOrderLineIds.isEmpty {
                BizChipRow(
                    options: recentOrderLineIds.map { ($0, "Line \(String($0.prefix(8)))…") },
                    selected: [draft.orderLineId],
                    onToggle: { draft.orderLineId = $0 }
                )
            }
            BizSetupField(label: "Customer order line UUID *", value: $draft.orderLineId, placeholder: "Order line UUID")
            pickerRow(
                label: "Dispatch location *",
                value: draft.locationLabel ?? "Choose warehouse or location",
                isPlaceholder: draft.locationLabel == nil
            ) { activePicker = .location(forDestination: false) }
            BizSetupField(label: "Dispatch quantity *", value: decimalBinding(\.physicalQuantity), placeholder: "0")
            toggleRow(
                title: "Acknowledge unknown cost layers",
                subtitle: "Required only if FIFO encounters uncosted stock layers.",
                checked: draft.unknownCostAcknowledged
            ) { draft.unknownCostAcknowledged.toggle() }
        }
    }

    private var adjustStockFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            pickerRow(
                label: "Product *",
                value: draft.singleProductLabel ?? "Choose product",
                isPlaceholder: draft.singleProductLabel == nil
            ) { activePicker = .singleProduct }
            pickerRow(
                label: "Location *",
                value: draft.locationLabel ?? "Choose warehouse or location",
                isPlaceholder: draft.locationLabel == nil
            ) { activePicker = .location(forDestination: false) }
            sectionCard("Movement direction") {
                BizChipRow(
                    options: [("ADD", "Add (+)"), ("REDUCE", "Reduce (−)")],
                    selected: [draft.stockAdjustDirection],
                    onToggle: { draft.stockAdjustDirection = $0 }
                )
                HStack(alignment: .bottom, spacing: 10) {
                    BizSetupField(label: "Quantity *", value: decimalBinding(\.physicalQuantity), placeholder: "0")
                    pickerRow(
                        label: "Unit (UOM) *",
                        value: draft.singleUomLabel ?? "Select unit",
                        isPlaceholder: draft.singleUomLabel == nil
                    ) { activePicker = .singleUom }
                }
            }
            sectionCard("Reason & condition") {
                BizChipRow(
                    options: [
                        ("STOCK_COUNT", "Stock count"),
                        ("DAMAGE", "Damage"),
                        ("SHRINKAGE", "Shrinkage"),
                        ("FOUND", "Found"),
                        ("OTHER", "Other"),
                    ],
                    selected: [draft.stockReasonCode],
                    onToggle: { draft.stockReasonCode = $0 }
                )
                BizChipRow(
                    options: [("USABLE", "Usable"), ("DAMAGED", "Damaged"), ("REJECTED", "Rejected")],
                    selected: [draft.stockConditionCode],
                    onToggle: { draft.stockConditionCode = $0 }
                )
            }
            toggleRow(
                title: "Acknowledge unknown cost",
                subtitle: "Confirm if reducing uncosted stock layers.",
                checked: draft.unknownCostAcknowledged
            ) { draft.unknownCostAcknowledged.toggle() }

            if draft.stockAdjustDirection == "REDUCE" {
                toggleRow(
                    title: "Post financial write-off (JT_INV_LOSS)",
                    subtitle: "Explicitly recognize inventory loss journal entry.",
                    checked: draft.postFinancialWriteOff
                ) {
                    draft.postFinancialWriteOff.toggle()
                    if draft.postFinancialWriteOff { draft.postFinancialGain = false }
                }
            } else {
                toggleRow(
                    title: "Post financial gain (JT_INV_GAIN)",
                    subtitle: "Requires explicit gain amount and evidence.",
                    checked: draft.postFinancialGain
                ) {
                    draft.postFinancialGain.toggle()
                    if draft.postFinancialGain { draft.postFinancialWriteOff = false }
                }
                if draft.postFinancialGain {
                    BizSetupField(
                        label: "Gain amount (\(draft.currencyCode)) *",
                        value: decimalBinding(\.gainAmount),
                        placeholder: "0.00"
                    )
                    BizSetupField(
                        label: "Gain evidence *",
                        value: $draft.gainEvidence,
                        placeholder: "Cycle count reference / valuation memo"
                    )
                }
            }
        }
    }

    private var transferStockFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            pickerRow(
                label: "Product *",
                value: draft.singleProductLabel ?? "Choose product",
                isPlaceholder: draft.singleProductLabel == nil
            ) { activePicker = .singleProduct }
            HStack(alignment: .bottom, spacing: 10) {
                BizSetupField(label: "Quantity *", value: decimalBinding(\.physicalQuantity), placeholder: "0")
                pickerRow(
                    label: "Unit (UOM) *",
                    value: draft.singleUomLabel ?? "Select unit",
                    isPlaceholder: draft.singleUomLabel == nil
                ) { activePicker = .singleUom }
            }
            pickerRow(
                label: "From location *",
                value: draft.locationLabel ?? "Choose source location",
                isPlaceholder: draft.locationLabel == nil
            ) { activePicker = .location(forDestination: false) }
            pickerRow(
                label: "To location *",
                value: draft.destinationLocationLabel ?? "Choose destination location",
                isPlaceholder: draft.destinationLocationLabel == nil
            ) { activePicker = .location(forDestination: true) }
            pickerRow(
                label: "Destination Moment",
                value: draft.destinationMomentLabel ?? "Current Moment",
                isPlaceholder: false
            ) { activePicker = .destinationMoment }
            infoNoticeCard(
                "Creates a transfer request (RequestStockTransfer). Approval, dispatch, and receipt are follow-on commands."
            )
        }
    }

    private var returnGoodsFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            infoNoticeCard(
                "Stock movement history list is not yet exposed on /v1/biz. Enter the sourceMovementId UUID (or tap a movement created in this session)."
            )
            if !recentMovementIds.isEmpty {
                BizChipRow(
                    options: recentMovementIds.map { ($0, "Move \(String($0.prefix(8)))…") },
                    selected: [draft.sourceMovementId],
                    onToggle: { draft.sourceMovementId = $0 }
                )
            }
            BizSetupField(label: "Source movement UUID *", value: $draft.sourceMovementId, placeholder: "Original movement UUID")
            BizSetupField(label: "Return quantity *", value: decimalBinding(\.physicalQuantity), placeholder: "0")
            pickerRow(
                label: "Return location (optional)",
                value: draft.locationLabel ?? "Use source movement location",
                isPlaceholder: draft.locationLabel == nil
            ) { activePicker = .location(forDestination: false) }
            sectionCard("Condition") {
                BizChipRow(
                    options: [("USABLE", "Usable"), ("DAMAGED", "Damaged"), ("REJECTED", "Rejected")],
                    selected: [draft.stockConditionCode],
                    onToggle: { draft.stockConditionCode = $0 }
                )
            }
            toggleRow(
                title: "Acknowledge unknown cost",
                subtitle: "Confirm if returning uncosted stock layers.",
                checked: draft.unknownCostAcknowledged
            ) { draft.unknownCostAcknowledged.toggle() }
        }
    }

    private func manufacturingProductionFormSection(for action: BizQuickAddAction) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(
                action == .recordMaterialConsumption
                    ? "Actual material consumption — no finished stock invented."
                    : "Accepted production output — quantity only until costing posts."
            )
            .font(.jakarta(12))
            .foregroundStyle(UnifiedObsidian.textSecondary)

            pickerRow(
                label: "Location *",
                value: draft.locationLabel ?? "Choose location",
                isPlaceholder: draft.locationLabel == nil
            ) { activePicker = .location(forDestination: false) }

            pickerRow(
                label: action == .recordMaterialConsumption ? "Material *" : "Product *",
                value: draft.singleProductLabel ?? "Choose item",
                isPlaceholder: draft.singleProductLabel == nil
            ) { activePicker = .singleProduct }

            pickerRow(
                label: "Unit (UOM) *",
                value: draft.singleUomLabel ?? "Select unit",
                isPlaceholder: draft.singleUomLabel == nil
            ) { activePicker = .singleUom }

            BizSetupField(label: "Quantity *", value: decimalBinding(\.physicalQuantity), placeholder: "0")

            if action == .recordMaterialConsumption {
                toggleRow(
                    title: "Acknowledge unknown cost",
                    subtitle: "Required when FIFO layers are unknown-cost.",
                    checked: draft.unknownCostAcknowledged
                ) { draft.unknownCostAcknowledged.toggle() }
            }

            BizSetupField(
                label: "Production batch id (optional UUID)",
                value: $draft.productionBatchId,
                placeholder: "Leave blank to create a new batch"
            )
            BizSetupField(label: "Notes", value: $draft.notes, placeholder: "Optional")
        }
    }

    private func manufacturingCustodyFormSection(for action: BizQuickAddAction) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(
                action == .dispatchCustody
                    ? "Outward custody — not a sale. Ownership preserved per mode."
                    : "Inward custody — customer-owned stock stays customer-owned."
            )
            .font(.jakarta(12))
            .foregroundStyle(UnifiedObsidian.textSecondary)

            pickerRow(
                label: "Party *",
                value: draft.partyLabel ?? "Processor or customer",
                isPlaceholder: draft.partyLabel == nil
            ) { activePicker = .party(roleFilter: nil) }

            pickerRow(
                label: "Location *",
                value: draft.locationLabel ?? "Choose location",
                isPlaceholder: draft.locationLabel == nil
            ) { activePicker = .location(forDestination: false) }

            pickerRow(
                label: "Product / material *",
                value: draft.singleProductLabel ?? "Choose item",
                isPlaceholder: draft.singleProductLabel == nil
            ) { activePicker = .singleProduct }

            pickerRow(
                label: "Unit (UOM) *",
                value: draft.singleUomLabel ?? "Select unit",
                isPlaceholder: draft.singleUomLabel == nil
            ) { activePicker = .singleUom }

            BizSetupField(label: "Quantity *", value: decimalBinding(\.physicalQuantity), placeholder: "0")

            sectionCard("Ownership mode") {
                BizChipRow(
                    options: [
                        ("COMPANY_TO_PROCESSOR", "To processor"),
                        ("CUSTOMER_OWNED", "Customer-owned"),
                    ],
                    selected: [draft.custodyOwnershipMode],
                    onToggle: { draft.custodyOwnershipMode = $0 }
                )
            }

            toggleRow(
                title: "Acknowledge unknown cost",
                subtitle: "Required when company stock lacks cost layers.",
                checked: draft.unknownCostAcknowledged
            ) { draft.unknownCostAcknowledged.toggle() }
        }
    }

    private var manufacturingCostFormSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Allocate a posted expense journal into WIP. Does not invent overhead.")
                .font(.jakarta(12))
                .foregroundStyle(UnifiedObsidian.textSecondary)
            BizSetupField(
                label: "Source expense journal entry UUID *",
                value: Binding(
                    get: { draft.productionBatchId.isEmpty ? draft.recognitionId : draft.productionBatchId },
                    set: { draft.productionBatchId = $0; draft.recognitionId = $0 }
                ),
                placeholder: "UUID of posted expense journal"
            )
            BizSetupField(
                label: "Amount (\(draft.currencyCode)) *",
                value: decimalBinding(\.quickAmount),
                placeholder: "0.00"
            )
        }
    }

    // MARK: - Shared Itemized Basket, GST, Date & More Details

    private var modeToggleBar: some View {
        HStack(spacing: 8) {
            ForEach(BizSalePurchaseMode.allCases) { mode in
                let on = draft.salePurchaseMode == mode
                Button { draft.salePurchaseMode = mode } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(mode.label)
                            .font(.jakarta(13, weight: .semibold))
                            .foregroundStyle(on ? MomentraTokens.business : UnifiedObsidian.textPrimary)
                        Text(mode.subtitle)
                            .font(.jakarta(11))
                            .foregroundStyle(UnifiedObsidian.textSecondary)
                    }
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(on ? MomentraTokens.business.opacity(0.16) : UnifiedObsidian.raised)
                    .overlay(
                        RoundedRectangle(cornerRadius: 14)
                            .stroke(on ? MomentraTokens.business : UnifiedObsidian.border, lineWidth: 1)
                    )
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func itemizedBasketSection(title: String, allowDiscount: Bool) -> some View {
        sectionCard(title) {
            if draft.lines.isEmpty {
                Text("Add one or more products with quantity, unit, and unit price.")
                    .font(.jakarta(12))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            } else {
                ForEach(Array(draft.lines.enumerated()), id: \.element.id) { idx, line in
                    let linePreview = TradingQuickAddEngine.computeDraftLineTotal(line)
                    let showDiscount = allowDiscount && (expandedDiscountLineIds.contains(line.id) || !line.discountAmount.isEmpty)
                    VStack(alignment: .leading, spacing: 8) {
                        HStack(alignment: .center) {
                            Button { activePicker = .lineProduct(lineIndex: idx) } label: {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(line.productLabel.isEmpty ? "Tap to choose product" : line.productLabel)
                                        .font(.jakarta(14, weight: .semibold))
                                        .foregroundStyle(UnifiedObsidian.textPrimary)
                                    let sub = [
                                        line.skuCode.isEmpty ? nil : line.skuCode,
                                        line.uomLabel.isEmpty ? nil : "Unit: \(line.uomLabel)",
                                    ].compactMap { $0 }.joined(separator: " · ")
                                    if !sub.isEmpty {
                                        Text(sub)
                                            .font(.jakarta(11))
                                            .foregroundStyle(UnifiedObsidian.textSecondary)
                                    }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                            }
                            .buttonStyle(.plain)

                            Button("Edit") { activePicker = .lineProduct(lineIndex: idx) }
                                .font(.jakarta(12, weight: .medium))
                                .foregroundStyle(MomentraTokens.business)
                            Button("Remove") {
                                if idx < draft.lines.count {
                                    draft.lines.remove(at: idx)
                                }
                            }
                            .font(.jakarta(12, weight: .medium))
                            .foregroundStyle(MomentraTokens.error)
                        }

                        // Quantity stepper + Unit picker
                        HStack(alignment: .bottom, spacing: 8) {
                            HStack(alignment: .bottom, spacing: 6) {
                                stepperButton("−") {
                                    if idx < draft.lines.count {
                                        draft.lines[idx].quantity = TradingQuickAddEngine.stepQuantity(draft.lines[idx].quantity, delta: -1)
                                    }
                                }
                                BizSetupField(
                                    label: "Qty *",
                                    value: Binding(
                                        get: { idx < draft.lines.count ? draft.lines[idx].quantity : "" },
                                        set: { val in
                                            if idx < draft.lines.count {
                                                draft.lines[idx].quantity = sanitizeDecimal(val)
                                            }
                                        }
                                    ),
                                    placeholder: "1"
                                )
                                stepperButton("+") {
                                    if idx < draft.lines.count {
                                        draft.lines[idx].quantity = TradingQuickAddEngine.stepQuantity(draft.lines[idx].quantity, delta: 1)
                                    }
                                }
                            }
                            .frame(maxWidth: .infinity)

                            pickerRow(
                                label: "Unit",
                                value: line.uomLabel.isEmpty ? "Unit" : line.uomLabel,
                                isPlaceholder: line.uomLabel.isEmpty
                            ) { activePicker = .lineUom(lineIndex: idx) }
                            .frame(width: 112)
                        }

                        // Unit price + optional discount
                        HStack(alignment: .bottom, spacing: 10) {
                            BizSetupField(
                                label: "Unit price (\(draft.currencyCode)) *",
                                value: Binding(
                                    get: { idx < draft.lines.count ? draft.lines[idx].unitPrice : "" },
                                    set: { val in
                                        if idx < draft.lines.count {
                                            draft.lines[idx].unitPrice = sanitizeDecimal(val)
                                        }
                                    }
                                ),
                                placeholder: "0.00"
                            )
                            if showDiscount {
                                BizSetupField(
                                    label: "Discount (\(draft.currencyCode))",
                                    value: Binding(
                                        get: { idx < draft.lines.count ? draft.lines[idx].discountAmount : "" },
                                        set: { val in
                                            if idx < draft.lines.count {
                                                draft.lines[idx].discountAmount = sanitizeDecimal(val)
                                            }
                                        }
                                    ),
                                    placeholder: "0.00"
                                )
                            }
                        }

                        HStack {
                            if allowDiscount && !showDiscount {
                                Button("+ Discount") {
                                    expandedDiscountLineIds.insert(line.id)
                                }
                                .font(.jakarta(12, weight: .medium))
                                .foregroundStyle(MomentraTokens.business)
                            }
                            Spacer()
                            Text(
                                linePreview.map { "Preview: \(draft.currencyCode) \(TradingQuickAddEngine.formatMoney($0))" }
                                    ?? "Enter qty & unit price"
                            )
                            .font(.jakarta(12, weight: .medium))
                            .foregroundStyle(UnifiedObsidian.textSecondary)
                        }
                    }
                    .padding(12)
                    .background(UnifiedObsidian.control)
                    .overlay(RoundedRectangle(cornerRadius: 14).stroke(UnifiedObsidian.border, lineWidth: 1))
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
            }

            MomentraSecondaryButton(title: draft.lines.isEmpty ? "+ Add product" : "+ Add another product") {
                activePicker = .lineProduct(lineIndex: nil)
            }
        }
    }

    private func gstSection(purchaseFailClosedNotice: Bool) -> some View {
        sectionCard("GST / tax treatment") {
            BizChipRow(
                options: BizTaxTreatment.allCases.map { ($0.apiCode, $0.label) },
                selected: [draft.taxTreatment.apiCode],
                onToggle: { code in
                    if let t = BizTaxTreatment(rawValue: code) {
                        draft.taxTreatment = t
                    }
                }
            )
            if draft.taxTreatment.requiresExplicitTaxAmount {
                if purchaseFailClosedNotice {
                    Text("Note: RecordPurchase tax-bearing paths stay fail-closed on the server while REL-STAT-01 is open. Select Not recorded or Not applicable to post now.")
                        .font(.jakarta(11))
                        .foregroundStyle(MomentraTokens.warning)
                } else {
                    BizSetupField(
                        label: "Explicit tax amount (\(draft.currencyCode)) *",
                        value: decimalBinding(\.taxAmount),
                        placeholder: "0.00"
                    )
                    Text("Enter the authoritative tax amount from your invoice — rates are never guessed client-side.")
                        .font(.jakarta(11))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
            } else {
                Text("No GST rate invented. Tax classification remains \(draft.taxTreatment.label).")
                    .font(.jakarta(11))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
            }
        }
    }

    private var effectiveDateSection: some View {
        sectionCard("When did it happen?") {
            BizChipRow(
                options: [("TODAY", "Today"), ("YESTERDAY", "Yesterday"), ("CUSTOM", "Choose date")],
                selected: [draft.effectiveDateChoice],
                onToggle: { draft.effectiveDateChoice = $0 }
            )
            if draft.effectiveDateChoice == "CUSTOM" {
                BizSetupField(
                    label: "Business date (YYYY-MM-DD)",
                    value: $draft.customDateIso,
                    placeholder: "2026-12-18"
                )
            }
        }
    }

    private func moreDetailsSection(for action: BizQuickAddAction) -> some View {
        sectionCard("More details") {
            if action == .recordExpense {
                BizSetupField(
                    label: "Subcategory code (optional)",
                    value: $draft.expenseSubcategoryCode,
                    placeholder: "e.g. FUEL, COURIER"
                )
            }
            if action == .receiveGoods {
                BizSetupField(
                    label: "Pending recognition UUID (optional — IBR receipt)",
                    value: $draft.pendingRecognitionId,
                    placeholder: "UUID from Pending receipt purchase"
                )
            }
            if action == .issueStock {
                BizSetupField(
                    label: "Reservation UUID (optional)",
                    value: $draft.reservationId,
                    placeholder: "Reservation UUID"
                )
            }
            switch action {
            case .recordSale, .recordPurchase, .collectMoney, .paySomeone, .recordExpense, .customerOrder, .supplierOrder:
                BizSetupField(
                    label: (action == .collectMoney || action == .paySomeone) ? "Reference / memo" : "Notes & reference",
                    value: $draft.notes,
                    placeholder: "Invoice ref, delivery instructions, or memo",
                    singleLine: false
                )
            default:
                EmptyView()
            }
        }
    }

    // MARK: - Gated Hub Utilities & Live Approval Queue

    private func gatedUtilityPanel(_ utility: BizTradingHubUtilityAction) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(companyName ?? "Company")
                    .font(.jakarta(12))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                TradingStatusPill("GATED · UNAVAILABLE", accent: MomentraTokens.warning)
                Text(utility.title)
                    .font(.jakarta(22, weight: .bold))
                    .foregroundStyle(UnifiedObsidian.textPrimary)
                Text(utility.subtitle)
                    .font(.jakarta(13))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                sectionCard("Why Save is disabled") {
                    Text(utility.gatedReason ?? "This action does not have a live backend command yet.")
                        .font(.jakarta(13))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                    Text("Momentra never simulates success or writes fake local state when a /v1/biz command is missing.")
                        .font(.jakarta(12))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
                MomentraPrimaryButton(title: "Save unavailable", enabled: false) {}
                MomentraSecondaryButton(title: "Back to Quick Add hub") {
                    selectedUtility = nil
                }
            }
            .padding(20)
        }
    }

    private var approvalQueuePanel: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(companyName ?? "Company")
                    .font(.jakarta(12))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                HStack {
                    Text("Pending approvals")
                        .font(.jakarta(20, weight: .bold))
                        .foregroundStyle(UnifiedObsidian.textPrimary)
                    Spacer()
                    Button {
                        Task { await loadApprovalQueue() }
                    } label: {
                        Text("Refresh")
                            .font(.jakarta(12, weight: .semibold))
                            .foregroundStyle(MomentraTokens.business)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(MomentraTokens.business.opacity(0.14))
                            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }

                infoNoticeCard(
                    "Connected to GET /v1/biz/companies/:id/approval-queue. Reimbursements remain gated (no reimbursement command yet)."
                )

                if let approvalBanner {
                    Text(approvalBanner)
                        .font(.jakarta(13))
                        .foregroundStyle(approvalBanner.localizedCaseInsensitiveContains("confirmed") ? MomentraTokens.business : MomentraTokens.error)
                }

                if approvalsLoading {
                    HStack {
                        Spacer()
                        ProgressView().tint(MomentraTokens.business)
                        Spacer()
                    }
                    .padding(.vertical, 24)
                } else if approvalsRestricted {
                    sectionCard("Role-gated") {
                        Text("Your current company role does not include approver permission (PERM-APPR-ACT).")
                            .font(.jakarta(13))
                            .foregroundStyle(UnifiedObsidian.textSecondary)
                    }
                } else if let approvalsError {
                    sectionCard("Unable to load queue") {
                        Text(approvalsError)
                            .font(.jakarta(13))
                            .foregroundStyle(MomentraTokens.error)
                        MomentraSecondaryButton(title: "Retry") {
                            Task { await loadApprovalQueue() }
                        }
                    }
                } else if approvalQueue.isEmpty {
                    sectionCard("All clear") {
                        Text("No pending approval requests for this Moment.")
                            .font(.jakarta(13))
                            .foregroundStyle(UnifiedObsidian.textSecondary)
                    }
                } else {
                    BizSetupField(
                        label: "Decision note (optional)",
                        value: $approvalDecisionNote,
                        placeholder: "Optional approval or rejection note"
                    )
                    ForEach(approvalQueue) { req in
                        let busy = approvalActionId == req.approvalRequestId
                        sectionCard(req.actionCode ?? "Approval request") {
                            TradingMetricRow("Status", req.status ?? "PENDING")
                            TradingMetricRow("Request ID", "\(String(req.approvalRequestId.prefix(12)))…")
                            if let ver = req.version {
                                TradingMetricRow("Version", "v\(ver)")
                            }
                            if let created = req.createdAt {
                                TradingMetricRow("Submitted", String(created.prefix(16)))
                            }
                            HStack(spacing: 8) {
                                MomentraPrimaryButton(
                                    title: busy ? "Working…" : "Approve",
                                    enabled: approvalActionId == nil && req.version != nil
                                ) {
                                    Task { await decideApproval(req, approve: true) }
                                }
                                MomentraSecondaryButton(
                                    title: "Reject",
                                    enabled: approvalActionId == nil && req.version != nil
                                ) {
                                    Task { await decideApproval(req, approve: false) }
                                }
                            }
                        }
                    }
                }
            }
            .padding(20)
        }
    }

    private func loadApprovalQueue() async {
        approvalsLoading = true
        approvalsError = nil
        approvalsRestricted = false
        do {
            approvalQueue = try await BusinessAPI.listApprovalQueue(
                companyId: companyId,
                momentId: momentId,
                status: "PENDING"
            )
        } catch BusinessAPIError.unauthorized {
            approvalsRestricted = true
        } catch {
            approvalsError = error.localizedDescription
        }
        approvalsLoading = false
    }

    private func decideApproval(_ req: BizApprovalRequest, approve: Bool) async {
        guard let ver = req.version else {
            approvalBanner = "Cannot decide: server did not return request version."
            return
        }
        approvalActionId = req.approvalRequestId
        approvalBanner = nil
        var payload: [String: Any] = [
            "approvalRequestId": req.approvalRequestId,
            "expectedVersion": ver,
        ]
        let note = approvalDecisionNote.trimmingCharacters(in: .whitespacesAndNewlines)
        if !note.isEmpty { payload["decisionNote"] = note }

        do {
            _ = try await BusinessAPI.postCommand(
                commandType: approve ? "ApproveRequest" : "RejectRequest",
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: approvalIdem,
                clientCommandId: approvalIdem
            )
            approvalDecisionNote = ""
            approvalIdem = UUID().uuidString
            approvalBanner = approve ? "Request approved (server confirmed)." : "Request rejected (server confirmed)."
            await loadApprovalQueue()
        } catch {
            // Retain approvalIdem for safe retry
            approvalBanner = error.localizedDescription
        }
        approvalActionId = nil
    }

    // MARK: - Searchable Picker Overlay (with Product Category Browse)

    private func pickerOverlay(for picker: BizActivePicker) -> some View {
        let isProductPicker: Bool = {
            switch picker {
            case .lineProduct, .singleProduct: return true
            default: return false
            }
        }()
        let catChips: [BizPickerCategoryChip] = {
            guard isProductPicker, !categories.isEmpty else { return [] }
            return [BizPickerCategoryChip(categoryId: nil, label: "All")] +
                categories.map { BizPickerCategoryChip(categoryId: $0.id, label: $0.name) }
        }()
        let allowInlineAdd: Bool = {
            switch picker {
            case .obligation, .destinationMoment: return false
            default: return true
            }
        }()

        return BusinessSearchablePickerSheet(
            title: pickerTitle(for: picker),
            companyId: companyId,
            search: { q in await searchPicker(picker, query: q) },
            onSelect: { item in applyPickerSelection(picker, item: item) },
            onInlineAdd: allowInlineAdd ? onOpenMasterData : nil,
            onBack: {
                activePicker = nil
                selectedProductCategoryId = nil
            },
            onClose: {
                activePicker = nil
                selectedProductCategoryId = nil
            },
            categories: catChips,
            selectedCategoryId: isProductPicker ? selectedProductCategoryId : nil,
            onSelectCategory: isProductPicker ? { id in selectedProductCategoryId = id } : nil
        )
    }

    private func pickerTitle(for picker: BizActivePicker) -> String {
        switch picker {
        case .party(let role):
            if role == "CUSTOMER" { return "Choose customer or buyer" }
            if role == "SUPPLIER" { return "Choose supplier" }
            return "Choose party"
        case .lineProduct, .singleProduct:
            return "Choose product"
        case .lineUom, .singleUom:
            return "Choose unit (UOM)"
        case .account(_, let bankOnly):
            return bankOnly ? "Choose bank account" : "Choose cash / bank account"
        case .location(let forDest):
            return forDest ? "Choose destination location" : "Choose location"
        case .destinationMoment:
            return "Choose destination Moment"
        case .obligation(let kind):
            return kind == "RECEIVABLE" ? "Choose open receivable" : "Choose open payable"
        }
    }

    private func searchPicker(_ picker: BizActivePicker, query q: String) async -> [BizPickerItem] {
        do {
            switch picker {
            case .party(let role):
                let items = try await BusinessAPI.searchParties(
                    companyId: companyId,
                    momentId: momentId,
                    q: q.isEmpty ? nil : q,
                    role: role
                )
                return items.compactMap { dict in
                    guard let id = dict["partyId"] as? String else { return nil }
                    let kind = dict["partyKind"] as? String
                    let roles = (dict["roles"] as? [String])?.joined(separator: ", ")
                    let sub = [kind, roles].compactMap { $0?.isEmpty == false ? $0 : nil }.joined(separator: " · ")
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? "Party",
                        subtitle: sub,
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }

            case .lineProduct, .singleProduct:
                let items = try await BusinessAPI.searchProducts(
                    companyId: companyId,
                    momentId: momentId,
                    q: q.isEmpty ? nil : q,
                    categoryId: selectedProductCategoryId
                )
                return items.compactMap { dict in
                    guard let id = dict["productId"] as? String else { return nil }
                    let baseUomId = dict["baseUomId"] as? String ?? ""
                    let sku = dict["skuCode"] as? String ?? ""
                    let attrs = dict["attributes"] as? [String: Any]
                    let defaultPrice: String = {
                        if let s = attrs?["defaultPrice"] as? String { return s }
                        if let n = attrs?["defaultPrice"] as? NSNumber { return n.stringValue }
                        return ""
                    }()
                    let uomText = uomLabel(for: baseUomId)
                    let sub = [
                        sku.isEmpty ? nil : sku,
                        uomText.isEmpty ? nil : uomText,
                        defaultPrice.isEmpty ? nil : "Default ₹\(defaultPrice)",
                    ].compactMap { $0 }.joined(separator: " · ")
                    var meta: [String: String] = [:]
                    if !baseUomId.isEmpty { meta["baseUomId"] = baseUomId }
                    if !sku.isEmpty { meta["skuCode"] = sku }
                    if !defaultPrice.isEmpty { meta["defaultPrice"] = defaultPrice }
                    if !uomText.isEmpty { meta["uomLabel"] = uomText }
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? "Product",
                        subtitle: sub,
                        companyId: (dict["companyId"] as? String) ?? companyId,
                        meta: meta
                    )
                }

            case .lineUom, .singleUom:
                let items = try await BusinessAPI.listUoms(companyId: companyId)
                return items.compactMap { dict in
                    guard let id = dict["uomId"] as? String else { return nil }
                    let code = (dict["code"] as? String) ?? ""
                    let name = (dict["displayName"] as? String) ?? "Unit"
                    if !q.isEmpty && !code.localizedCaseInsensitiveContains(q) && !name.localizedCaseInsensitiveContains(q) {
                        return nil
                    }
                    return BizPickerItem(
                        id: id,
                        title: code.isEmpty ? name : code,
                        subtitle: name,
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }

            case .account(let cashBankOnly, let bankOnly):
                let items = try await BusinessAPI.listAccounts(companyId: companyId)
                return items.compactMap { dict in
                    guard let id = dict["companyAccountId"] as? String else { return nil }
                    let code = ((dict["accountCode"] as? String) ?? "").uppercased()
                    if bankOnly && code != "BANK" { return nil }
                    if cashBankOnly && code != "CASH" && code != "BANK" { return nil }
                    let name = (dict["displayName"] as? String) ?? (code.isEmpty ? "Account" : code)
                    if !q.isEmpty && !name.localizedCaseInsensitiveContains(q) && !code.localizedCaseInsensitiveContains(q) {
                        return nil
                    }
                    let sub = [code, dict["accountClass"] as? String].compactMap { $0?.isEmpty == false ? $0 : nil }.joined(separator: " · ")
                    return BizPickerItem(
                        id: id,
                        title: name,
                        subtitle: sub,
                        companyId: companyId,
                        meta: ["accountCode": code.isEmpty ? "CASH" : code]
                    )
                }

            case .location:
                let items = try await BusinessAPI.searchLocations(
                    companyId: companyId,
                    momentId: momentId,
                    q: q.isEmpty ? nil : q
                )
                return items.compactMap { dict in
                    guard let id = dict["locationId"] as? String else { return nil }
                    return BizPickerItem(
                        id: id,
                        title: (dict["displayName"] as? String) ?? "Location",
                        subtitle: (dict["locationKind"] as? String) ?? "",
                        companyId: (dict["companyId"] as? String) ?? companyId
                    )
                }

            case .destinationMoment:
                let items = try await BusinessAPI.listMoments(companyId: companyId)
                return items.compactMap { m in
                    guard m.lifecycleStatus?.caseInsensitiveCompare("ACTIVE") == .orderedSame else { return nil }
                    let name = m.displayName ?? "Moment"
                    if !q.isEmpty && !name.localizedCaseInsensitiveContains(q) { return nil }
                    return BizPickerItem(
                        id: m.momentId,
                        title: name,
                        subtitle: m.momentType ?? "",
                        companyId: m.companyId ?? companyId
                    )
                }

            case .obligation(let kind):
                let items = try await BusinessAPI.listObligations(
                    companyId: companyId,
                    momentId: momentId,
                    obligationKind: kind
                )
                return items.compactMap { obl in
                    let st = (obl.status ?? "").uppercased()
                    guard st == "OPEN" || st == "PARTIAL" || st == "PARTIALLY_SETTLED" else { return nil }
                    if let filterParty = draft.partyId, !filterParty.isEmpty, obl.partyId != filterParty {
                        return nil
                    }
                    let out = obl.outstandingAmount ?? obl.originalAmount ?? "0"
                    if !q.isEmpty && !obl.obligationId.localizedCaseInsensitiveContains(q) && !out.localizedCaseInsensitiveContains(q) {
                        return nil
                    }
                    let cur = obl.currencyCode ?? draft.currencyCode
                    let elig = (obl.settlementEligible == false) ? "Not eligible" : "Eligible"
                    let sub = [
                        obl.status,
                        obl.dueOn.map { "Due \($0)" },
                        elig,
                        "ID \(String(obl.obligationId.prefix(8)))…",
                    ].compactMap { $0 }.joined(separator: " · ")
                    return BizPickerItem(
                        id: obl.obligationId,
                        title: "\(cur) \(out) outstanding",
                        subtitle: sub,
                        companyId: obl.companyId ?? companyId,
                        meta: ["outstanding": out]
                    )
                }
            }
        } catch {
            return []
        }
    }

    private func applyPickerSelection(_ picker: BizActivePicker, item: BizPickerItem) {
        switch picker {
        case .party:
            draft.partyId = item.id
            draft.partyLabel = item.title
        case .lineProduct(let idx):
            let baseUomId = item.meta["baseUomId"] ?? ""
            let uLabel = (item.meta["uomLabel"] ?? "").isEmpty ? uomLabel(for: baseUomId) : (item.meta["uomLabel"] ?? "")
            let defaultPrice = item.meta["defaultPrice"] ?? ""
            let sku = item.meta["skuCode"] ?? ""
            if let idx, idx >= 0, idx < draft.lines.count {
                draft.lines[idx].productId = item.id
                draft.lines[idx].productLabel = item.title
                draft.lines[idx].skuCode = sku
                if !baseUomId.isEmpty { draft.lines[idx].uomId = baseUomId }
                if !uLabel.isEmpty { draft.lines[idx].uomLabel = uLabel }
                if draft.lines[idx].unitPrice.isEmpty && !defaultPrice.isEmpty {
                    draft.lines[idx].unitPrice = defaultPrice
                }
            } else {
                draft.lines.append(
                    BizQuickAddLineDraft(
                        productId: item.id,
                        productLabel: item.title,
                        skuCode: sku,
                        uomId: baseUomId,
                        uomLabel: uLabel,
                        quantity: "1",
                        unitPrice: defaultPrice
                    )
                )
            }
        case .lineUom(let idx):
            if idx >= 0, idx < draft.lines.count {
                draft.lines[idx].uomId = item.id
                draft.lines[idx].uomLabel = item.title
            }
        case .singleProduct:
            let baseUomId = item.meta["baseUomId"] ?? ""
            let uLabel = (item.meta["uomLabel"] ?? "").isEmpty ? uomLabel(for: baseUomId) : (item.meta["uomLabel"] ?? "")
            draft.singleProductId = item.id
            draft.singleProductLabel = item.title
            if !baseUomId.isEmpty { draft.singleUomId = baseUomId }
            if !uLabel.isEmpty { draft.singleUomLabel = uLabel }
        case .singleUom:
            draft.singleUomId = item.id
            draft.singleUomLabel = item.title
        case .account:
            draft.accountId = item.id
            draft.accountLabel = item.title
            if let code = item.meta["accountCode"] { draft.accountCode = code }
        case .location(let forDest):
            if forDest {
                draft.destinationLocationId = item.id
                draft.destinationLocationLabel = item.title
            } else {
                draft.locationId = item.id
                draft.locationLabel = item.title
            }
        case .destinationMoment:
            draft.destinationMomentId = item.id
            draft.destinationMomentLabel = item.title
        case .obligation:
            let out = item.meta["outstanding"] ?? ""
            if !draft.obligations.contains(where: { $0.obligationId == item.id }) {
                draft.obligations.append(
                    BizObligationAllocationDraft(
                        obligationId: item.id,
                        label: item.title,
                        outstandingAmount: out,
                        allocatedAmount: out
                    )
                )
                if draft.quickAmount.isEmpty && draft.obligations.count == 1 {
                    draft.quickAmount = out
                }
            }
        }
        activePicker = nil
        selectedProductCategoryId = nil
    }

    // MARK: - Command Submission (Retains Idempotency Key & Draft on Failure)

    private func submit(_ action: BizQuickAddAction) async {
        if let err = TradingQuickAddEngine.validateDraft(momentType: momentType, action: action, draft: draft) {
            banner = err
            return
        }
        saving = true
        banner = nil
        let payload = TradingQuickAddEngine.buildCommandPayload(
            action: action,
            momentId: momentId,
            draft: draft
        )
        do {
            let response = try await BusinessAPI.postCommand(
                commandType: action.commandType,
                companyId: companyId,
                momentId: momentId,
                payload: payload,
                idempotencyKey: idem,
                clientCommandId: idem
            )
            let confirmed = TradingQuickAddEngine.parseServerConfirmed(
                commandType: action.commandType,
                response: response,
                fallbackCurrency: draft.currencyCode
            )
            serverConfirmed = confirmed
            if !confirmed.createdOrderLineIds.isEmpty {
                let merged = confirmed.createdOrderLineIds + recentOrderLineIds
                recentOrderLineIds = Array(NSOrderedSet(array: merged).compactMap { $0 as? String }.prefix(10))
            }
            if let mid = confirmed.createdMovementId {
                let merged = [mid] + recentMovementIds
                recentMovementIds = Array(NSOrderedSet(array: merged).compactMap { $0 as? String }.prefix(10))
            }
            banner = "Saved — authoritative server confirmation."
        } catch {
            // Preserve full draft + exact same idempotency key for safe retry.
            banner = error.localizedDescription
        }
        saving = false
    }

    // MARK: - Small UI Primitives

    private func hubTile(
        title: String,
        subtitle: String,
        badge: String? = nil,
        badgeAccent: Color = MomentraTokens.business,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(title).font(.jakarta(15, weight: .semibold)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text(subtitle).font(.jakarta(12)).foregroundStyle(UnifiedObsidian.textSecondary)
                }
                Spacer(minLength: 8)
                if let badge {
                    TradingStatusPill(badge, accent: badgeAccent)
                }
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.raised)
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(UnifiedObsidian.border, lineWidth: 1))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private func sectionCard<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title)
                .font(.jakarta(14, weight: .semibold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
            content()
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(UnifiedObsidian.raised)
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(UnifiedObsidian.border, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func gatedSourceLinkCard(title: String, detail: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(title)
                    .font(.jakarta(13, weight: .medium))
                    .foregroundStyle(UnifiedObsidian.textSecondary)
                Spacer()
                TradingStatusPill("Unavailable", accent: MomentraTokens.warning)
            }
            Text(detail)
                .font(.jakarta(11))
                .foregroundStyle(UnifiedObsidian.textSecondary)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(UnifiedObsidian.raised.opacity(0.7))
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(UnifiedObsidian.border, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    private func infoNoticeCard(_ text: String) -> some View {
        Text(text)
            .font(.jakarta(12))
            .foregroundStyle(UnifiedObsidian.textSecondary)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(UnifiedObsidian.raised)
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private func toggleRow(
        title: String,
        subtitle: String,
        checked: Bool,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.jakarta(13, weight: .medium)).foregroundStyle(UnifiedObsidian.textPrimary)
                    Text(subtitle).font(.jakarta(11)).foregroundStyle(UnifiedObsidian.textSecondary)
                }
                Spacer(minLength: 8)
                TradingStatusPill(
                    checked ? "On" : "Off",
                    accent: checked ? MomentraTokens.business : UnifiedObsidian.textSecondary
                )
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(checked ? MomentraTokens.business.opacity(0.14) : UnifiedObsidian.raised)
            .overlay(
                RoundedRectangle(cornerRadius: 14)
                    .stroke(checked ? MomentraTokens.business : UnifiedObsidian.border, lineWidth: 1)
            )
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private func stepperButton(_ symbol: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(symbol)
                .font(.jakarta(18, weight: .bold))
                .foregroundStyle(UnifiedObsidian.textPrimary)
                .frame(width: 44, height: 44)
                .background(UnifiedObsidian.raised)
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(UnifiedObsidian.border, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private func pickerRow(
        label: String,
        value: String,
        isPlaceholder: Bool,
        action: @escaping () -> Void
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label)
                .font(.jakarta(12, weight: .medium))
                .foregroundStyle(UnifiedObsidian.textSecondary)
            Button(action: action) {
                HStack {
                    Text(value)
                        .font(.jakarta(15))
                        .foregroundStyle(isPlaceholder ? UnifiedObsidian.textSecondary : UnifiedObsidian.textPrimary)
                        .lineLimit(1)
                    Spacer()
                    Text("›")
                        .font(.jakarta(18))
                        .foregroundStyle(UnifiedObsidian.textSecondary)
                }
                .padding(14)
                .background(UnifiedObsidian.control)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)
        }
    }

    private func decimalBinding(_ keyPath: WritableKeyPath<BizQuickAddFormDraft, String>) -> Binding<String> {
        Binding(
            get: { draft[keyPath: keyPath] },
            set: { draft[keyPath: keyPath] = sanitizeDecimal($0) }
        )
    }

    private func sanitizeDecimal(_ raw: String) -> String {
        var dotSeen = false
        var out = ""
        for ch in raw {
            if ch.isNumber {
                out.append(ch)
            } else if ch == "." && !dotSeen {
                dotSeen = true
                out.append(ch)
            }
        }
        return out
    }
}
