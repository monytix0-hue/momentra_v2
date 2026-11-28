import XCTest
@testable import momentra

final class ConsumerCaptureTests: XCTestCase {
    func testDraftIdempotencyKeyIsPreservedUntilRotatedByCaller() {
        let key = "svc-draft-key-1"
        let draft = ConsumerCapture.chargeDraft(
            .init(
                entryMode: "Walk-in charge",
                amount: "800",
                paymentState: "Collect now",
                counterpartyName: nil,
                idempotencyKey: key
            )
        )
        XCTAssertEqual(draft?.idempotencyKey, key)
        XCTAssertEqual(draft?.eventType, "SERVICE")
        XCTAssertEqual(ConsumerCapture.preservedIdempotencyKey(key), key)
        XCTAssertNil(ConsumerCapture.preservedIdempotencyKey("  "))
        let retry = ConsumerCapture.chargeDraft(
            .init(
                entryMode: "Walk-in charge",
                amount: "800",
                paymentState: "Collect now",
                counterpartyName: nil,
                idempotencyKey: key
            )
        )
        XCTAssertEqual(retry?.idempotencyKey, key)
    }

    func testBookingRequiresNamedClientAndIsEstimateOnly() {
        let missing = ConsumerCapture.validateBooking(.init(counterpartyName: nil))
        XCTAssertEqual(missing[ConsumerCapture.fieldCounterparty], ConsumerCapture.namedClientRequired)
        XCTAssertNil(ConsumerCapture.bookingDraft(.init(counterpartyName: "  ")))

        let ok = ConsumerCapture.bookingDraft(
            .init(
                counterpartyName: "Maya",
                staffName: "Priya",
                staffMasterId: "staff-1",
                roomName: "Room 2",
                roomMasterId: "room-2",
                locationName: "Studio A",
                estimatedAmount: "2000",
                idempotencyKey: "book-1",
                startsAt: Date(timeIntervalSince1970: 1_800_000_000)
            )
        )
        XCTAssertEqual(ok?.eventType, "APPOINTMENT")
        XCTAssertEqual(ok?.counterpartyName, "Maya")
        XCTAssertEqual(ok?.paymentStatus, "NONE")
        XCTAssertNil(ok?.amount)
        XCTAssertEqual(ok?.note, ConsumerCapture.bookingEstimateLabel)
        XCTAssertEqual(ok?.contract?.staffName, "Priya")
        XCTAssertEqual(ok?.contract?.staffMasterId, "staff-1")
        XCTAssertEqual(ok?.contract?.roomName, "Room 2")
        XCTAssertEqual(ok?.contract?.roomMasterId, "room-2")
        XCTAssertEqual(ok?.contract?.locationName, "Studio A")
        XCTAssertEqual(ok?.contract?.estimatedAmount, "2000")
        XCTAssertEqual(ok?.idempotencyKey, "book-1")
        XCTAssertNil(ok?.contract?.stockAction)
    }

