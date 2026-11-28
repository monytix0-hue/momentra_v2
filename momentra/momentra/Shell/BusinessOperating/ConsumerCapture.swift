import Foundation

/// BrightCare (`CONSUMER_SERVICE`) capture helpers — Finalize Charge, Booking,
/// Status, Appointment hold, Staff/Room transfer, Invoice reprint, and the 18
/// View-all titles (Figma `5:72028`–`5:73586`).
///
/// Other verticals must not call this type.
enum ConsumerCapture {
    static let subtype = "CONSUMER_SERVICE"
    static let watermarkPrefix = "svc-v3"
    static let reprintKind = "INVOICE"
    static let storyMode = "consumer"
    static let shareLabel = "Net sales"
    static let bookingEstimateLabel = "Estimate only · not revenue"
    static let statusNoCharge = "does not post charge"
    static let namedClientRequired = "A named client is required for a booking."
    static let walkInReceivedOnly = "A walk-in charge may stay anonymous only when payment is received."
    static let creditNeedsClient = "A named client is required when a balance remains."
    static let staffOverlap = "This staff member already has an overlapping appointment."
    static let heldNoDeposit = "A held slot cannot take a deposit."
    static let slotTimeRequired = "Choose the appointment date and time."
    static let endAfterStart = "End time must be after the start time."
    static let bookingClosed = "This booking is already closed."
    static let chooseBooking = "Choose the booking to update."
    static let chooseAction = "Choose what changed on this booking."

    /// Server default when a booking has no explicit end (`DEFAULT_APPOINTMENT_MS`).
    static let defaultDurationMinutes = 60
    static let durationChoices = [15, 30, 45, 60, 90, 120, 180]
    /// Walk-in charges with no named studio channel post as this channel.
    static let defaultChannel = "Walk-in"

    static let fieldCounterparty = "counterpartyName"
    static let fieldStaffName = "staffName"
    static let fieldStaffMaster = "staffMasterId"
    static let fieldRoomName = "roomName"
    static let fieldRoomMaster = "roomMasterId"
    static let fieldHoldStatus = "holdStatus"
    static let fieldPaymentState = "paymentState"
    static let fieldChannel = "channelName"
    static let fieldParent = "parentEventId"
    static let fieldAmount = "amount"
    static let fieldLines = "lines"
    static let fieldAppointmentAction = "appointmentAction"
    static let fieldOccurredAt = "occurredAt"
    static let fieldEndsAt = "endsAt"
    static let fieldReceived = "receivedAmount"
    static let fieldReceiptState = "receiptState"
    static let fieldQuantityReceived = "quantityReceived"
    static let fieldExpenseCategory = "expenseCategory"
    static let fieldStockReason = "stockReason"
    static let fieldStockAction = "stockAction"
    static let fieldQuantity = "quantity"
    static let fieldTitle = "title"

    // MARK: - Slot time (Booking / Hold / Reschedule)

    /// Full ISO instant with offset (`2026-11-28T10:30:00+05:30`) — never null, never date-only.
    static func isoString(_ date: Date, timeZone: TimeZone = .current) -> String {
        let out = DateFormatter()
        out.calendar = Calendar(identifier: .gregorian)
        out.locale = Locale(identifier: "en_US_POSIX")
        out.timeZone = timeZone
        out.dateFormat = "yyyy-MM-dd'T'HH:mm:ssXXX"
        return out.string(from: date)
    }

    static func parseISO(_ raw: String?) -> Date? {
        let text = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = fractional.date(from: text) { return date }
        let plain = ISO8601DateFormatter()
        plain.formatOptions = [.withInternetDateTime]
        if let date = plain.date(from: text) { return date }
        // Tolerate what the wire can hold without an offset (`z.string().datetime({ offset: true })`
        // values are normalized in APIClient, but rows may carry date-only strings): interpret a
        // date-only value as local start of day and an offset-less time as local, never fall back
        // to "now" silently (that moved bookings to the current minute on Confirm / Reschedule).
        let local = DateFormatter()
        local.calendar = Calendar(identifier: .gregorian)
        local.locale = Locale(identifier: "en_US_POSIX")
        local.timeZone = TimeZone.current
        local.dateFormat = text.count >= 16 ? "yyyy-MM-dd'T'HH:mm:ss" : "yyyy-MM-dd"
        return local.date(from: String(text.prefix(local.dateFormat.count)))
    }

    /// Start + length; nil when the length is not positive.
    static func slotEnd(_ start: Date, minutes: Int) -> Date? {
        guard minutes > 0 else { return nil }
        return start.addingTimeInterval(TimeInterval(minutes * 60))
    }

    static func durationLabel(_ minutes: Int) -> String {
        if minutes < 60 { return "\(minutes) min" }
        if minutes % 60 == 0 { return "\(minutes / 60) h" }
        return "\(minutes / 60) h \(minutes % 60) min"
    }

    static func durationFromLabel(_ label: String) -> Int? {
        durationChoices.first { durationLabel($0) == label }
    }

    /// Shared window check for Booking / Hold / Reschedule.
    static func windowErrors(start: Date?, end: Date?) -> [String: String] {
        guard let start else { return [fieldOccurredAt: slotTimeRequired] }
        if let end, end <= start { return [fieldEndsAt: endAfterStart] }
        return [:]
    }

