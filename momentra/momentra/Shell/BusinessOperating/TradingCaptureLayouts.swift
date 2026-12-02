import SwiftUI
import UIKit

/// One cart line for Itemized SALE / PURCHASE / ORDER (APK `savedLines` parity).
struct TradingCaptureLine: Identifiable, Equatable {
    let id: UUID
    var itemName: String
    var quantity: String
    var unit: String
    var unitPrice: String
    var masterId: String?
    var taxMode: String?
    var gstRate: String?

    init(
        id: UUID = UUID(),
        itemName: String,
        quantity: String,
        unit: String = "pc",
        unitPrice: String,
        masterId: String? = nil,
        taxMode: String? = nil,
        gstRate: String? = nil
    ) {
        self.id = id
        self.itemName = itemName
        self.quantity = quantity
        self.unit = unit
        self.unitPrice = unitPrice
        self.masterId = masterId
        self.taxMode = taxMode
        self.gstRate = gstRate
    }

    var lineTotal: Decimal? {
        guard let qty = Decimal(string: quantity.trimmingCharacters(in: .whitespacesAndNewlines)),
              let price = Decimal(string: unitPrice.trimmingCharacters(in: .whitespacesAndNewlines)),
              qty > 0, price >= 0 else { return nil }
        return qty * price
    }
}

/// Trading / Distribution capture draft — mode-shaped fields beyond the generic typed form.
struct TradingCaptureDraft {
    var title = ""
    var amount = ""
    var note = ""
    var counterparty = ""
    var channel = ""
    /// Display labels: Received/Paid / Part paid / Pay later
    var paymentChoice = "Pay later"
    var receivedAmount = ""
    var receiptState = "Received now"
    var dueAt = ""
    var occurredAt = ""
    var parentEventId = ""
    var quantity = ""
    var unit = "pc"
    var itemName = ""
    var unitPrice = ""
    var expenseGroup = "Premises"
    var expenseCategory = "Rent"
    var spendDetail = false
    var stockAction = "SET"
    var stockReason = "Stocktake"
    var returnReason = ""
    var returnDirection = "Customer return"
    var goodsMovement = "Returned to stock"
    /// QA-04 itemized SALE — Fully Delivered / Partially Delivered / Deliver Later
    var goodsStatusLabel = "Deliver Later"
    var quantityReceived = ""
    var goodsDueAt = ""
    var revisionKind = "BUDGET"
    var metricCode = ""
    var periodStart = ""
    var activityStatus = "Open confirmed"
    var location = ""
    var locationTo = ""
    var method = ""
    var paymentTerms = ""
    var carrier = ""
    var taxMode = "Not configured"
    var gstRate = ""
    var hsn = ""
    /// INTRA | INTER — required only when tax is Inclusive/Exclusive.
    var supplyChoice = ""
    var highlightSupply = false
    var highlightGstRate = false
    var fxNote = ""
    var ownership = "Owned"
    var showMoreDetails = false
    var entryMode = "Quick amount"
    var orderSide = "Customer order"
    var shipmentDirection = "Outgoing"
    var holdTarget = "Order"
    var holdAction = "Hold order"
    var approvalChoice = "Approve"
    var updateKind = "Update"
    var reprintKind = "Invoice"
    var remainingHint = ""
    /// PRODUCT LOV master id for the pending itemized row (cleared when line is added).
    var productMasterId: String? = nil
    var savedLines: [TradingCaptureLine] = []
    /// DST-QA-03/04 — UPI reference / cheque number (required for UPI and Cheque).
    var paymentReference = ""
    /// DST-QA-05 Detailed expense purpose.
    var purpose = ""
    /// Latest remaining amount suggested for TRD settlement prefill (`settlementPrefill`).
    var settlementAmountSuggestion: String?
}

/// APK `ExpenseGroups` taxonomy for SPEND Detailed.
enum TradingExpenseGroups {
    static let all: [(String, [String])] = [
        ("Premises", ["Rent", "Utilities", "Maintenance"]),
        ("People", ["Salaries"]),
        ("Movement", ["Transport", "Freight"]),
        ("Selling", ["Packaging", "Marketing"]),
        ("Office", ["Office supplies", "Insurance", "Fees and charges"]),
        ("Other", ["Other"]),
    ]

    static func categories(for group: String) -> [String] {
        all.first(where: { $0.0 == group })?.1 ?? ["Other"]
    }
}