    func testFinalizeChargeWalkInAnonymousOnlyWhenReceived() {
        let unpaid = ConsumerCapture.validateCharge(
            .init(entryMode: "Walk-in charge", amount: "800", paymentState: "PAY_LATER", counterpartyName: nil)
        )
        XCTAssertEqual(unpaid[ConsumerCapture.fieldCounterparty], ConsumerCapture.creditNeedsClient)

        let cash = ConsumerCapture.chargeDraft(
            .init(entryMode: "Walk-in charge", amount: "800", paymentState: "Collect now", counterpartyName: nil, idempotencyKey: "chg-1")
        )
        XCTAssertEqual(cash?.eventType, "SERVICE")
        XCTAssertNil(cash?.counterpartyName)
        XCTAssertEqual(cash?.paymentStatus, "COLLECTED")
        XCTAssertEqual(cash?.contract?.paymentState, "RECEIVED")
        XCTAssertEqual(cash?.channelName, ConsumerCapture.defaultChannel)
        XCTAssertEqual(cash?.idempotencyKey, "chg-1")
        XCTAssertNil(cash?.contract?.stockAction)

        let credit = ConsumerCapture.chargeDraft(
            .init(
                entryMode: "From booking",
                amount: "1500",
                paymentState: "Pay later",
                counterpartyName: "Maya",
                parentEventId: "appt-1",
                advanceApplied: true
            )
        )
        XCTAssertEqual(credit?.counterpartyName, "Maya")
        XCTAssertEqual(credit?.paymentStatus, "PENDING")
        XCTAssertEqual(credit?.contract?.paymentState, "PAY_LATER")
        XCTAssertEqual(credit?.contract?.advanceApplied, true)
        XCTAssertEqual(credit?.parentEventId, "appt-1")

        let emptyItemized = ConsumerCapture.validateCharge(
            .init(entryMode: "Itemized", amount: nil, lines: [], paymentState: "RECEIVED", counterpartyName: "Maya")
        )
        XCTAssertNotNil(emptyItemized[ConsumerCapture.fieldLines])

        let itemized = ConsumerCapture.chargeDraft(
            .init(
                entryMode: "Itemized",
                amount: nil,
                lines: [OperatingLineInput(itemName: "Cut", quantity: "1", unitPrice: "800")],
                paymentState: "RECEIVED",
                counterpartyName: "Maya"
            )
        )
        XCTAssertEqual(itemized?.lines?.count, 1)
        XCTAssertNil(itemized?.contract?.stockAction)
    }