    /// Wire `paymentStatus` (NONE | PENDING | READY | PAID | COLLECTED) for a charge's payment state.
    static func wirePaymentStatus(_ paymentState: String) -> String {
        paymentState == "RECEIVED" ? "COLLECTED" : "PENDING"
    }

    static let storyPages = [
        "The Business Moment",
        "A Business in Motion",
        "What the Business Earned",
        "Money Moving",
        "The Work Behind It",
        "The People Behind It",
        "What Carries Forward",
        "The Story So Far",
    ]

    static let widgetTitles: [String: String] = [
        "P01": "Target & Budget",
        "P02": "Finance",
        "P03": "Payment Readiness",
        "P04": "Needs Attention",
        "P05": "Activity",
        "P06": "GST Position",
        "M01": "My Services Business",
        "M02": "People",
        "M03": "Business Network",
        "M04": "Open Commitments",
        "L01": "Current Studio",
        "L02": "Bookings & Charges",
        "L03": "Money Moving",
        "L04": "Operations",
        "ME01": "Monthly Memory",
        "ME02": "Money Memory",
        "ME03": "People & Activity",
        "ME04": "Patterns & Decisions",
    ]

    private static let allWidgetIdsOrdered = [
        "P01", "P02", "P03", "P04", "P05", "P06",
        "M01", "M02", "M03", "M04",
        "L01", "L02", "L03", "L04",
        "ME01", "ME02", "ME03", "ME04",
    ]

    static var allWidgetIds: [String] { allWidgetIdsOrdered }

    static func isConsumer(_ subtype: String?) -> Bool {
        (subtype ?? "").trimmingCharacters(in: .whitespacesAndNewlines).uppercased() == ConsumerCapture.subtype
    }

    static func gstEnabled(_ gstTracking: String?) -> Bool {
        (gstTracking ?? "").uppercased() == "YES"
    }

    static func canonicalId(_ code: String) -> String {
        switch code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased().replacingOccurrences(of: " ", with: "_") {
        case "P01", "TARGET_BUDGET", "TARGETBUDGET", "TARGET": return "P01"
        case "P02", "FINANCE": return "P02"
        case "P03", "PAYMENT_READINESS", "PAYMENTREADINESS": return "P03"
        case "P04", "ATTENTION", "NEEDS_ATTENTION", "NEEDSATTENTION": return "P04"
        case "P05", "ACTIVITY": return "P05"
        case "P06", "GST", "GST_POSITION", "GSTPOSITION": return "P06"
        case "M01", "M1": return "M01"
        case "M02", "M2": return "M02"
        case "M03", "M3", "NETWORK": return "M03"
        case "M04", "M4": return "M04"
        case "L01", "L1": return "L01"
        case "L02", "L2", "SERVICEFLOW", "SERVICE_FLOW": return "L02"
        case "L03", "L3": return "L03"
        case "L04", "L4": return "L04"
        case "ME01", "ME1": return "ME01"
        case "ME02", "ME2": return "ME02"
        case "ME03", "ME3", "FULFILMENT", "FULFILLMENT": return "ME03"
        case "ME04", "ME4": return "ME04"
        default: return code.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        }
    }

    static func title(_ code: String) -> String {
        let id = canonicalId(code)
        return widgetTitles[id] ?? id
    }

    static func isHiddenGst(_ code: String, gstTracking: String?) -> Bool {
        canonicalId(code) == "P06" && !gstEnabled(gstTracking)
    }

    static func visibleWidgetIds(_ gstTracking: String?) -> [String] {
        gstEnabled(gstTracking) ? allWidgetIds : allWidgetIds.filter { $0 != "P06" }
    }