/// Mode-shaped Trading Quick Add capture (APK `OperatingCaptureSheet` trading branches).
struct TradingCaptureForm: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialCode: String
    var accent: Color = Color(red: 0.06, green: 0.73, blue: 0.51)
    /// When set, Save PATCHes this event (Activity Edit / revise).
    var revisesEventId: String? = nil
    var seedActivity: OperatingActivityPayload? = nil
    var onSaved: () -> Void = {}
    /// DST-QA-STATE hooks (Distribution + Trading host). Defaults keep other callers unchanged.
    var onDirtyChange: (Bool) -> Void = { _ in }
    var onSaveStarted: () -> Void = {}
    var onSaveFailed: (String) -> Void = { _ in }
    var onValidationFailed: () -> Void = {}
    /// REPRINT "Close" — dismiss without a Saved toast (falls back to onSaved for older callers).
    var onClose: (() -> Void)? = nil

    @State private var mode: String = ""
    /// Draft-scoped idempotency key: a retry of this draft reuses it; rotated after a successful post.
    @State private var idempotencyKey = UUID().uuidString
    /// DST-QA inline errors (field key → message), Distribution only.
    @State private var fieldErrors: [String: String] = [:]
    /// On-hand of the picked SKU (browser), for the DST-QA-06 "Prior → delta → result" sticky.
    @State private var priorOnHand: String? = nil
    @State private var dirtyBaseline: String? = nil
    @State private var draft = TradingCaptureDraft()
    @State private var errors: [String] = []
    @State private var submitting = false
    @State private var lovKind: String? = nil
    @State private var confirm: String?
    @State private var obligationKinds: [String] = []
    @State private var obligationPrefillShipment = false
    @State private var seeded = false
    @State private var browserKind: OperatingBrowserKind? = nil
    @State private var tableMasters: [OperatingMasterPayload] = []
    @State private var typeInKind: String? = nil
    @State private var lastOrderCommitmentPrefill: String? = nil
    @State private var hsnHits: [HsnLookupResultPayload] = []
    @State private var hsnNote: String?
    @FocusState private var focusedLov: String?

    private var isDistribution: Bool {
        (projection?.subtype ?? "").uppercased() == "DISTRIBUTION_DEALERSHIP"
    }

    private var isTradingWholesale: Bool {
        (projection?.subtype ?? "").uppercased() == "TRADING_WHOLESALE"
    }

    private var usesTradingSettlementLayout: Bool {
        isTradingWholesale || isDistribution
    }

    private var selectedPaymentRow: OperatingPaymentPayload? {
        projection?.paymentReadiness?.first(where: { $0.id == draft.parentEventId })
    }

    /// TRD-QA (`33:16306`, `39:15741`, `44:15726`, `44:15784`): Trading · Northstar shares the
    /// Distribution save states — empty-source cards, inline validation, sticky footers, budget preview.
    private var tradingQa: Bool {
        isDistribution || (projection?.subtype ?? "").uppercased() == "TRADING_WHOLESALE"
    }

    private var hasFieldErrors: Bool { tradingQa && !fieldErrors.isEmpty }

    private var currency: String {
        projection?.currency?.trimmingCharacters(in: .whitespacesAndNewlines).nilIfBlank ?? "INR"
    }

    private var contextLine: String {
        isDistribution
            ? DistributionQuickAddCopy.context(mode: mode, brand: projection?.title)
            : TradingQuickAddCopy.context(mode: mode, brand: projection?.title)
    }

    private var whyBody: String {
        isDistribution
            ? DistributionQuickAddCopy.why(mode: mode, entryMode: draft.entryMode)
            : TradingQuickAddCopy.why(mode: mode)
    }

    private var ctaLabel: String {
        if submitting { return "Saving…" }
        if mode.uppercased() == "REPRINT" { return "Close" }
        return isDistribution
            ? DistributionQuickAddCopy.cta(mode: mode, approvalChoice: draft.approvalChoice)
            : TradingQuickAddCopy.cta(mode: mode)
    }

    private var linesTotalRaw: String? {
        var totals: [Decimal] = []
        for line in draft.savedLines {
            if let t = line.lineTotal { totals.append(t) }
        }
        let pendingName = draft.itemName.trimmingCharacters(in: .whitespacesAndNewlines)
        if !pendingName.isEmpty {
            let qty = BusinessSetupAmountFormatting.plainAmount(
                draft.quantity.trimmingCharacters(in: .whitespacesAndNewlines)
            )
            let price = BusinessSetupAmountFormatting.plainAmount(
                draft.unitPrice.trimmingCharacters(in: .whitespacesAndNewlines)
            )
            let q = qty.isEmpty && !price.isEmpty ? "1" : qty
            if let qd = Decimal(string: q), let pd = Decimal(string: price), qd > 0 {
                totals.append(qd * pd)
            }
        }
        guard !totals.isEmpty else { return nil }
        // amountSchema allows at most 4 fraction digits — a qty × price product can carry more
        // ("1.005 × 1.005 = 1.010025") and 400s the whole save.
        let sum = totals.reduce(0, +)
        var rounded = Decimal()
        var mutable = sum
        NSDecimalRound(&rounded, &mutable, 4, .plain)
        return NSDecimalNumber(decimal: rounded).stringValue
    }

    private var effectiveAmount: String? {
        if ["Itemized", "Itemised"].contains(where: { draft.entryMode.localizedCaseInsensitiveContains($0) }) {
            return linesTotalRaw ?? draft.amount.nilIfBlank
        }
        let typed = BusinessSetupAmountFormatting.plainAmount(
            draft.amount.trimmingCharacters(in: .whitespacesAndNewlines)
        )
        if !typed.isEmpty { return typed }
        return linesTotalRaw
    }

    private var stickyPaymentChoice: String? {
        draft.paymentChoice.nilIfBlank
    }

    private var stickyFooter: String {
        if tradingQa {
            if !fieldErrors.isEmpty { return DistributionQuickAddCopy.validationFooter(count: fieldErrors.count) }
            // Trading keeps its own approval sticky; every other mode uses the shared QA footers.
            if isDistribution || mode.uppercased() != "APPROVAL", let dist = distributionFooter { return dist }
        }
        return TradingQuickAddCopy.stickyMeta(
            mode: mode,
            currency: currency,
            amountRaw: effectiveAmount,
            receivedRaw: draft.receivedAmount.nilIfBlank,
            paymentChoice: stickyPaymentChoice,
            receiptState: mode.uppercased() == "PURCHASE" ? draft.receiptState.nilIfBlank : nil,
            quantity: draft.quantity.nilIfBlank,
            unit: draft.unit.nilIfBlank,
            approvalChoice: mode.uppercased() == "APPROVAL" ? draft.approvalChoice.nilIfBlank : nil
        )
    }

    /// Wire `paymentStatus` is `z.enum(['NONE','PENDING','READY','PAID','COLLECTED'])` — the UI
    /// chips ("Received" / "Part paid" / "Pay later") must map to codes, matching APK
    /// `OperatingQuickSheet` (`SALE` settled → COLLECTED, purchases/spends settled → PAID).
    private var paymentApiStatus: String {
        let choice = draft.paymentChoice.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let settled = choice == "received" || choice == "paid" || choice == "walk-in"
        switch mode.uppercased() {
        case "SALE": return settled ? "COLLECTED" : "PENDING"
        default: return settled ? "PAID" : "PENDING"
        }
    }

    /// Event type posted to the API (APK remap for utilities).
    private var postEventType: String {
        switch mode.uppercased() {
        case "HOLD": return "ORDER"
        case "TRANSFER": return "STOCK"
        case "REPRINT": return "SALE"
        case "TARGET": return "TARGET"
        case "ISSUE": return "ISSUE"
        case "DELIVERY": return "SHIPMENT"
        case "CUSTOMER_ORDER", "PURCHASE_ORDER", "KOT_SEND": return "ORDER"
        case "STATUS", "KOT_FIRE": return "UPDATE"
        // Relationship Quick Adds (APK SUPPLIER/PARTNER) → UPDATE + nested master.
        case "SUPPLIER", "PARTNER": return "UPDATE"
        default: return mode.uppercased()
        }
    }

    /// Nested `payload.master.kind` for relationship Quick Adds (APK `buildDraft` parity).
    private var relationshipMasterKind: String? {
        switch mode.uppercased() {
        case "SUPPLIER":
            return isDistribution ? "PRINCIPAL" : "SUPPLIER"
        case "PARTNER":
            let choice = draft.paymentChoice.trimmingCharacters(in: .whitespacesAndNewlines)
            if choice.caseInsensitiveCompare("Vendor") == .orderedSame { return "VENDOR" }
            return "SUPPLIER"
        default:
            return nil
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text(contextLine)
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(accent)
                    modeBody
                    whyCard
                    ForEach(errors, id: \.self) { err in
                        Text(err).font(.system(size: 12)).foregroundStyle(Color.red.opacity(0.9))
                    }
                    if let confirm {
                        Text(confirm).font(.system(size: 13)).foregroundStyle(accent)
                    }
                }
                .padding(16)
            }
            footer
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .background(Color(red: 0.04, green: 0.05, blue: 0.09))
        }
        .task(id: "\(projection?.companyId ?? "")-\(momentId)") {
            await loadTableMasters()
        }
        .onChange(of: typeInKind) { _, kind in
            guard let kind else { return }
            focusedLov = kind
            typeInKind = nil
        }
        .onAppear {
            // Baseline after the defaults below land, so seeded values don't count as edits.
            DispatchQueue.main.async {
                if dirtyBaseline == nil { dirtyBaseline = draftSignature }
            }
            if mode.isEmpty {
                mode = initialCode.uppercased()
                seedEntryMode()
            }
            if !seeded, let row = seedActivity {
                seeded = true
                applyActivitySeed(row)
            }
            applyBusinessTaxDefault()
            if draft.occurredAt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                draft.occurredAt = Self.formatISODate(Date())
            }
            if draft.goodsDueAt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                draft.goodsDueAt = Self.formatISODate(Date())
            }
            if draft.method.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                draft.method = "Cash"
            }
            if let firstChannel = projection?.life?.channels.first,
               draft.channel.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                draft.channel = firstChannel
            }
            if ["ORDER", "CUSTOMER_ORDER"].contains(mode.uppercased()) {
                draft.orderSide = TradingOrderSheetPolicy.resolvedOrderSide(draft.orderSide)
                applyOrderCommitmentPrefill()
            }
        }
        .sheet(item: Binding(
            get: { lovKind.map { CaptureSheetCode(code: $0) } },
            set: { lovKind = $0?.code }
        )) { item in
            SearchableOperatingLovSheet(
                kind: item.code,
                title: operatingLovTitle(for: item.code),
                options: lovOptions(for: item.code),
                canAdd: OperatingLovKind.allowsFreeTextEntry(item.code)
                    || OperatingLovKind.canCreateMaster(item.code),
                accent: accent,
                companyId: projection?.companyId,
                momentId: momentId,
                onSelect: { applyLov(kind: item.code, option: $0) },
                onAdd: { name, unit, conversion in
                    if OperatingLovKind.allowsFreeTextEntry(item.code) {
                        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
                        guard !trimmed.isEmpty else { return }
                        applyLov(
                            kind: item.code,
                            option: OperatingLovOption(
                                id: "custom-expense-payee-\(trimmed.lowercased())",
                                name: trimmed,
                                kind: item.code,
                                category: "All"
                            )
                        )
                    } else {
                        Task { await createMaster(kind: item.code, name: name, unit: unit, conversion: conversion) }
                    }
                },
                onDismiss: { lovKind = nil }
            )
        }
        .sheet(item: $browserKind) { kind in
            OperatingPartsBrowserSheet(
                model: projection,
                kind: kind,
                accent: accent,
                distribution: isDistribution,
                companyId: projection?.companyId,
                momentId: momentId,
                onAdd: { item in
                    applyBrowserItem(item)
                    browserKind = nil
                },
                onCreateNew: { browserKind = nil },
                onDismiss: { browserKind = nil }
            )
        }
    }

    private func applyBrowserItem(_ item: OperatingBrowserItem) {
        switch item.browserKind {
        case .batch:
            commitPendingLineIfDifferentProduct(incomingName: item.name, incomingId: item.id)
            priorOnHand = item.onHand
            draft.itemName = item.name
            if let u = item.unit { draft.unit = u }
            if draft.quantity.isEmpty { draft.quantity = item.onHand ?? "1" }
            draft.productMasterId = item.id
            if draft.note.isEmpty { draft.note = item.meta }
        case .openOrders:
            draft.parentEventId = item.id
            if draft.title.isEmpty { draft.title = item.name }
            if let party = item.party { draft.counterparty = party }
            if let amt = item.unitPrice {
                draft.amount = amt
            }
            if let row = projection?.activity?.first(where: { $0.id == item.id }) {
                applyOpenOrderLinePrefill(row)
            }
        case .parts, .materials, .services:
            commitPendingLineIfDifferentProduct(incomingName: item.name, incomingId: item.id)
            priorOnHand = item.onHand
            draft.itemName = item.name
            draft.productMasterId = item.id
            if let u = item.unit { draft.unit = u }
            if let p = item.unitPrice { draft.unitPrice = p }
            if draft.quantity.isEmpty { draft.quantity = "1" }
            let probe = OperatingLovOption(
                id: item.id,
                name: item.name,
                kind: "PRODUCT",
                unit: item.unit,
                sellPrice: item.unitPrice,
                purchasePrice: item.unitPrice
            )
            let master = resolveProductMasterForPrefill(option: probe, masters: allMasters)
            let option = OperatingLovOption(
                id: master?.id.nilIfBlank ?? item.id,
                name: item.name,
                kind: "PRODUCT",
                unit: item.unit ?? master?.unit,
                sellPrice: item.unitPrice ?? master?.sellPrice,
                purchasePrice: item.unitPrice ?? master?.purchasePrice,
                hsn: master?.hsn,
                gstRate: master?.gstRate,
                salePriceIncludesGst: master?.salePriceIncludesGst,
                purchasePriceIncludesGst: master?.purchasePriceIncludesGst
            )
            applyProductMasterPrefill(master: master, option: option)
            if let masterId = master?.id.nilIfBlank,
               !masterId.hasPrefix("local-"),
               !masterId.hasPrefix("seed-") {
                draft.productMasterId = masterId
            }
            syncAmountFromLines()
        }
    }

    // MARK: - Mode body

    @ViewBuilder
    private var modeBody: some View {
        switch mode.uppercased() {
        case "SALE": saleBody
        case "PURCHASE": purchaseBody
        case "COLLECTION": collectionBody
        case "PAYMENT", "REIMBURSE": paymentBody
        case "SPEND": spendBody
        case "STOCK": stockBody
        case "ORDER", "CUSTOMER_ORDER": orderBody
        case "SHIPMENT", "DELIVERY": shipmentBody
        case "RETURN": returnBody
        case "BUDGET", "TARGET": budgetBody
        case "UPDATE", "ISSUE": updateBody
        case "APPROVAL": approvalBody
        case "HOLD": holdBody
        case "TRANSFER": transferBody
        case "REPRINT": reprintBody
        default:
            field("Title *", text: $draft.title)
            TradingAmountHero(label: "Amount", currency: currency, accent: accent, text: $draft.amount)
        }
    }

    // MARK: Wave 1 — Money

    private var gstTrackingOn: Bool {
        (projection?.gstTracking ?? "").caseInsensitiveCompare("YES") == .orderedSame
    }

    @ViewBuilder
    private var saleBody: some View {
        chipRow(["Quick amount", "Itemized", "Return", "Reprint"], selected: draft.entryMode) { picked in
            if picked == "Return" { mode = "RETURN"; draft.entryMode = "Quick amount"; return }
            if picked == "Reprint" { mode = "REPRINT"; draft.entryMode = "Quick amount"; return }
            draft.entryMode = picked
        }
        openOrdersLink
        if draft.entryMode == "Itemized" {
            itemizedEditor(addLabel: "+ Add item to sale", isTradingSale: true)
            fieldError("lines")
            amountHero(label: "Sale total", readOnly: true, value: linesTotalRaw ?? draft.amount)
        } else {
            amountHero(label: "Sale amount (M)", readOnly: false, value: draft.amount)
        }
        fieldError("amount")
        if gstTrackingOn {
            gstSupplySection
        }
        field("Title", text: $draft.title)
        // Channel sits above date/payment so it stays on the first scroll page (Android parity).
        lovField("Channel", value: draft.channel, kind: "CHANNEL")
        fieldError("channel")
        if draft.paymentChoice != "Received" {
            lovField("Customer", value: draft.counterparty, kind: "BUYER")
            fieldError("party")
        }
        nativeDate("Sale date", iso: $draft.occurredAt)
        paymentChips(saleStyle: true)
        if draft.paymentChoice == "Part paid" {
            lovField("Amount now", value: draft.receivedAmount, kind: OperatingLovKind.amountNow)
            fieldError("received")
            lovField("Customer (part paid)", value: draft.counterparty, kind: "BUYER")
        }
        if draft.paymentChoice == "Pay later" || draft.paymentChoice == "Part paid" {
            nativeDate("Due date", iso: $draft.dueAt)
            fieldError("dueDate")
            lovField("Payment terms", value: draft.paymentTerms, kind: OperatingLovKind.paymentTerms)
        }
        if draft.entryMode == "Itemized" {
            Text("Delivery status").font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
            chipRow(
                ["Fully Delivered", "Partially Delivered", "Deliver Later"],
                selected: draft.goodsStatusLabel
            ) { draft.goodsStatusLabel = $0 }
            if draft.goodsStatusLabel.localizedCaseInsensitiveContains("Partial") {
                field("Quantity delivered now", text: $draft.quantityReceived)
            }
            if !draft.goodsStatusLabel.localizedCaseInsensitiveContains("Fully") {
                nativeDate("Remaining delivery date", iso: $draft.goodsDueAt)
            }
            Text("Delivery status does not post stock. Inventory follows fulfilment / Delivery Quick Add.")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.45))
        }
        moreDetailsSection(includeTax: !gstTrackingOn)
    }

    @ViewBuilder
    private var purchaseBody: some View {
        let itemized = draft.entryMode.localizedCaseInsensitiveContains("Item")
        let payWire = TradingQuickAddPolicy.normalizePaymentState(draft.paymentChoice.ifBlankDefault("Pay later"))
        let receiptWire = itemized
            ? (TradingQuickAddPolicy.normalizeReceiptState(draft.receiptState) ?? "AWAITING")
            : "AWAITING"
        let flags = TradingQuickAddPolicy.purchaseFields(
            itemized: itemized,
            paymentState: payWire,
            receiptState: receiptWire
        )
        chipRow(["Quick cost", "Itemized"], selected: draft.entryMode) { draft.entryMode = $0 }
        if itemized {
            lovField(
                "Open purchase orders",
                value: draft.parentEventId.isEmpty ? "" : draft.title,
                kind: OperatingLovKind.purchaseOrder
            )
            itemizedEditor(addLabel: "+ Add item to purchase", isTradingSale: true)
            amountHero(label: "Purchase total", readOnly: true, value: linesTotalRaw ?? draft.amount)
        } else {
            amountHero(label: "Purchase amount (M)", readOnly: false, value: draft.amount)
        }
        fieldError("amount")
        if gstTrackingOn {
            gstSupplySection
        }
        lovField("Supplier", value: draft.counterparty, kind: "SUPPLIER")
        fieldError("party")
        nativeDate("Purchase date", iso: $draft.occurredAt)
        paymentChips(saleStyle: false)
        if flags.showPaidNow {
            field("Paid now", text: $draft.receivedAmount)
            fieldError("received")
        }
        if flags.showPaymentDue {
            nativeDate("Payment due date", iso: $draft.dueAt)
            fieldError("dueDate")
        }
        if flags.showReceiptState {
            chipRow(
                ["Fully received", "Partially received", "Receive later"],
                selected: receiptChipLabel(receiptWire)
            ) { draft.receiptState = $0 }
        }
        if flags.showReceivedQty {
            field("Quantity received now", text: $draft.quantityReceived)
            fieldError("quantity")
        }
        if flags.showReceiptDue {
            nativeDate("Receipt due date", iso: $draft.goodsDueAt)
        }
        if !itemized {
            Text("Quick cost does not add stock until goods are received on a later record.")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.45))
        } else {
            Text("Stock moves only for the quantity received now.")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.45))
        }
        if gstTrackingOn {
            moreDetailsSection(includeTax: false, includeOwnership: true)
        } else {
            moreDetailsSection(includeTax: true, includeOwnership: true)
        }
    }

    private func receiptChipLabel(_ wire: String) -> String {
        switch wire {
        case "PART_RECEIVED": return "Partially received"
        case "AWAITING": return "Receive later"
        default: return "Fully received"
        }
    }

    @ViewBuilder
    private var collectionBody: some View {
        if tradingQa && !hasOpenSource {
            emptySourceCard
        }
        if usesTradingSettlementLayout {
            lovField(
                "Open invoices",
                value: selectedPaymentRow?.title ?? "",
                kind: OperatingLovKind.openInvoices
            )
            fieldError("source")
            settlementBalanceSummary(collection: true)
            amountHero(label: "Collection amount (M)", readOnly: false, value: draft.amount)
                .onChange(of: selectedPaymentRow?.amount) { _, remaining in
                    refreshTradingSettlementAmount(remaining: remaining)
                }
            fieldError("amount")
            lovField(
                isDistribution ? "Customer / dealer" : "Customer",
                value: draft.counterparty,
                kind: "BUYER"
            )
            nativeDate("Collection date", iso: $draft.occurredAt)
            methodChips
            referenceField
            moreDetailsSection(includeTax: false)
        } else {
            amountHero(label: "Collection amount (M)", readOnly: false, value: draft.amount)
            fieldError("amount")
            lovField("Amount now", value: draft.amount, kind: OperatingLovKind.amountNow)
            field("Title", text: $draft.title)
            lovField("Customer", value: draft.counterparty, kind: "BUYER")
            lovField("Open invoices", value: draft.parentEventId.isEmpty ? "" : draft.title, kind: OperatingLovKind.openInvoices)
            fieldError("source")
            nativeDate("Collection date", iso: $draft.occurredAt)
            methodChips
            referenceField
            moreDetailsSection(includeTax: false)
        }
    }

    @ViewBuilder
    private var paymentBody: some View {
        if tradingQa && !hasOpenSource {
            emptySourceCard
        }
        if usesTradingSettlementLayout {
            lovField(
                "Open payables",
                value: selectedPaymentRow?.title ?? "",
                kind: OperatingLovKind.openPayables
            )
            fieldError("source")
            settlementBalanceSummary(collection: false)
            amountHero(label: "Payment amount (M)", readOnly: false, value: draft.amount)
                .onChange(of: selectedPaymentRow?.amount) { _, remaining in
                    refreshTradingSettlementAmount(remaining: remaining)
                }
            fieldError("amount")
            lovField("Supplier / payee", value: draft.counterparty, kind: OperatingLovKind.payee)
            nativeDate("Payment date", iso: $draft.occurredAt)
            methodChips
            referenceField
            moreDetailsSection(includeTax: false)
        } else {
            amountHero(label: "Payment amount (M)", readOnly: false, value: draft.amount)
            fieldError("amount")
            lovField("Document amount", value: draft.amount, kind: OperatingLovKind.documentAmount)
            field("Title", text: $draft.title)
            lovField("Supplier / payee", value: draft.counterparty, kind: OperatingLovKind.payee)
            lovField("Open payables", value: draft.parentEventId.isEmpty ? "" : draft.title, kind: OperatingLovKind.openPayables)
            fieldError("source")
            nativeDate("Payment date", iso: $draft.occurredAt)
            methodChips
            referenceField
            moreDetailsSection(includeTax: false)
        }
    }

    @ViewBuilder
    private var spendBody: some View {
        chipRow(["Quick", "Detailed"], selected: draft.spendDetail ? "Detailed" : "Quick") {
            draft.spendDetail = ($0 == "Detailed")
        }
        amountHero(label: "Spend amount (M)", readOnly: false, value: draft.amount)
        fieldError("amount")
        field("Title", text: $draft.title)
        lovField("Expense type", value: draft.expenseCategory, kind: OperatingLovKind.expenseType)
        fieldError("category")
        if draft.spendDetail {
            field("Purpose", text: $draft.purpose)
        }
        lovField("Payment method", value: draft.method.isEmpty ? "Cash" : draft.method, kind: OperatingLovKind.paymentMethod)
        referenceField
        nativeDate("Spend date", iso: $draft.occurredAt)
        paymentChips(saleStyle: false)
        if draft.paymentChoice != "Paid" {
            lovField("Payee", value: draft.counterparty, kind: OperatingLovKind.expensePayee)
            fieldError("party")
            nativeDate("Due date", iso: $draft.dueAt)
            fieldError("dueDate")
        }
        if draft.paymentChoice == "Part paid" {
            field("Paid now", text: $draft.receivedAmount)
            fieldError("received")
        }
        moreDetailsSection(includeTax: false)
    }

    // MARK: Wave 2 — Ops

    @ViewBuilder
    private var stockBody: some View {
        chipRow(["Set current", "Add", "Reduce", "Transfer"], selected: stockChipLabel) { picked in
            if picked == "Transfer" { mode = "TRANSFER"; return }
            draft.stockAction = stockAction(from: picked)
        }
        lovField("Item / SKU", value: draft.itemName, kind: "PRODUCT")
        fieldError("item")
        HStack(spacing: 12) {
            Button("SKU browser") { browserKind = .parts }
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(accent)
            Button("Batch FEFO") { browserKind = .batch }
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(accent)
        }
        lovField("UOM", value: draft.unit, kind: "UOM")
        TradingAmountHero(
            label: "Quantity (M)",
            currency: "Qty · \(draft.unit.ifBlankDefault("pc"))",
            accent: accent,
            text: $draft.quantity,
            hint: "Shows prior → delta → result",
            isQuantity: true,
            unitOverride: "Qty · \(draft.unit.ifBlankDefault("pc"))"
        )
        fieldError("quantity")
        lovField("Location", value: draft.location, kind: OperatingLovKind.location)
        lovField("Stock reason", value: draft.stockReason, kind: OperatingLovKind.stockReason)
        fieldError("reason")
        if stockReasonWire == "loss" {
            Text("Loss / theft needs approval before it changes stock.")
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(Color(hex: 0xFBBF24))
        }
        nativeDate("Count date", iso: $draft.occurredAt)
        moreDetailsSection(includeTax: false, includeOwnership: true)
    }

    @ViewBuilder
    private var orderBody: some View {
        tradingOrderFields
    }

    @ViewBuilder
    private var shipmentBody: some View {
        chipRow(["Outgoing", "Incoming"], selected: draft.shipmentDirection) { picked in
            draft.shipmentDirection = picked
            draft.parentEventId = ""
            draft.title = ""
            draft.quantity = ""
            draft.counterparty = ""
            draft.remainingHint = ""
            draft.savedLines = []
        }
            lovField(
                draft.shipmentDirection == "Incoming" ? "Purchase source *" : "Sale source *",
                value: draft.parentEventId.isEmpty ? "" : draft.title,
                kind: OperatingLovKind.pendingDeliveries
            )
            fieldError("source")
            if !draft.savedLines.isEmpty {
                deliveryLineCart
            }
            TradingAmountHero(
                label: "Qty delivered (M)",
                currency: "Qty · \(draft.unit.ifBlankDefault("pc"))",
                accent: accent,
                text: $draft.quantity,
                hint: draft.remainingHint.isEmpty ? "≤ remaining" : "Remaining \(draft.remainingHint)",
                isQuantity: true,
                unitOverride: "Qty · \(draft.unit.ifBlankDefault("pc"))"
            )
            .onChange(of: draft.savedLines) { _, lines in
                let sum = TradingDeliveryPrefillPolicy.sumLineQty(lines)
                if !sum.isEmpty { draft.quantity = sum }
            }
            fieldError("quantity")
            lovField("Party", value: draft.counterparty, kind: draft.shipmentDirection == "Incoming" ? "SUPPLIER" : "BUYER")
            nativeDate("Delivery date", iso: $draft.occurredAt)
            lovField("Carrier / ref", value: draft.carrier, kind: OperatingLovKind.carrier)
            lovField("UOM", value: draft.unit, kind: "UOM")
            lovField("Note", value: draft.note, kind: OperatingLovKind.note)
            moreDetailsSection(includeTax: false)
    }

    @ViewBuilder
    private var returnBody: some View {
        chipRow(["Customer return", "Supplier return"], selected: draft.returnDirection) { picked in
            draft.returnDirection = picked
            draft.parentEventId = ""
            draft.amount = ""
            draft.counterparty = ""
            draft.quantity = ""
            draft.savedLines = []
        }
        if tradingQa && !hasOpenSource {
            emptySourceCard
        }
        lovField("Returnable source *", value: draft.parentEventId.isEmpty ? "" : draft.title, kind: OperatingLovKind.returnable)
        fieldError("source")
        chipRow(["Quick amount", "Itemized"], selected: draft.entryMode) { draft.entryMode = $0 }
        if draft.entryMode == "Itemized" {
            itemizedEditor(addLabel: "+ Add returned item")
            amountHero(label: "Credit total", readOnly: true, value: linesTotalRaw ?? draft.amount)
        } else {
            amountHero(label: "Credit amount (M)", readOnly: false, value: draft.amount)
        }
        fieldError("amount")
        field("Title *", text: $draft.title)
        lovField(
            "Party",
            value: draft.counterparty,
            kind: draft.returnDirection.hasPrefix("Supplier") ? "SUPPLIER" : "BUYER"
        )
        chipRow(["Returned to stock", "Pending inspection", "Not returned"], selected: draft.goodsMovement) {
            draft.goodsMovement = $0
        }
        lovField("Return reason *", value: draft.returnReason, kind: OperatingLovKind.returnReason)
        fieldError("reason")
        nativeDate("Return date", iso: $draft.occurredAt)
        moreDetailsSection(includeTax: false)
    }

    @ViewBuilder
    private var budgetBody: some View {
        chipRow(["Budget", "Sales target"], selected: draft.revisionKind == "TARGET" ? "Sales target" : "Budget") {
            draft.revisionKind = $0 == "Sales target" ? "TARGET" : "BUDGET"
            mode = draft.revisionKind == "TARGET" ? "TARGET" : "BUDGET"
        }
        amountHero(label: "New amount (M)", readOnly: false, value: draft.amount)
        fieldError("amount")
        if tradingQa {
            budgetPreviewCard
        }
        field("Title *", text: $draft.title)
        nativeMonth("Period", iso: $draft.periodStart)
        nativeDate("Effective from", iso: $draft.occurredAt)
        field("Metric code", text: $draft.metricCode)
        field("Note / reason", text: $draft.note)
    }

    // MARK: Wave 3 — Utilities

    @ViewBuilder
    private var updateBody: some View {
        chipRow(["Update", "Issue", "Approval"], selected: draft.updateKind) { picked in
            if picked == "Approval" { mode = "APPROVAL"; return }
            draft.updateKind = picked
            mode = picked == "Issue" ? "ISSUE" : "UPDATE"
        }
        field("Title *", text: $draft.title)
        field("Description", text: $draft.note)
        obligationPicker(
            label: "Linked source (optional)",
            kinds: ["SALE", "PURCHASE", "ORDER", "STOCK", "ACTIVITY"],
            prefillShipment: false
        )
        if draft.updateKind == "Issue" {
            field("Owner", text: $draft.counterparty)
            nativeDate("Due date", iso: $draft.dueAt)
        } else {
            nativeDate("Date", iso: $draft.occurredAt)
        }
    }

    @ViewBuilder
    private var approvalBody: some View {
        chipRow(["Approve", "Reject", "Reimburse"], selected: draft.approvalChoice) { picked in
            if picked == "Reimburse" { mode = "PAYMENT"; return }
            draft.approvalChoice = picked
        }
        Text("Pending attention")
            .font(.system(size: 11))
            .foregroundStyle(Color.white.opacity(0.55))
        let rows = projection?.attention ?? []
        if rows.isEmpty {
            Text("Nothing waiting for a decision.")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.45))
        } else {
            ForEach(rows.prefix(8)) { row in
                let label = row.amount.map { "\(row.title) · \(OperatingV12Money.grouped($0, currency: currency))" } ?? row.title
                chip(label, on: draft.parentEventId == row.id) {
                    draft.parentEventId = row.id
                    draft.title = row.title
                    if let amt = row.amount { draft.amount = amt }
                }
            }
        }
        lovField("Pending requests", value: draft.parentEventId.isEmpty ? "" : draft.title, kind: OperatingLovKind.pendingRequests)
        if draft.approvalChoice == "Reject" {
            lovField("Reject reason *", value: draft.note, kind: OperatingLovKind.reason)
        } else {
            lovField("Note", value: draft.note, kind: OperatingLovKind.note)
        }
        lovField("Staff", value: draft.counterparty, kind: OperatingLovKind.staff)
        nativeDate("Decide-by", iso: $draft.dueAt)
    }

    @ViewBuilder
    private var holdBody: some View {
        chipRow(["Order", "Dispatch"], selected: draft.holdTarget) { picked in
            draft.holdTarget = picked
            draft.parentEventId = ""
        }
        chipRow(["No hold", "Hold order", "Hold dispatch"], selected: draft.holdAction) {
            draft.holdAction = $0
        }
        field("Title", text: $draft.title)
        lovField(
            draft.holdTarget == "Dispatch" ? "Open shipment *" : "Open order *",
            value: draft.parentEventId.isEmpty ? "" : draft.title,
            kind: draft.holdTarget == "Dispatch" ? OperatingLovKind.pendingDeliveries : OperatingLovKind.openOrders
        )
        lovField("Hold reason *", value: draft.note, kind: OperatingLovKind.reason)
        Text("A hold freezes the record where it is. Release it before completing or delivering.")
            .font(.system(size: 12))
            .foregroundStyle(Color.white.opacity(0.45))
    }

    @ViewBuilder
    private var transferBody: some View {
        field("Title", text: $draft.title)
        lovField("Item", value: draft.itemName, kind: "PRODUCT")
        lovField("From location *", value: draft.location, kind: OperatingLovKind.location)
        lovField("To location *", value: draft.locationTo, kind: OperatingLovKind.location)
        TradingAmountHero(
            label: "Quantity (M)",
            currency: "Qty · \(draft.unit.ifBlankDefault("pc"))",
            accent: accent,
            text: $draft.quantity,
            isQuantity: true,
            unitOverride: "Qty · \(draft.unit.ifBlankDefault("pc"))"
        )
        lovField("UOM", value: draft.unit, kind: "UOM")
        lovField("Stock reason", value: draft.stockReason, kind: OperatingLovKind.stockReason)
        chipRow(["Owned", "Consignment"], selected: draft.ownership) { draft.ownership = $0 }
        lovField("Note", value: draft.note, kind: OperatingLovKind.note)
        Text("A transfer moves stock between two places. Total on-hand does not change.")
            .font(.system(size: 12))
            .foregroundStyle(Color.white.opacity(0.45))
    }

    @ViewBuilder
    private var reprintBody: some View {
        chipRow(["Invoice", "Challan"], selected: draft.reprintKind) { draft.reprintKind = $0 }
        Text("Source document")
            .font(.system(size: 11))
            .foregroundStyle(Color.white.opacity(0.55))
        let sales = (projection?.activity ?? []).filter { $0.eventType == "SALE" || $0.eventType == "INVOICE" }
        if sales.isEmpty {
            Text("No invoices to reprint yet.")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.45))
        } else {
            ForEach(sales.prefix(10)) { row in
                let label = row.amount.map { "\(row.title) · \(OperatingV12Money.grouped($0, currency: currency))" } ?? row.title
                chip(label, on: draft.parentEventId == row.id) {
                    draft.parentEventId = row.id
                    draft.title = row.title
                }
            }
        }
        Text("Reprint is read-only — nothing new is posted.")
            .font(.system(size: 12))
            .foregroundStyle(Color.white.opacity(0.55))
    }

    // MARK: Shared pieces

    private var footer: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(stickyFooter)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(footerInk)
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(footerInk.opacity(0.10))
                .clipShape(RoundedRectangle(cornerRadius: 12))
            Button(ctaLabel) {
                if mode.uppercased() == "REPRINT" {
                    if let onClose { onClose() } else { onSaved() }
                    return
                }
                Task { await submit() }
            }
            // `33:16306`: Save dims while fields need attention; fixing them re-enables it.
            .disabled(submitting || hasFieldErrors)
            .font(.system(size: 15, weight: .semibold))
            .foregroundStyle(Color.black)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
            .background(accent)
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .opacity(hasFieldErrors ? 0.45 : 1)
        }
    }

    private var whyCard: some View {
        // Distribution uses a sky-cyan tint (#38BDF8) matching Android; Trading stays white-on-dark.
        let whyTint: Color = isDistribution ? Color(red: 0.22, green: 0.74, blue: 0.97) : .white
        return VStack(alignment: .leading, spacing: 4) {
            Text("WHY")
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(whyTint.opacity(0.45))
            Text(whyBody)
                .font(.system(size: 12))
                .foregroundStyle(whyTint.opacity(0.7))
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(whyTint.opacity(0.04))
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }

    /// "After save" summary card — mirrors Android `SummaryCard`.
    private func summaryCard(_ title: String, _ lines: [String]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(Color.white.opacity(0.45))
            ForEach(lines, id: \.self) { line in
                Text(line)
                    .font(.system(size: 12))
                    .foregroundStyle(Color.white.opacity(0.7))
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white.opacity(0.04))
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }

    @ViewBuilder
    private var tradingOrderFields: some View {
        let side = TradingOrderSheetPolicy.resolvedOrderSide(draft.orderSide)
        chipRow(TradingOrderSheetPolicy.modeChips, selected: side) { picked in
            draft.orderSide = TradingOrderSheetPolicy.resolvedOrderSide(picked)
        }
        field("Title *", text: $draft.title)
        lovField(
            TradingOrderSheetPolicy.partyLabel(
                purchaseSide: side.hasPrefix("Supplier"),
                distribution: isDistribution
            ),
            value: draft.counterparty,
            kind: side.hasPrefix("Supplier") ? "SUPPLIER" : "BUYER"
        )
        nativeDate("Order date", iso: $draft.occurredAt)
        itemizedEditor(addLabel: "+ Add line")
        orderCommitmentHero
        nativeDate("Expected delivery", iso: $draft.dueAt)
        chipRow(["Open confirmed", "Draft", "Cancelled"], selected: draft.activityStatus) {
            draft.activityStatus = $0
        }
        moreDetailsSection(includeTax: true)
    }

    private var orderCommitmentPrefill: String? {
        TradingOrderSheetPolicy.commitmentPrefill(
            quantity: draft.quantity,
            unitPrice: draft.unitPrice,
            extraLineTotals: draft.savedLines.compactMap(\.lineTotal)
        )
    }

    private var orderCommitmentHero: some View {
        amountHero(label: "Commitment amount", readOnly: true, value: draft.amount)
            .onChange(of: draft.quantity) { _, _ in applyOrderCommitmentPrefill() }
            .onChange(of: draft.unitPrice) { _, _ in applyOrderCommitmentPrefill() }
            .onChange(of: draft.savedLines) { _, _ in applyOrderCommitmentPrefill() }
    }

    private func applyOrderCommitmentPrefill() {
        if let next = orderCommitmentPrefill {
            draft.amount = next
        }
        lastOrderCommitmentPrefill = orderCommitmentPrefill
    }

    private func amountHero(label: String, readOnly: Bool, value: String) -> some View {
        TradingAmountHero(
            label: label,
            currency: currency,
            accent: accent,
            text: Binding(
                get: { readOnly ? (value.isEmpty ? "0.00" : value) : draft.amount },
                set: { if !readOnly { draft.amount = $0 } }
            ),
            hint: readOnly ? "Sum of lines · read-only" : ">0",
            readOnly: readOnly
        )
        .onChange(of: draftSignature) { _, next in
            if let base = dirtyBaseline { onDirtyChange(next != base) }
            if !fieldErrors.isEmpty {
                let still = DistributionCaptureValidation.validate(validationInput)
                fieldErrors = fieldErrors.filter { still[$0.key] != nil }
            }
        }
        .onChange(of: linesTotalRaw) { _, next in
            if readOnly, let next { draft.amount = next }
        }
    }

    private func paymentChips(saleStyle: Bool) -> some View {
        let options = saleStyle
            ? ["Received", "Part paid", "Pay later"]
            : ["Paid", "Part paid", "Pay later"]
        return chipRow(options, selected: draft.paymentChoice) { picked in
            draft.paymentChoice = picked
            if mode.uppercased() == "SPEND", picked == "Paid" {
                draft.counterparty = ""
                draft.receivedAmount = ""
            }
        }
    }

    @ViewBuilder
    private var openOrdersLink: some View {
        Button(TradingSaleSheetPolicy.openOrdersLabel) { browserKind = .openOrders }
            .font(.system(size: 12, weight: .semibold))
            .foregroundStyle(accent)
    }

    @ViewBuilder
    private func itemizedEditor(addLabel: String, isTradingSale: Bool = false) -> some View {
        lovField("Item", value: draft.itemName, kind: "PRODUCT")
        HStack(spacing: 12) {
            ForEach(TradingSaleSheetPolicy.linksBelowItem(isTradingSale: isTradingSale), id: \.self) { label in
                Button(label) {
                    switch label {
                    case "SKU browser": browserKind = .parts
                    case TradingSaleSheetPolicy.openOrdersLabel: browserKind = .openOrders
                    default: browserKind = .batch
                    }
                }
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(accent)
            }
        }
        HStack(spacing: 8) {
            lovOrTypeField("Qty", text: $draft.quantity, kind: OperatingLovKind.lineQty, keyboard: .numberPad)
            lovField("Unit", value: draft.unit, kind: "UOM")
        }
        lovOrTypeField("Unit price", text: $draft.unitPrice, kind: OperatingLovKind.price, keyboard: .decimalPad)
        if !draft.itemName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            Button(addLabel) { addPendingLine() }
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(accent)
        }
        if draft.savedLines.isEmpty {
            Text("Add products to build the cart.")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.45))
        } else {
            ForEach(draft.savedLines) { line in
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(line.itemName).font(.system(size: 13, weight: .semibold)).foregroundStyle(.white)
                        Text("\(line.quantity) \(line.unit) × \(line.unitPrice)")
                            .font(.system(size: 11))
                            .foregroundStyle(Color.white.opacity(0.55))
                    }
                    Spacer()
                    Button {
                        draft.savedLines.removeAll { $0.id == line.id }
                        syncAmountFromLines()
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundStyle(Color.white.opacity(0.45))
                    }
                }
                .padding(10)
                .background(Color(red: 0.09, green: 0.11, blue: 0.15))
                .clipShape(RoundedRectangle(cornerRadius: 10))
            }
        }
    }

    @ViewBuilder
    private func obligationPicker(label: String, kinds: [String], prefillShipment: Bool) -> some View {
        Text(label).font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
        let fromPayments = projection?.paymentReadiness ?? []
        let fromActivity = (projection?.activity ?? []).filter { kinds.contains($0.eventType) }
        Button {
            obligationKinds = kinds
            obligationPrefillShipment = prefillShipment
            lovKind = "OBLIGATION"
        } label: {
            HStack {
                Text(
                    draft.parentEventId.isEmpty
                        ? "Search open records…"
                        : (fromActivity.first(where: { $0.id == draft.parentEventId })?.title
                            ?? fromPayments.first(where: { $0.id == draft.parentEventId })?.title
                            ?? "Selected record")
                )
                .foregroundStyle(draft.parentEventId.isEmpty ? Color.white.opacity(0.45) : Color.white)
                Spacer()
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.white.opacity(0.45))
            }
            .padding(12)
            .background(Color(red: 0.09, green: 0.11, blue: 0.15))
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
        .buttonStyle(.plain)
        if fromPayments.isEmpty && fromActivity.isEmpty {
            Text("Nothing is open yet.")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.45))
        } else {
            ForEach(fromPayments.prefix(6)) { p in
                chip("\(p.title) · \(p.amount) · \(p.status)", on: draft.parentEventId == p.id) {
                    applyObligationPayment(p)
                }
            }
            ForEach(fromActivity.prefix(6)) { a in
                chip("\(a.eventType) · \(a.title)", on: draft.parentEventId == a.id) {
                    applyObligationActivity(a, prefillShipment: prefillShipment)
                }
            }
        }
        if prefillShipment, !draft.remainingHint.isEmpty {
            Text("Prefill remaining · \(draft.remainingHint)")
                .font(.system(size: 12))
                .foregroundStyle(Color.white.opacity(0.55))
        }
    }

    private func chipRow(_ options: [String], selected: String, onSelect: @escaping (String) -> Void) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(options, id: \.self) { opt in
                    chip(opt, on: opt == selected) { onSelect(opt) }
                }
            }
        }
    }

    private func chip(_ label: String, on: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(label)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(on ? Color.black : Color.white.opacity(0.9))
                .padding(.horizontal, 10)
                .padding(.vertical, 8)
                .background(on ? accent : Color(red: 0.09, green: 0.11, blue: 0.15))
                .clipShape(RoundedRectangle(cornerRadius: 10))
        }
        .buttonStyle(.plain)
    }

    private func field(_ label: String, text: Binding<String>) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
            TextField(label, text: text)
                .textFieldStyle(.plain)
                .padding(12)
                .background(Color(red: 0.09, green: 0.11, blue: 0.15))
                .clipShape(RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(.white)
        }
    }

    private func nativeDate(_ label: String, iso: Binding<String>) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
            DatePicker(
                label,
                selection: Binding(
                    get: { Self.parseISODate(iso.wrappedValue) ?? Date() },
                    set: { iso.wrappedValue = Self.formatISODate($0) }
                ),
                displayedComponents: .date
            )
            .labelsHidden()
            .datePickerStyle(.compact)
            .tint(accent)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(red: 0.09, green: 0.11, blue: 0.15))
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .colorScheme(.dark)
            .onAppear {
                if iso.wrappedValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    iso.wrappedValue = Self.formatISODate(Date())
                }
            }
        }
    }

    private func nativeMonth(_ label: String, iso: Binding<String>) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
            DatePicker(
                label,
                selection: Binding(
                    get: { Self.parseISOMonth(iso.wrappedValue) ?? Date() },
                    set: { iso.wrappedValue = Self.formatISOMonth($0) }
                ),
                displayedComponents: [.date]
            )
            .labelsHidden()
            .datePickerStyle(.compact)
            .tint(accent)
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(red: 0.09, green: 0.11, blue: 0.15))
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .colorScheme(.dark)
            .onAppear {
                if iso.wrappedValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    iso.wrappedValue = Self.formatISOMonth(Date())
                }
            }
        }
    }

    private var methodChips: some View {
        lovField("Payment method", value: draft.method.isEmpty ? "Cash" : draft.method, kind: OperatingLovKind.paymentMethod)
    }

    /// Tax mode + HSN + GST rate + Intra/Inter — visible when GST tracking is on (APK GstPriceFields).
    @ViewBuilder
    private var gstSupplySection: some View {
        VStack(alignment: .leading, spacing: 10) {
            field("HSN code (2/4/6/8)", text: $draft.hsn)
                .onChange(of: draft.hsn) { _, value in
                    let digits = String(value.filter(\.isNumber).prefix(8))
                    if digits != value { draft.hsn = digits }
                    Task { await searchHsn(digits) }
                }
            ForEach(hsnHits.prefix(6), id: \.code) { row in
                Button {
                    draft.hsn = String(row.code.filter(\.isNumber).prefix(8))
                    if let rate = row.gstRate?.nilIfBlank {
                        draft.gstRate = rate
                        draft.highlightGstRate = false
                    }
                    hsnHits = []
                    hsnNote = nil
                } label: {
                    Text(
                        [row.code, row.description, row.gstRate.map { "\($0)%" }]
                            .compactMap { $0 }
                            .filter { !$0.isEmpty }
                            .joined(separator: " · ")
                    )
                    .font(.system(size: 12))
                    .foregroundStyle(Color.white.opacity(0.9))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(10)
                    .background(Color.white.opacity(0.06))
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                }
                .buttonStyle(.plain)
            }
            if let hsnNote, !hsnNote.isEmpty {
                Text(hsnNote)
                    .font(.system(size: 11))
                    .foregroundStyle(Color.white.opacity(0.55))
            }
            field("GST rate %", text: $draft.gstRate)
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(draft.highlightGstRate && draft.gstRate.isEmpty ? Color.red.opacity(0.8) : Color.clear, lineWidth: 1)
                )
            Text("Tax on price")
                .font(.system(size: 11))
                .foregroundStyle(Color.white.opacity(0.55))
            chipRow(["Not configured", "Exclusive", "Inclusive"], selected: draft.taxMode) {
                draft.taxMode = $0
                draft.highlightSupply = false
                draft.highlightGstRate = false
                if $0 == "Not configured" { draft.supplyChoice = "" }
            }
            if draft.taxMode != "Not configured" {
                Text(mode.uppercased() == "PURCHASE" ? "Supplier location" : "Supply")
                    .font(.system(size: 11))
                    .foregroundStyle(draft.highlightSupply ? Color.red.opacity(0.9) : Color.white.opacity(0.55))
                chipRow(
                    ["Inside your state", "Outside your state"],
                    selected: draft.supplyChoice == "INTRA"
                        ? "Inside your state"
                        : draft.supplyChoice == "INTER" ? "Outside your state" : ""
                ) {
                    draft.supplyChoice = $0.hasPrefix("Inside") ? "INTRA" : "INTER"
                    draft.highlightSupply = false
                }
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(draft.highlightSupply ? Color.red.opacity(0.8) : Color.clear, lineWidth: 1)
                )
                if draft.supplyChoice.isEmpty || draft.highlightSupply {
                    Text("Confirm whether this supply is inside your state or outside it.")
                        .font(.system(size: 12))
                        .foregroundStyle(draft.highlightSupply ? Color.red.opacity(0.9) : Color.white.opacity(0.45))
                }
            } else {
                Text("Tax is optional. Leave Not configured to save without GST.")
                    .font(.system(size: 12))
                    .foregroundStyle(Color.white.opacity(0.45))
            }
        }
    }

    private func applyBusinessTaxDefault() {
        guard gstTrackingOn else { return }
        guard draft.taxMode == "Not configured" || draft.taxMode.isEmpty else { return }
        let includes: String? = {
            switch mode.uppercased() {
            case "PURCHASE": return projection?.purchasePriceIncludesGst
            case "SALE", "SERVICE": return projection?.salePriceIncludesGst
            default: return projection?.salePriceIncludesGst
            }
        }()
        switch (includes ?? "").uppercased() {
        case "YES": draft.taxMode = "Inclusive"
        case "NO": draft.taxMode = "Exclusive"
        default: break
        }
    }

    @ViewBuilder
    private func moreDetailsSection(includeTax: Bool, includeOwnership: Bool = false) -> some View {
        Button {
            draft.showMoreDetails.toggle()
        } label: {
            HStack {
                Text(draft.showMoreDetails ? "More details  ∧" : "More details  ∨")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(accent)
                Spacer()
            }
        }
        .buttonStyle(.plain)
        if draft.showMoreDetails {
            VStack(alignment: .leading, spacing: 10) {
                if includeOwnership {
                    chipRow(["Owned", "Consignment"], selected: draft.ownership) { draft.ownership = $0 }
                }
                if includeTax {
                    gstSupplySection
                    field("FX / original currency note", text: $draft.fxNote)
                } else if gstTrackingOn {
                    field("FX / original currency note", text: $draft.fxNote)
                }
                field("Note", text: $draft.note)
            }
            .padding(12)
            .background(Color.white.opacity(0.04))
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
    }

    private var allMasters: [OperatingMasterPayload] {
        var seen = Set<String>()
        var rows: [OperatingMasterPayload] = []
        for master in tableMasters + (projection?.masters ?? []) {
            let key = master.id.isEmpty
                ? "\(master.kind.uppercased())|\(master.name.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())"
                : master.id
            if seen.insert(key).inserted { rows.append(master) }
        }
        return rows
    }

    private func loadTableMasters() async {
        guard let companyId = projection?.companyId?.trimmingCharacters(in: .whitespacesAndNewlines),
              !companyId.isEmpty else { return }
        do {
            let list = try await APIClient.shared.listOperatingMasters(companyId: companyId, momentId: momentId)
            tableMasters = list.items
        } catch {
            // Keep any previously loaded table rows; product pickers still have the projection.
        }
    }

    private func searchHsn(_ query: String) async {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else {
            hsnHits = []
            hsnNote = nil
            return
        }
        do {
            let payload = try await APIClient.shared.searchHsn(query: q, limit: 8)
            hsnHits = payload.results ?? []
            hsnNote = payload.note
        } catch {
            hsnHits = []
            hsnNote = nil
        }
    }

    private func lovOrTypeField(
        _ label: String,
        text: Binding<String>,
        kind: String,
        keyboard: UIKeyboardType
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
            HStack(spacing: 8) {
                TextField(
                    "",
                    text: text,
                    prompt: Text(kind.uppercased() == OperatingLovKind.price ? "Type a price" : "Type a quantity")
                        .foregroundStyle(Color.white.opacity(0.45))
                )
                .textFieldStyle(.plain)
                .keyboardType(keyboard)
                .foregroundStyle(.white)
                .focused($focusedLov, equals: kind)
                Button { lovKind = kind } label: {
                    Image(systemName: "chevron.down")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Color.white.opacity(0.45))
                }
                .buttonStyle(.plain)
            }
            .padding(12)
            .background(Color(red: 0.09, green: 0.11, blue: 0.15))
            .clipShape(RoundedRectangle(cornerRadius: 12))
        }
    }

    private func lovField(_ label: String, value: String, kind: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
            Button { lovKind = kind } label: {
                HStack {
                    Text(value.isEmpty ? "Search \(operatingLovTitle(for: kind).lowercased())" : value)
                        .foregroundStyle(value.isEmpty ? Color.white.opacity(0.45) : Color.white)
                    Spacer()
                    Image(systemName: "chevron.down")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Color.white.opacity(0.45))
                }
                .padding(12)
                .background(Color(red: 0.09, green: 0.11, blue: 0.15))
                .clipShape(RoundedRectangle(cornerRadius: 12))
            }
            .buttonStyle(.plain)
        }
    }

    // MARK: - Helpers

    private var stockChipLabel: String {
        switch draft.stockAction.uppercased() {
        case "ADD": return "Add"
        case "REMOVE": return "Reduce"
        case "TRANSFER": return "Transfer"
        default: return "Set current"
        }
    }

    private func stockAction(from chip: String) -> String {
        switch chip {
        case "Add": return "ADD"
        case "Reduce": return "REDUCE"
        case "Transfer": return "TRANSFER"
        default: return "SET"
        }
    }

    /// ORDER lifecycle chip → `contract.orderStatus`. The trading contract accepts
    /// `PLACED | PREPARING | COMPLETED | CANCELLED`; chip labels never go on the wire.
    private func orderStatusWire(_ label: String) -> String {
        switch label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "cancelled", "canceled": return "CANCELLED"
        case "completed", "dispatched", "delivered", "fulfilled": return "COMPLETED"
        case "in progress", "preparing", "delayed", "blocked": return "PREPARING"
        default: return "PLACED" // "Open confirmed", "Draft", "Open"
        }
    }

    /// SHIPMENT/DELIVERY chip → `contract.shipmentStatus` (`PLACED | IN_TRANSIT | DELIVERED | CANCELLED`).
    private func shipmentStatusWire(_ label: String) -> String {
        switch label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "delivered": return "DELIVERED"
        case "cancelled", "canceled": return "CANCELLED"
        case "placed": return "PLACED"
        default: return "IN_TRANSIT" // "Out for delivery", "Delayed", "Blocked"
        }
    }

    /// RETURN goods chip → `contract.goodsOutcome` (`TO_STOCK | NOT_RETURNED | PENDING_INSPECTION`).
    private var goodsOutcomeWire: String {
        switch draft.goodsMovement.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "not returned": return "NOT_RETURNED"
        case "pending inspection": return "PENDING_INSPECTION"
        default: return "TO_STOCK"
        }
    }

    private func seedEntryMode() {
        switch mode.uppercased() {
        case "PURCHASE": draft.entryMode = "Quick cost"
        case "SALE": draft.entryMode = "Quick amount"
        case "SPEND": draft.spendDetail = false
        case "BUDGET": draft.revisionKind = "BUDGET"
        case "TARGET": draft.revisionKind = "TARGET"; draft.entryMode = "Sales target"
        default: break
        }
    }

    private func applyActivitySeed(_ row: OperatingActivityPayload) {
        draft.title = row.title
        draft.amount = row.amount ?? ""
        draft.note = row.note ?? ""
        draft.counterparty = row.counterpartyName ?? ""
        draft.channel = row.channelName ?? draft.channel
        draft.quantity = row.quantity ?? ""
        draft.unit = row.unit ?? draft.unit
        draft.parentEventId = row.parentEventId ?? ""
        let type = row.eventType.uppercased()
        let side = (row.orderSide ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        if type == "PURCHASE_ORDER" || side == "PURCHASE" {
            draft.orderSide = "Supplier order"
        } else if side == "SALES" || side == "SALE" {
            draft.orderSide = "Customer order"
        }
        switch (row.entryMode ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() {
        case "ITEMIZED", "ITEMISED":
            draft.entryMode = "Itemized"
        case "QUICK":
            draft.entryMode = (type == "PURCHASE" || type == "VENDOR") ? "Quick cost" : "Quick amount"
        default:
            break
        }
        if let lines = row.lines, !lines.isEmpty {
            draft.savedLines = lines.map {
                TradingCaptureLine(
                    itemName: $0.itemName,
                    quantity: $0.quantity ?? "1",
                    unit: $0.unit ?? "pc",
                    unitPrice: $0.unitPrice ?? "",
                    masterId: $0.masterId
                )
            }
            if !draft.entryMode.localizedCaseInsensitiveContains("Item") {
                draft.entryMode = "Itemized"
            }
        }
        if let occurred = row.occurredAt.nilIfBlank {
            draft.occurredAt = String(occurred.prefix(10))
        }
        if let status = row.paymentStatus?.uppercased() {
            switch status {
            case "PAID", "COLLECTED": draft.paymentChoice = "Received"
            case "PENDING", "READY": draft.paymentChoice = "Pay later"
            default: break
            }
        }
    }

    @discardableResult
    private func addPendingLine() -> Bool {
        let name = draft.itemName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return false }
        let qty = draft.quantity.trimmingCharacters(in: .whitespacesAndNewlines).ifBlankDefault("1")
        let lineTax: String? = {
            switch draft.taxMode {
            case "Inclusive": return "INCLUSIVE"
            case "Exclusive": return "EXCLUSIVE"
            default: return nil
            }
        }()
        draft.savedLines.append(
            TradingCaptureLine(
                itemName: name,
                quantity: qty,
                unit: draft.unit.ifBlankDefault("pc"),
                unitPrice: draft.unitPrice,
                masterId: draft.productMasterId,
                taxMode: lineTax,
                gstRate: draft.gstRate.nilIfBlank
            )
        )
        draft.itemName = ""
        draft.quantity = ""
        draft.unitPrice = ""
        draft.productMasterId = nil
        // Keep HSN / GST on the document for the next line unless the next SKU overwrites.
        syncAmountFromLines()
        return true
    }

    private func isSamePendingProduct(incomingName: String, incomingId: String?) -> Bool {
        let pending = draft.itemName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !pending.isEmpty else { return false }
        let cleanIncoming = incomingId.flatMap { id -> String? in
            if id.hasPrefix("local-") || id.hasPrefix("seed-") || id.hasPrefix("channel-") { return nil }
            return id.nilIfBlank
        }
        if let pendingId = draft.productMasterId, let cleanIncoming {
            return pendingId == cleanIncoming
        }
        return pending.caseInsensitiveCompare(incomingName) == .orderedSame
    }

    /** Commit the pending editor row when picking a different SKU so multi-line carts keep prior lines. */
    @discardableResult
    private func commitPendingLineIfDifferentProduct(incomingName: String, incomingId: String?) -> Bool {
        let pending = draft.itemName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !pending.isEmpty else { return false }
        if isSamePendingProduct(incomingName: incomingName, incomingId: incomingId) { return false }
        return addPendingLine()
    }

    private func syncAmountFromLines() {
        if let total = linesTotalRaw { draft.amount = total }
    }

    private func lovOptions(for kind: String) -> [OperatingLovOption] {
        if kind.uppercased() == "OBLIGATION" {
            return obligationLovOptions(kinds: obligationKinds)
        }
        let openAmount = projection?.paymentReadiness?.first(where: { $0.id == draft.parentEventId })?.amount
            ?? draft.amount.nilIfBlank
        let product = allMasters.first(where: {
            $0.id == draft.productMasterId || $0.name.caseInsensitiveCompare(draft.itemName) == .orderedSame
        })
        return buildOperatingLovOptions(
            kind: kind,
            projection: projection,
            channels: projection?.life?.channels ?? [],
            local: [],
            mode: mode,
            openAmount: openAmount,
            productSell: product?.sellPrice,
            productBuy: product?.purchasePrice,
            productMrp: product?.mrp,
            onHandQty: nil,
            returnDirection: draft.returnDirection,
            deliveryDirection: draft.shipmentDirection,
            tableMasters: tableMasters
        )
    }

    private func obligationLovOptions(kinds: [String]) -> [OperatingLovOption] {
        var rows: [OperatingLovOption] = []
        var seen = Set<String>()
        for p in projection?.paymentReadiness ?? [] {
            guard seen.insert(p.id).inserted else { continue }
            var subtitleBits = [p.amount, p.status]
            if let party = p.counterpartyName?.nilIfBlank { subtitleBits.append(party) }
            rows.append(
                OperatingLovOption(
                    id: p.id,
                    name: p.title,
                    kind: "OBLIGATION",
                    subtitle: subtitleBits.joined(separator: " · "),
                    unit: nil
                )
            )
        }
        for a in projection?.activity ?? [] where kinds.contains(a.eventType) {
            guard seen.insert(a.id).inserted else { continue }
            let qtyBit: String? = {
                guard let q = a.quantity?.nilIfBlank else { return nil }
                return "\(q) \(a.unit ?? "")".trimmingCharacters(in: .whitespaces)
            }()
            let subtitle = [a.eventType, a.counterpartyName, a.amount, qtyBit]
                .compactMap { $0?.nilIfBlank }
                .joined(separator: " · ")
            rows.append(
                OperatingLovOption(
                    id: a.id,
                    name: a.title,
                    kind: "OBLIGATION",
                    subtitle: subtitle.nilIfBlank,
                    unit: a.unit
                )
            )
        }
        return rows
    }

    private func applyObligationPayment(_ p: OperatingPaymentPayload) {
        let priorParent = draft.parentEventId
        draft.parentEventId = p.id
        let remaining = p.amount
        if usesTradingSettlementLayout, !remaining.isEmpty {
            draft.amount = TradingQuickAddPolicy.settlementPrefill(
                sourceChanged: priorParent != p.id,
                current: draft.amount,
                previousSuggestion: draft.settlementAmountSuggestion,
                remaining: remaining
            )
            draft.settlementAmountSuggestion = remaining
        } else if draft.amount.isEmpty {
            draft.amount = remaining
        }
        if let c = p.counterpartyName, !c.isEmpty { draft.counterparty = c }
        if draft.title.isEmpty { draft.title = p.title }
        draft.remainingHint = ""
    }

    private func clearTradingSettlementSource() {
        draft.parentEventId = ""
        draft.amount = ""
        draft.counterparty = ""
        draft.settlementAmountSuggestion = nil
    }

    private func refreshTradingSettlementAmount(remaining: String?) {
        guard usesTradingSettlementLayout, !draft.parentEventId.isEmpty, let remaining, !remaining.isEmpty else { return }
        draft.amount = TradingQuickAddPolicy.settlementPrefill(
            sourceChanged: false,
            current: draft.amount,
            previousSuggestion: draft.settlementAmountSuggestion,
            remaining: remaining
        )
        draft.settlementAmountSuggestion = remaining
    }

    @ViewBuilder
    private func settlementBalanceSummary(collection: Bool) -> some View {
        if let row = selectedPaymentRow, !row.amount.isEmpty {
            let outstanding = row.amount
            let original = row.total?.nilIfBlank ?? outstanding
            let title = collection ? "Sale balance" : "Payable balance"
            let originalLabel = collection ? "Original sale" : "Original"
            let settledLabel = collection ? "Previously collected" : "Previously paid"
            let settled = Self.settledSoFar(original: original, outstanding: outstanding)
            let lines: [String] = {
                var out = ["\(originalLabel) · \(currency) \(original)"]
                if let settled, !settled.isEmpty, Self.nonZeroAmount(settled) {
                    out.append("\(settledLabel) · \(currency) \(settled)")
                }
                out.append("Outstanding · \(currency) \(outstanding)")
                return out
            }()
            summaryCard(title, lines)
        }
    }

    private static func settledSoFar(original: String, outstanding: String) -> String? {
        guard let o = Decimal(string: original), let rem = Decimal(string: outstanding) else { return nil }
        let paid = max(0, o - rem)
        return NSDecimalNumber(decimal: paid).stringValue
    }

    private static func nonZeroAmount(_ value: String) -> Bool {
        guard let d = Decimal(string: value) else { return false }
        return d > 0
    }

    private func applyObligationActivity(_ a: OperatingActivityPayload, prefillShipment: Bool) {
        draft.parentEventId = a.id
        if draft.counterparty.isEmpty, let c = a.counterpartyName { draft.counterparty = c }
        if draft.title.isEmpty { draft.title = a.title }
        let activity = projection?.activity ?? []
        let consuming = prefillShipment
            ? TradingDeliveryPrefillPolicy.shipmentConsumingTypes
            : TradingDeliveryPrefillPolicy.consumingTypes(forCaptureMode: mode)
        if !consuming.isEmpty {
            let remaining = TradingDeliveryPrefillPolicy.remainingLines(
                parent: a,
                activity: activity,
                consumingEventTypes: consuming
            )
            if !remaining.isEmpty {
                applyOpenOrderLines(remaining, parentTitle: a.title)
            } else if let q = a.quantity {
                if draft.quantity.isEmpty || prefillShipment { draft.quantity = q }
                let unit = a.unit ?? draft.unit.ifBlankDefault("pc")
                draft.remainingHint = "\(q) \(unit) · \(a.title)"
            } else {
                draft.remainingHint = a.title
            }
        } else if let q = a.quantity {
            if draft.quantity.isEmpty || prefillShipment { draft.quantity = q }
            let unit = a.unit ?? draft.unit.ifBlankDefault("pc")
            draft.remainingHint = "\(q) \(unit) · \(a.title)"
        } else {
            draft.remainingHint = a.title
        }
        if let u = a.unit { draft.unit = u }
        if draft.amount.isEmpty, let amt = a.amount { draft.amount = amt }
    }

    /// Prefill itemized cart from an open ORDER (sale / purchase / dispatch).
    private func applyOpenOrderLinePrefill(_ row: OperatingActivityPayload) {
        if draft.counterparty.isEmpty, let c = row.counterpartyName { draft.counterparty = c }
        if draft.channel.isEmpty, let ch = row.channelName { draft.channel = ch }
        let consuming = TradingDeliveryPrefillPolicy.consumingTypes(forCaptureMode: mode)
        let remaining = TradingDeliveryPrefillPolicy.remainingLines(
            parent: row,
            activity: projection?.activity ?? [],
            consumingEventTypes: consuming.isEmpty ? TradingDeliveryPrefillPolicy.saleConsumingTypes : consuming
        )
        if !remaining.isEmpty {
            applyOpenOrderLines(remaining, parentTitle: row.title)
        } else if let lines = row.lines, !lines.isEmpty {
            // Fully consumed — keep amount from browser but leave cart empty.
            draft.savedLines = []
            draft.remainingHint = row.title
        } else if let amt = row.estimatedAmount ?? row.amount, draft.amount.isEmpty {
            draft.amount = amt
        }
    }

    private func applyOpenOrderLines(_ remaining: [TradingCaptureLine], parentTitle: String) {
        let enriched = remaining.map { enrichOpenOrderLineFromMaster($0) }
        draft.savedLines = enriched
        if mode.uppercased() == "PURCHASE" {
            draft.entryMode = "Itemized"
        } else if mode.uppercased() == "SALE" {
            draft.entryMode = "Itemized"
        }
        draft.quantity = TradingDeliveryPrefillPolicy.sumLineQty(enriched)
        enriched.first.map { draft.unit = $0.unit }
        draft.remainingHint = "\(draft.quantity) \(draft.unit.ifBlankDefault("pc")) · \(parentTitle)"
        // Clear the pending editor so the cart list is the source of truth.
        draft.itemName = ""
        draft.unitPrice = ""
        draft.productMasterId = nil
        // Document HSN + GST chips from the first enriched line (same as product LOV pick).
        if let first = enriched.first {
            let probe = OperatingLovOption(
                id: first.masterId ?? "",
                name: first.itemName,
                kind: "PRODUCT",
                unit: first.unit,
                sellPrice: first.unitPrice,
                purchasePrice: first.unitPrice,
                hsn: nil,
                gstRate: first.gstRate
            )
            let master = resolveProductMasterForPrefill(option: probe, masters: allMasters)
            let option = OperatingLovOption(
                id: master?.id.nilIfBlank ?? first.masterId ?? "",
                name: first.itemName,
                kind: "PRODUCT",
                unit: first.unit,
                sellPrice: first.unitPrice,
                purchasePrice: first.unitPrice,
                hsn: master?.hsn,
                gstRate: first.gstRate ?? master?.gstRate,
                salePriceIncludesGst: master?.salePriceIncludesGst,
                purchasePriceIncludesGst: master?.purchasePriceIncludesGst
            )
            applyProductMasterPrefill(master: master, option: option)
        }
        syncAmountFromLines()
    }

    private func enrichOpenOrderLineFromMaster(_ line: TradingCaptureLine) -> TradingCaptureLine {
        let probe = OperatingLovOption(
            id: line.masterId ?? "",
            name: line.itemName,
            kind: "PRODUCT",
            unit: line.unit,
            sellPrice: line.unitPrice,
            purchasePrice: line.unitPrice
        )
        guard let master = resolveProductMasterForPrefill(option: probe, masters: allMasters) else {
            return line
        }
        var out = line
        if let mid = master.id.nilIfBlank { out.masterId = mid }
        if let rate = master.gstRate?.nilIfBlank { out.gstRate = rate }
        let purchase = mode.uppercased() == "PURCHASE"
        let includes = (purchase ? master.purchasePriceIncludesGst : master.salePriceIncludesGst)?
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .uppercased()
        switch includes {
        case "YES": out.taxMode = "Inclusive"
        case "NO": out.taxMode = "Exclusive"
        default: break
        }
        return out
    }

    @ViewBuilder
    private var deliveryLineCart: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Deliver now").font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
            ForEach($draft.savedLines) { $line in
                VStack(alignment: .leading, spacing: 6) {
                    Text(line.itemName).font(.system(size: 13, weight: .semibold)).foregroundStyle(.white)
                    HStack {
                        Text("Qty now").font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
                        TextField("Qty", text: $line.quantity)
                            .keyboardType(.decimalPad)
                            .textFieldStyle(.plain)
                            .padding(8)
                            .background(Color(red: 0.09, green: 0.11, blue: 0.15))
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .foregroundStyle(.white)
                        Text(line.unit).font(.system(size: 11)).foregroundStyle(Color.white.opacity(0.55))
                    }
                }
                .padding(10)
                .background(Color(red: 0.09, green: 0.11, blue: 0.15))
                .clipShape(RoundedRectangle(cornerRadius: 10))
            }
        }
    }

    private func applyLov(kind: String, option: OperatingLovOption) {
        if OperatingLovSeeds.isCustomSentinel(option) {
            lovKind = nil
            typeInKind = kind
            return
        }
        switch kind.uppercased() {
        case "PRODUCT":
            commitPendingLineIfDifferentProduct(incomingName: option.name, incomingId: option.id)
            draft.itemName = option.name
            let id = option.id
            draft.productMasterId = (id.hasPrefix("local-") || id.hasPrefix("seed-") || id.hasPrefix("channel-"))
                ? nil
                : id.nilIfBlank
            if let u = option.unit?.nilIfBlank { draft.unit = u }
            if draft.quantity.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                draft.quantity = "1"
            }
            // Catalogue table + projection — HSN/GST live on MASTER even when EVENT duplicate lacks them.
            let master = resolveProductMasterForPrefill(
                option: option,
                masters: allMasters
            )
            applyProductMasterPrefill(master: master, option: option)
            if let masterId = master?.id.nilIfBlank,
               !masterId.hasPrefix("local-"),
               !masterId.hasPrefix("seed-"),
               !masterId.hasPrefix("channel-") {
                draft.productMasterId = masterId
            }
            if draft.title.isEmpty { draft.title = option.name }
            syncAmountFromLines()
        case OperatingLovKind.expensePayee:
            draft.counterparty = option.name
        case "BUYER", "CUSTOMER", "SUPPLIER", "PAYEE", "STAFF":
            draft.counterparty = option.name
        case "CHANNEL", "LOCATION":
            if kind.uppercased() == "LOCATION", mode.uppercased() == "TRANSFER" {
                if draft.location.isEmpty { draft.location = option.name }
                else { draft.locationTo = option.name }
            } else if kind.uppercased() == "LOCATION" {
                draft.location = option.name
            } else {
                draft.channel = option.name
            }
        case "UOM":
            draft.unit = option.unit ?? option.name
        case "PAYMENT_METHOD":
            draft.method = option.name
        case "PAYMENT_TERMS":
            draft.paymentTerms = option.name
        case "CARRIER":
            draft.carrier = option.name
        case "STOCK_REASON":
            draft.stockReason = option.name
        case "RETURN_REASON":
            draft.returnReason = option.name
        case "REASON":
            if mode.uppercased() == "HOLD" { draft.note = option.name }
            else { draft.note = option.name }
        case "NOTE":
            draft.note = option.name
        case "EXPENSE_TYPE", "EXPENSE_CATEGORY":
            draft.expenseCategory = option.name
            draft.expenseGroup = option.name.split(separator: "·").first.map {
                String($0).trimmingCharacters(in: .whitespacesAndNewlines)
            } ?? option.name
        case "AMOUNT_NOW", "DOCUMENT_AMOUNT":
            if let amt = option.detailAmount?.nilIfBlank {
                if kind.uppercased() == "AMOUNT_NOW", draft.paymentChoice.lowercased() == "part paid" {
                    draft.receivedAmount = amt
                } else {
                    draft.amount = amt
                }
            }
        case "LINE_QTY", "STOCK_QTY":
            if let qty = option.detailAmount?.nilIfBlank {
                draft.quantity = qty
            } else if option.name.contains(where: \.isNumber) {
                draft.quantity = option.name.filter { $0.isNumber || $0 == "." }
            }
        case "PRICE":
            if let price = option.detailAmount?.nilIfBlank { draft.unitPrice = price }
        case "SALES_ORDER", "PURCHASE_ORDER", "OPEN_ORDERS",
             "PENDING_DELIVERIES", "RETURNABLE", "PENDING_REQUESTS",
             "OPEN_INVOICES", "OPEN_PAYABLES", "LINKED_SOURCE":
            if
                usesTradingSettlementLayout,
                mode.uppercased() == "COLLECTION" || mode.uppercased() == "PAYMENT",
                ["OPEN_INVOICES", "OPEN_PAYABLES"].contains(kind.uppercased()),
                let pay = projection?.paymentReadiness?.first(where: { $0.id == option.id })
            {
                applyObligationPayment(pay)
            } else {
                draft.parentEventId = option.id
                if let amt = option.detailAmount?.nilIfBlank,
                   ["OPEN_INVOICES", "OPEN_PAYABLES"].contains(kind.uppercased()) {
                    draft.amount = amt
                }
                if let act = projection?.activity?.first(where: { $0.id == option.id }) {
                    applyObligationActivity(
                        act,
                        prefillShipment: kind.uppercased() == OperatingLovKind.pendingDeliveries
                            && (mode.uppercased() == "SHIPMENT" || mode.uppercased() == "DELIVERY")
                    )
                } else if let pay = projection?.paymentReadiness?.first(where: { $0.id == option.id }) {
                    applyObligationPayment(pay)
                } else if draft.title.isEmpty {
                    draft.title = option.name
                }
            }
        case "OBLIGATION":
            if let pay = projection?.paymentReadiness?.first(where: { $0.id == option.id }) {
                applyObligationPayment(pay)
            } else if let act = projection?.activity?.first(where: { $0.id == option.id }) {
                applyObligationActivity(act, prefillShipment: obligationPrefillShipment)
            } else {
                draft.parentEventId = option.id
                if draft.title.isEmpty { draft.title = option.name }
            }
        default:
            break
        }
        lovKind = nil
    }

    private func applyProductMasterPrefill(master: OperatingMasterPayload?, option: OperatingLovOption? = nil) {
        if let rate = (option?.gstRate ?? master?.gstRate)?.nilIfBlank {
            draft.gstRate = rate
        }
        if let hsn = (option?.hsn ?? master?.hsn)?.nilIfBlank {
            draft.hsn = hsn
        }
        let purchase = mode.uppercased() == "PURCHASE"
        let includes = (purchase
            ? (option?.purchasePriceIncludesGst ?? master?.purchasePriceIncludesGst)
            : (option?.salePriceIncludesGst ?? master?.salePriceIncludesGst))?
            .trimmingCharacters(in: .whitespacesAndNewlines)
            .uppercased()
        switch includes {
        case "YES": draft.taxMode = "Inclusive"
        case "NO": draft.taxMode = "Exclusive"
        default:
            // Keep business default already seeded on the form.
            break
        }
        // Always apply catalogue price on product pick when the SKU has one.
        let candidates: [String?] = purchase
            ? [option?.purchasePrice, master?.purchasePrice]
            : [option?.sellPrice, master?.sellPrice, option?.mrp, master?.mrp]
        for source in candidates {
            let raw = source?
                .replacingOccurrences(of: "₹", with: "")
                .trimmingCharacters(in: .whitespacesAndNewlines)
            guard let raw, !raw.isEmpty, !Self.isZeroPrice(raw) else { continue }
            let plain = BusinessSetupAmountFormatting.plainAmount(raw)
            draft.unitPrice = currency.uppercased() == "INR"
                ? BusinessSetupAmountFormatting.formatIndianAmount(plain)
                : plain
            break
        }
        draft.highlightSupply = false
        draft.highlightGstRate = false
    }

    private static func priceFieldEmpty(_ raw: String) -> Bool {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty || isZeroPrice(trimmed)
    }

    private static func isZeroPrice(_ raw: String) -> Bool {
        let plain = BusinessSetupAmountFormatting.plainAmount(
            raw.replacingOccurrences(of: "₹", with: "")
                .trimmingCharacters(in: .whitespacesAndNewlines)
        )
        guard !plain.isEmpty, let value = Decimal(string: plain) else { return plain.isEmpty }
        return value == 0
    }

    // Local time, not UTC: the DatePicker displays local days and
    // `APIClient.normalizeOperatingOccurredAt` reads `yyyy-MM-dd` as local — UTC here made every
    // early-morning capture (IST 00:00–05:30) post yesterday's date. Mirror
    // TradingMastersSheetHost.isoDay. Same for the month picker (month boundaries are local).
    private static let isoDayFormatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    private static let isoMonthFormatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-01"
        return f
    }()

    private static func parseISODate(_ raw: String) -> Date? {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        let day = String(trimmed.prefix(10))
        return isoDayFormatter.date(from: day)
    }

    private static func formatISODate(_ date: Date) -> String {
        isoDayFormatter.string(from: date)
    }

    private static func parseISOMonth(_ raw: String) -> Date? {
        parseISODate(raw)
    }

    private static func formatISOMonth(_ date: Date) -> String {
        isoMonthFormatter.string(from: date)
    }

    /// API `occurredAt` requires ISO-8601 datetime with offset (`z.string().datetime({ offset: true })`).
    /// UI stores `yyyy-MM-dd`; convert like APK `occurredAtValue` (today → nil → server now).
    /// Prefer `DateFormatter` `XXX` (colon offset) — `ISO8601DateFormatter` can emit `+0530` which Zod rejects.
    private static func wireOccurredAt(_ raw: String?) -> String? {
        APIClient.normalizeOperatingOccurredAt(raw)
    }

    private func createMaster(kind: String, name: String, unit: String?, conversion: String?) async {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        let masterKind: String = {
            switch kind.uppercased() {
            case "BUYER", "CUSTOMER":
                return isDistribution ? "DEALER" : "BUYER"
            case "SUPPLIER":
                return isDistribution ? "PRINCIPAL" : "SUPPLIER"
            case "UOM": return "UOM"
            default: return "PRODUCT"
            }
        }()
        let partyKind = ["BUYER", "CUSTOMER", "SUPPLIER", "DEALER", "PRINCIPAL", "VENDOR"].contains(masterKind)
        let tableKind = partyKind || ["PRODUCT", "SKU", "WAREHOUSE", "LOCATION", "UOM", "CHANNEL"].contains(masterKind)
        do {
            var optionId = "local-\(trimmed)"
            // Table masters (parties / SKU / godown) so peers see them via listOperatingMasters —
            // not EVENT-only UPDATE under the invitee's home company.
            if tableKind, let companyId = projection?.companyId?.trimmingCharacters(in: .whitespacesAndNewlines),
               !companyId.isEmpty {
                let created = try await APIClient.shared.createOperatingMaster(
                    companyId: companyId,
                    body: OperatingMasterCreateBody(
                        kind: masterKind,
                        name: trimmed,
                        momentId: momentId,
                        unit: unit,
                        conversionToBase: conversion
                    ),
                    idempotencyKey: UUID().uuidString
                )
                if !created.id.isEmpty { optionId = created.id }
                await loadTableMasters()
            } else {
                _ = try await APIClient.shared.recordOperatingEvent(
                    momentId: momentId,
                    eventType: "UPDATE",
                    title: trimmed,
                    amount: nil,
                    counterpartyName: partyKind ? trimmed : nil,
                    unit: unit,
                    itemName: masterKind == "PRODUCT" ? trimmed : nil,
                    masterKind: masterKind,
                    conversionToBase: conversion,
                    idempotencyKey: UUID().uuidString
                )
            }
            applyLov(
                kind: kind,
                option: OperatingLovOption(
                    id: optionId,
                    name: trimmed,
                    kind: kind.uppercased(),
                    subtitle: unit.map { "Base unit: \($0)" },
                    unit: unit
                )
            )
        } catch {
            errors = [error.localizedDescription]
            lovKind = nil
        }
    }

    private func submit() async {
        errors = []
        fieldErrors = [:]
        if tradingQa {
            let found = DistributionCaptureValidation.validate(validationInput)
            if !found.isEmpty {
                fieldErrors = found
                onValidationFailed()
                return
            }
        }
        let title = draft.title.trimmingCharacters(in: .whitespacesAndNewlines)
        let resolvedTitle: String = {
            if !title.isEmpty { return title }
            if !draft.itemName.isEmpty { return draft.itemName }
            if !draft.counterparty.isEmpty { return "\(mode.capitalized) · \(draft.counterparty)" }
            return mode.capitalized
        }()

        if mode.uppercased() == "RETURN",
           draft.returnReason.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors = ["Return reason is required"]
            return
        }
        if ["COLLECTION", "PAYMENT", "HOLD"].contains(mode.uppercased()),
           draft.parentEventId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors = ["Linked source is required"]
            return
        }
        if mode.uppercased() == "HOLD",
           draft.note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors = ["Hold reason is required"]
            return
        }
        if mode.uppercased() == "TRANSFER" {
            let from = draft.location.trimmingCharacters(in: .whitespacesAndNewlines)
            let to = draft.locationTo.trimmingCharacters(in: .whitespacesAndNewlines)
            if from.isEmpty || to.isEmpty {
                errors = ["From and To locations are required"]
                return
            }
            if from.caseInsensitiveCompare(to) == .orderedSame {
                errors = ["From and To must be different locations"]
                return
            }
            if draft.quantity.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                errors = ["Transfer quantity is required"]
                return
            }
        }
        if mode.uppercased() == "APPROVAL",
           draft.parentEventId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors = ["Pick a pending item to decide"]
            return
        }
        if mode.uppercased() == "APPROVAL",
           draft.approvalChoice == "Reject",
           draft.note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            errors = ["Reject reason is required"]
            return
        }
        if ["SALE", "PURCHASE"].contains(mode.uppercased()),
           projection?.gstTracking == "YES",
           draft.taxMode == "Inclusive" || draft.taxMode == "Exclusive" {
            var blocked: [String] = []
            if draft.supplyChoice != "INTRA" && draft.supplyChoice != "INTER" {
                draft.highlightSupply = true
                blocked.append("Confirm whether this supply is inside your state or outside it.")
            } else {
                draft.highlightSupply = false
            }
            let ratePlain = BusinessSetupAmountFormatting.plainAmount(draft.gstRate)
            if ratePlain.isEmpty || (Decimal(string: ratePlain) ?? 0) <= 0 {
                draft.highlightGstRate = true
                blocked.append("Choose a GST rate before saving.")
            } else {
                draft.highlightGstRate = false
            }
            if !blocked.isEmpty {
                errors = blocked
                return
            }
        }

        if mode.uppercased() == "SALE" {
            let itemized = draft.entryMode.localizedCaseInsensitiveContains("Item")
            let pendingName = draft.itemName.trimmingCharacters(in: .whitespacesAndNewlines)
            if itemized {
                let hasLines = !draft.savedLines.isEmpty || !pendingName.isEmpty
                if !hasLines {
                    failField("Add at least one item.")
                    return
                }
                func lineOk(name: String, quantity: String, unit: String, unitPrice: String) -> Bool {
                    let qty = Decimal(string: quantity.trimmingCharacters(in: .whitespacesAndNewlines)) ?? 0
                    let price = Decimal(string: BusinessSetupAmountFormatting.plainAmount(unitPrice)) ?? 0
                    return !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                        && qty > 0
                        && !unit.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                        && price > 0
                }
                let savedBad = draft.savedLines.contains {
                    !lineOk(name: $0.itemName, quantity: $0.quantity, unit: $0.unit, unitPrice: $0.unitPrice)
                }
                let pendingBad = !pendingName.isEmpty && !lineOk(
                    name: pendingName,
                    quantity: draft.quantity.ifBlankDefault("1"),
                    unit: draft.unit.ifBlankDefault("pc"),
                    unitPrice: draft.unitPrice
                )
                if savedBad || pendingBad {
                    failField("Each item needs a name, quantity, unit, and price.")
                    return
                }
            } else {
                let plain = BusinessSetupAmountFormatting.plainAmount(draft.amount)
                if plain.isEmpty || (Decimal(string: plain) ?? 0) <= 0 {
                    failField("Amount is required.")
                    return
                }
            }
            let channels = (projection?.life?.channels ?? []).filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            let hasChannelMasters = (projection?.masters ?? []).contains {
                $0.kind.caseInsensitiveCompare("CHANNEL") == .orderedSame
                    && !$0.name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            }
            if (channels.isEmpty == false || hasChannelMasters),
               draft.channel.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                failField("Sales channel is required.")
                return
            }
            let pay = draft.paymentChoice.lowercased()
            let settled = pay == "received" || pay == "paid"
            if !settled {
                if draft.counterparty.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    failField("A named buyer is required when a balance remains.")
                    return
                }
                if draft.dueAt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    failField("Due date is required when a balance remains.")
                    return
                }
            }
        }

        submitting = true
        defer { submitting = false }
        onSaveStarted()

        if mode.uppercased() == "APPROVAL" {
            let decision = draft.approvalChoice.lowercased().hasPrefix("reject") ? "REJECTED" : "APPROVED"
            do {
                _ = try await APIClient.shared.decideOperatingEvent(
                    momentId: momentId,
                    eventId: draft.parentEventId,
                    decision: decision
                )
                confirm = "Decision saved"
                onSaved()
            } catch {
                errors = [error.localizedDescription]
                onSaveFailed(error.localizedDescription)
            }
            return
        }

        if draft.entryMode.localizedCaseInsensitiveContains("Item"), let total = linesTotalRaw {
            draft.amount = total
        }

        // Line taxMode is INCLUSIVE|EXCLUSIVE only — never NOT_CONFIGURED (Zod rejects it).
        let taxOnWire = taxModeWire == "INCLUSIVE" || taxModeWire == "EXCLUSIVE"
        let wireGstRate = taxOnWire
            ? BusinessSetupAmountFormatting.plainAmount(draft.gstRate).nilIfBlank
            : nil
        var lines: [(itemName: String, quantity: String?, unit: String?, unitPrice: String?, masterId: String?, taxMode: String?, gstRate: String?)] = draft.savedLines.map {
            let rawTax = ($0.taxMode ?? (taxOnWire ? taxModeWire : nil))?.uppercased()
            let lineTax = (rawTax == "INCLUSIVE" || rawTax == "EXCLUSIVE") ? rawTax : nil
            let lineRate = lineTax == nil
                ? nil
                : (BusinessSetupAmountFormatting.plainAmount($0.gstRate ?? "").nilIfBlank ?? wireGstRate)
            return (
                $0.itemName,
                BusinessSetupAmountFormatting.plainAmount($0.quantity).nilIfBlank ?? $0.quantity,
                $0.unit,
                BusinessSetupAmountFormatting.plainAmount($0.unitPrice).nilIfBlank,
                $0.masterId,
                lineTax,
                lineRate
            )
        }
        let pending = draft.itemName.trimmingCharacters(in: .whitespacesAndNewlines)
        if !pending.isEmpty {
            lines.append((
                pending,
                BusinessSetupAmountFormatting.plainAmount(draft.quantity).nilIfBlank ?? "1",
                draft.unit.nilIfBlank,
                BusinessSetupAmountFormatting.plainAmount(draft.unitPrice).nilIfBlank,
                draft.productMasterId,
                taxOnWire ? taxModeWire : nil,
                wireGstRate
            ))
        }

        let stockAction: String? = {
            switch mode.uppercased() {
            case "STOCK": return draft.stockAction
            case "TRANSFER": return "TRANSFER"
            default: return nil
            }
        }()

        let contract: OperatingContractInput? = {
            var c = OperatingContractInput()
            c.entryMode = Self.entryModeWire(draft.entryMode)
            let purchaseItemized = mode.uppercased() == "PURCHASE"
                && draft.entryMode.localizedCaseInsensitiveContains("Item")
            let purchaseNorm: TradingQuickAddPolicy.NormalizedPurchasePayload? =
                mode.uppercased() == "PURCHASE"
                ? TradingQuickAddPolicy.normalizePurchasePayload(
                    itemized: purchaseItemized,
                    paymentLabelOrWire: draft.paymentChoice,
                    receiptLabelOrWire: draft.receiptState,
                    receivedAmount: BusinessSetupAmountFormatting.plainAmount(draft.receivedAmount).nilIfBlank,
                    quantityReceived: BusinessSetupAmountFormatting.plainAmount(draft.quantityReceived).nilIfBlank,
                    promisedAt: draft.goodsDueAt.nilIfBlank
                )
                : nil
            let expenseNorm: TradingQuickAddPolicy.NormalizedExpensePayload? =
                mode.uppercased() == "SPEND"
                ? TradingQuickAddPolicy.normalizeExpensePayload(
                    paymentLabelOrWire: draft.paymentChoice,
                    counterparty: draft.counterparty,
                    receivedAmount: BusinessSetupAmountFormatting.plainAmount(draft.receivedAmount).nilIfBlank,
                    dueAt: draft.dueAt.nilIfBlank
                )
                : nil
            c.paymentState = mode.uppercased() == "PURCHASE"
                ? purchaseNorm?.paymentState
                : mode.uppercased() == "SPEND"
                ? expenseNorm?.paymentState
                : Self.paymentStateWire(
                    choice: draft.paymentChoice,
                    mode: mode,
                    receiptState: draft.receiptState
                )
            c.receiptState = mode.uppercased() == "PURCHASE" ? purchaseNorm?.receiptState : nil
            c.receivedAmount = mode.uppercased() == "PURCHASE"
                ? purchaseNorm?.receivedAmount
                : mode.uppercased() == "SPEND"
                ? expenseNorm?.receivedAmount
                : BusinessSetupAmountFormatting.plainAmount(draft.receivedAmount).nilIfBlank
            c.stockAction = stockAction
            c.stockReason = stockReasonWire
            c.expenseCategory = mode.uppercased() == "SPEND" ? draft.expenseCategory.nilIfBlank : nil
            c.taxMode = taxModeWire ?? "NOT_CONFIGURED"
            c.returnReason = draft.returnReason.nilIfBlank
            // Wire codes, not chip labels (mirror APK buildDraft): 'CUSTOMER'|'SUPPLIER' /
            // 'TO_STOCK'|'NOT_RETURNED'|'PENDING_INSPECTION' — labels 400 at the zod schema.
            c.returnDirection = mode.uppercased() == "RETURN"
                ? (draft.returnDirection.localizedCaseInsensitiveContains("Supplier") ? "SUPPLIER" : "CUSTOMER")
                : nil
            c.goodsOutcome = mode.uppercased() == "RETURN" ? goodsOutcomeWire : nil
            let taxOn = taxModeWire == "INCLUSIVE" || taxModeWire == "EXCLUSIVE"
            c.gstRate = taxOn ? BusinessSetupAmountFormatting.plainAmount(draft.gstRate).nilIfBlank : nil
            c.taxJurisdiction = taxOn
                ? (draft.supplyChoice == "INTRA" || draft.supplyChoice == "INTER" ? draft.supplyChoice : nil)
                : nil
            c.ownership = ["STOCK", "TRANSFER", "PURCHASE"].contains(mode.uppercased())
                ? (draft.ownership.lowercased().hasPrefix("consign") ? "CONSIGNMENT" : "OWNED")
                : nil
            c.locationName = draft.location.nilIfBlank
            // DST-QA contract extras (Trading + Distribution share the backend trading contract).
            switch mode.uppercased() {
            case "COLLECTION", "PAYMENT":
                c.paymentMethod = DistributionQuickAddCopy.paymentMethodCode(draft.method)
                c.paymentReference = draft.paymentReference.nilIfBlank
            case "SPEND":
                c.paymentMethod = DistributionQuickAddCopy.paymentMethodCode(draft.method)
                c.paymentReference = draft.paymentReference.nilIfBlank
                c.expenseSubcategory = draft.spendDetail ? draft.expenseCategory.nilIfBlank : nil
                c.purpose = draft.spendDetail ? draft.purpose.nilIfBlank : nil
            case "BUDGET", "TARGET":
                c.budgetPeriodKind = "MONTH"
            default:
                break
            }
            if mode.uppercased() == "TRANSFER" {
                c.transferFromName = draft.location.nilIfBlank
                c.transferToName = draft.locationTo.nilIfBlank
            }
            // 'SALES'|'PURCHASE' on the wire — the "Customer order"/"Supplier order" chips 400 as labels.
            c.orderSide = mode.uppercased() == "ORDER"
                ? (draft.orderSide.localizedCaseInsensitiveContains("Supplier") ? "PURCHASE" : "SALES")
                : nil
            if mode.uppercased() == "ORDER" {
                c.orderStatus = orderStatusWire(draft.activityStatus)
            }
            if mode.uppercased() == "SHIPMENT" || mode.uppercased() == "DELIVERY" {
                c.shipmentStatus = shipmentStatusWire(draft.activityStatus)
                c.orderSide = draft.shipmentDirection.localizedCaseInsensitiveContains("Incoming") ? "PURCHASE" : "SALES"
            }
            if mode.uppercased() == "HOLD" {
                c.holdStatus = draft.holdAction.lowercased().contains("no") ? "RELEASED" : "HELD"
                c.holdReason = draft.note.nilIfBlank
                // "HELD" is not a valid shipmentStatus code — holdStatus/holdReason carry the
                // freeze (mirror APK, which passes the dispatch's existing status or nil).
            }
            // QA-04 — itemized SALE delivery signal (does not post stock).
            if mode.uppercased() == "SALE",
               draft.entryMode.localizedCaseInsensitiveContains("Item") {
                c.goodsStatus = saleGoodsStatusWire
                if saleGoodsStatusWire == "PARTIAL" {
                    c.quantityReceived = BusinessSetupAmountFormatting.plainAmount(draft.quantityReceived).nilIfBlank
                }
                if saleGoodsStatusWire != "DELIVERED" {
                    c.promisedAt = draft.goodsDueAt.nilIfBlank ?? draft.occurredAt.nilIfBlank
                }
            }
            if mode.uppercased() == "PURCHASE" {
                c.quantityReceived = purchaseNorm?.quantityReceived
                c.promisedAt = purchaseNorm?.promisedAt
                if purchaseNorm?.paymentState == "PAID" {
                    c.receivedAmount = effectiveAmount
                }
            }
            if !draft.fxNote.isEmpty {
                let note = draft.fxNote.trimmingCharacters(in: .whitespacesAndNewlines)
                // Currency code when 3 letters; otherwise leave as note-only (no FX rate required).
                if note.count == 3, note.allSatisfy(\.isLetter) {
                    c.originalCurrency = note.uppercased()
                }
            }
            return c
        }()

        let noteParts = [
            draft.note.nilIfBlank,
            draft.method.nilIfBlank.map { "Method: \($0)" },
            draft.carrier.nilIfBlank.map { "Carrier: \($0)" },
            mode.uppercased() == "HOLD" ? "\(draft.holdTarget) · \(draft.holdAction)" : nil,
            mode.uppercased() == "RETURN" ? "\(draft.returnDirection) · \(draft.goodsMovement)" : nil,
            mode.uppercased() == "SPEND" && draft.spendDetail
                ? "Group: \(draft.expenseGroup)"
                : nil,
        ].compactMap { $0 }

        let holdEventType = draft.holdTarget == "Dispatch" ? "SHIPMENT" : "ORDER"
        let revises: String? = {
            if let explicit = revisesEventId?.nilIfBlank { return explicit }
            if mode.uppercased() == "HOLD" { return draft.parentEventId.nilIfBlank }
            return nil
        }()
        let parentForPost: String? = mode.uppercased() == "HOLD" ? nil : draft.parentEventId.nilIfBlank

        do {
            _ = try await APIClient.shared.recordOperatingEvent(
                momentId: momentId,
                eventType: mode.uppercased() == "HOLD" ? holdEventType : postEventType,
                title: resolvedTitle,
                amount: effectiveAmount,
                note: noteParts.isEmpty ? nil : noteParts.joined(separator: " · "),
                channelName: draft.channel.nilIfBlank,
                counterpartyName: (
                    mode.uppercased() == "SPEND"
                        ? TradingQuickAddPolicy.normalizeExpensePayload(
                            paymentLabelOrWire: draft.paymentChoice,
                            counterparty: draft.counterparty,
                            receivedAmount: BusinessSetupAmountFormatting.plainAmount(draft.receivedAmount).nilIfBlank,
                            dueAt: draft.dueAt.nilIfBlank
                        ).counterpartyName
                        : draft.counterparty.nilIfBlank
                ),
                paymentStatus: needsPaymentStatus ? paymentApiStatus : nil,
                occurredAt: Self.wireOccurredAt(draft.occurredAt),
                parentEventId: parentForPost,
                quantity: BusinessSetupAmountFormatting.plainAmount(draft.quantity).nilIfBlank,
                unit: draft.unit.nilIfBlank,
                itemName: draft.itemName.nilIfBlank ?? draft.savedLines.first?.itemName,
                unitPrice: BusinessSetupAmountFormatting.plainAmount(draft.unitPrice).nilIfBlank,
                masterKind: relationshipMasterKind,
                revisesEventId: revises,
                dueAt: mode.uppercased() == "SPEND"
                    ? TradingQuickAddPolicy.normalizeExpensePayload(
                        paymentLabelOrWire: draft.paymentChoice,
                        counterparty: draft.counterparty,
                        receivedAmount: BusinessSetupAmountFormatting.plainAmount(draft.receivedAmount).nilIfBlank,
                        dueAt: draft.dueAt.nilIfBlank
                    ).dueAt
                    : draft.dueAt.nilIfBlank,
                contract: contract,
                lineItems: lines.isEmpty ? nil : lines,
                metricCode: draft.metricCode.nilIfBlank,
                // Order / shipment status rides in contract.orderStatus / contract.shipmentStatus —
                // the top-level activityStatus enum rejects the chip labels (mirror APK: nil here).
                activityStatus: nil,
                revisionKind: ["BUDGET", "TARGET"].contains(mode.uppercased()) ? draft.revisionKind.nilIfBlank : nil,
                idempotencyKey: idempotencyKey,
                periodStart: draft.periodStart.nilIfBlank
            )
            idempotencyKey = UUID().uuidString
            confirm = "Saved \(resolvedTitle)"
            onSaved()
        } catch {
            // Keep `idempotencyKey`: a retry of this draft must dedupe server-side.
            failField(error.localizedDescription)
            onSaveFailed(error.localizedDescription)
        }
    }

    private var taxModeWire: String? {
        switch draft.taxMode.lowercased() {
        case "inclusive": return "INCLUSIVE"
        case "exclusive": return "EXCLUSIVE"
        case "not configured", "none": return "NOT_CONFIGURED"
        default: return draft.taxMode.nilIfBlank
        }
    }

    /// APK `buildDraft` — server only accepts QUICK | ITEMIZED.
    private static func entryModeWire(_ label: String) -> String? {
        let raw = label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if raw.isEmpty { return nil }
        if raw.contains("item") { return "ITEMIZED" }
        if raw.contains("quick") { return "QUICK" }
        if raw == "itemized" || raw == "itemised" { return "ITEMIZED" }
        if raw == "quick" || raw == "quick amount" || raw == "quick sale" { return "QUICK" }
        return nil
    }

    /// APK `buildDraft` — server only accepts RECEIVED | PART_PAID | PAY_LATER | PAID.
    private static func paymentStateWire(choice: String, mode: String, receiptState: String) -> String? {
        let raw = choice.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if mode.uppercased() == "PURCHASE" {
            if raw == "paid" || raw == "received" { return "PAID" }
            if raw.contains("part") { return "PART_PAID" }
            if raw.contains("later") || raw.contains("pending") { return "PAY_LATER" }
            // Fall back from receipt chips when paymentChoice was left default.
            let receipt = receiptState.lowercased()
            if receipt.contains("fully") || receipt.contains("received now") { return "PAID" }
            if receipt.contains("part") { return "PART_PAID" }
            return "PAY_LATER"
        }
        if raw == "received" || raw == "paid" || raw == "walk-in" || raw == "fully paid" {
            return "RECEIVED"
        }
        if raw.contains("part") { return "PART_PAID" }
        if raw.contains("later") || raw.contains("credit") || raw.contains("pending") {
            return "PAY_LATER"
        }
        return raw.isEmpty ? nil : "PAY_LATER"
    }

    /// Server receiptState: RECEIVED | PART_RECEIVED | AWAITING.
    private static func receiptStateWire(_ label: String) -> String? {
        let raw = label.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if raw.isEmpty { return nil }
        if raw.contains("fully") || raw == "received" || raw.contains("received now") {
            return "RECEIVED"
        }
        if raw.contains("part") { return "PART_RECEIVED" }
        if raw.contains("await") || raw.contains("later") { return "AWAITING" }
        return nil
    }

    /// QA-04 itemized SALE — DELIVERED | PARTIAL | LATER
    private var saleGoodsStatusWire: String {
        let label = draft.goodsStatusLabel.lowercased()
        if label.contains("fully") { return "DELIVERED" }
        if label.contains("partial") { return "PARTIAL" }
        return "LATER"
    }

    // MARK: - DST-QA helpers

    /// Change detector for the Discard overlay (`71:17913`). Mode switches alone are not edits.
    private var draftSignature: String {
        [
            draft.title, draft.amount, draft.note, draft.counterparty, draft.receivedAmount,
            draft.parentEventId, draft.quantity, draft.itemName, draft.unitPrice, draft.paymentReference,
            draft.purpose, draft.returnReason, draft.dueAt, String(draft.savedLines.count),
        ].joined(separator: "\u{1F}")
    }

    /// Open receivable / payable / returnable source exists for the current mode.
    private var hasOpenSource: Bool {
        switch mode.uppercased() {
        case "COLLECTION":
            return (projection?.paymentReadiness ?? []).contains { $0.relevance.uppercased() == "RECEIVABLE" }
        case "PAYMENT", "REIMBURSE":
            return (projection?.paymentReadiness ?? []).contains { $0.relevance.uppercased() == "PAYABLE" }
        case "RETURN":
            let customer = TradingReturnableSources.isCustomerReturn(draft.returnDirection)
            return (projection?.activity ?? []).contains {
                TradingReturnableSources.isEligible(
                    eventType: $0.eventType,
                    orderSide: $0.orderSide,
                    status: $0.status,
                    orderStatus: $0.orderStatus,
                    approvalStatus: $0.approvalStatus,
                    quantity: $0.quantity,
                    amount: $0.amount,
                    estimatedAmount: $0.estimatedAmount,
                    customerReturn: customer
                )
            }
        default:
            return true
        }
    }

    private var validationInput: DistributionCaptureValidation.Input {
        DistributionCaptureValidation.Input(
            mode: mode,
            amount: effectiveAmount ?? "",
            party: draft.counterparty,
            paymentChoice: draft.paymentChoice,
            receivedAmount: draft.receivedAmount,
            parentId: draft.parentEventId,
            hasOpenSource: hasOpenSource,
            method: draft.method,
            reference: draft.paymentReference,
            item: draft.itemName.nilIfBlank ?? draft.savedLines.first?.itemName ?? "",
            quantity: draft.quantity,
            stockAction: stockChipLabel,
            stockReason: draft.stockReason,
            expenseCategory: draft.expenseCategory,
            returnReason: draft.returnReason
        )
    }

    private var footerInk: Color {
        hasFieldErrors ? Color(hex: 0xF87171) : accent
    }

    /// Distribution sticky meta (`5:7126`, `44:17332`, `5:7447`, `5:12352`, empty states).
    private var distributionFooter: String? {
        let key = mode.uppercased()
        switch key {
        case "SALE":
            return DistributionQuickAddCopy.saleFooter(
                paymentChoice: draft.paymentChoice.nilIfBlank ?? "Received",
                amountRaw: effectiveAmount,
                receivedRaw: draft.receivedAmount
            )
        case "COLLECTION", "PAYMENT":
            return hasOpenSource ? nil : DistributionQuickAddCopy.stickyEmpty(mode: key)
        case "STOCK":
            return DistributionQuickAddCopy.stockFooter(
                action: stockChipLabel,
                priorRaw: priorOnHand,
                quantityRaw: draft.quantity,
                unit: draft.unit
            )
        case "RETURN":
            if !hasOpenSource { return DistributionQuickAddCopy.stickyEmpty(mode: key) }
            let toStock = draft.goodsMovement.localizedCaseInsensitiveContains("stock")
            let qty = draft.savedLines.first?.quantity ?? draft.quantity
            return draft.returnDirection.hasPrefix("Supplier")
                ? DistributionQuickAddCopy.supplierReturnFooter(amountRaw: effectiveAmount, quantityRaw: qty, unit: draft.unit, toStock: toStock)
                : DistributionQuickAddCopy.customerReturnFooter(amountRaw: effectiveAmount, quantityRaw: qty, unit: draft.unit, toStock: toStock)
        case "BUDGET", "TARGET":
            return DistributionQuickAddCopy.budgetFootnote(fromVersion: planVersion)
        case "APPROVAL":
            return DistributionQuickAddCopy.stickyApproval(choice: draft.approvalChoice)
        default:
            return nil
        }
    }

    /// Effective plan version on this Moment (BUDGET/TARGET revisions so far; v1 when none).
    private var planVersion: Int {
        let type = draft.revisionKind.uppercased() == "TARGET" ? "TARGET" : "BUDGET"
        let count = (projection?.activity ?? []).filter {
            $0.eventType.uppercased() == type && ($0.approvalStatus ?? "").uppercased() != "REJECTED"
        }.count
        return max(count, 1)
    }

    private var planPeriodLabel: String {
        let iso = DateFormatter()
        iso.locale = Locale(identifier: "en_US_POSIX")
        iso.dateFormat = "yyyy-MM-dd"
        let date = iso.date(from: String(draft.periodStart.prefix(10)))
            ?? iso.date(from: String(draft.occurredAt.prefix(10)))
            ?? Date()
        let out = DateFormatter()
        out.locale = Locale(identifier: "en_US_POSIX")
        out.dateFormat = "MMM yyyy"
        return out.string(from: date)
    }

    /// Shows [message] and, on Trading / Distribution, paints the field the server or client
    /// check named (`TradingCaptureValidation.fieldForServerMessage`).
    private func failField(_ message: String) {
        errors = [message]
        if tradingQa, let key = TradingCaptureValidation.fieldForServerMessage(message) {
            fieldErrors[key] = message
        }
    }

    @ViewBuilder
    private func fieldError(_ key: String) -> some View {
        if tradingQa, let message = fieldErrors[key] {
            Text(message)
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(Color(hex: 0xF87171))
                .accessibilityIdentifier("dst-field-error-\(key)")
        }
    }

    /// UPI / Cheque reference (`43:16820`). Shown when the method needs it (both families) or on Distribution.
    @ViewBuilder
    private var referenceField: some View {
        if isDistribution || DistributionQuickAddCopy.referenceRequired(draft.method) {
            field(DistributionQuickAddCopy.referenceLabel(draft.method), text: $draft.paymentReference)
            fieldError("reference")
        }
    }

    /// Empty source card (`39:15815`, `44:17101`, `44:17159`).
    @ViewBuilder
    private var emptySourceCard: some View {
        if let title = DistributionQuickAddCopy.emptyTitle(mode: mode) {
            VStack(alignment: .leading, spacing: 6) {
                Text(title)
                    .font(.system(size: 11, weight: .bold))
                    .tracking(0.8)
                    .foregroundStyle(accent)
                Text(DistributionQuickAddCopy.emptyBody(mode: mode, party: draft.counterparty.nilIfBlank, returnDirection: draft.returnDirection))
                    .font(.system(size: 13))
                    .foregroundStyle(Color(hex: 0xC7D1E0))
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color(hex: 0x111827))
            .clipShape(RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.white.opacity(0.08), lineWidth: 1))
        }
    }

    /// DST-QA-08 `5:6839` — PREVIEW · V2 → V3 · OCT 2026, previous → new, delta.
    private var budgetPreviewCard: some View {
        let previous: String? = draft.revisionKind.uppercased() == "TARGET"
            ? projection?.target?.value
            : projection?.budget?.amount
        let prev = DistributionQuickAddCopy.parse(previous)
        let next = DistributionQuickAddCopy.parse(draft.amount)
        return VStack(alignment: .leading, spacing: 4) {
            Text(DistributionQuickAddCopy.budgetPreviewTitle(fromVersion: planVersion, period: planPeriodLabel))
                .font(.system(size: 11, weight: .bold))
                .tracking(0.8)
                .foregroundStyle(accent)
            Text("Previous \(prev.map { DistributionQuickAddCopy.inr($0) } ?? "—") → New \(next.map { DistributionQuickAddCopy.inr($0) } ?? "—")")
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(Color.white)
            if let delta = DistributionQuickAddCopy.budgetDelta(previousRaw: previous, newRaw: draft.amount) {
                Text(delta)
                    .font(.system(size: 12))
                    .foregroundStyle(Color(hex: 0xC7D1E0))
            }
            Text("Prior version kept")
                .font(.system(size: 12))
                .foregroundStyle(Color(hex: 0x8B97AD))
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(hex: 0x111827))
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(accent.opacity(0.35), lineWidth: 1))
    }

    private var stockReasonWire: String? {
        let key = draft.stockReason.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !key.isEmpty else { return nil }
        switch key {
        case "opening", "opening count", "opening stock": return "opening"
        case "stocktake", "count", "stock count", "cycle count": return "stocktake"
        case "loss", "theft", "loss / theft", "loss/theft": return "loss"
        case "expiry", "expired": return "expiry"
        case "damage", "damaged": return "damage"
        case "waste": return "waste"
        case "return", "returned": return "return"
        case "correction", "replenishment", "replenish": return "correction"
        case "transfer", "move": return "TRANSFER"
        default: return "correction"
        }
    }

    private var needsPaymentStatus: Bool {
        ["SALE", "PURCHASE", "SPEND"].contains(mode.uppercased())
    }
}

private extension String {
    var nilIfBlank: String? {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }

    func ifBlankDefault(_ fallback: String) -> String {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? fallback : t
    }
}