    func testHoldConfirmReleaseStaffRoomTransferAndInvoiceReprint() {
        XCTAssertNil(ConsumerCapture.holdDraft(.init(action: "HOLD", idempotencyKey: "h1")))
        let hold = ConsumerCapture.holdDraft(.init(action: "HOLD", idempotencyKey: "h1", startsAt: Date(timeIntervalSince1970: 1_800_000_000)))
        XCTAssertEqual(hold?.eventType, "HOLD")
        XCTAssertEqual(hold?.contract?.holdStatus, "HELD")
        XCTAssertEqual(hold?.paymentStatus, "NONE")
        XCTAssertNil(hold?.amount)
        XCTAssertEqual(hold?.idempotencyKey, "h1")

        let confirmMissing = ConsumerCapture.validateHold(.init(action: "CONFIRM", revisesEventId: "hold-1"))
        XCTAssertEqual(confirmMissing[ConsumerCapture.fieldCounterparty], ConsumerCapture.namedClientRequired)

        let confirm = ConsumerCapture.holdDraft(
            .init(action: "CONFIRM", counterpartyName: "Maya", revisesEventId: "hold-1", idempotencyKey: "h2", startsAt: Date(timeIntervalSince1970: 1_800_000_000))
        )
        XCTAssertEqual(confirm?.eventType, "APPOINTMENT")
        XCTAssertEqual(confirm?.contract?.appointmentAction, "CONFIRM")
        XCTAssertEqual(confirm?.contract?.holdStatus, "RELEASED")
        XCTAssertEqual(confirm?.counterpartyName, "Maya")
        XCTAssertEqual(confirm?.revisesEventId, "hold-1")

        let release = ConsumerCapture.holdDraft(.init(action: "RELEASE", revisesEventId: "hold-1"))
        XCTAssertEqual(release?.contract?.appointmentAction, "RELEASE")
        XCTAssertEqual(release?.contract?.holdStatus, "RELEASED")

        let open = OperatingActivityPayload(
            id: "appt-9",
            title: "Cut",
            eventType: "APPOINTMENT",
            occurredAt: "2026-11-27T00:00:00Z",
            amount: nil,
            channelName: nil,
            counterpartyName: "Maya",
            paymentStatus: nil,
            approvalStatus: nil,
            note: nil,
            quantity: nil,
            unit: nil,
            parentEventId: nil,
            status: "BOOKED",
            orderSide: nil,
            estimatedAmount: nil,
            tableNumber: nil,
            covers: nil,
            locationName: nil,
            clientKey: nil,
            badge: nil,
            subtitle: nil,
            lines: nil
        )
        let held = OperatingActivityPayload(
            id: "hold-9",
            title: "Held",
            eventType: "APPOINTMENT",
            occurredAt: "2026-11-27T00:00:00Z",
            amount: nil,
            channelName: nil,
            counterpartyName: nil,
            paymentStatus: nil,
            approvalStatus: nil,
            note: nil,
            quantity: nil,
            unit: nil,
            parentEventId: nil,
            status: nil,
            orderSide: nil,
            estimatedAmount: nil,
            tableNumber: nil,
            covers: nil,
            locationName: nil,
            clientKey: nil,
            badge: nil,
            subtitle: nil,
            lines: nil,
            holdStatus: "HELD"
        )

        XCTAssertFalse(ConsumerCapture.validateTransfer(.init(parentEventId: nil, staffName: "Priya")).isEmpty)
        let heldErrors = ConsumerCapture.validateTransfer(.init(parentEventId: held.id, parent: held, staffName: "Priya"))
        XCTAssertTrue(heldErrors[ConsumerCapture.fieldHoldStatus]?.contains("Confirm this held slot") == true)
        XCTAssertFalse(ConsumerCapture.validateTransfer(.init(parentEventId: open.id, parent: open)).isEmpty)

        let transfer = ConsumerCapture.transferDraft(
            .init(
                parentEventId: open.id,
                parent: open,
                staffName: "Priya",
                staffMasterId: "staff-1",
                roomName: "Room 2",
                roomMasterId: "room-2",
                idempotencyKey: "t1"
            )
        )
        XCTAssertEqual(transfer?.eventType, "TRANSFER")
        XCTAssertEqual(transfer?.contract?.updateType, "STAFF_ROOM")
        XCTAssertEqual(transfer?.parentEventId, "appt-9")
        XCTAssertEqual(transfer?.contract?.staffName, "Priya")
        XCTAssertEqual(transfer?.contract?.staffMasterId, "staff-1")
        XCTAssertEqual(transfer?.contract?.roomName, "Room 2")
        XCTAssertNil(transfer?.contract?.stockAction)
        XCTAssertNil(transfer?.amount)
        XCTAssertEqual(transfer?.paymentStatus, "NONE")
        XCTAssertEqual(transfer?.idempotencyKey, "t1")

        let overlap = ConsumerCapture.overlapFieldErrors()
        XCTAssertEqual(overlap[ConsumerCapture.fieldStaffName], ConsumerCapture.staffOverlap)
        XCTAssertEqual(overlap[ConsumerCapture.fieldStaffMaster], ConsumerCapture.staffOverlap)
        XCTAssertEqual(ConsumerCapture.fieldForServerMessage(ConsumerCapture.staffOverlap), ConsumerCapture.fieldStaffName)
        XCTAssertEqual(ConsumerCapture.fieldForServerMessage(ConsumerCapture.namedClientRequired), ConsumerCapture.fieldCounterparty)
        XCTAssertEqual(ConsumerCapture.fieldForServerMessage(ConsumerCapture.heldNoDeposit), ConsumerCapture.fieldHoldStatus)
        XCTAssertEqual(ConsumerCapture.fieldForServerMessage(ConsumerCapture.walkInReceivedOnly), ConsumerCapture.fieldPaymentState)

        XCTAssertEqual(ConsumerCapture.reprintKind, "INVOICE")
        let reprint = OperatingDocumentPayload(
            kind: "INVOICE",
            eventId: "svc-1",
            momentId: "m1",
            documentNumber: "INV-104",
            issuedAt: "2026-11-27T00:00:00Z",
            currency: "INR",
            seller: nil,
            buyer: nil,
            lines: nil,
            subTotal: nil,
            discount: nil,
            tax: nil,
            grandTotal: nil,
            notes: nil,
            reprint: true
        )
        XCTAssertTrue(ConsumerCapture.isValidInvoiceReprint(reprint))
        let notReprint = OperatingDocumentPayload(
            kind: "INVOICE",
            eventId: "svc-1",
            momentId: "m1",
            documentNumber: "INV-104",
            issuedAt: "2026-11-27T00:00:00Z",
            currency: "INR",
            seller: nil,
            buyer: nil,
            lines: nil,
            subTotal: nil,
            discount: nil,
            tax: nil,
            grandTotal: nil,
            notes: nil,
            reprint: false
        )
        XCTAssertFalse(ConsumerCapture.isValidInvoiceReprint(notReprint))
        let blank = OperatingDocumentPayload(
            kind: "INVOICE",
            eventId: "svc-1",
            momentId: "m1",
            documentNumber: "",
            issuedAt: "2026-11-27T00:00:00Z",
            currency: "INR",
            seller: nil,
            buyer: nil,
            lines: nil,
            subTotal: nil,
            discount: nil,
            tax: nil,
            grandTotal: nil,
            notes: nil,
            reprint: true
        )
        XCTAssertFalse(ConsumerCapture.isValidInvoiceReprint(blank))

        XCTAssertTrue(ConsumerCapture.canTakeDeposit(open))
        XCTAssertFalse(ConsumerCapture.canTakeDeposit(held))
        let posted = OperatingActivityPayload(
            id: "svc-1",
            title: "Charge",
            eventType: "SERVICE",
            occurredAt: "2026-11-27T00:00:00Z",
            amount: "800",
            channelName: nil,
            counterpartyName: "Maya",
            paymentStatus: "RECEIVED",
            approvalStatus: nil,
            note: nil,
            quantity: nil,
            unit: nil,
            parentEventId: nil,
            status: nil,
            orderSide: nil,
            estimatedAmount: nil,
            tableNumber: nil,
            covers: nil,
            locationName: nil,
            clientKey: nil,
            badge: nil,
            subtitle: nil,
            lines: nil
        )
        XCTAssertTrue(ConsumerCapture.canTakeDeposit(posted))
    }