    static func blankToNil(_ value: String?) -> String? {
        let t = (value ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }

    static func preservedIdempotencyKey(_ value: String?) -> String? {
        blankToNil(value)
    }

    static func paymentState(_ label: String?) -> String {
        let raw = (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        switch raw.uppercased() {
        case "RECEIVED", "PAID", "FULLY PAID", "COLLECT NOW": return "RECEIVED"
        case "PART_PAID", "PART PAID", "PART COLLECT", "PARTIALLY PAID": return "PART_PAID"
        case "PAY_LATER", "PAY LATER", "NAMED CREDIT", "CREDIT": return "PAY_LATER"
        default:
            if raw.compare("Collect now", options: .caseInsensitive) == .orderedSame { return "RECEIVED" }
            if raw.compare("Part collect", options: .caseInsensitive) == .orderedSame { return "PART_PAID" }
            if raw.compare("Pay later", options: .caseInsensitive) == .orderedSame { return "PAY_LATER" }
            if raw.compare("Received", options: .caseInsensitive) == .orderedSame { return "RECEIVED" }
            if raw.compare("Part paid", options: .caseInsensitive) == .orderedSame { return "PART_PAID" }
            return raw
        }
    }

    static func balanceRemains(_ paymentState: String?) -> Bool {
        let pay = Self.paymentState(paymentState)
        return pay == "PART_PAID" || pay == "PAY_LATER" || pay.isEmpty
    }

    static func isWalkIn(_ entryMode: String?) -> Bool {
        (entryMode ?? "").localizedCaseInsensitiveContains("Walk")
    }

    static func isItemized(_ entryMode: String?) -> Bool {
        let mode = entryMode ?? ""
        return mode.localizedCaseInsensitiveContains("Itemised") || mode.localizedCaseInsensitiveContains("Itemized")
    }

    static func isHeldSlot(_ row: OperatingActivityPayload?) -> Bool {
        guard let row else { return false }
        return row.eventType.caseInsensitiveCompare("APPOINTMENT") == .orderedSame
            && (row.holdStatus ?? "").caseInsensitiveCompare("HELD") == .orderedSame
    }

    static func isOpenAppointment(_ row: OperatingActivityPayload?) -> Bool {
        guard let row, row.eventType.caseInsensitiveCompare("APPOINTMENT") == .orderedSame else { return false }
        if isHeldSlot(row) { return false }
        let status = (row.status ?? row.badge ?? "").uppercased()
        return status.isEmpty || ["BOOKED", "IN_PROGRESS", "CONFIRMED", "OPEN"].contains(status)
    }

    static func isPostedService(_ row: OperatingActivityPayload?) -> Bool {
        guard let row else { return false }
        return row.eventType.caseInsensitiveCompare("SERVICE") == .orderedSame
    }

    static func canTakeDeposit(_ row: OperatingActivityPayload?) -> Bool {
        guard let row else { return false }
        if isHeldSlot(row) { return false }
        if isPostedService(row) { return true }
        guard row.eventType.caseInsensitiveCompare("APPOINTMENT") == .orderedSame else { return false }
        let status = (row.status ?? row.badge ?? "").uppercased()
        return status.isEmpty || ["BOOKED", "IN_PROGRESS", "COMPLETED", "CONFIRMED"].contains(status)
    }

    private static let closedStatuses: Set<String> = ["CANCELLED", "CANCELED", "NO_SHOW", "VOIDED", "VOID", "REVERSED", "SUPERSEDED"]

    private static func closedRow(_ row: OperatingActivityPayload) -> Bool {
        func norm(_ raw: String?) -> String {
            (raw ?? "").uppercased().replacingOccurrences(of: "-", with: "_").replacingOccurrences(of: " ", with: "_")
        }
        return closedStatuses.contains(norm(row.status)) || closedStatuses.contains(norm(row.badge))
            || (row.approvalStatus ?? "").caseInsensitiveCompare("REJECTED") == .orderedSame
    }

    /// Finalize Charge parent picker: real bookings only — never held, cancelled, no-show or voided.
    static func isChargeableBooking(_ row: OperatingActivityPayload?) -> Bool {
        guard let row else { return false }
        return row.eventType.caseInsensitiveCompare("APPOINTMENT") == .orderedSame && !isHeldSlot(row) && !closedRow(row)
    }

    /// Status picker: open (booked / in progress) bookings only.
    static func isStatusTarget(_ row: OperatingActivityPayload?) -> Bool {
        guard let row else { return false }
        return isOpenAppointment(row) && !closedRow(row)
    }

    /// True only when a live deposit (COLLECTION) sits on the booking — the only time `advanceApplied` is sent.
    static func hasDeposit(_ activity: [OperatingActivityPayload], bookingId: String?) -> Bool {
        guard let id = blankToNil(bookingId) else { return false }
        return activity.contains {
            $0.eventType.caseInsensitiveCompare("COLLECTION") == .orderedSame && $0.parentEventId == id && !closedRow($0)
        }
    }

    struct ChargeInput {
        var entryMode: String
        var amount: String?
        var lines: [OperatingLineInput] = []
        var paymentState: String?
        var counterpartyName: String?
        var parentEventId: String? = nil
        var advanceApplied: Bool = false
        var idempotencyKey: String? = nil
        var channelName: String? = nil
        var receivedAmount: String? = nil
        var occurredAt: String? = nil
        var title: String? = nil
        var note: String? = nil
        var staffName: String? = nil
        var roomName: String? = nil
        var locationName: String? = nil
        /// Charge being edited (PATCH) and the version it must still match.
        var revisesEventId: String? = nil
        var expectedVersion: Int? = nil
        /// P1 extras (tip, bill discount, split, credit, packages); nil keeps the P0 payload.
        var p1: ConsumerP1.ChargeExtras? = nil
        var serviceMasterId: String? = nil
        var sacCode: String? = nil
        /// Client's customer-credit balance from `projection.consumerService.credits`.
        var creditBalance: Decimal? = nil
    }

    static func plainAmount(_ raw: String?) -> Decimal? {
        let text = (raw ?? "").replacingOccurrences(of: ",", with: "").replacingOccurrences(of: "₹", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        return Decimal(string: text, locale: Locale(identifier: "en_US_POSIX"))
    }

    static func validateCharge(_ input: ChargeInput) -> [String: String] {
        var errors: [String: String] = [:]
        let itemized = isItemized(input.entryMode)
        if itemized && input.lines.isEmpty {
            errors[fieldLines] = "Add at least one item, or switch to a quick amount."
        }
        // A package redemption may post a zero-amount session — same rule as Android.
        if !itemized && blankToNil(input.amount) == nil && input.p1?.redeeming != true {
            errors[fieldAmount] = "Enter a quick amount. A charge never infers stock."
        }
        let pay = paymentState(input.paymentState)
        if pay.isEmpty {
            errors[fieldPaymentState] = "Choose received, part paid, or pay later."
        }
        let named = blankToNil(input.counterpartyName) != nil
        if isWalkIn(input.entryMode) && !named && pay != "RECEIVED" {
            errors[fieldCounterparty] = walkInReceivedOnly
            errors[fieldPaymentState] = walkInReceivedOnly
        }
        if balanceRemains(pay) && !named {
            errors[fieldCounterparty] = creditNeedsClient
        }
        if pay == "PART_PAID" {
            let received = plainAmount(input.receivedAmount)
            let total = plainAmount(input.amount)
            if received == nil || received! <= 0 {
                errors[fieldReceived] = "Enter the amount received now."
            } else if let total, received! >= total {
                errors[fieldReceived] = "Part paid must be less than the charge; choose received instead."
            }
        }
        if let p1 = input.p1 {
            let p1Errors = ConsumerP1.validateChargeExtras(
                p1,
                gross: ConsumerP1.grossOf(amount: input.amount, lines: input.lines),
                paymentState: input.paymentState,
                counterpartyName: input.counterpartyName,
                creditBalance: input.creditBalance,
                lines: input.lines,
                itemized: itemized
            )
            errors.merge(p1Errors) { old, _ in old }
        }
        return errors
    }

    /// SVC-QA-01 Finalize Charge — the payload the form actually sends. `paymentStatus` is the wire
    /// status (COLLECTED / PENDING), the payment state rides in `contract.paymentState`, the channel is
    /// always named, and part-paid carries `receivedAmount`.
    static func chargeDraft(_ input: ChargeInput) -> ConsumerWriteDraft? {
        guard validateCharge(input).isEmpty else { return nil }
        let pay = paymentState(input.paymentState)
        let parent = blankToNil(input.parentEventId)
        let revising = blankToNil(input.revisesEventId)
        var contract = OperatingContractInput()
        contract.entryMode = isItemized(input.entryMode) ? "ITEMIZED" : "QUICK"
        contract.paymentState = blankToNil(pay)
        switch pay {
        case "PART_PAID": contract.receivedAmount = blankToNil(input.receivedAmount)
        case "RECEIVED": contract.receivedAmount = blankToNil(input.amount)
        default: contract.receivedAmount = nil
        }
        contract.staffName = blankToNil(input.staffName)
        contract.roomName = blankToNil(input.roomName)
        contract.locationName = blankToNil(input.locationName)
        // Only claim a deposit when a booking is linked; the server nulls it without one.
        contract.advanceApplied = (input.advanceApplied && parent != nil) ? true : nil
        ConsumerP1.applyChargeExtras(&contract, input.p1, serviceMasterId: input.serviceMasterId, sacCode: input.sacCode)
        return ConsumerWriteDraft(
            eventType: "SERVICE",
            title: blankToNil(input.title) ?? "Finalize Charge",
            // A package redemption may post a zero-amount session — same rule as Android.
            amount: blankToNil(input.amount) ?? ((input.p1?.redeeming == true && !isItemized(input.entryMode)) ? "0" : nil),
            note: blankToNil(input.note),
            channelName: blankToNil(input.channelName) ?? blankToNil(input.locationName) ?? defaultChannel,
            counterpartyName: blankToNil(input.counterpartyName),
            paymentStatus: wirePaymentStatus(pay),
            parentEventId: parent,
            revisesEventId: revising,
            lines: input.lines.isEmpty ? nil : input.lines,
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
            occurredAt: blankToNil(input.occurredAt),
            expectedVersion: revising == nil ? nil : input.expectedVersion
        )
    }

    struct BookingInput {
        var counterpartyName: String?
        var staffName: String? = nil
        var staffMasterId: String? = nil
        var roomName: String? = nil
        var roomMasterId: String? = nil
        var locationName: String? = nil
        var estimatedAmount: String? = nil
        var idempotencyKey: String? = nil
        /// Slot start (date + time). Required.
        var startsAt: Date? = nil
        /// Slot end; must be after the start. Nil → start + 60 min.
        var endsAt: Date? = nil
        var title: String? = nil
        var note: String? = nil
        /// Booking being edited: an edit is a RESCHEDULE PATCH, never a second booking.
        var revisesEventId: String? = nil
        var expectedVersion: Int? = nil
    }

    static func validateBooking(_ input: BookingInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blankToNil(input.counterpartyName) == nil {
            errors[fieldCounterparty] = namedClientRequired
        }
        errors.merge(windowErrors(start: input.startsAt, end: input.endsAt)) { _, new in new }
        return errors
    }

    static func bookingDraft(_ input: BookingInput) -> ConsumerWriteDraft? {
        guard validateBooking(input).isEmpty else { return nil }
        var contract = OperatingContractInput()
        contract.staffName = blankToNil(input.staffName)
        contract.staffMasterId = blankToNil(input.staffMasterId)
        contract.roomName = blankToNil(input.roomName)
        contract.roomMasterId = blankToNil(input.roomMasterId)
        contract.locationName = blankToNil(input.locationName)
        contract.estimatedAmount = blankToNil(input.estimatedAmount)
        guard let start = input.startsAt else { return nil }
        let end = input.endsAt ?? slotEnd(start, minutes: defaultDurationMinutes)
        contract.endsAt = end.map { isoString($0) }
        let revising = blankToNil(input.revisesEventId)
        contract.appointmentAction = revising == nil ? nil : "RESCHEDULE"
        return ConsumerWriteDraft(
            eventType: "APPOINTMENT",
            title: blankToNil(input.title) ?? "Booking",
            note: blankToNil(input.note) ?? bookingEstimateLabel,
            channelName: blankToNil(input.locationName),
            counterpartyName: blankToNil(input.counterpartyName),
            paymentStatus: "NONE",
            revisesEventId: revising,
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
            occurredAt: isoString(start),
            expectedVersion: revising == nil ? nil : input.expectedVersion
        )
    }

    static func appointmentAction(_ label: String?) -> String? {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "start", "in progress": return "START"
        case "complete", "completed": return "COMPLETE"
        case "reschedule", "rescheduled": return "RESCHEDULE"
        case "cancel", "cancelled", "canceled": return "CANCEL"
        case "no-show", "no show": return "NO_SHOW"
        case "confirm", "confirmed": return "CONFIRM"
        case "release", "released": return "RELEASE"
        default: return nil
        }
    }

    struct HoldInput {
        var action: String
        var counterpartyName: String? = nil
        var parentEventId: String? = nil
        var revisesEventId: String? = nil
        var staffName: String? = nil
        var staffMasterId: String? = nil
        var roomName: String? = nil
        var roomMasterId: String? = nil
        var locationName: String? = nil
        var idempotencyKey: String? = nil
        /// Held slot start / end (Hold) or the confirmed time (Confirm).
        var startsAt: Date? = nil
        var endsAt: Date? = nil
        /// The held slot being confirmed / released (its time and version ride along).
        var parent: OperatingActivityPayload? = nil
        var title: String? = nil
    }

    static func holdAction(_ label: String?) -> String {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "confirm", "confirmed", "book": return "CONFIRM"
        case "release", "released", "drop": return "RELEASE"
        default: return "HOLD"
        }
    }

    static func validateHold(_ input: HoldInput) -> [String: String] {
        var errors: [String: String] = [:]
        let action = holdAction(input.action)
        if action == "CONFIRM" {
            if blankToNil(input.revisesEventId) == nil && blankToNil(input.parentEventId) == nil {
                errors[fieldParent] = "Choose the held slot to confirm."
            }
            if blankToNil(input.counterpartyName) == nil {
                errors[fieldCounterparty] = namedClientRequired
            }
        }
        if action == "RELEASE" && blankToNil(input.revisesEventId) == nil && blankToNil(input.parentEventId) == nil {
            errors[fieldParent] = "Choose the held slot to release."
        }
        if action == "HOLD" {
            errors.merge(windowErrors(start: input.startsAt, end: input.endsAt)) { _, new in new }
        }
        if action == "CONFIRM" {
            errors.merge(windowErrors(start: input.startsAt ?? parseISO(input.parent?.occurredAt), end: input.endsAt)) { _, new in new }
        }
        return errors
    }

    static func holdDraft(_ input: HoldInput) -> ConsumerWriteDraft? {
        guard validateHold(input).isEmpty else { return nil }
        let action = holdAction(input.action)
        let target = blankToNil(input.revisesEventId) ?? blankToNil(input.parentEventId)
        let heldRow = input.parent.flatMap { $0.id == target ? $0 : nil }
        let version = heldRow?.version
        let heldStart = blankToNil(heldRow?.occurredAt)
        var contract = OperatingContractInput()
        switch action {
        case "CONFIRM":
            contract.appointmentAction = "CONFIRM"
            contract.holdStatus = "RELEASED"
            contract.staffName = blankToNil(input.staffName)
            contract.staffMasterId = blankToNil(input.staffMasterId)
            contract.roomName = blankToNil(input.roomName)
            contract.roomMasterId = blankToNil(input.roomMasterId)
            contract.locationName = blankToNil(input.locationName)
            contract.endsAt = input.endsAt.map { isoString($0) }
            return ConsumerWriteDraft(
                eventType: "APPOINTMENT",
                title: blankToNil(heldRow?.title) ?? blankToNil(input.title) ?? "Confirm hold",
                channelName: blankToNil(input.locationName),
                counterpartyName: blankToNil(input.counterpartyName),
                paymentStatus: "NONE",
                revisesEventId: target,
                contract: contract,
                idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
                occurredAt: input.startsAt.map { isoString($0) } ?? heldStart,
                expectedVersion: version
            )
        case "RELEASE":
            contract.appointmentAction = "RELEASE"
            contract.holdStatus = "RELEASED"
            return ConsumerWriteDraft(
                eventType: "APPOINTMENT",
                title: blankToNil(heldRow?.title) ?? "Release hold",
                counterpartyName: blankToNil(input.counterpartyName),
                paymentStatus: "NONE",
                revisesEventId: target,
                contract: contract,
                idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
                occurredAt: heldStart ?? input.startsAt.map { isoString($0) },
                expectedVersion: version
            )
        default:
            contract.holdStatus = "HELD"
            contract.staffName = blankToNil(input.staffName)
            contract.staffMasterId = blankToNil(input.staffMasterId)
            contract.roomName = blankToNil(input.roomName)
            contract.roomMasterId = blankToNil(input.roomMasterId)
            contract.locationName = blankToNil(input.locationName)
            guard let start = input.startsAt else { return nil }
            contract.endsAt = (input.endsAt ?? slotEnd(start, minutes: defaultDurationMinutes)).map { isoString($0) }
            return ConsumerWriteDraft(
                eventType: "HOLD",
                title: blankToNil(input.title) ?? "Appointment hold",
                channelName: blankToNil(input.locationName),
                counterpartyName: blankToNil(input.counterpartyName),
                paymentStatus: "NONE",
                contract: contract,
                idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
                occurredAt: isoString(start)
            )
        }
    }

    // MARK: - SVC-QA-08 Status (PATCH the booking with `appointmentAction`)

    struct StatusInput {
        var action: String?
        var bookingId: String?
        var booking: OperatingActivityPayload? = nil
        /// New start / end for RESCHEDULE.
        var startsAt: Date? = nil
        var endsAt: Date? = nil
        var note: String? = nil
        var idempotencyKey: String? = nil
        /// When the action happened (START / COMPLETE / CANCEL / NO_SHOW).
        var now: Date = Date()
        /// P1 cancel / no-show fee and deposit disposition (CANCEL / NO_SHOW only).
        var cancel: ConsumerP1.CancelExtras? = nil
        var hasDeposit: Bool = false
    }

    static func statusAction(_ label: String?) -> String? {
        guard let action = appointmentAction(label), action != "CONFIRM", action != "RELEASE" else { return nil }
        return action
    }

    static func validateStatus(_ input: StatusInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blankToNil(input.bookingId) == nil {
            errors[fieldParent] = chooseBooking
        } else if let booking = input.booking, !isStatusTarget(booking) {
            errors[fieldParent] = isHeldSlot(booking) ? "Confirm or release this held slot first." : bookingClosed
        }
        guard let action = statusAction(input.action) else {
            errors[fieldAppointmentAction] = chooseAction
            return errors
        }
        if action == "RESCHEDULE" {
            let window = windowErrors(start: input.startsAt, end: input.endsAt)
            if window[fieldOccurredAt] != nil { errors[fieldOccurredAt] = "A new appointment time is required." }
            if let end = window[fieldEndsAt] { errors[fieldEndsAt] = end }
        }
        if let cancel = input.cancel {
            errors.merge(ConsumerP1.validateCancel(action: input.action, extras: cancel, hasDeposit: input.hasDeposit)) { old, _ in old }
        }
        return errors
    }

    static func statusDraft(_ input: StatusInput) -> ConsumerWriteDraft? {
        guard validateStatus(input).isEmpty,
              let action = statusAction(input.action),
              let id = blankToNil(input.bookingId) else { return nil }
        let booking = input.booking.flatMap { $0.id == id ? $0 : nil }
        let reschedule = action == "RESCHEDULE"
        var contract = OperatingContractInput()
        contract.appointmentAction = action
        if reschedule { contract.endsAt = input.endsAt.map { isoString($0) } }
        ConsumerP1.applyCancel(&contract, action: input.action, extras: input.cancel)
        return ConsumerWriteDraft(
            eventType: "APPOINTMENT",
            title: blankToNil(booking?.title) ?? "Booking",
            note: blankToNil(input.note),
            channelName: blankToNil(booking?.channelName),
            counterpartyName: blankToNil(booking?.counterpartyName),
            paymentStatus: "NONE",
            revisesEventId: id,
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
            occurredAt: reschedule ? input.startsAt.map { isoString($0) } : isoString(input.now),
            expectedVersion: booking?.version
        )
    }

    // MARK: - SVC-QA-02 Purchase

    struct PurchaseInput {
        var title: String?
        var amount: String?
        var supplierName: String?
        /// Received / Part received / Awaiting.
        var receiptState: String?
        /// Paid / Part paid / Pay later.
        var paymentState: String?
        var paidAmount: String? = nil
        var quantity: String? = nil
        var quantityReceived: String? = nil
        var itemName: String? = nil
        var unit: String? = nil
        var note: String? = nil
        var occurredAt: String? = nil
        var idempotencyKey: String? = nil
    }

    static func receiptState(_ label: String?) -> String? {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "received", "fully received", "received now": return "RECEIVED"
        case "part received", "partially received", "part_received": return "PART_RECEIVED"
        case "awaiting", "awaiting receipt", "receive later": return "AWAITING"
        default: return nil
        }
    }

