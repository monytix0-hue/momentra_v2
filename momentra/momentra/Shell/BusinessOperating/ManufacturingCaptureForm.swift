import SwiftUI

/// Dedicated Standard Production / Made-to-Order capture form.
/// Failed writes rethrow / call `onSaveFailed` only — they never invoke `onSaved` (no Saved toast).
/// Draft-scoped `idempotencyKey` rotates only after a successful post. Reprint is a GET.
/// Colours come from `ManufacturingPalette` (Amber on Zinc) — no hardcoded hex.
struct ManufacturingCaptureForm: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialCode: String
    var accent: Color = ManufacturingPalette.accent
    var revisesEventId: String? = nil
    var seedActivity: OperatingActivityPayload? = nil
    var onSaved: () -> Void = {}
    var onDirtyChange: (Bool) -> Void = { _ in }
    var onSaveStarted: () -> Void = {}
    var onSaveFailed: (String) -> Void = { _ in }
    var onValidationFailed: () -> Void = {}
    var onClose: () -> Void = {}

    private var subtype: String? { projection?.subtype }
    private var mode: String { initialCode.uppercased() }
    private var isMto: Bool { ManufacturingCapture.isMto(subtype) }
    /// Mode after the in-sheet action (work-order quick add, order cancel).
    private var effectiveMode: String { ManufacturingP1.effectiveMode(mode, action: action) }

    @State private var title = ""
    @State private var amount = ""
    @State private var note = ""
    @State private var counterparty = ""
    @State private var itemName = ""
    @State private var quantity = ""
    @State private var acceptedQuantity = ""
    @State private var rejectedQuantity = ""
    @State private var scrapQuantity = ""
    @State private var unit = ""
    @State private var parentId = ""
    @State private var entryChoice = ManufacturingPayload.quickOutput
    @State private var paymentChoice = ""
    @State private var paidNow = ""
    @State private var receiptChoice = "Received"
    @State private var quantityReceived = ""
    @State private var deliveryStatusChoice = "Delivered"
    @State private var stockActionChoice = "Set"
    @State private var stockReason = "stocktake"
    @State private var productionStatusChoice = "In progress"
    @State private var holdChoice = "Hold"
    @State private var holdReason = ""
    @State private var transferFromName = ""
    @State private var transferToName = ""
    @State private var dispositionChoice = ""
    @State private var quotationStatus = "SENT"
    @State private var reprintKindLabel = "Invoice"
    @State private var consumptionLines: [OperatingConsumptionLineInput] = []
    @State private var occurredAt = Date()
    @State private var fieldErrors: [String: String] = [:]
    @State private var serverMessage: String?
    @State private var reprintLines: [String] = []
    @State private var reprintNumber: String?
    @State private var reprintLoading = false
    @State private var idempotencyKey = UUID().uuidString
    @State private var dirty = false
    // Manufacturing P1
    @State private var action = ""
    @State private var batchNumber = ""
    @State private var batchMasterId = ""
    @State private var locationMasterId = ""
    @State private var productMasterId = ""
    @State private var hasQuoteValidity = false
    @State private var quoteValidDate = Calendar.current.date(byAdding: .day, value: 15, to: Date()) ?? Date()
    @State private var applyAdvance = false
    @State private var advanceId = ""
    @State private var allocationSaleId = ""
    @State private var allocationAmount = ""
    @State private var parentSearch = ""

    private var activity: [OperatingActivityPayload] { projection?.activity ?? [] }
    private var masters: [OperatingMasterPayload] { projection?.masters ?? [] }
    private var locations: [OperatingMasterPayload] {
        masters.filter {
            ["LOCATION", "STORE", "LINE", "STATION", "WAREHOUSE", "FLOOR", "BIN"].contains($0.kind.uppercased())
        }
    }
    private var batchMasters: [OperatingMasterPayload] { masters.filter { $0.kind.uppercased() == "BATCH" } }
    private var productMasters: [OperatingMasterPayload] { ManufacturingP1.productMasters(masters) }
    private var materialMasters: [OperatingMasterPayload] { ManufacturingP1.materialMasters(masters) }

    /// Open-only parents: cancelled, superseded, closed orders and terminal jobs never appear.
    private var productionParentRows: [OperatingActivityPayload] {
        ManufacturingP1.openProductionParents(activity, subtype: subtype)
    }

    private var holdParentRows: [OperatingActivityPayload] {
        ManufacturingCapture.holdParents(activity, subtype: subtype).filter { ManufacturingP1.isOpenRecord($0) }
    }

    private var reprintParentRows: [OperatingActivityPayload] {
        ManufacturingP1.reprintSources(activity, kind: ManufacturingP1.reprintKind(reprintKindLabel))
    }

    private var paymentParents: [OperatingPaymentPayload] {
        (projection?.paymentReadiness ?? []).filter { row in
            let r = row.relevance.uppercased()
            return r.contains("PAY") || r.contains("AP") || r.contains("PURCHASE") || r.contains("EXPENSE")
        }
    }

    private var collectionParents: [OperatingPaymentPayload] {
        (projection?.paymentReadiness ?? []).filter { row in
            let r = row.relevance.uppercased()
            return r.contains("RECEIV") || r.contains("AR") || r.contains("SALE") || r.contains("COLLECT")
        }
    }

    private var advanceRows: [OperatingActivityPayload] { ManufacturingP1.advanceSources(activity) }
    private var invoiceRows: [OperatingActivityPayload] { ManufacturingP1.openInvoices(activity) }

    /// Backend delivery parents: the open customer order or sale being fulfilled.
    private var deliveryParents: [OperatingActivityPayload] {
        ManufacturingP1.openDeliveryParents(activity)
    }

    /// Credit notes link to a posted invoice (SALE / INVOICE).
    private var returnParents: [OperatingActivityPayload] {
        ManufacturingCapture.reprintSources(activity, kind: "INVOICE")
    }

    /// Optional customer order an invoice bills against (open confirmed orders only).
    private var saleOrderParents: [OperatingActivityPayload] {
        ManufacturingP1.openOrders(activity)
    }

    /// Open quotes (not superseded / cancelled); EXPIRED ones stay listed with a badge.
    private var quotationRows: [OperatingActivityPayload] {
        ManufacturingP1.openQuotes(activity)
    }

    private var effectivePaymentChoice: String {
        paymentChoice.isEmpty ? ManufacturingPayload.defaultPaymentChoice(mode: mode) : paymentChoice
    }

    private var selectedParent: OperatingActivityPayload? {
        activity.first { $0.id == parentId }
    }

    private var statusChoices: [String] {
        guard selectedParent != nil else { return ManufacturingPayload.productionStatusChoices }
        return ManufacturingP1.allowedStatusChoices(selectedParent)
    }

    private var emptyState: (title: String, body: String)? {
        switch mode {
        case "PAYMENT":
            return paymentParents.isEmpty ? ManufacturingQuickAddCopy.emptyState(mode: mode) : nil
        case "COLLECTION":
            return collectionParents.isEmpty && advanceRows.isEmpty ? ManufacturingQuickAddCopy.emptyState(mode: mode) : nil
        case "DELIVERY":
            return deliveryParents.isEmpty ? ManufacturingQuickAddCopy.emptyState(mode: mode) : nil
        default:
            return nil
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if let empty = emptyState {
                        emptyCard(empty)
                    } else {
                        formFields
                    }
                    if let serverMessage, !serverMessage.isEmpty {
                        Text(serverMessage).font(.system(size: 13)).foregroundStyle(ManufacturingPalette.negative)
                    }
                }
                .padding(16)
                .padding(.bottom, 80)
            }
            if emptyState == nil {
                stickySave
            }
        }
        .background(ManufacturingPalette.canvas.ignoresSafeArea())
        .onAppear { seedFromActivity() }
        .onChange(of: title) { _, _ in markDirty() }
        .onChange(of: amount) { _, _ in markDirty() }
        .onChange(of: note) { _, _ in markDirty() }
        .onChange(of: quantity) { _, _ in markDirty() }
        .onChange(of: parentId) { _, _ in
            markDirty()
            onParentPicked()
        }
        .onChange(of: transferFromName) { _, _ in markDirty() }
        .onChange(of: transferToName) { _, _ in markDirty() }
        .onChange(of: dispositionChoice) { _, _ in markDirty() }
        .onChange(of: action) { _, _ in
            parentId = ""
            parentSearch = ""
            markDirty()
        }
    }

    // MARK: - Fields

    @ViewBuilder
    private var formFields: some View {
        if let options = actionOptions {
            choice("Record", value: Binding(get: { actionLabel }, set: { setAction($0) }), options: options)
        }
        switch effectiveMode {
        case ManufacturingP1.actionWorkOrder:
            workOrderFields
        case ManufacturingP1.actionCancelOrder:
            cancelOrderFields
        default:
            standardFields
        }
    }

    /// In-sheet actions: Standard work order quick add and order cancel (hub tiles are server-driven).
    private var actionOptions: [String]? {
        switch mode {
        case "ORDER": return isMto ? ["Customer order", "Cancel order"] : ["Customer order", "Work order", "Cancel order"]
        case "QUOTATION": return ["New quote", "Cancel order"]
        case "JOB_STATUS": return ["Job status", "Cancel order"]
        default: return nil
        }
    }

    private var actionLabel: String {
        switch action {
        case ManufacturingP1.actionWorkOrder: return "Work order"
        case ManufacturingP1.actionCancelOrder: return "Cancel order"
        default: return actionOptions?.first ?? ""
        }
    }

    private func setAction(_ label: String) {
        switch label {
        case "Work order": action = ManufacturingP1.actionWorkOrder
        case "Cancel order": action = ManufacturingP1.actionCancelOrder
        default: action = ""
        }
    }

    @ViewBuilder
    private var workOrderFields: some View {
        field("Work order", text: $title, error: fieldErrors[ManufacturingPayload.fieldTitle] ?? fieldErrors["title"])
        parentPicker("Customer order (optional)", rows: saleOrderParents, errorKey: ManufacturingCapture.fieldParent)
        masterPicker("Product (optional)", rows: productMasters, selection: $productMasterId)
        field("Planned quantity", text: $quantity, keyboard: .decimalPad)
        field("Unit", text: $unit)
        masterPicker("Line / location (optional)", rows: locations, selection: $locationMasterId)
        field("Note (optional)", text: $note)
        hint("Opens a PLANNED work order. Production runs can then post against it.")
    }

    @ViewBuilder
    private var cancelOrderFields: some View {
        parentPicker("Order to cancel", rows: saleOrderParents, errorKey: ManufacturingCapture.fieldParent)
        hint(ManufacturingP1.orderCancelHint)
        errorText(ManufacturingP1.fieldOrderStatus)
    }

    @ViewBuilder
    private var standardFields: some View {
        if showsTitle {
            field("Title", text: $title, error: fieldErrors["title"])
        }
        if showsAmount {
            field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        }
        if mode == "PRODUCTION" {
            productionFields
        }
        if ["SALE", "PURCHASE", "SPEND", "ORDER", "QUOTATION", "RETURN", "CONFIRM", "QUOTE_REVISE"].contains(mode)
            || (mode == "COLLECTION" && !applyAdvance) {
            if mode != "CONFIRM" && mode != "QUOTE_REVISE" {
                field(mode == "PURCHASE" ? "Supplier" : (mode == "SPEND" ? "Payee" : "Customer"), text: $counterparty, error: fieldErrors[ManufacturingPayload.fieldCounterparty])
            }
        }
        if mode == "SALE" {
            parentPicker("Customer order (optional)", rows: saleOrderParents, errorKey: "parentEventId")
        }
        if ["SALE", "PURCHASE", "SPEND"].contains(mode) {
            choice("Payment", value: Binding(get: { effectivePaymentChoice }, set: { paymentChoice = $0; markDirty() }),
                   options: mode == "SALE" ? ManufacturingPayload.salePaymentChoices : ManufacturingPayload.purchasePaymentChoices)
            if effectivePaymentChoice == "Part paid" {
                field(mode == "SALE" ? "Received now" : "Paid now", text: $paidNow, keyboard: .decimalPad, error: fieldErrors[ManufacturingPayload.fieldPaidNow])
            }
        }
        if mode == "PURCHASE" {
            choice("Materials", value: $receiptChoice, options: ManufacturingPayload.receiptChoices)
            if receiptChoice == "Part received" {
                field("Quantity received", text: $quantityReceived, keyboard: .decimalPad, error: fieldErrors[ManufacturingPayload.fieldQuantityReceived])
            }
        }
        if ["SALE", "PURCHASE"].contains(mode) {
            field("Item (optional — itemizes the bill)", text: $itemName)
            field("Quantity", text: $quantity, keyboard: .decimalPad)
            field("Unit", text: $unit)
        }
        if mode == "SALE" {
            batchLocationFields(showBatch: true)
        }
        if ["STOCK", "ORDER", "QUOTATION"].contains(mode) {
            field(mode == "STOCK" ? "Item" : "Item (optional)", text: $itemName, error: mode == "STOCK" ? fieldErrors[ManufacturingPayload.fieldTitle] : nil)
            field("Quantity", text: $quantity, keyboard: .decimalPad, error: mode == "STOCK" ? fieldErrors[ManufacturingPayload.fieldQuantity] : nil)
            field("Unit", text: $unit)
        }
        if mode == "STOCK" {
            choice("Action", value: $stockActionChoice, options: ManufacturingPayload.stockActionChoices)
            choice("Reason", value: $stockReason, options: ManufacturingPayload.stockReasons)
        }
        if mode == "PAYMENT" {
            paymentPicker(paymentParents)
            field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        }
        if mode == "COLLECTION" {
            collectionFields
        }
        if mode == "DELIVERY" {
            parentPicker("Customer order / sale", rows: deliveryParents, errorKey: "parentEventId")
            choice("Delivery status", value: $deliveryStatusChoice, options: ManufacturingPayload.deliveryStatusChoices)
            field("Delivered quantity (optional — itemizes a challan)", text: $quantity, keyboard: .decimalPad)
            field("Unit", text: $unit)
            batchLocationFields(showBatch: ManufacturingPayload.positive(quantity))
        }
        if mode == "RETURN" {
            parentPicker("Posted invoice", rows: returnParents, errorKey: "parentEventId")
            field("Returned quantity (optional)", text: $quantity, keyboard: .decimalPad)
        }
        if mode == "ISSUE" {
            hint("Posted as an UPDATE with updateType ISSUE.")
        }
        if mode == "REWORK" {
            parentPicker("Production / job", rows: activity.filter { ["PRODUCTION", "CUSTOMER_ORDER", "UPDATE"].contains($0.eventType.uppercased()) && ManufacturingP1.isOpenRecord($0) }, errorKey: "parentEventId")
            choice("Stock disposition", value: $dispositionChoice, options: [""] + ManufacturingCapture.dispositionChoices)
            field("Item", text: $itemName, error: fieldErrors[ManufacturingPayload.fieldTitle])
            field("Quantity", text: $quantity, keyboard: .decimalPad, error: fieldErrors[ManufacturingPayload.fieldQuantity])
            field("Unit", text: $unit)
            errorText(ManufacturingCapture.fieldDisposition)
        }
        if mode == "QUOTATION" && isMto {
            choice("Quotation status", value: $quotationStatus, options: ["DRAFT", "SENT"])
            quoteValidityField
        }
        if isMto && ["CONFIRM", "QUOTE_REVISE"].contains(mode) {
            quoteLifecycleFields
        }
        if isMto && ["OPEN_JOB", "JOB_STATUS"].contains(mode) {
            parentPicker(
                "Confirmed customer order / job",
                rows: mode == "OPEN_JOB" ? ManufacturingP1.openOrders(activity) : ManufacturingP1.jobStatusTargets(activity),
                errorKey: ManufacturingCapture.fieldParent
            )
            if mode == "JOB_STATUS" {
                if statusChoices.isEmpty {
                    hint("This job is \(ManufacturingP1.statusLabel(ManufacturingP1.jobStatus(selectedParent)).lowercased()) — no further status moves.")
                } else {
                    choice("Move to", value: $productionStatusChoice, options: statusChoices)
                }
                errorText(ManufacturingP1.fieldProductionStatus)
            }
        }
        if !isMto && mode == "JOB_STATUS" {
            parentPicker("Work order / job", rows: ManufacturingP1.jobStatusTargets(activity), errorKey: ManufacturingCapture.fieldParent)
            if !statusChoices.isEmpty {
                choice("Move to", value: $productionStatusChoice, options: statusChoices)
            }
            errorText(ManufacturingP1.fieldProductionStatus)
        }
        if mode == "HOLD" {
            parentPicker(isMto ? "Job / order" : "Work order / run", rows: holdParentRows, errorKey: "parentEventId")
            choice("Hold action", value: $holdChoice, options: ["Hold", "Release"])
            field("Reason (optional)", text: $holdReason)
            Text(ManufacturingCapture.holdCopy(subtype))
                .font(.system(size: 12)).foregroundStyle(ManufacturingPalette.accent)
            errorText(ManufacturingCapture.fieldHoldStatus)
        }
        if mode == "TRANSFER" {
            locationPicker("From location / store", value: $transferFromName, error: fieldErrors[ManufacturingCapture.fieldTransferFrom])
            locationPicker("To location / store", value: $transferToName, error: fieldErrors[ManufacturingCapture.fieldTransferTo])
            field("Item", text: $itemName, error: fieldErrors[ManufacturingPayload.fieldTitle])
            field("Quantity", text: $quantity, keyboard: .decimalPad, error: fieldErrors[ManufacturingPayload.fieldQuantity])
            hint("A transfer moves WIP or stock between two sides. It never posts revenue.")
        }
        if mode == "REPRINT" {
            reprintFields
        }
        if mode != "REPRINT" {
            field("Note (optional)", text: $note)
        }
        if ManufacturingCapture.isStandard(subtype), mode == "QUOTATION" {
            Text(ManufacturingCapture.standardQuotationBlocked)
                .font(.system(size: 13)).foregroundStyle(ManufacturingPalette.negative)
        }
    }

    @ViewBuilder
    private var productionFields: some View {
        if isMto {
            parentPicker("Confirmed customer order", rows: productionParentRows, errorKey: ManufacturingCapture.fieldParent)
        } else {
            parentPicker("Work order / run (optional)", rows: productionParentRows, errorKey: ManufacturingCapture.fieldParent)
        }
        choice("Entry", value: $entryChoice, options: ManufacturingPayload.entryChoices)
        if !productMasters.isEmpty {
            masterPicker("Product master (optional)", rows: productMasters, selection: Binding(
                get: { productMasterId },
                set: { id in
                    productMasterId = id
                    if let m = productMasters.first(where: { $0.id == id }), itemName.isEmpty { itemName = m.name }
                    markDirty()
                }
            ))
        }
        field("Product", text: $itemName, error: fieldErrors[ManufacturingPayload.fieldTitle])
        field("Produced quantity", text: $quantity, keyboard: .decimalPad, error: fieldErrors[ManufacturingPayload.fieldQuantity])
        if entryChoice == ManufacturingPayload.detailedBatch {
            field("Accepted quantity", text: $acceptedQuantity, keyboard: .decimalPad, error: fieldErrors[ManufacturingPayload.fieldAccepted])
            field("Rejected quantity", text: $rejectedQuantity, keyboard: .decimalPad)
            field("Scrap quantity", text: $scrapQuantity, keyboard: .decimalPad)
        }
        field("Output unit", text: $unit)
        choice("Production status", value: $productionStatusChoice, options: ManufacturingPayload.productionStatusChoices)
        batchLocationFields(showBatch: true)
        if let preview = selectedParent?.bomLines, !preview.isEmpty {
            VStack(alignment: .leading, spacing: 6) {
                Text("Bill of materials (preview)").font(.system(size: 12, weight: .semibold)).foregroundStyle(ManufacturingPalette.body)
                Text(ManufacturingCapture.bomPreviewNote).font(.system(size: 11)).foregroundStyle(ManufacturingPalette.body)
                ForEach(Array(preview.enumerated()), id: \.offset) { _, line in
                    Text("\(line.itemName) · \(line.quantity ?? ManufacturingP1.dash) \(line.unit ?? "")")
                        .font(.system(size: 13)).foregroundStyle(ManufacturingPalette.ink)
                }
            }
        }
        if entryChoice == ManufacturingPayload.detailedBatch {
            consumptionEditor
        }
    }

    @ViewBuilder
    private var collectionFields: some View {
        if !advanceRows.isEmpty {
            Toggle(isOn: $applyAdvance) {
                Text("Apply an advance to an invoice").font(.system(size: 14)).foregroundStyle(ManufacturingPalette.ink)
            }
            .tint(accent)
        }
        if applyAdvance {
            VStack(alignment: .leading, spacing: 4) {
                label("Advance")
                Picker("Advance", selection: $advanceId) {
                    Text("Select…").tag("")
                    ForEach(advanceRows) { row in
                        let left = ManufacturingP1.unappliedAdvance(row, rows: activity).map { ManufacturingP1.money(ManufacturingP1.plain($0), projection?.currency) } ?? ManufacturingP1.dash
                        Text("\(row.title) · \(left) unapplied").tag(row.id)
                    }
                }
                .pickerStyle(.menu).tint(accent)
                errorText(ManufacturingCapture.fieldParent)
            }
            VStack(alignment: .leading, spacing: 4) {
                label("Invoice it settles")
                Picker("Invoice", selection: $allocationSaleId) {
                    Text("Select…").tag("")
                    ForEach(invoiceRows) { row in
                        Text("\(row.title) · \(ManufacturingP1.money(row.amount, projection?.currency))").tag(row.id)
                    }
                }
                .pickerStyle(.menu).tint(accent)
            }
            field("Amount to apply", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
            errorText(ManufacturingP1.fieldAllocations)
            hint("Moves the advance onto the invoice. No new cash is recorded.")
        } else {
            paymentPicker(collectionParents)
            field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        }
    }

    @ViewBuilder
    private var quoteLifecycleFields: some View {
        parentPicker("Quotation", rows: quotationRows, errorKey: ManufacturingCapture.fieldParent)
        if let parent = selectedParent, ManufacturingP1.isQuoteExpired(parent) {
            Text(ManufacturingP1.expiredQuoteHint).font(.system(size: 12)).foregroundStyle(ManufacturingPalette.warning)
        }
        if mode == "QUOTE_REVISE" {
            choice("Quotation status", value: $quotationStatus, options: ManufacturingPayload.quoteReviseStatuses)
        }
        let statusOnly = mode == "QUOTE_REVISE" && ["REJECTED", "EXPIRED"].contains(quotationStatus.uppercased())
        if !statusOnly {
            field("Customer", text: $counterparty, error: fieldErrors[ManufacturingPayload.fieldCounterparty])
            field(mode == "CONFIRM" ? "Order value" : "Revised value", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
            field("Quantity", text: $quantity, keyboard: .decimalPad)
            field("Unit", text: $unit)
            quoteValidityField
            hint(mode == "CONFIRM"
                 ? "Confirming writes the customer order and closes this quote (superseded)."
                 : "Re-issuing writes a new quote that supersedes this one.")
        }
        errorText(ManufacturingCapture.fieldQuotation)
    }

    @ViewBuilder
    private var quoteValidityField: some View {
        Toggle(isOn: $hasQuoteValidity) {
            Text("Valid until").font(.system(size: 14)).foregroundStyle(ManufacturingPalette.ink)
        }
        .tint(accent)
        if hasQuoteValidity {
            DatePicker("Valid until", selection: $quoteValidDate, displayedComponents: .date)
                .datePickerStyle(.compact)
                .tint(accent)
                .foregroundStyle(ManufacturingPalette.ink)
        }
        errorText(ManufacturingP1.fieldQuoteValidUntil)
    }

    @ViewBuilder
    private var reprintFields: some View {
        choice("Document", value: Binding(get: { reprintKindLabel }, set: {
            reprintKindLabel = $0
            parentId = ""
            reprintLines = []
            reprintNumber = nil
        }), options: ManufacturingP1.reprintLabels)
        parentPicker("Source record", rows: reprintParentRows, errorKey: "parentEventId")
        if ManufacturingP1.reprintKind(reprintKindLabel) == "CHALLAN" && reprintParentRows.isEmpty {
            hint("A challan reprints an itemized delivery. Record a delivery with a quantity first.")
        }
        if reprintLoading {
            ProgressView().tint(accent)
        }
        if let reprintNumber {
            Text("Document \(reprintNumber)").font(.system(size: 14, weight: .semibold)).foregroundStyle(ManufacturingPalette.ink)
        }
        ForEach(reprintLines, id: \.self) { line in
            Text(line).font(.system(size: 13)).foregroundStyle(ManufacturingPalette.ink)
        }
    }

    @ViewBuilder
    private func batchLocationFields(showBatch: Bool) -> some View {
        if showBatch {
            if batchMasters.isEmpty {
                field("Batch number (optional)", text: $batchNumber)
            } else {
                masterPicker("Batch (optional)", rows: batchMasters, selection: Binding(
                    get: { batchMasterId },
                    set: { id in
                        batchMasterId = id
                        batchNumber = batchMasters.first(where: { $0.id == id })?.name ?? ""
                        markDirty()
                    }
                ))
            }
        }
        if !locations.isEmpty {
            masterPicker("Warehouse / location (optional)", rows: locations, selection: $locationMasterId)
        }
    }

    private var showsTitle: Bool {
        !["PAYMENT", "COLLECTION", "TRANSFER", "REPRINT", "HOLD", "PRODUCTION", "REWORK", "STOCK", "CONFIRM", "QUOTE_REVISE"].contains(mode)
            && effectiveMode != ManufacturingP1.actionCancelOrder
    }

    private var showsAmount: Bool {
        ["SALE", "PURCHASE", "SPEND", "BUDGET", "RETURN", "APPROVAL", "QUOTATION", "ORDER"].contains(mode)
            && effectiveMode == mode
    }

    private var stickySave: some View {
        Button {
            Task { await save() }
        } label: {
            Text(mode == "REPRINT" ? "Reprint" : (effectiveMode == ManufacturingP1.actionCancelOrder ? "Cancel order" : "Save"))
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(ManufacturingPalette.onAccent)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(accent)
                .clipShape(RoundedRectangle(cornerRadius: 14))
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(ManufacturingPalette.canvas)
    }

    @ViewBuilder
    private var consumptionEditor: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("Consumption lines (posted only if you add them)")
                    .font(.system(size: 12, weight: .semibold)).foregroundStyle(ManufacturingPalette.body)
                Spacer()
                if !bomForPrefill.isEmpty {
                    Button("Fill from BOM") {
                        consumptionLines = ManufacturingP1.prefillConsumption(bomForPrefill, outputQuantity: quantity)
                        markDirty()
                    }
                    .font(.system(size: 13, weight: .semibold)).foregroundStyle(accent)
                }
                Button("Add") {
                    consumptionLines.append(OperatingConsumptionLineInput(itemName: "", quantity: "", unit: ""))
                    markDirty()
                }
                .font(.system(size: 13, weight: .semibold)).foregroundStyle(accent)
            }
            ForEach(consumptionLines.indices, id: \.self) { index in
                HStack {
                    TextField("Item", text: bindingLineName(index))
                    TextField("Qty", text: bindingLineQty(index)).keyboardType(.decimalPad).frame(width: 70)
                    TextField("Unit", text: bindingLineUnit(index)).frame(width: 60)
                    Button {
                        if consumptionLines.indices.contains(index) { consumptionLines.remove(at: index); markDirty() }
                    } label: {
                        Image(systemName: "xmark.circle").foregroundStyle(ManufacturingPalette.body)
                    }
                }
                .font(.system(size: 14))
                .foregroundStyle(ManufacturingPalette.ink)
            }
            if !materialMasters.isEmpty {
                Menu {
                    ForEach(materialMasters) { m in
                        Button(m.name) {
                            consumptionLines.append(OperatingConsumptionLineInput(itemName: m.name, quantity: "", unit: m.unit, masterId: m.id))
                            markDirty()
                        }
                    }
                } label: {
                    Text("+ Material / consumable").font(.system(size: 13, weight: .semibold)).foregroundStyle(accent)
                }
            }
            ForEach(shortageWarnings, id: \.self) { warning in
                Text("⚠︎ \(warning)").font(.system(size: 12)).foregroundStyle(ManufacturingPalette.warning)
            }
        }
    }

    private var bomForPrefill: [ManufacturingBomLine] {
        ManufacturingP1.bomForProduct(masters, productMasterId: productMasterId, productName: itemName)
    }

    private var shortageWarnings: [String] {
        ManufacturingP1.shortageWarnings(projection?.manufacturing, lines: consumptionLines, parentId: parentId)
    }

    private func bindingLineName(_ index: Int) -> Binding<String> {
        Binding(
            get: { consumptionLines.indices.contains(index) ? consumptionLines[index].itemName : "" },
            set: { if consumptionLines.indices.contains(index) { consumptionLines[index].itemName = $0; markDirty() } }
        )
    }

    private func bindingLineQty(_ index: Int) -> Binding<String> {
        Binding(
            get: { consumptionLines.indices.contains(index) ? (consumptionLines[index].quantity ?? "") : "" },
            set: { if consumptionLines.indices.contains(index) { consumptionLines[index].quantity = $0; markDirty() } }
        )
    }

    private func bindingLineUnit(_ index: Int) -> Binding<String> {
        Binding(
            get: { consumptionLines.indices.contains(index) ? (consumptionLines[index].unit ?? "") : "" },
            set: { if consumptionLines.indices.contains(index) { consumptionLines[index].unit = $0; markDirty() } }
        )
    }

    // MARK: - Building blocks

    private func emptyCard(_ empty: (title: String, body: String)) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(empty.title).font(.system(size: 13, weight: .bold)).foregroundStyle(accent)
            Text(empty.body).font(.system(size: 15)).foregroundStyle(ManufacturingPalette.ink)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(ManufacturingPalette.surface)
        .clipShape(RoundedRectangle(cornerRadius: 14))
    }

    private func label(_ text: String) -> some View {
        Text(text).font(.system(size: 11, weight: .semibold)).foregroundStyle(ManufacturingPalette.body)
    }

    private func hint(_ text: String) -> some View {
        Text(text).font(.system(size: 12)).foregroundStyle(ManufacturingPalette.body)
    }

    @ViewBuilder
    private func errorText(_ key: String) -> some View {
        if let err = fieldErrors[key], !err.isEmpty {
            Text(err).font(.system(size: 12)).foregroundStyle(ManufacturingPalette.negative)
        }
    }

    private func field(_ label: String, text: Binding<String>, keyboard: UIKeyboardType = .default, error: String? = nil) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            self.label(label)
            TextField(label, text: text)
                .keyboardType(keyboard)
                .font(.system(size: 16))
                .foregroundStyle(ManufacturingPalette.ink)
                .padding(12)
                .background(ManufacturingPalette.field)
                .clipShape(RoundedRectangle(cornerRadius: 10))
            if let error, !error.isEmpty {
                Text(error).font(.system(size: 12)).foregroundStyle(ManufacturingPalette.negative)
            }
        }
    }

    private func choice(_ label: String, value: Binding<String>, options: [String]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            self.label(label)
            Picker(label, selection: value) {
                ForEach(options, id: \.self) { option in
                    Text(option.isEmpty ? "Select…" : option).tag(option)
                }
            }
            .pickerStyle(.menu)
            .tint(accent)
        }
    }

    private func rowLabel(_ row: OperatingActivityPayload) -> String {
        var parts = [row.title]
        if let party = row.counterpartyName, !party.isEmpty, party != row.title { parts.append(party) }
        if let badge = ManufacturingP1.quoteBadge(row) { parts.append(badge) }
        if row.eventType.uppercased() == "UPDATE" { parts.append(ManufacturingP1.statusLabel(ManufacturingP1.jobStatus(row))) }
        return parts.joined(separator: " · ")
    }

    /// Open-only parent picker; long lists get a search box (title, buyer, status, batch, id).
    private func parentPicker(_ label: String, rows: [OperatingActivityPayload], errorKey: String) -> some View {
        let visible = ManufacturingP1.search(rows, query: parentSearch)
        return VStack(alignment: .leading, spacing: 4) {
            self.label(label)
            if ManufacturingP1.showSearch(rows) {
                TextField("Search", text: $parentSearch)
                    .font(.system(size: 14))
                    .foregroundStyle(ManufacturingPalette.ink)
                    .padding(10)
                    .background(ManufacturingPalette.field)
                    .clipShape(RoundedRectangle(cornerRadius: 10))
            }
            Picker(label, selection: $parentId) {
                Text("Select…").tag("")
                ForEach(visible) { row in
                    Text(rowLabel(row)).tag(row.id)
                }
                if let picked = selectedParent, !visible.contains(where: { $0.id == picked.id }), rows.contains(where: { $0.id == picked.id }) {
                    Text(rowLabel(picked)).tag(picked.id)
                }
            }
            .pickerStyle(.menu)
            .tint(accent)
            if rows.isEmpty {
                hint("Nothing open to link yet.")
            }
            if let err = fieldErrors[errorKey] {
                Text(err).font(.system(size: 12)).foregroundStyle(ManufacturingPalette.negative)
            }
        }
    }

    private func masterPicker(_ label: String, rows: [OperatingMasterPayload], selection: Binding<String>) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            self.label(label)
            Picker(label, selection: selection) {
                Text("None").tag("")
                ForEach(rows) { m in
                    Text(m.name).tag(m.id)
                }
            }
            .pickerStyle(.menu)
            .tint(accent)
        }
    }

    private func paymentPicker(_ rows: [OperatingPaymentPayload]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            self.label("Open document")
            Picker("Open document", selection: $parentId) {
                Text("Select…").tag("")
                ForEach(rows) { row in
                    Text("\(row.title) · \(row.amount)").tag(row.id)
                }
            }
            .pickerStyle(.menu)
            .tint(accent)
        }
    }

    private func locationPicker(_ label: String, value: Binding<String>, error: String?) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            self.label(label)
            if locations.isEmpty {
                TextField(label, text: value)
                    .font(.system(size: 16)).foregroundStyle(ManufacturingPalette.ink)
                    .padding(12).background(ManufacturingPalette.field)
                    .clipShape(RoundedRectangle(cornerRadius: 10))
            } else {
                Picker(label, selection: value) {
                    Text("Select…").tag("")
                    ForEach(locations) { loc in
                        Text(loc.name).tag(loc.name)
                    }
                }
                .pickerStyle(.menu)
                .tint(accent)
            }
            if let error, !error.isEmpty {
                Text(error).font(.system(size: 12)).foregroundStyle(ManufacturingPalette.negative)
            }
        }
    }

    // MARK: - State

    private func markDirty() {
        if !dirty {
            dirty = true
            onDirtyChange(true)
        }
    }

    /// Picking a quote pre-fills buyer, value, quantity, unit and validity; job status snaps to
    /// a move the server accepts.
    private func onParentPicked() {
        guard let parent = selectedParent else { return }
        if ["CONFIRM", "QUOTE_REVISE"].contains(mode) {
            counterparty = parent.counterpartyName ?? counterparty
            amount = parent.amount ?? parent.estimatedAmount ?? amount
            quantity = parent.quantity ?? quantity
            unit = parent.unit ?? unit
            if let until = ManufacturingP1.validDate(String((parent.quoteValidUntil ?? "").prefix(10))) {
                let f = DateFormatter()
                f.locale = Locale(identifier: "en_US_POSIX")
                f.dateFormat = "yyyy-MM-dd"
                if let date = f.date(from: until) {
                    quoteValidDate = date
                    hasQuoteValidity = !ManufacturingP1.isQuoteExpired(parent)
                }
            }
        }
        if mode == "JOB_STATUS", !statusChoices.isEmpty, !statusChoices.contains(productionStatusChoice) {
            productionStatusChoice = statusChoices[0]
        }
    }

    private func seedFromActivity() {
        guard let seed = seedActivity else { return }
        title = seed.title
        amount = seed.amount ?? ""
        note = seed.note ?? ""
        counterparty = seed.counterpartyName ?? ""
        itemName = seed.title
        quantity = seed.quantity ?? ""
        unit = seed.unit ?? ""
        batchNumber = seed.batchNumber ?? ""
        // Editing keeps the row's own parent — never the row itself (self-parent bug).
        parentId = seed.parentEventId ?? ""
        if let quote = seed.quotationStatus, !quote.isEmpty { quotationStatus = quote.uppercased() }
        if let status = seed.productionStatus, !status.isEmpty {
            productionStatusChoice = ManufacturingP1.statusLabel(status)
        }
    }

    @MainActor
    private func save() async {
        fieldErrors = [:]
        serverMessage = nil
        if mode == "REPRINT" {
            await reprint()
            return
        }
        let attemptedQuote = (mode == "QUOTATION" && effectiveMode == mode) || (ManufacturingCapture.isStandard(subtype) && mode == "CONFIRM")
        let checkParent = effectiveMode == mode && !(mode == "COLLECTION" && applyAdvance)
        let errors = ManufacturingCapture.validate(
            mode: effectiveMode,
            subtype: subtype,
            parentId: checkParent ? parentId : "-",
            parent: selectedParent,
            transferFromName: transferFromName,
            transferToName: transferToName,
            dispositionChoice: dispositionChoice,
            quotationAttempt: attemptedQuote,
            consumptionLines: consumptionLines.filter { !$0.itemName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || !(($0.quantity ?? "").isEmpty) }
        )
        var draftErrors = ManufacturingPayload.validate(makeDraft())
        if mode == "JOB_STATUS" && effectiveMode == mode && selectedParent != nil && statusChoices.isEmpty {
            draftErrors[ManufacturingP1.fieldProductionStatus] = "This job has no further status moves."
        }
        if !errors.isEmpty || !draftErrors.isEmpty {
            fieldErrors = errors.merging(draftErrors) { current, _ in current }
            onValidationFailed()
            return
        }
        if showsTitle && title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            fieldErrors["title"] = "Add a title."
            onValidationFailed()
            return
        }
        onSaveStarted()
        do {
            try await postEvent()
            idempotencyKey = UUID().uuidString
            dirty = false
            onDirtyChange(false)
            onSaved()
        } catch {
            let message = ManufacturingPayload.saveFailureMessage(error)
            let server = OperatingFieldErrorsRegistry.take(key: idempotencyKey)
            var mapped = server
            mapped.removeValue(forKey: OperatingFieldErrorsRegistry.reasonKey)
            if let hint = ManufacturingCapture.fieldForServerMessage(message), mapped[hint] == nil {
                mapped[hint] = message
            }
            fieldErrors = mapped
            // Keys this form renders inline; anything else also shows as the banner message.
            let rendered: Set<String> = [
                "title", "amount", ManufacturingCapture.fieldParent, ManufacturingCapture.fieldQuotation,
                ManufacturingCapture.fieldHoldStatus, ManufacturingCapture.fieldDisposition,
                ManufacturingCapture.fieldTransferFrom, ManufacturingCapture.fieldTransferTo,
                ManufacturingP1.fieldOrderStatus, ManufacturingP1.fieldProductionStatus,
                ManufacturingP1.fieldAllocations, ManufacturingP1.fieldQuoteValidUntil,
                ManufacturingPayload.fieldTitle, ManufacturingPayload.fieldQuantity, ManufacturingPayload.fieldAccepted,
                ManufacturingPayload.fieldCounterparty, ManufacturingPayload.fieldPaidNow, ManufacturingPayload.fieldQuantityReceived,
            ]
            if mapped.isEmpty || !mapped.keys.allSatisfy({ rendered.contains($0) }) { serverMessage = message }
            onSaveFailed(message)
            // Do not call onSaved — failed writes must never show the Saved toast.
        }
    }

    @MainActor
    private func reprint() async {
        guard !parentId.isEmpty else {
            fieldErrors["parentEventId"] = "Select a source record."
            onValidationFailed()
            return
        }
        reprintLoading = true
        do {
            let kind = ManufacturingP1.reprintKind(reprintKindLabel)
            let doc = try await APIClient.shared.getOperatingDocument(momentId: momentId, eventId: parentId, kind: kind)
            reprintNumber = doc.documentNumber
            switch kind {
            case "JOB_CARD":
                reprintLines = ManufacturingCapture.jobCardLines(doc)
            case "CHALLAN":
                reprintLines = ManufacturingP1.challanLines(doc)
            default:
                var lines: [String] = ["Invoice \(doc.documentNumber)"]
                if let total = doc.grandTotal, !total.isEmpty { lines.append("Total \(total)") }
                reprintLines = lines
            }
        } catch {
            reprintLines = []
            reprintNumber = nil
            serverMessage = error.localizedDescription
            onSaveFailed(error.localizedDescription)
        }
        reprintLoading = false
    }

    /// Plain-value snapshot of the form for `ManufacturingPayload` (pure, unit-tested).
    private func makeDraft() -> ManufacturingDraft {
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime]
        let paymentRow = (projection?.paymentReadiness ?? []).first { $0.id == parentId }
        var d = ManufacturingDraft(mode: mode, subtype: subtype)
        d.title = title
        d.amount = showsAmount || ["PAYMENT", "COLLECTION", "CONFIRM", "QUOTE_REVISE"].contains(mode) ? amount : ""
        d.note = note
        d.counterparty = counterparty
        d.itemName = itemName
        d.quantity = quantity
        d.acceptedQuantity = acceptedQuantity
        d.rejectedQuantity = rejectedQuantity
        d.scrapQuantity = scrapQuantity
        d.unit = unit
        d.parentId = parentId
        d.entryChoice = entryChoice
        d.paymentChoice = effectivePaymentChoice
        d.paidNow = paidNow
        d.receiptChoice = receiptChoice
        d.quantityReceived = quantityReceived
        d.deliveryStatusChoice = deliveryStatusChoice
        d.productionStatusChoice = productionStatusChoice
        d.holdChoice = holdChoice
        d.holdReason = holdReason
        d.transferFromName = transferFromName
        d.transferFromMasterId = locations.first(where: { $0.name == transferFromName })?.id
        d.transferToName = transferToName
        d.transferToMasterId = locations.first(where: { $0.name == transferToName })?.id
        d.dispositionChoice = dispositionChoice
        d.quotationStatus = quotationStatus
        d.stockActionChoice = stockActionChoice
        d.stockReason = stockReason
        d.consumptionLines = consumptionLines
        d.occurredAt = iso.string(from: occurredAt)
        d.parentTitle = selectedParent?.title ?? paymentRow?.title
        d.parentCounterparty = selectedParent?.counterpartyName ?? paymentRow?.counterpartyName
        if mode == "COLLECTION" && applyAdvance {
            let advance = activity.first { $0.id == advanceId }
            d.parentCounterparty = advance?.counterpartyName ?? d.parentCounterparty
        }
        d.parentVersion = selectedParent?.version
        d.action = action
        d.batchNumber = batchNumber
        d.batchMasterId = batchMasterId.isEmpty ? nil : batchMasterId
        d.locationMasterId = locationMasterId.isEmpty ? nil : locationMasterId
        d.productMasterId = productMasterId.isEmpty ? nil : productMasterId
        d.quoteValidUntil = hasQuoteValidity ? ManufacturingP1.dayString(quoteValidDate) : ""
        d.applyAdvance = mode == "COLLECTION" && applyAdvance
        d.advanceId = advanceId.isEmpty ? nil : advanceId
        d.allocationSaleId = allocationSaleId.isEmpty ? nil : allocationSaleId
        d.allocationAmount = allocationAmount
        if let revisesEventId, !revisesEventId.isEmpty {
            d.revisesEventId = revisesEventId
            d.expectedVersion = seedActivity?.version
        }
        return d
    }

    private func postEvent() async throws {
        let request = ManufacturingPayload.build(makeDraft())
        _ = try await APIClient.shared.recordManufacturingEvent(
            momentId: momentId,
            request: request,
            idempotencyKey: idempotencyKey
        )
    }
}