    func testBrightCareTitlesAndP06GstToggle() {
        let expected: [(String, String)] = [
            ("P01", "Target & Budget"),
            ("P02", "Finance"),
            ("P03", "Payment Readiness"),
            ("P04", "Needs Attention"),
            ("P05", "Activity"),
            ("P06", "GST Position"),
            ("M01", "My Services Business"),
            ("M02", "People"),
            ("M03", "Business Network"),
            ("M04", "Open Commitments"),
            ("L01", "Current Studio"),
            ("L02", "Bookings & Charges"),
            ("L03", "Money Moving"),
            ("L04", "Operations"),
            ("ME01", "Monthly Memory"),
            ("ME02", "Money Memory"),
            ("ME03", "People & Activity"),
            ("ME04", "Patterns & Decisions"),
        ]
        XCTAssertEqual(ConsumerCapture.allWidgetIds.count, 18)
        for (id, title) in expected {
            XCTAssertEqual(ConsumerCapture.title(id), title)
        }
        XCTAssertEqual(ConsumerCapture.title("M1"), "My Services Business")
        XCTAssertEqual(ConsumerCapture.title("network"), "Business Network")
        XCTAssertEqual(ConsumerCapture.title("L1"), "Current Studio")
        XCTAssertEqual(ConsumerCapture.title("fulfilment"), "People & Activity")
        XCTAssertNotEqual(ConsumerCapture.title("M01"), "People & Network")
        XCTAssertNotEqual(ConsumerCapture.title("L01"), "Current Business")
        XCTAssertTrue(ConsumerCapture.isHiddenGst("P06", gstTracking: "NO"))
        XCTAssertTrue(ConsumerCapture.isHiddenGst("GST", gstTracking: "OFF"))
        XCTAssertFalse(ConsumerCapture.isHiddenGst("P06", gstTracking: "YES"))
        XCTAssertEqual(ConsumerCapture.visibleWidgetIds("NO").count, 17)
        XCTAssertFalse(ConsumerCapture.visibleWidgetIds("NO").contains("P06"))
        XCTAssertEqual(ConsumerCapture.visibleWidgetIds("YES").count, 18)
        XCTAssertEqual(ConsumerCapture.watermarkPrefix, "svc-v3")
        XCTAssertEqual(ConsumerCapture.storyMode, "consumer")
        XCTAssertEqual(ConsumerCapture.shareLabel, "Net sales")
        XCTAssertTrue(ConsumerCapture.isConsumer("CONSUMER_SERVICE"))
    }