    static func purchasePaymentState(_ label: String?) -> String? {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "paid", "paid now", "received": return "PAID"
        case "part paid", "part_paid", "partially paid": return "PART_PAID"
        case "pay later", "pay_later", "credit": return "PAY_LATER"
        default: return nil
        }
    }

    static func validatePurchase(_ input: PurchaseInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blankToNil(input.supplierName) == nil { errors[fieldCounterparty] = "Supplier is required." }
        if (plainAmount(input.amount) ?? 0) <= 0 { errors[fieldAmount] = "Amount is required." }
        let receipt = receiptState(input.receiptState)
        if receipt == nil { errors[fieldReceiptState] = "Choose whether goods were received." }
        if receipt == "PART_RECEIVED" {
            let got = plainAmount(input.quantityReceived) ?? 0
            if got <= 0 {
                errors[fieldQuantityReceived] = "Quantity received is required."
            } else if let ordered = plainAmount(input.quantity), ordered > 0, got > ordered {
                errors[fieldQuantityReceived] = "Quantity received cannot exceed the quantity ordered."
            }
        }
        let pay = purchasePaymentState(input.paymentState)
        if pay == nil { errors[fieldPaymentState] = "Choose paid, part paid, or pay later." }
        if pay == "PART_PAID" {
            let paid = plainAmount(input.paidAmount) ?? 0
            let total = plainAmount(input.amount) ?? 0
            if !(paid > 0 && paid < total) { errors[fieldReceived] = "Part paid must be more than zero and less than the total." }
        }
        return errors
    }

    static func purchaseDraft(_ input: PurchaseInput) -> ConsumerWriteDraft? {
        guard validatePurchase(input).isEmpty,
              let receipt = receiptState(input.receiptState),
              let pay = purchasePaymentState(input.paymentState) else { return nil }
        var contract = OperatingContractInput()
        contract.entryMode = "QUICK"
        contract.receiptState = receipt
        contract.paymentState = pay
        contract.receivedAmount = pay == "PART_PAID" ? blankToNil(input.paidAmount) : (pay == "PAID" ? blankToNil(input.amount) : nil)
        contract.quantityReceived = receipt == "PART_RECEIVED" ? blankToNil(input.quantityReceived) : nil
        return ConsumerWriteDraft(
            eventType: "PURCHASE",
            title: blankToNil(input.title) ?? blankToNil(input.itemName) ?? "Purchase",
            amount: blankToNil(input.amount),
            note: blankToNil(input.note),
            counterpartyName: blankToNil(input.supplierName),
            paymentStatus: pay == "PAID" ? "PAID" : "PENDING",
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
            occurredAt: blankToNil(input.occurredAt),
            quantity: blankToNil(input.quantity),
            unit: blankToNil(input.unit)
        )
    }

    // MARK: - SVC-QA-05 Expense

    struct ExpenseInput {
        var title: String?
        var amount: String?
        var expenseCategory: String?
        var payeeName: String? = nil
        var paymentState: String?
        var paidAmount: String? = nil
        var note: String? = nil
        var occurredAt: String? = nil
        var idempotencyKey: String? = nil
    }

    static func validateExpense(_ input: ExpenseInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blankToNil(input.expenseCategory) == nil { errors[fieldExpenseCategory] = "Expense category is required." }
        if (plainAmount(input.amount) ?? 0) <= 0 { errors[fieldAmount] = "Amount is required." }
        let pay = purchasePaymentState(input.paymentState)
        if pay == nil { errors[fieldPaymentState] = "Choose paid, part paid, or pay later." }
        if let pay, pay != "PAID", blankToNil(input.payeeName) == nil {
            errors[fieldCounterparty] = "Payee is required when the expense is not fully paid."
        }
        if pay == "PART_PAID" {
            let paid = plainAmount(input.paidAmount) ?? 0
            let total = plainAmount(input.amount) ?? 0
            if !(paid > 0 && paid < total) { errors[fieldReceived] = "Part paid must be more than zero and less than the total." }
        }
        return errors
    }

    static func expenseDraft(_ input: ExpenseInput) -> ConsumerWriteDraft? {
        guard validateExpense(input).isEmpty, let pay = purchasePaymentState(input.paymentState) else { return nil }
        var contract = OperatingContractInput()
        contract.expenseCategory = blankToNil(input.expenseCategory)
        contract.paymentState = pay
        contract.receivedAmount = pay == "PART_PAID" ? blankToNil(input.paidAmount) : (pay == "PAID" ? blankToNil(input.amount) : nil)
        return ConsumerWriteDraft(
            eventType: "SPEND",
            title: blankToNil(input.title) ?? blankToNil(input.expenseCategory) ?? "Expense",
            amount: blankToNil(input.amount),
            note: blankToNil(input.note),
            counterpartyName: blankToNil(input.payeeName),
            paymentStatus: pay == "PAID" ? "PAID" : "PENDING",
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
            occurredAt: blankToNil(input.occurredAt)
        )
    }

    // MARK: - SVC-QA-06 Stock

    static let stockReasonLabels = ["Stocktake", "Opening", "Damage", "Waste", "Return", "Correction", "Loss", "Expiry"]

    /// Backend `STOCK_REASONS` code for a label (lower-case wire values).
    static func stockReason(_ label: String?) -> String? {
        let raw = (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let codes = ["opening", "stocktake", "damage", "waste", "return", "correction", "loss", "expiry"]
        return codes.contains(raw) ? raw : nil
    }

    static func stockAction(_ label: String?) -> String? {
        switch (label ?? "").trimmingCharacters(in: .whitespacesAndNewlines).lowercased() {
        case "set", "set current stock", "count": return "SET"
        case "add", "add stock": return "ADD"
        case "reduce", "reduce stock": return "REDUCE"
        default: return nil
        }
    }

    struct StockInput {
        var itemName: String?
        var quantity: String?
        var unit: String? = nil
        var stockAction: String?
        var stockReason: String?
        var note: String? = nil
        var occurredAt: String? = nil
        var idempotencyKey: String? = nil
    }

    static func validateStock(_ input: StockInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blankToNil(input.itemName) == nil { errors[fieldTitle] = "Choose an item." }
        let action = stockAction(input.stockAction)
        if action == nil { errors[fieldStockAction] = "Choose set, add, or reduce." }
        let qty = plainAmount(input.quantity)
        if qty == nil || qty! < 0 || (action != "SET" && qty! <= 0) { errors[fieldQuantity] = "Quantity is required." }
        if stockReason(input.stockReason) == nil { errors[fieldStockReason] = "Choose a reason." }
        return errors
    }

    static func stockDraft(_ input: StockInput) -> ConsumerWriteDraft? {
        guard validateStock(input).isEmpty,
              let action = stockAction(input.stockAction),
              let item = blankToNil(input.itemName) else { return nil }
        var contract = OperatingContractInput()
        contract.stockAction = action
        contract.stockReason = stockReason(input.stockReason)
        contract.declaredQuantity = action == "SET" ? blankToNil(input.quantity) : nil
        return ConsumerWriteDraft(
            eventType: "STOCK",
            title: item,
            note: blankToNil(input.note),
            paymentStatus: "NONE",
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
            occurredAt: blankToNil(input.occurredAt),
            quantity: blankToNil(input.quantity),
            unit: blankToNil(input.unit)
        )
    }

    struct TransferInput {
        var parentEventId: String?
        var parent: OperatingActivityPayload? = nil
        var staffName: String? = nil
        var staffMasterId: String? = nil
        var roomName: String? = nil
        var roomMasterId: String? = nil
        var idempotencyKey: String? = nil
    }

    static func validateTransfer(_ input: TransferInput) -> [String: String] {
        var errors: [String: String] = [:]
        if blankToNil(input.parentEventId) == nil {
            errors[fieldParent] = "Choose the booking to reassign."
        } else if let parent = input.parent {
            if isHeldSlot(parent) {
                errors[fieldHoldStatus] = "Confirm this held slot before reassigning staff or room."
            } else if parent.eventType.caseInsensitiveCompare("APPOINTMENT") == .orderedSame && !isOpenAppointment(parent) {
                errors[fieldParent] = "Only an open booking can be reassigned."
            } else if parent.eventType.caseInsensitiveCompare("APPOINTMENT") != .orderedSame {
                errors[fieldParent] = "Choose the booking to reassign."
            }
        }
        let hasStaff = blankToNil(input.staffName) != nil || blankToNil(input.staffMasterId) != nil
        let hasRoom = blankToNil(input.roomName) != nil || blankToNil(input.roomMasterId) != nil
        if !hasStaff && !hasRoom {
            errors[fieldStaffName] = "Choose a staff member or a room to reassign."
            errors[fieldRoomName] = "Choose a staff member or a room to reassign."
        }
        return errors
    }

    static func transferDraft(_ input: TransferInput) -> ConsumerWriteDraft? {
        guard validateTransfer(input).isEmpty else { return nil }
        var contract = OperatingContractInput()
        contract.updateType = "STAFF_ROOM"
        contract.staffName = blankToNil(input.staffName)
        contract.staffMasterId = blankToNil(input.staffMasterId)
        contract.roomName = blankToNil(input.roomName)
        contract.roomMasterId = blankToNil(input.roomMasterId)
        return ConsumerWriteDraft(
            eventType: "TRANSFER",
            title: "Staff / room transfer",
            paymentStatus: "NONE",
            parentEventId: blankToNil(input.parentEventId),
            contract: contract,
            idempotencyKey: preservedIdempotencyKey(input.idempotencyKey),
            occurredAt: isoString(Date())
        )
    }

    static func isValidInvoiceReprint(_ document: OperatingDocumentPayload) -> Bool {
        (document.reprint ?? false) && !document.documentNumber.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    static func overlapFieldErrors(_ message: String = staffOverlap) -> [String: String] {
        [fieldStaffName: message, fieldStaffMaster: message]
    }

    static func fieldForServerMessage(_ message: String) -> String? {
        let text = message.lowercased()
        if text.contains("named client") || text.contains("counterparty") || text.contains("client is required") || text.contains("customer is required") {
            return fieldCounterparty
        }
        if text.contains("overlapping appointment") || text.contains("staff member already") {
            return fieldStaffName
        }
        if text.contains("staff master") { return fieldStaffMaster }
        if text.contains("held slot") || text.contains("hold status") || (text.contains("held") && text.contains("deposit")) {
            return fieldHoldStatus
        }
        if text.contains("received") && (text.contains("anonymous") || text.contains("walk-in") || text.contains("walk in")) {
            return fieldPaymentState
        }
        if text.contains("payment") && (text.contains("received") || text.contains("pay later") || text.contains("part")) {
            return fieldPaymentState
        }
        if text.contains("channel") { return fieldChannel }
        if text.contains("staff member or a room") || text.contains("choose a staff") { return fieldStaffName }
        if text.contains("booking to reassign") || text.contains("open booking") { return fieldParent }
        return nil
    }
}

struct ConsumerWriteDraft {
    var eventType: String
    var title: String
    var amount: String? = nil
    var note: String? = nil
    var channelName: String? = nil
    var counterpartyName: String? = nil
    var paymentStatus: String? = nil
    var parentEventId: String? = nil
    var revisesEventId: String? = nil
    var lines: [OperatingLineInput]? = nil
    var contract: OperatingContractInput? = nil
    var idempotencyKey: String? = nil
    /// Full ISO `occurredAt` (date + time + offset) when the capture owns its time.
    var occurredAt: String? = nil
    /// Row version a PATCH must still match (409 when stale).
    var expectedVersion: Int? = nil
    var quantity: String? = nil
    var unit: String? = nil
}
