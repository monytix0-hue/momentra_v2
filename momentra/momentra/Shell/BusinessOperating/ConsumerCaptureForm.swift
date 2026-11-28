import SwiftUI

/// BrightCare (`CONSUMER_SERVICE`) capture form — Finalize Charge, Booking,
/// Status, Collection (including booking deposits), Hold / Confirm / Release,
/// Staff/Room Transfer, Invoice Reprint, and remaining Quick Adds.
/// Failed writes call `onSaveFailed` only — they never invoke `onSaved`.
/// Draft-scoped `idempotencyKey` rotates only after a successful post or discard.
struct ConsumerCaptureForm: View {
    let momentId: String
    let projection: OperatingProjectionPayload?
    let initialCode: String
    var accent: Color = ConsumerPalette.accent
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
        case "CHARGE", "FINALIZE", "SALE": return "SERVICE"
        case "BOOKING": return "APPOINTMENT"
        case "EXPENSE": return "SPEND"
        case "TARGET": return "BUDGET"
        case "REFUND", "CREDIT_NOTE": return "RETURN"
        default: return initialCode.uppercased()
        }
    }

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
    @State private var entryMode = "From booking"
    @State private var amountMode = "Quick amount"
    @State private var paymentState = "Collect now"
    @State private var staffName = ""
    @State private var staffMasterId = ""
    @State private var roomName = ""
    @State private var roomMasterId = ""
    @State private var locationName = ""
    @State private var holdAction = "HOLD"
    @State private var statusAction = "Start"
    @State private var cart: [OperatingLineInput] = []
    @State private var occurredAt = Date()
    @State private var fieldErrors: [String: String] = [:]
    @State private var serverMessage: String?
    @State private var reprintNumber: String?
    @State private var reprintFlag = false
    @State private var reprintLoading = false
    @State private var reprintError: String?
    @State private var idempotencyKey = UUID().uuidString
    @State private var dirty = false
    @State private var saving = false
    @State private var advanceApplied = false
    @State private var slotMinutes = ConsumerCapture.defaultDurationMinutes
    @State private var receivedAmount = ""
    @State private var receiptLabel = "Received"
    @State private var purchasePayment = "Paid"
    @State private var quantityReceived = ""
    @State private var expenseCategory = ""
    @State private var stockActionLabel = "Set"
    @State private var stockReasonLabel = "Stocktake"
    /// Consumer P1 extras (tip / discount / split / credit / packages / retail / cancel / refund).
    @State private var p1 = ConsumerP1FormState()
    @State private var reprintInvoice: ConsumerServiceInvoicePayload?
    @State private var reprintCurrency: String?

    private var activity: [OperatingActivityPayload] { projection?.activity ?? [] }
    /// Finalize Charge parents: never held, cancelled, no-show or voided bookings.
    private var bookings: [OperatingActivityPayload] { activity.filter { ConsumerCapture.isChargeableBooking($0) } }
    private var heldSlots: [OperatingActivityPayload] { activity.filter { ConsumerCapture.isHeldSlot($0) } }
    /// Status / transfer targets: open (booked / in progress) bookings only.
    private var openBookings: [OperatingActivityPayload] { activity.filter { ConsumerCapture.isStatusTarget($0) } }
    private var slotEnd: Date? { ConsumerCapture.slotEnd(occurredAt, minutes: slotMinutes) }
    /// The capture's own parent — never the row being edited.
    private var linkedParentId: String? {
        let id = ConsumerCapture.blankToNil(parentId)
        return id == ConsumerCapture.blankToNil(revisesEventId) ? nil : id
    }
    private var editVersion: Int? {
        guard let target = ConsumerCapture.blankToNil(revisesEventId), let seed = seedActivity, seed.id == target else { return nil }
        return seed.version
    }
    private var depositSources: [OperatingActivityPayload] { activity.filter { ConsumerCapture.canTakeDeposit($0) } }
    private var reprintSources: [OperatingActivityPayload] { activity.filter { ConsumerCapture.isPostedService($0) } }
    private var staffMasters: [OperatingMasterPayload] {
        (projection?.masters ?? []).filter { $0.kind.uppercased() == "STAFF" }
    }
    private var svcBlock: ConsumerP1ProjectionPayload? { projection?.consumerService }
    private var serviceMasters: [OperatingMasterPayload] { ConsumerP1.serviceMasters(projection?.masters) }
    private var stockMasters: [OperatingMasterPayload] { ConsumerP1.stockMasters(projection?.masters) }
    private var selectedService: OperatingMasterPayload? {
        ConsumerP1.serviceMaster(projection?.masters, masterId: p1.serviceMasterId, name: nil)
    }
    private var refundTargets: [OperatingActivityPayload] { ConsumerP1.refundTargets(activity) }
    private var bookingDeposit: Decimal { ConsumerP1.depositOn(activity, bookingId: parentId) }
    private var clientCredit: Decimal? { ConsumerP1.creditBalance(svcBlock, client: counterparty) }
    private var chargeGross: Decimal? { ConsumerP1.grossOf(amount: amount, lines: chargeLines) }
    private var chargeCashDue: Decimal? {
        let extras = p1.chargeExtras()
        return ConsumerP1.cashDue(
            payable: ConsumerP1.payablePreview(gross: chargeGross, extras: extras),
            deposit: advanceApplied ? bookingDeposit : nil,
            extras: extras
        )
    }
    private var chargePreview: String? {
        let extras = p1.chargeExtras()
        guard let payable = ConsumerP1.payablePreview(gross: chargeGross, extras: extras) else { return nil }
        let due = chargeCashDue ?? payable
        return "Payable \(ConsumerP1.amountText(projection?.currency, ConsumerP1.plain(payable))) + GST on the taxable part · due now \(ConsumerP1.amountText(projection?.currency, ConsumerP1.plain(due)))"
    }

    private var roomMasters: [OperatingMasterPayload] {
        (projection?.masters ?? []).filter { ["LOCATION", "ROOM", "STATION"].contains($0.kind.uppercased()) }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(ConsumerQuickAddCopy.tagline)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(accent)
                Text(ConsumerQuickAddCopy.why(mode))
                    .font(.system(size: 12))
                    .foregroundStyle(ConsumerPalette.body)

                formFields

                if let serverMessage, fieldErrors.isEmpty {
                    Text(serverMessage)
                        .font(.system(size: 12))
                        .foregroundStyle(ConsumerPalette.negative)
                }

                Button(action: { Task { await save() } }) {
                    Text(mode == "REPRINT" ? "Reprint · same number" : "Save")
                        .font(.system(size: 16, weight: .semibold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .foregroundStyle(Color.white)
                        .background(accent)
                        .clipShape(RoundedRectangle(cornerRadius: 14))
                }
                .disabled(saving)
            }
            .padding(16)
        }
        .background(ConsumerPalette.canvas.ignoresSafeArea())
        .onAppear { seedIfNeeded() }
        .onChange(of: dirty) { _, value in onDirtyChange(value) }
        .onChange(of: fieldErrors) { _, value in onFieldErrors(value) }
        // Package redemption and customer credit belong to the selected client — never carry
        // them onto a different client's charge (stale grant burns the wrong client's package).
        .onChange(of: counterparty) { _, _ in
            p1.redeemGrantEventId = nil
            p1.redeemNextSession = nil
            p1.customerCreditApplied = ""
        }
    }

    @ViewBuilder
    private var formFields: some View {
        switch mode {
        case "SERVICE":
            chipRow(["From booking", "Walk-in charge"], selected: walkChip) { picked in
                entryMode = amountMode == "Itemized" ? "\(picked) · Itemized" : picked
                markDirty()
            }
            chipRow(["Quick amount", "Itemized"], selected: amountMode) { picked in
                amountMode = picked
                entryMode = picked == "Itemized" ? "\(walkChip) · Itemized" : walkChip
                markDirty()
            }
            if walkChip == "From booking" && !bookings.isEmpty {
                picker("Booking", values: bookings.map { $0.title.isEmpty ? $0.id : $0.title }, selectionTitle: selectedTitle(in: bookings, id: parentId) ?? "Select booking") { title in
                    if let row = bookings.first(where: { $0.title == title || $0.id == title }) {
                        parentId = row.id
                        // Only apply an advance when a deposit actually sits on the booking.
                        advanceApplied = ConsumerCapture.hasDeposit(activity, bookingId: row.id)
                        if counterparty.isEmpty { counterparty = row.counterpartyName ?? "" }
                        markDirty()
                    }
                }
            }
            servicePicker
            if ConsumerCapture.isItemized(entryMode) {
                field("Service line", text: $itemName, error: fieldErrors[ConsumerCapture.fieldLines])
            } else {
                field("Charge amount", text: $amount, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldAmount])
            }
            field("Client", text: $counterparty, error: fieldErrors[ConsumerCapture.fieldCounterparty])
            chipRow(["Collect now", "Part collect", "Pay later"], selected: paymentState) { paymentState = $0; markDirty() }
            inlineError(ConsumerCapture.fieldPaymentState)
            if ConsumerCapture.paymentState(paymentState) == "PART_PAID" {
                field("Received now", text: $receivedAmount, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldReceived])
            }
            field("Channel / studio", text: $channelName, error: fieldErrors[ConsumerCapture.fieldChannel])
            ConsumerChargeP1Section(
                state: $p1,
                packages: ConsumerP1.redeemablePackages(svcBlock, client: counterparty),
                creditBalance: clientCredit,
                currency: projection?.currency,
                stock: ConsumerCapture.isItemized(entryMode) ? stockMasters : [],
                canSellPackage: ConsumerP1.isPackageService(selectedService),
                previewText: chargePreview,
                errors: fieldErrors,
                onChange: markDirty
            )
        case "APPOINTMENT":
            Text(ConsumerCapture.bookingEstimateLabel)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(ConsumerPalette.accentSoft)
            servicePicker
            field("Service", text: $title)
            field("Client", text: $counterparty, error: fieldErrors[ConsumerCapture.fieldCounterparty])
            field("Estimate", text: $amount, keyboard: .decimalPad)
            slotFields("Slot")
            slotHint
            field("Staff", text: $staffName, error: fieldErrors[ConsumerCapture.fieldStaffName])
            staffPicker
            field("Room", text: $roomName, error: fieldErrors[ConsumerCapture.fieldRoomName])
            roomPicker
            field("Location", text: $locationName)
        case "STATUS":
            Text(ConsumerCapture.statusNoCharge)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(ConsumerPalette.accentSoft)
            // One action PATCHed onto the booking as `appointmentAction` — never a new UPDATE row.
            chipRow(["Start", "Complete", "Reschedule", "No-show", "Cancel"], selected: statusAction) { statusAction = $0; markDirty() }
            inlineError(ConsumerCapture.fieldAppointmentAction)
            bookingPicker(openBookings)
            if ConsumerCapture.statusAction(statusAction) == "RESCHEDULE" {
                slotFields("New slot")
            }
            if ConsumerP1.isCancelAction(statusAction) {
                ConsumerCancelP1Section(state: $p1, deposit: bookingDeposit, currency: projection?.currency, errors: fieldErrors, onChange: markDirty)
            }
        case "COLLECTION":
            field("Collect now", text: $amount, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldAmount])
            field("Client", text: $counterparty, error: fieldErrors[ConsumerCapture.fieldCounterparty])
            picker("Source", values: depositSources.map { $0.title.isEmpty ? ($0.counterpartyName ?? $0.id) : $0.title }, selectionTitle: selectedTitle(in: depositSources, id: parentId) ?? "Posted invoice or booking deposit") { title in
                if let row = depositSources.first(where: { $0.title == title || $0.counterpartyName == title || $0.id == title }) {
                    parentId = row.id
                    if counterparty.isEmpty { counterparty = row.counterpartyName ?? "" }
                    markDirty()
                }
            }
            inlineError(ConsumerCapture.fieldHoldStatus)
            inlineError(ConsumerCapture.fieldParent)
        case "HOLD":
            chipRow(["Hold", "Confirm", "Release"], selected: holdChip) { picked in
                holdAction = picked == "Confirm" ? "CONFIRM" : (picked == "Release" ? "RELEASE" : "HOLD")
                markDirty()
            }
            if holdAction != "HOLD" {
                picker("Held slot", values: heldSlots.map { $0.title.isEmpty ? $0.id : $0.title }, selectionTitle: selectedTitle(in: heldSlots, id: parentId) ?? "Select slot") { title in
                    if let row = heldSlots.first(where: { $0.title == title || $0.id == title }) {
                        parentId = row.id
                        if counterparty.isEmpty { counterparty = row.counterpartyName ?? "" }
                        prefillSlot(row)
                        markDirty()
                    }
                }
            }
            if holdAction == "HOLD" || (holdAction == "CONFIRM" && !parentId.isEmpty) {
                slotFields(holdAction == "HOLD" ? "Held slot time" : "Confirmed time")
            }
            field("Client", text: $counterparty, error: fieldErrors[ConsumerCapture.fieldCounterparty])
            field("Staff", text: $staffName)
            field("Room", text: $roomName)
            field("Location", text: $locationName)
            inlineError(ConsumerCapture.fieldParent)
        case "TRANSFER":
            bookingPicker(openBookings)
            field("Staff", text: $staffName, error: fieldErrors[ConsumerCapture.fieldStaffName])
            staffPicker
            field("Room", text: $roomName, error: fieldErrors[ConsumerCapture.fieldRoomName])
            roomPicker
            inlineError(ConsumerCapture.fieldStaffMaster)
            inlineError(ConsumerCapture.fieldHoldStatus)
            inlineError(ConsumerCapture.fieldParent)
        case "REPRINT":
            Text("Reprint loads the posted invoice. The document number does not change.")
                .font(.system(size: 12))
                .foregroundStyle(ConsumerPalette.body)
            if reprintSources.isEmpty {
                Text("No posted charge is available to reprint.")
                    .font(.system(size: 12))
                    .foregroundStyle(ConsumerPalette.body)
            }
            ForEach(Array(reprintSources.prefix(12))) { row in
                let on = parentId == row.id
                Button {
                    parentId = row.id
                    title = row.title
                    markDirty()
                    Task { await loadReprint() }
                } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(row.title.isEmpty ? "Charge" : row.title)
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundStyle(Color.white)
                        Text([
                            row.counterpartyName,
                            row.amount.map { OperatingV12Money.grouped($0, currency: projection?.currency) },
                            OperatingV12Date.short(row.occurredAt) ?? String(row.occurredAt.prefix(10))
                        ].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · "))
                            .font(.system(size: 12))
                            .foregroundStyle(ConsumerPalette.body)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(10)
                    .background(on ? accent.opacity(0.22) : Color.white.opacity(0.04))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(on ? accent : Color.white.opacity(0.08), lineWidth: 1))
                }
            }
            if reprintLoading { Text("Loading invoice…").font(.system(size: 12)).foregroundStyle(ConsumerPalette.body) }
            if let reprintError { Text(reprintError).font(.system(size: 12)).foregroundStyle(ConsumerPalette.negative) }
            if let reprintNumber {
                Text("Invoice \(reprintNumber)")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundStyle(Color.white)
                Text(reprintFlag ? "Reprint = true · same invoice number" : "Original issue")
                    .font(.system(size: 12))
                    .foregroundStyle(ConsumerPalette.body)
                let extras = ConsumerP1.invoiceRows(reprintInvoice, currency: reprintCurrency)
                if !extras.isEmpty {
                    ConsumerP1CardsView(cards: [ConsumerP1.Card(title: "Invoice details", rows: extras)])
                }
            }
        case "PURCHASE":
            field("Title", text: $title)
            field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldAmount])
            field("Supplier", text: $counterparty, error: fieldErrors[ConsumerCapture.fieldCounterparty])
            chipRow(["Received", "Part received", "Awaiting"], selected: receiptLabel) { receiptLabel = $0; markDirty() }
            inlineError(ConsumerCapture.fieldReceiptState)
            if ConsumerCapture.receiptState(receiptLabel) == "PART_RECEIVED" {
                field("Quantity ordered", text: $quantity, keyboard: .decimalPad)
                field("Quantity received", text: $quantityReceived, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldQuantityReceived])
            }
            chipRow(["Paid", "Part paid", "Pay later"], selected: purchasePayment) { purchasePayment = $0; markDirty() }
            inlineError(ConsumerCapture.fieldPaymentState)
            if ConsumerCapture.purchasePaymentState(purchasePayment) == "PART_PAID" {
                field("Paid now", text: $receivedAmount, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldReceived])
            }
        case "SPEND":
            field("Title", text: $title)
            field("Amount", text: $amount, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldAmount])
            field("Category", text: $expenseCategory, error: fieldErrors[ConsumerCapture.fieldExpenseCategory])
            chipRow(["Paid", "Part paid", "Pay later"], selected: purchasePayment) { purchasePayment = $0; markDirty() }
            inlineError(ConsumerCapture.fieldPaymentState)
            if ConsumerCapture.purchasePaymentState(purchasePayment) == "PART_PAID" {
                field("Paid now", text: $receivedAmount, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldReceived])
            }
            field("Payee", text: $counterparty, error: fieldErrors[ConsumerCapture.fieldCounterparty])
        case "RETURN":
            ConsumerRefundP1Section(
                state: $p1,
                parentId: $parentId,
                amount: $amount,
                client: $counterparty,
                targets: refundTargets,
                errors: fieldErrors,
                onChange: markDirty
            )
        case "STOCK":
            field("Item", text: $itemName, error: fieldErrors[ConsumerCapture.fieldTitle])
            chipRow(["Set", "Add", "Reduce"], selected: stockActionLabel) { stockActionLabel = $0; markDirty() }
            inlineError(ConsumerCapture.fieldStockAction)
            field(stockActionLabel == "Set" ? "Counted quantity" : "Quantity", text: $quantity, keyboard: .decimalPad, error: fieldErrors[ConsumerCapture.fieldQuantity])
            field("Unit", text: $unit)
            chipRow(ConsumerCapture.stockReasonLabels, selected: stockReasonLabel) { stockReasonLabel = $0; markDirty() }
            inlineError(ConsumerCapture.fieldStockReason)
        default:
            field("Title", text: $title)
            if ["PAYMENT", "BUDGET"].contains(mode) {
                field("Amount", text: $amount, keyboard: .decimalPad)
            }
            if mode == "PAYMENT" {
                field("Supplier / payee", text: $counterparty)
            }
            field("Note", text: $note)
        }
        if mode != "REPRINT" {
            field("Note (optional)", text: $note)
        }
    }

    /// SERVICE master picker: fills the service name, SAC, booking length and package defaults.
    @ViewBuilder
    private var servicePicker: some View {
        if !serviceMasters.isEmpty {
            picker("Service menu", values: serviceMasters.map(\.name), selectionTitle: selectedService?.name ?? "Pick a service (optional)") { name in
                guard let master = serviceMasters.first(where: { $0.name == name }) else { return }
                p1.serviceMasterId = master.id
                if mode == "APPOINTMENT" {
                    title = master.name
                    if let minutes = ConsumerP1.durationForService(projection?.masters, masterId: master.id, name: nil) { slotMinutes = minutes }
                } else {
                    itemName = master.name
                    if amount.isEmpty, let price = master.sellPrice { amount = price }
                    if let sessions = ConsumerP1.packageDefaults(master).sessions { p1.packageSessions = String(sessions) }
                }
                markDirty()
            }
        }
    }

    /// IST slot check against `projection.consumerService.slotGrid` (server re-checks overlaps).
    @ViewBuilder
    private var slotHint: some View {
        let grid = svcBlock?.slotGrid
        if let check = ConsumerP1.slotAvailability(grid, staffName: staffName, roomName: roomName, start: occurredAt, minutes: slotMinutes),
           let message = check.message {
            Text(message)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(check.free ? ConsumerPalette.accentSoft : ConsumerPalette.negative)
        }
        let free = ConsumerP1.freeSlotLabels(grid, staffName: staffName)
        if !free.isEmpty {
            Text("Free today (IST): " + free.joined(separator: " · "))
                .font(.system(size: 11))
                .foregroundStyle(ConsumerPalette.body)
        }
    }

    private var walkChip: String {
        ConsumerCapture.isWalkIn(entryMode) ? "Walk-in charge" : "From booking"
    }

    private var holdChip: String {
        switch ConsumerCapture.holdAction(holdAction) {
        case "CONFIRM": return "Confirm"
        case "RELEASE": return "Release"
        default: return "Hold"
        }
    }

    /// Date + start time, length and end for a booking, hold or reschedule. Posts `occurredAt` as a
    /// full ISO instant and `contract.endsAt` = start + length.
    @ViewBuilder
    private func slotFields(_ label: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.system(size: 11)).foregroundStyle(ConsumerPalette.body)
            DatePicker(label, selection: $occurredAt, displayedComponents: [.date, .hourAndMinute])
                .labelsHidden()
                .environment(\.colorScheme, .dark)
                .onChange(of: occurredAt) { _, _ in markDirty() }
            inlineError(ConsumerCapture.fieldOccurredAt)
            Text("Length").font(.system(size: 11)).foregroundStyle(ConsumerPalette.body)
            chipRow(ConsumerCapture.durationChoices.map { ConsumerCapture.durationLabel($0) }, selected: ConsumerCapture.durationLabel(slotMinutes)) { picked in
                if let minutes = ConsumerCapture.durationFromLabel(picked) {
                    slotMinutes = minutes
                    markDirty()
                }
            }
            Text("Ends \(slotEnd.map { $0.formatted(date: .omitted, time: .shortened) } ?? "—")")
                .font(.system(size: 12))
                .foregroundStyle(ConsumerPalette.body)
            inlineError(ConsumerCapture.fieldEndsAt)
        }
    }

    /// Start the slot pickers at a booking's / held slot's time (Confirm / Reschedule / edit).
    private func prefillSlot(_ row: OperatingActivityPayload?) {
        if let start = ConsumerCapture.parseISO(row?.occurredAt) { occurredAt = start }
    }

    @ViewBuilder
    private var staffPicker: some View {
        if !staffMasters.isEmpty {
            picker("Staff master", values: staffMasters.map(\.name), selectionTitle: staffMasters.first(where: { $0.id == staffMasterId })?.name ?? "Optional") { name in
                if let row = staffMasters.first(where: { $0.name == name }) {
                    staffMasterId = row.id
                    staffName = row.name
                    markDirty()
                }
            }
        }
    }

    @ViewBuilder
    private var roomPicker: some View {
        if !roomMasters.isEmpty {
            picker("Room master", values: roomMasters.map(\.name), selectionTitle: roomMasters.first(where: { $0.id == roomMasterId })?.name ?? "Optional") { name in
                if let row = roomMasters.first(where: { $0.name == name }) {
                    roomMasterId = row.id
                    roomName = row.name
                    markDirty()
                }
            }
        }
    }

    @ViewBuilder
    private func bookingPicker(_ rows: [OperatingActivityPayload]) -> some View {
        picker("Booking", values: rows.map { $0.title.isEmpty ? ($0.counterpartyName ?? $0.id) : $0.title }, selectionTitle: selectedTitle(in: rows, id: parentId) ?? "Select booking") { title in
            if let row = rows.first(where: { $0.title == title || $0.counterpartyName == title || $0.id == title }) {
                parentId = row.id
                prefillSlot(row)
                markDirty()
            }
        }
        inlineError(ConsumerCapture.fieldParent)
    }

    private func selectedTitle(in rows: [OperatingActivityPayload], id: String) -> String? {
        guard let row = rows.first(where: { $0.id == id }) else { return nil }
        return row.title.isEmpty ? (row.counterpartyName ?? row.id) : row.title
    }

    private func field(_ label: String, text: Binding<String>, keyboard: UIKeyboardType = .default, error: String? = nil) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 11)).foregroundStyle(ConsumerPalette.body)
            TextField(label, text: text)
                .textFieldStyle(.plain)
                .keyboardType(keyboard)
                .padding(12)
                .foregroundStyle(Color.white)
                .background(ConsumerPalette.surface)
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(error == nil ? Color.white.opacity(0.08) : ConsumerPalette.negative, lineWidth: 1))
                .clipShape(RoundedRectangle(cornerRadius: 10))
                .onChange(of: text.wrappedValue) { _, _ in markDirty() }
            if let error {
                Text(error).font(.system(size: 11)).foregroundStyle(ConsumerPalette.negative)
            }
        }
    }

    private func inlineError(_ key: String) -> some View {
        Group {
            if let message = fieldErrors[key] {
                Text(message).font(.system(size: 11)).foregroundStyle(ConsumerPalette.negative)
            }
        }
    }

    private func chipRow(_ options: [String], selected: String, onSelect: @escaping (String) -> Void) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(options, id: \.self) { option in
                    let on = option == selected
                    Button { onSelect(option) } label: {
                        Text(option)
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(on ? Color.white : ConsumerPalette.body)
                            .padding(.horizontal, 12).padding(.vertical, 7)
                            .background(on ? accent.opacity(0.35) : Color.white.opacity(0.04))
                            .overlay(Capsule().stroke(on ? accent : Color.white.opacity(0.08), lineWidth: 1))
                            .clipShape(Capsule())
                    }
                }
            }
        }
    }

    private func picker(_ label: String, values: [String], selectionTitle: String, onSelect: @escaping (String) -> Void) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.system(size: 11)).foregroundStyle(ConsumerPalette.body)
            Menu {
                ForEach(values, id: \.self) { value in
                    Button(value) { onSelect(value) }
                }
            } label: {
                Text(selectionTitle)
                    .font(.system(size: 14))
                    .foregroundStyle(Color.white)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(12)
                    .background(ConsumerPalette.surface)
                    .clipShape(RoundedRectangle(cornerRadius: 10))
            }
        }
    }

    private func markDirty() {
        if !dirty {
            dirty = true
            onDirtyChange(true)
        }
    }

    private func seedIfNeeded() {
        guard let seed = seedActivity else { return }
        title = seed.title
        amount = seed.amount ?? ""
        note = seed.note ?? ""
        counterparty = seed.counterpartyName ?? ""
        channelName = seed.channelName ?? seed.locationName ?? ""
        locationName = seed.locationName ?? ""
        parentId = seed.parentEventId ?? seed.id
        if let start = ConsumerCapture.parseISO(seed.occurredAt) { occurredAt = start }
        if mode == "SERVICE" {
            switch ConsumerCapture.paymentState(seed.paymentState) {
            case "RECEIVED": paymentState = "Collect now"
            case "PART_PAID": paymentState = "Part collect"
            case "PAY_LATER": paymentState = "Pay later"
            default: break
            }
        }
    }

    @MainActor
    private func save() async {
        // Blocks double-submit: two fast taps would enqueue two saves before the QA overlay mounts.
        guard !saving else { return }
        saving = true
        defer { saving = false }
        fieldErrors = [:]
        serverMessage = nil
        if mode == "REPRINT" {
            await loadReprint()
            // Reprint is read-only — it must not leave the sheet in "unsaved changes".
            dirty = false
            onDirtyChange(false)
            return
        }
        let errors = validate()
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
            var mapped = OperatingFieldErrorsRegistry.take(key: idempotencyKey)
            mapped.removeValue(forKey: OperatingFieldErrorsRegistry.reasonKey)
            if messageLooksLikeOverlap(error.localizedDescription) {
                mapped.merge(ConsumerCapture.overlapFieldErrors(error.localizedDescription)) { _, new in new }
            } else if let hint = ConsumerCapture.fieldForServerMessage(error.localizedDescription), mapped[hint] == nil {
                mapped[hint] = error.localizedDescription
            }
            fieldErrors = mapped
            onFieldErrors(mapped)
            if mapped.isEmpty { serverMessage = error.localizedDescription }
            onSaveFailed(error.localizedDescription)
        }
    }

    private func messageLooksLikeOverlap(_ message: String) -> Bool {
        message.localizedCaseInsensitiveContains("overlapping appointment") || message == ConsumerCapture.staffOverlap
    }

    private func validate() -> [String: String] {
        let parent = activity.first(where: { $0.id == parentId })
        switch mode {
        case "STATUS":
            return ConsumerCapture.validateStatus(statusInput(parent))
        case "PURCHASE":
            return ConsumerCapture.validatePurchase(purchaseInput)
        case "SPEND":
            return ConsumerCapture.validateExpense(expenseInput)
        case "STOCK":
            return ConsumerCapture.validateStock(stockInput)
        case "SERVICE":
            var errors = ConsumerCapture.validateCharge(chargeInput)
            let pay = ConsumerCapture.paymentState(paymentState)
            let cashNow: Decimal? = pay == "PART_PAID" ? ConsumerP1.decimal(receivedAmount) : (pay == "RECEIVED" ? chargeCashDue : nil)
            if errors[ConsumerP1.fieldSplit] == nil, let mismatch = ConsumerP1.splitMismatch(p1.chargeExtras(), cashNow: cashNow) {
                errors[ConsumerP1.fieldSplit] = mismatch
            }
            return errors
        case "RETURN":
            return ConsumerP1.validateRefund(refundInput(parent))
        case "APPOINTMENT":
            return ConsumerCapture.validateBooking(bookingInput)
        case "HOLD":
            return ConsumerCapture.validateHold(holdInput(parent))
        case "TRANSFER":
            return ConsumerCapture.validateTransfer(transferInput(parent))
        case "COLLECTION":
            if let parent, ConsumerCapture.isHeldSlot(parent) {
                return [ConsumerCapture.fieldHoldStatus: ConsumerCapture.heldNoDeposit]
            }
            return [:]
        default:
            return [:]
        }
    }

    // MARK: - Draft inputs (one source for validate + post)

    private var occurredAtISO: String { ConsumerCapture.isoString(occurredAt) }

    private var chargeLines: [OperatingLineInput] {
        var lines = cart
        if ConsumerCapture.isItemized(entryMode), lines.isEmpty, let name = ConsumerCapture.blankToNil(itemName) {
            lines = [OperatingLineInput(itemName: name, quantity: "1", unitPrice: ConsumerCapture.blankToNil(amount))]
        }
        if ConsumerCapture.isItemized(entryMode), let retail = p1.retailLine(stockMasters) { lines.append(retail) }
        return lines
    }

    private var chargeInput: ConsumerCapture.ChargeInput {
        ConsumerCapture.ChargeInput(
            entryMode: entryMode,
            amount: amount,
            lines: chargeLines,
            paymentState: paymentState,
            counterpartyName: counterparty,
            parentEventId: linkedParentId,
            advanceApplied: advanceApplied,
            idempotencyKey: idempotencyKey,
            channelName: channelName,
            receivedAmount: receivedAmount,
            occurredAt: occurredAtISO,
            title: ConsumerCapture.blankToNil(itemName) ?? ConsumerCapture.blankToNil(title),
            note: note,
            staffName: staffName,
            roomName: roomName,
            locationName: locationName,
            revisesEventId: revisesEventId,
            expectedVersion: editVersion,
            p1: p1.chargeExtras(),
            serviceMasterId: p1.serviceMasterId,
            sacCode: ConsumerP1.sacForService(projection?.masters, masterId: p1.serviceMasterId, name: nil),
            creditBalance: clientCredit
        )
    }

    private func refundInput(_ parent: OperatingActivityPayload?) -> ConsumerP1.RefundInput {
        ConsumerP1.RefundInput(
            parentEventId: ConsumerCapture.blankToNil(parentId),
            parent: parent,
            amount: amount,
            disposition: p1.refundDisposition,
            reason: ConsumerCapture.blankToNil(p1.refundReason) ?? ConsumerCapture.blankToNil(note),
            counterpartyName: counterparty,
            method: p1.refundMethod,
            idempotencyKey: idempotencyKey,
            occurredAt: occurredAtISO
        )
    }

    private var bookingInput: ConsumerCapture.BookingInput {
        ConsumerCapture.BookingInput(
            counterpartyName: counterparty,
            staffName: staffName,
            staffMasterId: staffMasterId,
            roomName: roomName,
            roomMasterId: roomMasterId,
            locationName: locationName.isEmpty ? channelName : locationName,
            estimatedAmount: amount,
            idempotencyKey: idempotencyKey,
            startsAt: occurredAt,
            endsAt: slotEnd,
            title: title,
            note: note,
            revisesEventId: revisesEventId,
            expectedVersion: editVersion
        )
    }

    private func holdInput(_ parent: OperatingActivityPayload?) -> ConsumerCapture.HoldInput {
        ConsumerCapture.HoldInput(
            action: holdAction,
            counterpartyName: counterparty,
            parentEventId: parentId,
            revisesEventId: parentId,
            staffName: staffName,
            staffMasterId: staffMasterId,
            roomName: roomName,
            roomMasterId: roomMasterId,
            locationName: locationName,
            idempotencyKey: idempotencyKey,
            startsAt: holdAction == "RELEASE" ? nil : occurredAt,
            endsAt: holdAction == "RELEASE" ? nil : slotEnd,
            parent: parent,
            title: ConsumerCapture.blankToNil(title)
        )
    }

    private func statusInput(_ parent: OperatingActivityPayload?) -> ConsumerCapture.StatusInput {
        ConsumerCapture.StatusInput(
            action: statusAction,
            bookingId: ConsumerCapture.blankToNil(parentId),
            booking: parent,
            startsAt: occurredAt,
            endsAt: slotEnd,
            note: note,
            idempotencyKey: idempotencyKey,
            cancel: p1.cancelExtras(),
            hasDeposit: bookingDeposit > 0
        )
    }

    private func transferInput(_ parent: OperatingActivityPayload?) -> ConsumerCapture.TransferInput {
        ConsumerCapture.TransferInput(
            parentEventId: parentId,
            parent: parent,
            staffName: staffName,
            staffMasterId: staffMasterId,
            roomName: roomName,
            roomMasterId: roomMasterId,
            idempotencyKey: idempotencyKey
        )
    }

    private var purchaseInput: ConsumerCapture.PurchaseInput {
        ConsumerCapture.PurchaseInput(
            title: title,
            amount: amount,
            supplierName: counterparty,
            receiptState: receiptLabel,
            paymentState: purchasePayment,
            paidAmount: receivedAmount,
            quantity: quantity,
            quantityReceived: quantityReceived,
            itemName: itemName,
            unit: unit,
            note: note,
            occurredAt: occurredAtISO,
            idempotencyKey: idempotencyKey
        )
    }

    private var expenseInput: ConsumerCapture.ExpenseInput {
        ConsumerCapture.ExpenseInput(
            title: title,
            amount: amount,
            expenseCategory: expenseCategory,
            payeeName: counterparty,
            paymentState: purchasePayment,
            paidAmount: receivedAmount,
            note: note,
            occurredAt: occurredAtISO,
            idempotencyKey: idempotencyKey
        )
    }

    private var stockInput: ConsumerCapture.StockInput {
        ConsumerCapture.StockInput(
            itemName: ConsumerCapture.blankToNil(itemName) ?? ConsumerCapture.blankToNil(title),
            quantity: quantity,
            unit: unit,
            stockAction: stockActionLabel,
            stockReason: stockReasonLabel,
            note: note,
            occurredAt: occurredAtISO,
            idempotencyKey: idempotencyKey
        )
    }

    @MainActor
    private func loadReprint() async {
        guard !parentId.isEmpty else {
            fieldErrors = [ConsumerCapture.fieldParent: "Pick a posted charge to reprint."]
            onValidationFailed()
            return
        }
        reprintLoading = true
        reprintError = nil
        onLoadingStarted()
        do {
            let doc = try await APIClient.shared.getOperatingDocument(momentId: momentId, eventId: parentId, kind: ConsumerCapture.reprintKind)
            reprintNumber = doc.documentNumber
            reprintFlag = doc.reprint ?? false
            reprintInvoice = doc.serviceInvoice
            reprintCurrency = doc.currency
            if !ConsumerCapture.isValidInvoiceReprint(doc) {
                reprintError = "This is not a reprint of the posted invoice."
            }
        } catch {
            reprintNumber = nil
            reprintFlag = false
            reprintInvoice = nil
            reprintError = error.localizedDescription
        }
        reprintLoading = false
        onLoadingFinished()
    }

    private func postEvent() async throws {
        let parent = activity.first(where: { $0.id == parentId })
        var draft: ConsumerWriteDraft?
        switch mode {
        case "SERVICE": draft = ConsumerCapture.chargeDraft(chargeInput)
        case "APPOINTMENT": draft = ConsumerCapture.bookingDraft(bookingInput)
        case "HOLD": draft = ConsumerCapture.holdDraft(holdInput(parent))
        case "STATUS": draft = ConsumerCapture.statusDraft(statusInput(parent))
        case "TRANSFER": draft = ConsumerCapture.transferDraft(transferInput(parent))
        case "PURCHASE": draft = ConsumerCapture.purchaseDraft(purchaseInput)
        case "SPEND": draft = ConsumerCapture.expenseDraft(expenseInput)
        case "STOCK": draft = ConsumerCapture.stockDraft(stockInput)
        case "RETURN": draft = ConsumerP1.refundDraft(refundInput(parent))
        default:
            if mode == "COLLECTION", let parent, ConsumerCapture.isHeldSlot(parent) {
                throw ConsumerCaptureFormError.heldDeposit
            }
            draft = ConsumerWriteDraft(
                eventType: mode,
                title: title.isEmpty ? ConsumerQuickAddCopy.title(mode) : title,
                amount: ConsumerCapture.blankToNil(amount),
                note: ConsumerCapture.blankToNil(note),
                channelName: ConsumerCapture.blankToNil(channelName),
                counterpartyName: ConsumerCapture.blankToNil(counterparty),
                // Wire enum is NONE | PENDING | READY | PAID | COLLECTED.
                paymentStatus: mode == "COLLECTION" ? "COLLECTED" : nil,
                parentEventId: linkedParentId,
                contract: OperatingContractInput(),
                idempotencyKey: idempotencyKey,
                occurredAt: occurredAtISO
            )
        }
        guard var draft else { throw ConsumerCaptureFormError.invalid }
        // Editing a row: PATCH it (never a second row) with the version it must still match.
        if draft.revisesEventId == nil, let target = ConsumerCapture.blankToNil(revisesEventId) {
            draft.revisesEventId = target
            draft.expectedVersion = draft.expectedVersion ?? editVersion
        }
        _ = try await APIClient.shared.recordOperatingEvent(
            momentId: momentId,
            eventType: draft.eventType,
            title: draft.title,
            amount: draft.amount,
            note: draft.note,
            channelName: draft.channelName,
            counterpartyName: draft.counterpartyName,
            paymentStatus: draft.paymentStatus,
            occurredAt: draft.occurredAt ?? occurredAtISO,
            parentEventId: draft.parentEventId,
            quantity: draft.quantity,
            unit: draft.unit,
            revisesEventId: draft.revisesEventId,
            contract: draft.contract,
            lines: draft.lines,
            idempotencyKey: draft.idempotencyKey,
            expectedVersion: draft.expectedVersion
        )
    }
}

private enum ConsumerCaptureFormError: LocalizedError {
    case invalid
    case heldDeposit
    var errorDescription: String? {
        switch self {
        case .invalid: return "This capture isn't ready to post."
        case .heldDeposit: return ConsumerCapture.heldNoDeposit
        }
    }
}