    // MARK: - P0 payload tests (what the form actually sends)

    private let start = Date(timeIntervalSince1970: 1_800_000_000) // 2027-01-15T08:00:00Z
    private let utc = TimeZone(identifier: "UTC")!

    private func row(
        _ id: String,
        type: String = "APPOINTMENT",
        status: String? = nil,
        hold: String? = nil,
        parent: String? = nil,
        occurredAt: String = "2027-01-15T08:00:00Z",
        version: Int? = nil
    ) -> OperatingActivityPayload {
        var r = OperatingActivityPayload(
            id: id, title: "Cut", eventType: type, occurredAt: occurredAt, amount: nil, channelName: "Studio A",
            counterpartyName: "Maya", paymentStatus: nil, approvalStatus: nil, note: nil, quantity: nil, unit: nil,
            parentEventId: parent, status: status, orderSide: nil, estimatedAmount: nil, tableNumber: nil, covers: nil,
            locationName: nil, clientKey: nil, badge: nil, subtitle: nil, lines: nil, holdStatus: hold
        )
        r.version = version
        return r
    }

    private func json(_ contract: OperatingContractInput?) throws -> [String: Any] {
        let data = try JSONEncoder().encode(contract ?? OperatingContractInput())
        return (try JSONSerialization.jsonObject(with: data) as? [String: Any]) ?? [:]
    }

    func testIsoSlotHelpers() {
        XCTAssertEqual(ConsumerCapture.isoString(start, timeZone: utc), "2027-01-15T08:00:00Z")
        XCTAssertEqual(ConsumerCapture.parseISO("2027-01-15T08:00:00Z"), start)
        XCTAssertEqual(ConsumerCapture.parseISO("2027-01-15T08:00:00.000Z"), start)
        XCTAssertEqual(ConsumerCapture.slotEnd(start, minutes: 90), start.addingTimeInterval(5400))
        XCTAssertEqual(ConsumerCapture.durationFromLabel(ConsumerCapture.durationLabel(90)), 90)
        XCTAssertEqual(ConsumerCapture.windowErrors(start: nil, end: nil)[ConsumerCapture.fieldOccurredAt], ConsumerCapture.slotTimeRequired)
        XCTAssertEqual(ConsumerCapture.windowErrors(start: start, end: start)[ConsumerCapture.fieldEndsAt], ConsumerCapture.endAfterStart)
        XCTAssertTrue(ConsumerCapture.windowErrors(start: start, end: nil).isEmpty)
    }

