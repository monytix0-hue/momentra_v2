import SwiftUI

/// Harbor Mart (`RETAIL_STORE`) capture form — POS Sale, Sales / Purchase Order,
/// Park / Charge / Void, Transfer, Reprint, and remaining Quick Adds.
/// Failed writes call `onSaveFailed` only — they never invoke `onSaved`.
/// Draft-scoped `idempotencyKey` rotates only after a successful post. Reprint is a GET.
struct RetailCaptureForm: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialCode: String
    var accent: Color = Color(hex: "#F43F5E")
    var revisesEventId: String? = nil
    var seedActivity: OperatingActivityPayload? = nil
    var onSaved: () -> Void = {}
    var onDirtyChange: (Bool) -> Void = { _ in }
    var onSaveStarted: () -> Void = {}
    var onSaveFailed: (String) -> Void = { _ in }
    var onValidationFailed: () -> Void = {}
    var onClose: () -> Void = {}

    private var mode: String {
        switch initialCode.uppercased() {
        case "CUSTOMER_ORDER", "SALE_ORDER", "SALES_ORDER": return "ORDER"
        case "EXPENSE": return "SPEND"
        default: return initialCode.uppercased()
        }
    }

    private var gstOn: Bool { RetailCapture.gstEnabled(projection?.gstTracking) }
    private var isPurchaseOrderMode: Bool { RetailCapture.isPurchaseOrder(mode: mode, orderSideLabel: orderSideLabel) }

    @State private var title = ""
    @State private var amount = ""
    @State private var note = ""
    @State private var counterparty = ""
    @State private var channelName = ""
    @State private var itemName = ""
    @State private var quantity = ""
    @State private var unit = ""
    @State private var unitPrice = ""
    @State private var parentId = ""
    @State private var entryMode = "ITEMIZED"
    @State private var paymentState = "RECEIVED"
    @State private var holdAction = "PARK"
    @State private var transferFromName = ""
    @State private var transferToName = ""
    @State private var orderStatusLabel = "Placed"
    @State private var orderSideLabel = "Sales"
    @State private var cart: [OperatingLineInput] = []
    @State private var occurredAt = Date()
    @State private var fieldErrors: [String: String] = [:]
    @State private var serverMessage: String?
    @State private var reprintLines: [String] = []
    @State private var reprintNumber: String?
    @State private var reprintFlag = false
    @State private var reprintLoading = false
    @State private var idempotencyKey = UUID().uuidString
    @State private var dirty = false
    @State private var balanceRemains = false

    private var activity: [OperatingActivityPayload] { projection?.activity ?? [] }
    private var masters: [OperatingMasterPayload] { projection?.masters ?? [] }
    private var channels: [String] {
        var names = projection?.life?.channels ?? []
        if let current = RetailCapture.blankToNil(channelName), !names.contains(current) {
            names.append(current)
        }
        return names
    }
    private var locations: [OperatingMasterPayload] {
        masters.filter {
            ["LOCATION", "STORE", "LINE", "STATION", "WAREHOUSE", "FLOOR", "BIN", "COUNTER"].contains($0.kind.uppercased())
        }
    }
    private var skuMasters: [OperatingMasterPayload] {
        masters.filter {
            ["PRODUCT", "SKU", "ITEM", "GOODS", "VARIANT"].contains($0.kind.uppercased())
        }
    }
    private var parkedBills: [OperatingActivityPayload] { activity.filter { RetailCapture.isParkedActivity($0) } }
    private var reprintSources: [OperatingActivityPayload] { activity.filter { RetailCapture.isPostedSaleForReprint($0) } }
    private var paymentParents: [OperatingPaymentPayload] {
        (projection?.paymentReadiness ?? []).filter { $0.relevance.uppercased().contains("PAY") || $0.relevance.uppercased().contains("AP") || $0.relevance.uppercased().contains("PURCHASE") || $0.relevance.uppercased().contains("EXPENSE") }
    }
    private var collectionParents: [OperatingPaymentPayload] {
        (projection?.paymentReadiness ?? []).filter { $0.relevance.uppercased().contains("RECEIV") || $0.relevance.uppercased().contains("AR") || $0.relevance.uppercased().contains("SALE") || $0.relevance.uppercased().contains("COLLECT") }
    }
    private var selectedParent: OperatingActivityPayload? { activity.first { $0.id == parentId } }

    private var emptyState: (title: String, body: String)? {
        switch mode {
        case "PAYMENT":
            return paymentParents.isEmpty ? ("No unpaid bills", "No unpaid purchase or expense is open.") : nil
        case "COLLECTION":
            return collectionParents.isEmpty ? ("No open collections", "No open receivable is waiting to be collected.") : nil
        case "REPRINT":
            return reprintSources.isEmpty ? ("No posted receipts", "Reprint needs a posted (non-parked, non-voided) sale.") : nil
        case "HOLD" where holdAction != "PARK":
            return parkedBills.isEmpty ? ("No parked bills", "Park a bill first, then Charge or Void it from real activity.") : nil
        default:
            return nil
        }
    }

    private var saveLabel: String {
        switch mode {
        case "REPRINT": return "Reprint"
        case "HOLD" where holdAction == "CHARGE": return "Charge"
        case "HOLD" where holdAction == "VOID": return "Void"
        case "HOLD": return "Park bill"
        default: return "Save"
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
                        Text(serverMessage).font(.system(size: 13)).foregroundStyle(Color(hex: "#F87171"))
                    }
                    if let reprintNumber {
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Receipt \(reprintNumber)\(reprintFlag ? " · reprint" : "")")
                                .font(.system(size: 15, weight: .semibold)).foregroundStyle(.white)
                            ForEach(reprintLines, id: \.self) { line in
                                Text(line).font(.system(size: 13)).foregroundStyle(Color(hex: "#94A3B8"))
                            }
                        }
                        .padding(12)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.04))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                }
                .padding(16)
                .padding(.bottom, 80)
            }
            // Hide Save when the empty-state card has replaced the fields (HOLD Charge/Void with
            // no parked bills) — the button's errors render inside the hidden fields. Matches
            // Restaurant / Manufacturing, which also hide the button when empty.
            if emptyState == nil {
                stickySave
            }
        }
        .background(Color(hex: "#0B0A1F").ignoresSafeArea())
        .onAppear { seedFromActivity() }
        .onChange(of: title) { _, _ in markDirty() }
        .onChange(of: amount) { _, _ in markDirty() }
        .onChange(of: note) { _, _ in markDirty() }
        .onChange(of: quantity) { _, _ in markDirty() }
        .onChange(of: parentId) { _, _ in markDirty() }
        .onChange(of: transferFromName) { _, _ in markDirty() }
        .onChange(of: transferToName) { _, _ in markDirty() }
        .onChange(of: entryMode) { _, _ in markDirty() }
        .onChange(of: paymentState) { _, _ in markDirty() }
        .onChange(of: channelName) { _, _ in markDirty() }
        .onChange(of: counterparty) { _, _ in markDirty() }
        .onChange(of: cart.count) { _, _ in markDirty() }
    }

    @ViewBuilder
    private var formFields: some View {
        switch mode {
        case "SALE":
            posFields
        case "HOLD":
            parkFields
        case "TRANSFER":
            transferFields
        case "REPRINT":
            reprintFields
        case "ORDER", "PURCHASE_ORDER":
            orderFields
        case "PURCHASE", "SPEND":
            moneyFields(showsChannel: false, showsItem: mode == "PURCHASE")
        case "COLLECTION", "PAYMENT":
            settlementFields
        case "STOCK":
            stockFields
        default:
            moneyFields(showsChannel: true, showsItem: false)
        }
    }

    @ViewBuilder
    private var posFields: some View {
        chip("Entry", value: $entryMode, options: [("Itemized", "ITEMIZED"), ("Quick amount", "QUICK"), ("Hold recall", "HOLD_RECALL")])
        inlineError(RetailCapture.fieldEntryMode)
        if RetailCapture.isHoldRecall(entryMode) {
            parkedPicker
        }
        if RetailCapture.isItemized(entryMode) || RetailCapture.isHoldRecall(entryMode) {
            cartEditor
        }
        if RetailCapture.isQuickAmount(entryMode) {
            Text("A quick amount never moves stock.")
                .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
            field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        }
        channelPicker
        field("Customer", text: $counterparty, error: fieldErrors[RetailCapture.fieldCounterparty])
        chip("Payment", value: $paymentState, options: [("Received", "RECEIVED"), ("Part paid", "PART_PAID"), ("Pay later", "PAY_LATER")])
        inlineError(RetailCapture.fieldPaymentState)
        field("Note", text: $note)
    }

    @ViewBuilder
    private var parkFields: some View {
        chip("Action", value: $holdAction, options: [("Park", "PARK"), ("Charge", "CHARGE"), ("Void", "VOID")])
        if holdAction == "PARK" {
            chip("Entry", value: $entryMode, options: [("Itemized", "ITEMIZED"), ("Quick amount", "QUICK")])
            inlineError(RetailCapture.fieldEntryMode)
            if RetailCapture.isItemized(entryMode) {
                cartEditor
            } else {
                field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
            }
            channelPicker
            field("Customer", text: $counterparty)
            Text("Park holds the bill. No revenue, stock, tender, or GST posts until Charge.")
                .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
        } else {
            parkedPicker
            if holdAction == "CHARGE" {
                channelPicker
                chip("Payment", value: $paymentState, options: [("Received", "RECEIVED"), ("Part paid", "PART_PAID"), ("Pay later", "PAY_LATER")])
                inlineError(RetailCapture.fieldPaymentState)
                Toggle("Balance remains", isOn: $balanceRemains)
                    .tint(accent)
                    .foregroundStyle(.white)
                if balanceRemains {
                    field("Customer", text: $counterparty, error: fieldErrors[RetailCapture.fieldCounterparty])
                }
            } else {
                Text("Void discards the parked draft. Nothing posts to sales, stock, tender, or GST.")
                    .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
            }
        }
        inlineError(RetailCapture.fieldHoldStatus)
    }

    @ViewBuilder
    private var transferFields: some View {
        field("Title", text: $title)
        field("Item", text: $itemName)
        field("Quantity", text: $quantity, keyboard: .decimalPad, error: fieldErrors[RetailCapture.fieldQuantity])
        field("Unit", text: $unit)
        locationPicker("From location", value: $transferFromName, error: fieldErrors[RetailCapture.fieldTransferFrom])
        locationPicker("To location", value: $transferToName, error: fieldErrors[RetailCapture.fieldTransferTo])
        Text("A transfer moves stock between two places at cost. Amount is never posted as revenue.")
            .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
    }

    @ViewBuilder
    private var reprintFields: some View {
        parentPicker("Posted sale", rows: reprintSources, errorKey: "reprintSourceId")
        if reprintLoading { ProgressView().tint(accent) }
    }

    @ViewBuilder
    private var orderFields: some View {
        if mode != "PURCHASE_ORDER" {
            chip("Order side", value: $orderSideLabel, options: [("Sales", "Sales"), ("Purchase", "Purchase")])
        }
        field("Title", text: $title)
        field("Amount / commitment", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        field(isPurchaseOrderMode ? "Supplier" : "Customer", text: $counterparty)
        channelPicker
        choice("Status", value: $orderStatusLabel, options: RetailCapture.salesOrderStatuses())
        Text(isPurchaseOrderMode
             ? "A purchase order is a commitment. It never posts GST or revenue."
             : "A confirmed sales order is a commitment, not a posted sale.")
            .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
        field("Note", text: $note)
    }

    @ViewBuilder
    private func moneyFields(showsChannel: Bool, showsItem: Bool) -> some View {
        field("Title", text: $title)
        field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        field(mode == "PURCHASE" || mode == "PAYMENT" || mode == "SPEND" ? "Supplier" : "Customer", text: $counterparty)
        if showsChannel { channelPicker }
        if showsItem {
            field("Item", text: $itemName)
            field("Quantity", text: $quantity, keyboard: .decimalPad)
            field("Unit", text: $unit)
        }
        field("Note", text: $note)
    }

    @ViewBuilder
    private var settlementFields: some View {
        paymentPicker(mode == "PAYMENT" ? paymentParents : collectionParents)
        field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        field(mode == "PAYMENT" ? "Supplier" : "Customer", text: $counterparty)
        channelPicker
        field("Note", text: $note)
    }

    @ViewBuilder
    private var stockFields: some View {
        field("Title", text: $title)
        field("Item", text: $itemName)
        field("Quantity", text: $quantity, keyboard: .decimalPad, error: fieldErrors[RetailCapture.fieldQuantity])
        field("Unit", text: $unit)
        locationPicker("Location", value: $transferFromName, error: nil)
        field("Note", text: $note)
    }

    @ViewBuilder
    private var cartEditor: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Cart").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color(hex: "#94A3B8"))
            if !skuMasters.isEmpty {
                Picker("Add SKU", selection: $itemName) {
                    Text("Add SKU…").tag("")
                    ForEach(skuMasters) { sku in
                        Text(sku.name).tag(sku.name)
                    }
                }
                .pickerStyle(.menu)
                .tint(accent)
                .onChange(of: itemName) { _, name in
                    if let sku = skuMasters.first(where: { $0.name == name }) {
                        unit = sku.unit ?? unit
                        unitPrice = sku.sellPrice ?? unitPrice
                    }
                }
            }
            field("Item", text: $itemName)
            HStack {
                field("Qty", text: $quantity, keyboard: .decimalPad)
                field("Price", text: $unitPrice, keyboard: .decimalPad)
            }
            Button("Add line") { addCartLine() }
                .font(.system(size: 13, weight: .semibold))
                .foregroundStyle(accent)
            ForEach(Array(cart.enumerated()), id: \.offset) { index, line in
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(line.itemName).font(.system(size: 14, weight: .semibold)).foregroundStyle(.white)
                        Text("\(line.quantity ?? "1") × \(line.unitPrice ?? "—")\(line.tracked == true ? " · tracked" : "")")
                            .font(.system(size: 11)).foregroundStyle(Color(hex: "#94A3B8"))
                    }
                    Spacer()
                    Button("Remove") { if cart.indices.contains(index) { cart.remove(at: index) } }
                        .font(.system(size: 12)).foregroundStyle(Color(hex: "#F87171"))
                }
                .padding(10)
                .background(Color.white.opacity(0.04))
                .clipShape(RoundedRectangle(cornerRadius: 10))
            }
            if let err = fieldErrors["lines"] { Text(err).font(.system(size: 12)).foregroundStyle(Color(hex: "#F87171")) }
        }
    }

    private var parkedPicker: some View {
        parentPicker("Parked bill", rows: parkedBills, errorKey: RetailCapture.fieldHoldStatus)
            .onChange(of: parentId) { _, id in
                if let row = activity.first(where: { $0.id == id }) {
                    applyRecall(RetailCapture.recall(row))
                }
            }
    }

    private var channelPicker: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Channel / counter").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color(hex: "#94A3B8"))
            if channels.isEmpty {
                TextField("Channel / counter", text: $channelName)
                    .font(.system(size: 16)).foregroundStyle(.white)
                    .padding(12).background(Color.white.opacity(0.05)).clipShape(RoundedRectangle(cornerRadius: 10))
            } else {
                Picker("Channel / counter", selection: $channelName) {
                    Text("Select…").tag("")
                    ForEach(channels, id: \.self) { name in
                        Text(name).tag(name)
                    }
                }
                .pickerStyle(.menu)
                .tint(accent)
            }
            inlineError(RetailCapture.fieldChannel)
        }
    }

    private var stickySave: some View {
        Button { Task { await save() } } label: {
            Text(saveLabel)
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(Color(hex: "#0B0A1F"))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(accent)
                .clipShape(RoundedRectangle(cornerRadius: 14))
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(Color(hex: "#0B0A1F"))
    }

    private func emptyCard(_ empty: (title: String, body: String)) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(empty.title).font(.system(size: 13, weight: .bold)).foregroundStyle(accent)
            Text(empty.body).font(.system(size: 15)).foregroundStyle(.white)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white.opacity(0.04))
        .clipShape(RoundedRectangle(cornerRadius: 14))
    }

    private func field(_ label: String, text: Binding<String>, keyboard: UIKeyboardType = .default, error: String? = nil) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color(hex: "#94A3B8"))
            TextField(label, text: text)
                .keyboardType(keyboard)
                .font(.system(size: 16))
                .foregroundStyle(.white)
                .padding(12)
                .background(Color.white.opacity(0.05))
                .clipShape(RoundedRectangle(cornerRadius: 10))
            if let error, !error.isEmpty {
                Text(error).font(.system(size: 12)).foregroundStyle(Color(hex: "#F87171"))
            }
        }
    }

    private func choice(_ label: String, value: Binding<String>, options: [String]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color(hex: "#94A3B8"))
            Picker(label, selection: value) {
                ForEach(options, id: \.self) { option in
                    Text(option).tag(option)
                }
            }
            .pickerStyle(.menu)
            .tint(accent)
        }
    }

    private func chip(_ label: String, value: Binding<String>, options: [(String, String)]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color(hex: "#94A3B8"))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(options, id: \.1) { option in
                        let on = value.wrappedValue == option.1
                        Button { value.wrappedValue = option.1 } label: {
                            Text(option.0)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(on ? .white : Color(hex: "#94A3B8"))
                                .padding(.horizontal, 13).padding(.vertical, 7)
                                .background(on ? accent.opacity(0.35) : Color.white.opacity(0.05))
                                .overlay(Capsule().stroke(on ? accent : Color.white.opacity(0.12), lineWidth: 1))
                                .clipShape(Capsule())
                        }
                    }
                }
            }
        }
    }

    private func parentPicker(_ label: String, rows: [OperatingActivityPayload], errorKey: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color(hex: "#94A3B8"))
            Picker(label, selection: $parentId) {
                Text("Select…").tag("")
                ForEach(rows) { row in
                    Text(row.title).tag(row.id)
                }
            }
            .pickerStyle(.menu)
            .tint(accent)
            inlineError(errorKey)
        }
    }

    private func paymentPicker(_ rows: [OperatingPaymentPayload]) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Open document").font(.system(size: 11, weight: .semibold)).foregroundStyle(Color(hex: "#94A3B8"))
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
            Text(label).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color(hex: "#94A3B8"))
            if locations.isEmpty {
                TextField(label, text: value)
                    .font(.system(size: 16)).foregroundStyle(.white)
                    .padding(12).background(Color.white.opacity(0.05)).clipShape(RoundedRectangle(cornerRadius: 10))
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
                Text(error).font(.system(size: 12)).foregroundStyle(Color(hex: "#F87171"))
            }
        }
    }

    @ViewBuilder
    private func inlineError(_ key: String) -> some View {
        if let err = fieldErrors[key], !err.isEmpty {
            Text(err).font(.system(size: 12)).foregroundStyle(Color(hex: "#F87171"))
        }
    }

    private func markDirty() {
        if !dirty {
            dirty = true
            onDirtyChange(true)
        }
    }

    private func addCartLine() {
        let name = itemName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return }
        let sku = skuMasters.first { $0.name == name }
        var line = OperatingLineInput(
            itemName: name,
            quantity: RetailCapture.blankToNil(quantity) ?? "1",
            unit: RetailCapture.blankToNil(unit) ?? sku?.unit,
            unitPrice: RetailCapture.blankToNil(unitPrice) ?? sku?.sellPrice,
            masterId: sku?.id
        )
        line.tracked = RetailCapture.shouldTrackLine(line, masters: masters, itemized: true) ? true : nil
        cart.append(line)
        itemName = ""
        quantity = ""
        unitPrice = ""
    }

    private func applyRecall(_ recall: RetailCapture.ParkedRecall) {
        amount = recall.amount ?? amount
        channelName = recall.channelName ?? channelName
        counterparty = recall.counterpartyName ?? counterparty
        if let mode = recall.entryMode { entryMode = RetailCapture.normalizeEntryMode(mode) ?? entryMode }
        if !recall.lines.isEmpty { cart = recall.lines }
        parentId = recall.eventId
    }

    private func seedFromActivity() {
        guard let seed = seedActivity else { return }
        title = seed.title
        amount = seed.amount ?? ""
        note = seed.note ?? ""
        counterparty = seed.counterpartyName ?? ""
        channelName = seed.channelName ?? ""
        itemName = seed.title
        quantity = seed.quantity ?? ""
        unit = seed.unit ?? ""
        // Editing keeps the row's own parent — never the row itself (self-parent 400s server-side,
        // same fix as ManufacturingCaptureForm seedFromActivity).
        parentId = seed.parentEventId ?? ""
        if let mode = seed.entryMode { entryMode = RetailCapture.normalizeEntryMode(mode) ?? entryMode }
        if let pay = seed.paymentState, !pay.isEmpty { paymentState = pay.uppercased() }
        if let lines = seed.lines, !lines.isEmpty {
            cart = lines.map {
                OperatingLineInput(itemName: $0.itemName, quantity: $0.quantity, unit: $0.unit, unitPrice: $0.unitPrice, masterId: $0.masterId, tracked: $0.tracked)
            }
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
        let errors = RetailCapture.validate(
            mode: mode,
            entryMode: entryMode,
            amount: amount,
            lines: cart,
            paymentState: paymentState,
            counterpartyName: counterparty,
            channelName: channelName,
            transferFromName: transferFromName,
            transferToName: transferToName,
            quantity: quantity,
            parentId: parentId,
            holdAction: holdAction,
            balanceRemains: balanceRemains,
            reprintSourceId: parentId,
            masters: masters
        )
        if !errors.isEmpty {
            fieldErrors = errors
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
            let server = OperatingFieldErrorsRegistry.take(key: idempotencyKey)
            var mapped = server
            mapped.removeValue(forKey: OperatingFieldErrorsRegistry.reasonKey)
            if let hint = RetailCapture.fieldForServerMessage(error.localizedDescription), mapped[hint] == nil {
                mapped[hint] = error.localizedDescription
            }
            fieldErrors = mapped
            if mapped.isEmpty { serverMessage = error.localizedDescription }
            onSaveFailed(error.localizedDescription)
        }
    }

    @MainActor
    private func reprint() async {
        guard !parentId.isEmpty else {
            fieldErrors["reprintSourceId"] = "Pick a posted sale to reprint."
            onValidationFailed()
            return
        }
        reprintLoading = true
        do {
            let doc = try await APIClient.shared.getOperatingDocument(momentId: momentId, eventId: parentId, kind: RetailCapture.reprintKind)
            reprintNumber = doc.documentNumber
            reprintFlag = doc.reprint == true
            var lines: [String] = ["Invoice \(doc.documentNumber)"]
            if doc.reprint == true { lines.append("Reprint of the same receipt number") }
            if let total = doc.grandTotal, !total.isEmpty { lines.append("Total \(total)") }
            reprintLines = lines
        } catch {
            reprintLines = []
            reprintNumber = nil
            reprintFlag = false
            serverMessage = error.localizedDescription
            onSaveFailed(error.localizedDescription)
        }
        reprintLoading = false
    }

    private func postEvent() async throws {
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime]
        var contract = OperatingContractInput()
        var eventType = mode
        var postAmount: String? = RetailCapture.blankToNil(amount)
        var postQty = RetailCapture.blankToNil(quantity)
        var parent = RetailCapture.blankToNil(parentId)
        var postedLines: [OperatingLineInput]? = nil
        var revise = revisesEventId
        var paymentStatus: String? = nil
        var item = RetailCapture.blankToNil(itemName)
        var postChannel = RetailCapture.blankToNil(channelName)
        var postCounterparty = RetailCapture.blankToNil(counterparty)

        switch mode {
        case "SALE":
            eventType = "SALE"
            let itemized = RetailCapture.isItemized(entryMode) || (RetailCapture.isHoldRecall(entryMode) && !cart.isEmpty)
            contract.entryMode = RetailCapture.normalizeEntryMode(itemized ? "ITEMIZED" : entryMode)
            contract.paymentState = paymentState
            // Top-level `paymentStatus` is z.enum(['NONE','PENDING','READY','PAID','COLLECTED']) —
            // the POS tender codes ride in contract.paymentState (mirror APK mapping).
            paymentStatus = paymentState == "RECEIVED" ? "COLLECTED" : "PENDING"
            if itemized {
                postedLines = RetailCapture.applyTracked(cart, masters: masters, itemized: true)
                postAmount = nil
            } else {
                postedLines = nil
            }
            if RetailCapture.isHoldRecall(entryMode), let pid = parent {
                eventType = "SALE"
                revise = pid
                contract = RetailCapture.chargeContract(entryMode: entryMode, paymentState: paymentState, channelName: postChannel)
                postAmount = nil
            }
        case "HOLD":
            switch holdAction {
            case "CHARGE":
                let draft = RetailCapture.chargeDraft(
                    eventId: parentId,
                    paymentState: paymentState,
                    channelName: postChannel,
                    counterpartyName: postCounterparty,
                    entryMode: selectedParent?.entryMode ?? entryMode,
                    idempotencyKey: idempotencyKey
                )
                eventType = draft.eventType
                title = draft.title
                postAmount = nil
                revise = draft.revisesEventId
                contract = draft.contract ?? contract
                paymentStatus = nil
            case "VOID":
                let draft = RetailCapture.voidDraft(eventId: parentId, idempotencyKey: idempotencyKey)
                eventType = draft.eventType
                title = draft.title
                postAmount = nil
                revise = draft.revisesEventId
                contract = draft.contract ?? contract
                paymentStatus = "NONE"
                postChannel = nil
                postCounterparty = nil
            default:
                let lines = RetailCapture.isItemized(entryMode) ? RetailCapture.applyTracked(cart, masters: masters, itemized: true) : nil
                let draft = RetailCapture.parkDraft(
                    title: title,
                    amount: RetailCapture.isQuickAmount(entryMode) ? postAmount : nil,
                    entryMode: entryMode,
                    lines: lines,
                    channelName: postChannel,
                    counterpartyName: postCounterparty,
                    idempotencyKey: idempotencyKey
                )
                eventType = draft.eventType
                title = draft.title
                postAmount = draft.amount
                contract = draft.contract ?? contract
                postedLines = draft.lines
                paymentStatus = "NONE"
            }
        case "TRANSFER":
            let from = locations.first { $0.name == transferFromName }
            let to = locations.first { $0.name == transferToName }
            let draft = RetailCapture.transferDraft(
                title: title,
                quantity: quantity,
                unit: unit,
                transferFromName: transferFromName,
                transferToName: transferToName,
                transferFromMasterId: from?.id,
                transferToMasterId: to?.id,
                itemName: item,
                idempotencyKey: idempotencyKey
            )
            eventType = draft.eventType
            title = draft.title
            postAmount = nil
            postQty = draft.quantity
            contract = draft.contract ?? contract
            paymentStatus = "NONE"
            postChannel = nil
            postCounterparty = nil
        case "ORDER", "PURCHASE_ORDER":
            eventType = "ORDER"
            contract.orderSide = RetailCapture.orderSideWire(mode: mode, orderSideLabel: orderSideLabel)
            contract.orderStatus = RetailCapture.orderStatusWire(orderStatusLabel)
        case "STOCK":
            eventType = "STOCK"
            postAmount = nil
            contract.locationName = RetailCapture.blankToNil(transferFromName)
        case "STATUS":
            eventType = "UPDATE"
            contract.updateType = "STATUS"
        case "ISSUE":
            eventType = "ISSUE"
            contract.updateType = "ISSUE"
        case "BUDGET", "TARGET":
            break
        default:
            break
        }

        if isPurchaseOrderMode {
            contract.taxMode = "NONE"
            contract.gstRate = nil
            contract.taxAmount = nil
        }

        let resolvedTitle = title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? RetailQuickAddCopy.title(mode)
            : title

        _ = try await APIClient.shared.recordOperatingEvent(
            momentId: momentId,
            eventType: eventType,
            title: resolvedTitle,
            amount: postAmount.map(BusinessSetupAmountFormatting.plainAmount),
            note: RetailCapture.blankToNil(note),
            channelName: postChannel,
            counterpartyName: postCounterparty,
            paymentStatus: paymentStatus,
            occurredAt: iso.string(from: occurredAt),
            parentEventId: parent,
            quantity: postQty.map(BusinessSetupAmountFormatting.plainAmount),
            unit: RetailCapture.blankToNil(unit),
            itemName: item,
            unitPrice: RetailCapture.blankToNil(unitPrice),
            revisesEventId: revise,
            contract: contract,
            lines: postedLines,
            idempotencyKey: idempotencyKey
        )
    }
}
