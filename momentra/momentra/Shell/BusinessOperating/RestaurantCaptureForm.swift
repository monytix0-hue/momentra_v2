import SwiftUI

/// Spice Route (`RESTAURANT_FOOD`) capture form — POS In-dining / Cloud / Takeaway,
/// Sales / Purchase Order, KOT Send / Fire / Reprint, and remaining Quick Adds.
/// Failed writes call `onSaveFailed` only — they never invoke `onSaved`.
/// Draft-scoped `idempotencyKey` rotates only after a successful post. KOT Reprint is a GET.
struct RestaurantCaptureForm: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialCode: String
    var accent: Color = Color(hex: "#EA580C")
    var revisesEventId: String? = nil
    var seedActivity: OperatingActivityPayload? = nil
    var onSaved: () -> Void = {}
    var onDirtyChange: (Bool) -> Void = { _ in }
    var onSaveStarted: () -> Void = {}
    var onSaveFailed: (String) -> Void = { _ in }
    var onValidationFailed: () -> Void = {}
    var onFieldErrors: ([String: String]) -> Void = { _ in }
    var onLoadingStarted: () -> Void = {}
    var onLoadingFinished: () -> Void = {}
    var onClose: () -> Void = {}

    private var mode: String {
        switch initialCode.uppercased() {
        case "CUSTOMER_ORDER", "SALE_ORDER", "SALES_ORDER": return "ORDER"
        case "EXPENSE": return "SPEND"
        default: return initialCode.uppercased()
        }
    }

    private var isPurchaseOrderMode: Bool { RestaurantCapture.isPurchaseOrder(mode: mode, sideLabel: nil) }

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
    @State private var entryMode = "QUICK"
    @State private var paymentState = "RECEIVED"
    @State private var posLane = "In-dining"
    @State private var tableName = ""
    @State private var covers = ""
    @State private var serviceCharge = ""
    @State private var platformOrderId = ""
    @State private var packaging = ""
    @State private var kotId = ""
    @State private var orderStatusLabel = "Accepted"
    @State private var orderSideLabel = "Sales order"
    @State private var cart: [OperatingLineInput] = []
    @State private var heldLines: [OperatingKotHeldLineInput] = []
    @State private var occurredAt = Date()
    @State private var fieldErrors: [String: String] = [:]
    @State private var serverMessage: String?
    @State private var reprintLines: [String] = []
    @State private var reprintNumber: String?
    @State private var reprintFlag = false
    @State private var reprintLoading = false
    @State private var idempotencyKey = UUID().uuidString
    @State private var dirty = false

    private var activity: [OperatingActivityPayload] { projection?.activity ?? [] }
    private var masters: [OperatingMasterPayload] { projection?.masters ?? [] }
    private var channels: [String] {
        var names = projection?.life?.channels ?? []
        if let current = RestaurantCapture.blankToNil(channelName), !names.contains(current) {
            names.append(current)
        }
        return names
    }
    private var menuMasters: [OperatingMasterPayload] {
        masters.filter {
            ["MENU_DISH", "PRODUCT", "SKU", "ITEM", "DISH"].contains($0.kind.uppercased())
        }
    }
    private var kotTickets: [OperatingActivityPayload] { activity.filter { RestaurantCapture.isKotTicket($0) } }
    private var paymentParents: [OperatingPaymentPayload] {
        (projection?.paymentReadiness ?? []).filter {
            $0.relevance.uppercased().contains("PAY") || $0.relevance.uppercased().contains("AP")
                || $0.relevance.uppercased().contains("PURCHASE") || $0.relevance.uppercased().contains("EXPENSE")
        }
    }
    private var collectionParents: [OperatingPaymentPayload] {
        (projection?.paymentReadiness ?? []).filter {
            $0.relevance.uppercased().contains("RECEIV") || $0.relevance.uppercased().contains("AR")
                || $0.relevance.uppercased().contains("SALE") || $0.relevance.uppercased().contains("COLLECT")
        }
    }

    private var emptyState: (title: String, body: String)? {
        switch mode {
        case "PAYMENT":
            return paymentParents.isEmpty ? ("No unpaid bills", "No unpaid purchase or expense is open.") : nil
        case "COLLECTION":
            return collectionParents.isEmpty ? ("No open collections", "No open receivable is waiting to be collected.") : nil
        case "KOT_REPRINT":
            return kotTickets.isEmpty ? ("No kitchen tickets", "Reprint needs a real KOT in activity.") : nil
        case "KOT_FIRE":
            return kotTickets.isEmpty ? ("No kitchen tickets", "Fire needs a real kitchen ticket in activity.") : nil
        default:
            return nil
        }
    }

    private var saveLabel: String { mode == "KOT_REPRINT" ? "Done" : "Save" }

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
                            Text("KOT \(reprintNumber)\(reprintFlag ? " · reprint" : "")")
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
            if emptyState == nil || mode == "KOT_REPRINT" {
                stickySave
            }
        }
        .background(Color(hex: "#1C1917").ignoresSafeArea())
        .onAppear { seedFromActivity() }
        .onChange(of: title) { _, _ in markDirty() }
        .onChange(of: amount) { _, _ in markDirty() }
        .onChange(of: note) { _, _ in markDirty() }
        .onChange(of: quantity) { _, _ in markDirty() }
        .onChange(of: parentId) { _, _ in markDirty() }
        .onChange(of: entryMode) { _, _ in markDirty() }
        .onChange(of: paymentState) { _, _ in markDirty() }
        .onChange(of: channelName) { _, _ in markDirty() }
        .onChange(of: counterparty) { _, _ in markDirty() }
        .onChange(of: posLane) { _, _ in markDirty() }
        .onChange(of: tableName) { _, _ in markDirty() }
        .onChange(of: cart.count) { _, _ in markDirty() }
        .onChange(of: heldLines.count) { _, _ in markDirty() }
    }

    @ViewBuilder
    private var formFields: some View {
        switch mode {
        case "SALE":
            posFields
        case "ORDER", "PURCHASE_ORDER":
            orderFields
        case "KOT_SEND":
            kotSendFields
        case "KOT_FIRE":
            kotFireFields
        case "KOT_REPRINT":
            kotReprintFields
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
        chip("Service", value: $posLane, options: [("In-dining", "In-dining"), ("Cloud", "Cloud"), ("Takeaway", "Takeaway")])
        chip("Entry", value: $entryMode, options: [("Quick amount", "QUICK"), ("Itemized", "ITEMIZED")])
        if RestaurantCapture.isItemized(entryMode) {
            cartEditor
            Text("Itemized lines post the bill. Recipe auto-consumption is not applied.")
                .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
        } else {
            field("Quick amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
            Text("A quick amount posts the tender only. It never moves stock.")
                .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
        }
        switch posLane {
        case "In-dining":
            field("Table", text: $tableName, error: fieldErrors["tableName"])
            field("Covers", text: $covers, keyboard: .numberPad)
            field("Service charge", text: $serviceCharge, keyboard: .decimalPad, error: fieldErrors[RestaurantCapture.fieldServiceCharge])
        case "Cloud":
            field("Platform order id", text: $platformOrderId, error: fieldErrors["platformOrderId"])
            Text("This bill posts revenue now. Platform settlement is a later Collection.")
                .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
        default:
            field("Packaging", text: $packaging)
        }
        channelPicker
        field("Customer", text: $counterparty, error: fieldErrors[RestaurantCapture.fieldCounterparty])
        chip("Payment state", value: $paymentState, options: [("Received", "RECEIVED"), ("Part paid", "PART_PAID"), ("Pay later", "PAY_LATER")])
        inlineError(RestaurantCapture.fieldPaymentState)
    }

    @ViewBuilder
    private var orderFields: some View {
        let purchase = isPurchaseOrderMode
        channelPicker
        inlineError(RestaurantCapture.fieldChannel)
        chip(
            "Order status",
            value: $orderStatusLabel,
            options: (purchase ? RestaurantCapture.purchaseOrderStatuses() : RestaurantCapture.salesOrderStatuses()).map { ($0, $0) }
        )
        field(purchase ? "Supplier" : "Guest or customer", text: $counterparty)
        field(purchase ? "Commitment amount" : "Estimated amount", text: $amount, keyboard: .decimalPad)
        Text(purchase
             ? "A purchase order is a commitment. It never posts a bill, stock, or GST."
             : "A sales order does not post a sale. Bill the ticket when you take payment.")
            .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
    }

    @ViewBuilder
    private var kotSendFields: some View {
        channelPicker
        inlineError(RestaurantCapture.fieldChannel)
        field("Table", text: $tableName)
        field("Covers", text: $covers, keyboard: .numberPad)
        field("KOT id", text: $kotId, error: fieldErrors[RestaurantCapture.fieldKotId])
        field("Item", text: $itemName)
        field("Qty", text: $quantity, keyboard: .decimalPad)
        Button("Add held line") { addHeldLine() }
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(accent)
        ForEach(Array(heldLines.enumerated()), id: \.offset) { _, line in
            Text([line.itemName, line.quantity, line.unit].compactMap { $0 }.joined(separator: " · "))
                .font(.system(size: 13)).foregroundStyle(.white)
        }
        inlineError(RestaurantCapture.fieldHeldLines)
        Text("KOT Send never posts revenue or stock.")
            .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
    }

    @ViewBuilder
    private var kotFireFields: some View {
        Text("Choose the ticket to fire. Held lines are released; nothing is billed.")
            .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
        ForEach(kotTickets.prefix(16), id: \.id) { row in
            let on = parentId == row.id
            let label = [RestaurantCapture.kotTicketId(row) ?? row.title, row.tableName ?? row.tableNumber, row.channelName]
                .compactMap { $0 }.joined(separator: " · ")
            Button {
                parentId = row.id
                kotId = RestaurantCapture.kotTicketId(row) ?? ""
            } label: {
                Text(label)
                    .font(.system(size: 13, weight: on ? .semibold : .regular))
                    .foregroundStyle(on ? Color.white : Color(hex: "#94A3B8"))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(8)
                    .background(on ? Color.white.opacity(0.08) : Color.clear)
                    .clipShape(RoundedRectangle(cornerRadius: 10))
            }
        }
        field("KOT id", text: $kotId, error: fieldErrors[RestaurantCapture.fieldKotId])
        Text("KOT Fire never posts revenue or stock.")
            .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
    }

    @ViewBuilder
    private var kotReprintFields: some View {
        Text("Reprint loads the same ticket. It never posts a new order.")
            .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
        ForEach(kotTickets.prefix(16), id: \.id) { row in
            let on = parentId == row.id
            let kot = RestaurantCapture.kotTicketId(row)
            Button {
                parentId = row.id
                kotId = kot ?? ""
            } label: {
                Text([kot ?? row.title, row.tableName ?? row.tableNumber].compactMap { $0 }.joined(separator: " · "))
                    .font(.system(size: 13, weight: on ? .semibold : .regular))
                    .foregroundStyle(on ? Color.white : Color(hex: "#94A3B8"))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(8)
                    .background(on ? Color.white.opacity(0.08) : Color.clear)
                    .clipShape(RoundedRectangle(cornerRadius: 10))
            }
        }
        if reprintLoading {
            Text("Loading ticket…").font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
        }
    }

    @ViewBuilder
    private var settlementFields: some View {
        field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        field(mode == "PAYMENT" ? "Supplier" : "Customer", text: $counterparty)
        channelPicker
    }

    @ViewBuilder
    private var stockFields: some View {
        field("Item", text: $itemName)
        field("Quantity", text: $quantity, keyboard: .decimalPad)
        field("Location", text: $tableName)
        Text("A stock update never posts revenue.")
            .font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
    }

    @ViewBuilder
    private func moneyFields(showsChannel: Bool, showsItem: Bool) -> some View {
        if showsItem { field("Item", text: $itemName) }
        field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors["amount"])
        field(mode == "PURCHASE" || mode == "PAYMENT" || mode == "SPEND" ? "Supplier" : "Customer", text: $counterparty)
        if showsChannel { channelPicker }
        field("Note", text: $note)
    }

    @ViewBuilder
    private var channelPicker: some View {
        if channels.isEmpty {
            field("Channel", text: $channelName, error: fieldErrors[RestaurantCapture.fieldChannel])
        } else {
            chip("Channel", value: $channelName, options: channels.map { ($0, $0) })
            inlineError(RestaurantCapture.fieldChannel)
        }
    }

    @ViewBuilder
    private var cartEditor: some View {
        field("Item", text: $itemName)
        HStack {
            field("Qty", text: $quantity, keyboard: .decimalPad)
            field("Price", text: $unitPrice, keyboard: .decimalPad)
        }
        Button("Add line") { addCartLine() }
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(accent)
        ForEach(Array(cart.enumerated()), id: \.offset) { _, line in
            Text([line.itemName, line.quantity, line.unitPrice].compactMap { $0 }.joined(separator: " · "))
                .font(.system(size: 13)).foregroundStyle(.white)
        }
        if let err = fieldErrors["lines"] {
            Text(err).font(.system(size: 12)).foregroundStyle(Color(hex: "#F87171"))
        }
    }

    private var stickySave: some View {
        Button {
            Task { await save() }
        } label: {
            Text(saveLabel)
                .font(.system(size: 16, weight: .bold))
                .foregroundStyle(Color(hex: "#1C1917"))
                .frame(maxWidth: .infinity)
                .frame(height: 52)
                .background(accent)
                .clipShape(RoundedRectangle(cornerRadius: 14))
        }
        .padding(16)
        .background(Color(hex: "#1C1917"))
    }

    private func emptyCard(_ empty: (title: String, body: String)) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(empty.title).font(.system(size: 16, weight: .semibold)).foregroundStyle(.white)
            Text(empty.body).font(.system(size: 13)).foregroundStyle(Color(hex: "#94A3B8"))
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white.opacity(0.04))
        .clipShape(RoundedRectangle(cornerRadius: 12))
    }

    private func chip(_ label: String, value: Binding<String>, options: [(String, String)]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(options, id: \.1) { option in
                        let on = value.wrappedValue == option.1
                        Button { value.wrappedValue = option.1 } label: {
                            Text(option.0)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(on ? Color.white : Color(hex: "#94A3B8"))
                                .padding(.horizontal, 12).padding(.vertical, 7)
                                .background(on ? accent.opacity(0.28) : Color.white.opacity(0.05))
                                .overlay(Capsule().stroke(on ? accent.opacity(0.6) : Color.white.opacity(0.08), lineWidth: 1))
                                .clipShape(Capsule())
                        }
                    }
                }
            }
        }
    }

    private func field(_ label: String, text: Binding<String>, keyboard: UIKeyboardType = .default, error: String? = nil) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 12)).foregroundStyle(Color(hex: "#94A3B8"))
            TextField("", text: text)
                .keyboardType(keyboard)
                .font(.system(size: 15))
                .foregroundStyle(.white)
                .padding(10)
                .background(Color.white.opacity(0.05))
                .clipShape(RoundedRectangle(cornerRadius: 10))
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
        let sku = menuMasters.first { $0.name == name }
        cart.append(OperatingLineInput(
            itemName: name,
            quantity: RestaurantCapture.blankToNil(quantity) ?? "1",
            unit: RestaurantCapture.blankToNil(unit) ?? sku?.unit,
            unitPrice: RestaurantCapture.blankToNil(unitPrice) ?? sku?.sellPrice,
            masterId: sku?.id
        ))
        itemName = ""
        quantity = ""
        unitPrice = ""
    }

    private func addHeldLine() {
        let name = itemName.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else { return }
        heldLines.append(OperatingKotHeldLineInput(
            itemName: name,
            quantity: RestaurantCapture.blankToNil(quantity),
            unit: RestaurantCapture.blankToNil(unit),
            note: RestaurantCapture.blankToNil(note),
            held: true
        ))
        itemName = ""
        quantity = ""
    }

    private func seedFromActivity() {
        guard let seed = seedActivity else { return }
        title = seed.title
        amount = seed.amount ?? ""
        note = seed.note ?? ""
        counterparty = seed.counterpartyName ?? ""
        channelName = seed.channelName ?? ""
        tableName = seed.tableName ?? seed.tableNumber ?? ""
        covers = seed.covers ?? ""
        kotId = seed.kotId ?? seed.clientKey ?? ""
        platformOrderId = seed.platformOrderId ?? ""
        packaging = seed.packaging ?? ""
        serviceCharge = seed.serviceCharge ?? ""
        // Editing keeps the row's own parent — never the row itself (self-parent 400s server-side,
        // same fix as ManufacturingCaptureForm seedFromActivity).
        parentId = seed.parentEventId ?? ""
    }

    @MainActor
    private func save() async {
        fieldErrors = [:]
        onFieldErrors([:])
        serverMessage = nil
        if mode == "KOT_REPRINT" {
            await reprint()
            return
        }
        let errors: [String: String]
        switch mode {
        case "SALE":
            errors = RestaurantCapture.validatePos(RestaurantCapture.PosInput(
                lane: posLane,
                entryMode: entryMode,
                amount: amount,
                lines: cart,
                channelName: channelName,
                paymentState: paymentState,
                counterpartyName: counterparty,
                tableName: tableName,
                covers: covers,
                serviceCharge: serviceCharge,
                platformOrderId: platformOrderId,
                packaging: packaging,
                idempotencyKey: idempotencyKey
            ))
        case "KOT_SEND":
            errors = RestaurantCapture.validateKotSend(RestaurantCapture.KotSendInput(
                tableName: tableName,
                covers: covers,
                channelName: channelName,
                heldLines: heldLines,
                kotId: kotId,
                idempotencyKey: idempotencyKey
            ))
        case "KOT_FIRE":
            errors = RestaurantCapture.validateKotFire(RestaurantCapture.KotFireInput(
                parentEventId: parentId,
                kotId: kotId,
                heldLines: heldLines,
                channelName: channelName,
                idempotencyKey: idempotencyKey
            ))
        default:
            errors = [:]
        }
        if !errors.isEmpty {
            fieldErrors = errors
            onFieldErrors(errors)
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
            if let hint = RestaurantCapture.fieldForServerMessage(error.localizedDescription), mapped[hint] == nil {
                mapped[hint] = error.localizedDescription
            }
            fieldErrors = mapped
            onFieldErrors(mapped)
            if mapped.isEmpty { serverMessage = error.localizedDescription }
            onSaveFailed(error.localizedDescription)
        }
    }

    @MainActor
    private func reprint() async {
        guard !parentId.isEmpty else {
            let errors = [RestaurantCapture.fieldKotId: "Choose the kitchen ticket to reprint."]
            fieldErrors = errors
            onFieldErrors(errors)
            onValidationFailed()
            return
        }
        reprintLoading = true
        onLoadingStarted()
        do {
            let doc = try await APIClient.shared.getOperatingDocument(momentId: momentId, eventId: parentId, kind: RestaurantCapture.reprintKind)
            reprintNumber = doc.documentNumber
            reprintFlag = doc.reprint == true
            var lines: [String] = ["KOT \(doc.documentNumber)"]
            if doc.reprint == true { lines.append("Reprint of the same ticket id") }
            if let table = doc.kot?.tableName, !table.isEmpty { lines.append("Table \(table)") }
            if let covers = doc.kot?.covers, !covers.isEmpty { lines.append("Covers \(covers)") }
            if let platform = doc.kot?.platformOrderId, !platform.isEmpty { lines.append("Platform \(platform)") }
            if let pack = doc.kot?.packaging, !pack.isEmpty { lines.append("Packaging \(pack)") }
            if let action = doc.kot?.kotAction, !action.isEmpty { lines.append("Action \(action)") }
            for line in doc.kot?.heldLines ?? [] {
                lines.append([line.itemName, line.quantity, line.unit].compactMap { $0 }.joined(separator: " · "))
            }
            reprintLines = lines
            if !RestaurantCapture.isValidKotReprint(doc, expectedKotId: RestaurantCapture.blankToNil(kotId)) {
                serverMessage = "This document is not a KOT reprint of the same ticket."
            }
        } catch {
            reprintLines = []
            reprintNumber = nil
            reprintFlag = false
            serverMessage = error.localizedDescription
            onSaveFailed(error.localizedDescription)
        }
        reprintLoading = false
        onLoadingFinished()
    }

    private func postEvent() async throws {
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime]
        var eventType = mode
        var postAmount: String? = RestaurantCapture.blankToNil(amount)
        var parent = RestaurantCapture.blankToNil(parentId)
        var postedLines: [OperatingLineInput]? = nil
        var paymentStatus: String? = nil
        var postChannel = RestaurantCapture.blankToNil(channelName)
        var postCounterparty = RestaurantCapture.blankToNil(counterparty)
        var postNote = RestaurantCapture.blankToNil(note)
        var contract = OperatingContractInput()
        var resolvedTitle = title
        let revise = revisesEventId

        switch mode {
        case "SALE":
            let draft = RestaurantCapture.posSaleDraft(RestaurantCapture.PosInput(
                lane: posLane,
                entryMode: entryMode,
                amount: amount,
                lines: cart,
                channelName: channelName,
                paymentState: paymentState,
                counterpartyName: counterparty,
                tableName: tableName,
                covers: covers,
                serviceCharge: serviceCharge,
                platformOrderId: platformOrderId,
                packaging: packaging,
                idempotencyKey: idempotencyKey
            ))
            eventType = draft.eventType
            resolvedTitle = draft.title
            postAmount = draft.amount
            postNote = draft.note
            postChannel = draft.channelName
            postCounterparty = draft.counterpartyName
            postedLines = draft.lines
            contract = draft.contract ?? contract
            // Top-level `paymentStatus` is z.enum(['NONE','PENDING','READY','PAID','COLLECTED']) —
            // the POS tender codes ride in contract.paymentState (mirror APK mapping).
            paymentStatus = contract.paymentState == "RECEIVED" ? "COLLECTED" : "PENDING"
        case "KOT_SEND":
            let draft = RestaurantCapture.kotSendDraft(RestaurantCapture.KotSendInput(
                tableName: tableName,
                covers: covers,
                channelName: channelName,
                heldLines: heldLines,
                kotId: kotId,
                idempotencyKey: idempotencyKey
            ))
            eventType = draft.eventType
            resolvedTitle = draft.title
            postAmount = nil
            postChannel = draft.channelName
            paymentStatus = "NONE"
            contract = draft.contract ?? contract
        case "KOT_FIRE":
            let draft = RestaurantCapture.kotFireDraft(RestaurantCapture.KotFireInput(
                parentEventId: parentId,
                kotId: kotId,
                heldLines: heldLines,
                channelName: channelName,
                idempotencyKey: idempotencyKey
            ))
            eventType = draft.eventType
            resolvedTitle = draft.title
            postAmount = nil
            postChannel = draft.channelName
            paymentStatus = "NONE"
            parent = draft.parentEventId
            contract = draft.contract ?? contract
        case "ORDER", "PURCHASE_ORDER":
            eventType = "ORDER"
            contract.orderSide = isPurchaseOrderMode ? "PURCHASE" : "SALES"
            contract.orderStatus = RestaurantCapture.normalizeOrderStatus(orderStatusLabel)
            if isPurchaseOrderMode {
                contract.taxMode = "NONE"
                contract.gstRate = nil
                contract.taxAmount = nil
            }
        case "STOCK":
            eventType = "STOCK"
            postAmount = nil
            contract.locationName = RestaurantCapture.blankToNil(tableName)
        case "STATUS":
            eventType = "UPDATE"
            contract.updateType = "STATUS"
        case "ISSUE":
            eventType = "ISSUE"
            contract.updateType = "ISSUE"
        default:
            break
        }

        if resolvedTitle.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            resolvedTitle = RestaurantQuickAddCopy.title(mode)
        }

        _ = try await APIClient.shared.recordOperatingEvent(
            momentId: momentId,
            eventType: eventType,
            title: resolvedTitle,
            amount: postAmount.map(BusinessSetupAmountFormatting.plainAmount),
            note: postNote,
            channelName: postChannel,
            counterpartyName: postCounterparty,
            paymentStatus: paymentStatus,
            occurredAt: iso.string(from: occurredAt),
            parentEventId: parent,
            quantity: RestaurantCapture.blankToNil(BusinessSetupAmountFormatting.plainAmount(quantity)),
            unit: RestaurantCapture.blankToNil(unit),
            itemName: RestaurantCapture.blankToNil(itemName),
            unitPrice: RestaurantCapture.blankToNil(BusinessSetupAmountFormatting.plainAmount(unitPrice)),
            revisesEventId: revise,
            contract: contract,
            lines: postedLines,
            idempotencyKey: idempotencyKey
        )
    }
}