    func testChargePayloadMapsPaymentStateChannelAndPartPaid() throws {
        let part = ConsumerCapture.validateCharge(
            .init(entryMode: "Walk-in charge", amount: "1000", paymentState: "Part collect", counterpartyName: "Maya", receivedAmount: "1000")
        )
        XCTAssertNotNil(part[ConsumerCapture.fieldReceived])
        let draft = try XCTUnwrap(ConsumerCapture.chargeDraft(
            .init(entryMode: "Walk-in charge", amount: "1000", paymentState: "Part collect", counterpartyName: "Maya",
                  channelName: "Studio A", receivedAmount: "400", occurredAt: "2027-01-15T08:00:00Z")
        ))
        XCTAssertEqual(draft.paymentStatus, "PENDING")
        XCTAssertEqual(draft.channelName, "Studio A")
        XCTAssertEqual(draft.occurredAt, "2027-01-15T08:00:00Z")
        let contract = try json(draft.contract)
        XCTAssertEqual(contract["paymentState"] as? String, "PART_PAID")
        XCTAssertEqual(contract["receivedAmount"] as? String, "400")
        XCTAssertNil(contract["advanceApplied"])
        XCTAssertNil(draft.expectedVersion)

        // No booking linked → advanceApplied is never forced.
        let noParent = try XCTUnwrap(ConsumerCapture.chargeDraft(
            .init(entryMode: "Walk-in charge", amount: "800", paymentState: "Collect now", counterpartyName: nil, advanceApplied: true)
        ))
        XCTAssertNil(noParent.contract?.advanceApplied)
        XCTAssertEqual(noParent.paymentStatus, "COLLECTED")

        // Edit → PATCH target + expectedVersion.
        let edit = try XCTUnwrap(ConsumerCapture.chargeDraft(
            .init(entryMode: "Walk-in charge", amount: "800", paymentState: "Collect now", counterpartyName: nil,
                  revisesEventId: "svc-1", expectedVersion: 4)
        ))
        XCTAssertEqual(edit.revisesEventId, "svc-1")
        XCTAssertEqual(edit.expectedVersion, 4)
    }

    func testBookingAndHoldSendIsoStartAndEnd() throws {
        let booking = try XCTUnwrap(ConsumerCapture.bookingDraft(
            .init(counterpartyName: "Maya", startsAt: start, endsAt: start.addingTimeInterval(1800))
        ))
        XCTAssertEqual(booking.occurredAt, ConsumerCapture.isoString(start))
        XCTAssertEqual(booking.contract?.endsAt, ConsumerCapture.isoString(start.addingTimeInterval(1800)))
        XCTAssertNil(booking.revisesEventId)
        XCTAssertNil(try json(booking.contract)["appointmentAction"])

        let defaulted = try XCTUnwrap(ConsumerCapture.bookingDraft(.init(counterpartyName: "Maya", startsAt: start)))
        XCTAssertEqual(defaulted.contract?.endsAt, ConsumerCapture.isoString(start.addingTimeInterval(3600)))
        XCTAssertNotNil(ConsumerCapture.validateBooking(.init(counterpartyName: "Maya"))[ConsumerCapture.fieldOccurredAt])
        XCTAssertNotNil(ConsumerCapture.validateBooking(.init(counterpartyName: "Maya", startsAt: start, endsAt: start))[ConsumerCapture.fieldEndsAt])

        let edit = try XCTUnwrap(ConsumerCapture.bookingDraft(
            .init(counterpartyName: "Maya", startsAt: start, revisesEventId: "appt-1", expectedVersion: 2)
        ))
        XCTAssertEqual(edit.revisesEventId, "appt-1")
        XCTAssertEqual(edit.contract?.appointmentAction, "RESCHEDULE")
        XCTAssertEqual(edit.expectedVersion, 2)

        let hold = try XCTUnwrap(ConsumerCapture.holdDraft(.init(action: "HOLD", startsAt: start, endsAt: start.addingTimeInterval(2700))))
        XCTAssertEqual(hold.occurredAt, ConsumerCapture.isoString(start))
        XCTAssertEqual(try json(hold.contract)["endsAt"] as? String, ConsumerCapture.isoString(start.addingTimeInterval(2700)))

        let held = row("hold-1", hold: "HELD", occurredAt: "2027-01-15T08:00:00Z", version: 3)
        let confirm = try XCTUnwrap(ConsumerCapture.holdDraft(
            .init(action: "CONFIRM", counterpartyName: "Maya", parentEventId: "hold-1", revisesEventId: "hold-1", parent: held)
        ))
        XCTAssertEqual(confirm.occurredAt, "2027-01-15T08:00:00Z")
        XCTAssertEqual(confirm.expectedVersion, 3)
        XCTAssertNil(confirm.parentEventId)
        let release = try XCTUnwrap(ConsumerCapture.holdDraft(.init(action: "RELEASE", revisesEventId: "hold-1", parent: held)))
        XCTAssertEqual(release.occurredAt, "2027-01-15T08:00:00Z")
        XCTAssertEqual(release.expectedVersion, 3)
        XCTAssertNil(release.parentEventId)
    }

    func testStatusIsAppointmentPatchWithAction() throws {
        let booking = row("appt-1", status: "BOOKED", version: 5)
        let now = Date(timeIntervalSince1970: 1_800_003_600)
        let startDraft = try XCTUnwrap(ConsumerCapture.statusDraft(
            .init(action: "Start", bookingId: "appt-1", booking: booking, now: now)
        ))
        XCTAssertEqual(startDraft.eventType, "APPOINTMENT")
        XCTAssertEqual(startDraft.revisesEventId, "appt-1")
        XCTAssertNil(startDraft.parentEventId)
        XCTAssertEqual(startDraft.contract?.appointmentAction, "START")
        XCTAssertEqual(startDraft.expectedVersion, 5)
        XCTAssertEqual(startDraft.occurredAt, ConsumerCapture.isoString(now))
        XCTAssertNil(startDraft.contract?.updateType)

        XCTAssertEqual(ConsumerCapture.statusDraft(.init(action: "No-show", bookingId: "appt-1", booking: booking))?.contract?.appointmentAction, "NO_SHOW")
        XCTAssertEqual(ConsumerCapture.statusDraft(.init(action: "Cancel", bookingId: "appt-1", booking: booking))?.contract?.appointmentAction, "CANCEL")
        XCTAssertEqual(ConsumerCapture.statusDraft(.init(action: "Complete", bookingId: "appt-1", booking: booking))?.contract?.appointmentAction, "COMPLETE")

        XCTAssertNotNil(ConsumerCapture.validateStatus(.init(action: "Reschedule", bookingId: "appt-1", booking: booking))[ConsumerCapture.fieldOccurredAt])
        let moved = try XCTUnwrap(ConsumerCapture.statusDraft(
            .init(action: "Reschedule", bookingId: "appt-1", booking: booking, startsAt: start, endsAt: start.addingTimeInterval(3600))
        ))
        XCTAssertEqual(moved.contract?.appointmentAction, "RESCHEDULE")
        XCTAssertEqual(moved.occurredAt, ConsumerCapture.isoString(start))
        XCTAssertEqual(moved.contract?.endsAt, ConsumerCapture.isoString(start.addingTimeInterval(3600)))

        XCTAssertNil(ConsumerCapture.statusDraft(.init(action: "Start", bookingId: nil)))
        XCTAssertNil(ConsumerCapture.statusDraft(.init(action: "Start", bookingId: "x", booking: row("x", status: "CANCELLED"))))
        XCTAssertNil(ConsumerCapture.statusDraft(.init(action: "Bogus", bookingId: "appt-1", booking: booking)))
    }

    func testPickerFiltersAndDeposit() {
        let open = row("a1", status: "BOOKED")
        let cancelled = row("a2", status: "CANCELLED")
        let noShow = row("a3", status: "NO_SHOW")
        let voided = row("a4", status: "VOIDED")
        let held = row("a5", hold: "HELD")
        let done = row("a6", status: "COMPLETED")
        XCTAssertTrue(ConsumerCapture.isChargeableBooking(open))
        XCTAssertTrue(ConsumerCapture.isChargeableBooking(done))
        for r in [cancelled, noShow, voided, held] { XCTAssertFalse(ConsumerCapture.isChargeableBooking(r), r.id) }
        XCTAssertTrue(ConsumerCapture.isStatusTarget(open))
        for r in [cancelled, noShow, voided, held, done] { XCTAssertFalse(ConsumerCapture.isStatusTarget(r), r.id) }

        let deposit = row("c1", type: "COLLECTION", parent: "a1")
        XCTAssertTrue(ConsumerCapture.hasDeposit([open, deposit], bookingId: "a1"))
        XCTAssertFalse(ConsumerCapture.hasDeposit([open, deposit], bookingId: "a6"))
        XCTAssertFalse(ConsumerCapture.hasDeposit([open], bookingId: "a1"))
    }

    func testPurchaseExpenseAndStockPayloads() throws {
        XCTAssertNotNil(ConsumerCapture.validatePurchase(.init(title: "Dye", amount: "500", supplierName: nil, receiptState: "Received", paymentState: "Paid"))[ConsumerCapture.fieldCounterparty])
        let purchase = try XCTUnwrap(ConsumerCapture.purchaseDraft(
            .init(title: "Dye", amount: "500", supplierName: "Loreal", receiptState: "Part received", paymentState: "Part paid",
                  paidAmount: "200", quantity: "10", quantityReceived: "4")
        ))
        XCTAssertEqual(purchase.eventType, "PURCHASE")
        XCTAssertEqual(purchase.paymentStatus, "PENDING")
        let pc = try json(purchase.contract)
        XCTAssertEqual(pc["receiptState"] as? String, "PART_RECEIVED")
        XCTAssertEqual(pc["paymentState"] as? String, "PART_PAID")
        XCTAssertEqual(pc["receivedAmount"] as? String, "200")
        XCTAssertEqual(pc["quantityReceived"] as? String, "4")
        XCTAssertNotNil(ConsumerCapture.validatePurchase(.init(title: nil, amount: "500", supplierName: "L", receiptState: "Part received", paymentState: "Paid", quantity: "2", quantityReceived: "3"))[ConsumerCapture.fieldQuantityReceived])

        XCTAssertNotNil(ConsumerCapture.validateExpense(.init(title: "Rent", amount: "9000", expenseCategory: nil, paymentState: "Paid"))[ConsumerCapture.fieldExpenseCategory])
        XCTAssertNotNil(ConsumerCapture.validateExpense(.init(title: "Rent", amount: "9000", expenseCategory: "Rent", paymentState: "Pay later"))[ConsumerCapture.fieldCounterparty])
        let expense = try XCTUnwrap(ConsumerCapture.expenseDraft(.init(title: "Rent", amount: "9000", expenseCategory: "Rent", paymentState: "Paid")))
        XCTAssertEqual(expense.eventType, "SPEND")
        XCTAssertEqual(expense.paymentStatus, "PAID")
        XCTAssertEqual(try json(expense.contract)["expenseCategory"] as? String, "Rent")

        XCTAssertNotNil(ConsumerCapture.validateStock(.init(itemName: "Shampoo", quantity: "5", stockAction: "Add", stockReason: nil))[ConsumerCapture.fieldStockReason])
        XCTAssertNotNil(ConsumerCapture.validateStock(.init(itemName: "Shampoo", quantity: nil, stockAction: "Add", stockReason: "Damage"))[ConsumerCapture.fieldQuantity])
        let stock = try XCTUnwrap(ConsumerCapture.stockDraft(.init(itemName: "Shampoo", quantity: "12", unit: "btl", stockAction: "Set", stockReason: "Stocktake")))
        XCTAssertEqual(stock.eventType, "STOCK")
        XCTAssertEqual(stock.quantity, "12")
        XCTAssertEqual(stock.unit, "btl")
        let sc = try json(stock.contract)
        XCTAssertEqual(sc["stockAction"] as? String, "SET")
        XCTAssertEqual(sc["stockReason"] as? String, "stocktake")
        XCTAssertEqual(sc["declaredQuantity"] as? String, "12")
        let reduce = try XCTUnwrap(ConsumerCapture.stockDraft(.init(itemName: "Shampoo", quantity: "2", stockAction: "Reduce", stockReason: "Damage")))
        XCTAssertEqual(reduce.contract?.stockAction, "REDUCE")
        XCTAssertNil(reduce.contract?.declaredQuantity)
    }

    func testTransferCarriesOccurredAt() throws {
        let open = row("appt-1", status: "BOOKED")
        let draft = try XCTUnwrap(ConsumerCapture.transferDraft(.init(parentEventId: "appt-1", parent: open, staffName: "Priya")))
        XCTAssertNotNil(ConsumerCapture.parseISO(draft.occurredAt))
    }
}
