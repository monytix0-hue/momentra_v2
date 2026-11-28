import XCTest
@testable import momentra

/// Phase 2 — Consumer Services (BrightCare) P1 (twin of Android `ConsumerServiceP1Test.kt`).
final class ConsumerP1Tests: XCTestCase {
    private let at = "2026-11-27T10:00:00+05:30"

    private func decode<T: Decodable>(_ type: T.Type, _ json: String) -> T {
        try! JSONDecoder().decode(T.self, from: Data(json.utf8))
    }

    private func json(_ contract: OperatingContractInput?) -> NSDictionary {
        let data = try! JSONEncoder().encode(contract ?? OperatingContractInput())
        return try! JSONSerialization.jsonObject(with: data) as! NSDictionary
    }

    private func row(_ id: String, _ type: String, extra: [String: Any] = [:]) -> OperatingActivityPayload {
        var obj: [String: Any] = ["id": id, "title": id, "eventType": type, "occurredAt": at]
        for (k, v) in extra { obj[k] = v }
        let data = try! JSONSerialization.data(withJSONObject: obj)
        return try! JSONDecoder().decode(OperatingActivityPayload.self, from: data)
    }

    private func master(_ id: String, kind: String, name: String, payload: [String: Any]? = nil, sellPrice: String? = nil) -> OperatingMasterPayload {
        var obj: [String: Any] = ["id": id, "kind": kind, "name": name, "unit": "pc"]
        if let payload { obj["payload"] = payload }
        if let sellPrice { obj["sellPrice"] = sellPrice }
        let data = try! JSONSerialization.data(withJSONObject: obj)
        return try! JSONDecoder().decode(OperatingMasterPayload.self, from: data)
    }

    // P1-1 master extras: duration / SAC / package / recipe / commission / reorder.
    func testMasterExtrasValidateAndPayload() {
        var extras = ConsumerP1.MasterExtras(durationMinutes: "45", sacCode: "999721", packageSessions: "6", packageValidityDays: "90")
        extras.recipe = [ConsumerP1.RecipeLine(itemMasterId: "m-dye", itemName: "Dye", qtyPerService: "0.50", unit: "ml")]
        XCTAssertTrue(ConsumerP1.validateMasterExtras(kind: "SERVICE", extras: extras).isEmpty)
        let payload = ConsumerP1.masterPayloadExtras(kind: "SERVICE", extras: extras)
        XCTAssertEqual(payload["durationMinutes"] ?? nil, .number(45))
        XCTAssertEqual(payload["sacCode"] ?? nil, .string("999721"))
        XCTAssertEqual(payload["consumablesRecipe"] ?? nil, .objects([["itemMasterId": "m-dye", "itemName": "Dye", "qtyPerService": "0.5", "unit": "ml"]]))
        XCTAssertNil(payload["commissionRatePct"] ?? nil)

        let bad = ConsumerP1.validateMasterExtras(kind: "SERVICE", extras: .init(durationMinutes: "3", sacCode: "12"))
        XCTAssertNotNil(bad[ConsumerP1.fieldDuration])
        XCTAssertNotNil(bad[ConsumerP1.fieldSac])
        XCTAssertNotNil(ConsumerP1.validateMasterExtras(kind: "STAFF", extras: .init(durationMinutes: "30"))[ConsumerP1.fieldDuration])
        XCTAssertNotNil(ConsumerP1.validateMasterExtras(kind: "STAFF", extras: .init(commissionRatePct: "120"))[ConsumerP1.fieldCommission])
        XCTAssertTrue(ConsumerP1.validateMasterExtras(kind: "STAFF", extras: .init(commissionRatePct: "12.5")).isEmpty)
        XCTAssertNotNil(ConsumerP1.validateMasterExtras(kind: "SERVICE", extras: .init(reorderLevel: "5"))[ConsumerP1.fieldReorder])
        XCTAssertEqual(ConsumerP1.masterPayloadExtras(kind: "CONSUMABLE", extras: .init(reorderLevel: "5.0"))["reorderLevel"] ?? nil, .string("5"))

        let read = ConsumerP1.extrasFromPayload(["durationMinutes": 45, "sacCode": "999721", "consumablesRecipe": [["itemMasterId": "m-dye", "qtyPerService": "0.5"]]])
        XCTAssertEqual(read.durationMinutes, "45")
        XCTAssertEqual(read.recipe.first?.itemMasterId, "m-dye")
    }

    // P1-2 duration autofill, SAC and IST slot availability.
    func testDurationSacAndSlotAvailability() {
        let masters = [master("s1", kind: "SERVICE", name: "Haircut", payload: ["durationMinutes": 45, "sacCode": "999721", "packageSessions": 6])]
        XCTAssertEqual(ConsumerP1.durationForService(masters, masterId: nil, name: "haircut"), 45)
        XCTAssertEqual(ConsumerP1.sacForService(masters, masterId: "s1", name: nil), "999721")
        XCTAssertTrue(ConsumerP1.isPackageService(masters[0]))

        let grid = ConsumerSlotGridPayload(day: "2026-11-27", staff: [
            ConsumerResourceSchedulePayload(name: "Asha", slots: [
                ConsumerSlotPayload(startsAt: "2026-11-27T10:00:00+05:30", endsAt: "2026-11-27T10:30:00+05:30", label: "10:00", free: false, eventId: "b1"),
                ConsumerSlotPayload(startsAt: "2026-11-27T10:30:00+05:30", endsAt: "2026-11-27T11:00:00+05:30", label: "10:30", free: true),
            ]),
        ])
        let busy = ConsumerP1.slotAvailability(grid, staffName: "asha", roomName: nil, start: ConsumerCapture.parseISO("2026-11-27T10:00:00+05:30"), minutes: 30)
        XCTAssertEqual(busy?.free, false)
        XCTAssertEqual(busy?.message, ConsumerCapture.staffOverlap)
        let free = ConsumerP1.slotAvailability(grid, staffName: "Asha", roomName: nil, start: ConsumerCapture.parseISO("2026-11-27T10:30:00+05:30"), minutes: 30)
        XCTAssertEqual(free?.free, true)
        XCTAssertNil(ConsumerP1.slotAvailability(grid, staffName: "Asha", roomName: nil, start: ConsumerCapture.parseISO("2026-11-28T10:30:00+05:30"), minutes: 30))
        XCTAssertEqual(ConsumerP1.freeSlotLabels(grid, staffName: "Asha"), ["10:30"])
    }

    // P1-3 Finalize Charge: tip after GST, bill discount, split, credit, package redemption.
    func testChargeExtrasDraft() {
        var extras = ConsumerP1.ChargeExtras(tipAmount: "50", billDiscountAmount: "100", split: [.init(method: "upi", amount: "600"), .init(method: "CASH", amount: "350")])
        extras.customerCreditApplied = "50"
        let input = ConsumerCapture.ChargeInput(
            entryMode: "Walk-in charge", amount: "1000", paymentState: "Collect now", counterpartyName: "Riya",
            idempotencyKey: "k1", occurredAt: at, p1: extras, serviceMasterId: "s1", sacCode: "999721", creditBalance: 80
        )
        XCTAssertTrue(ConsumerCapture.validateCharge(input).isEmpty)
        let draft = ConsumerCapture.chargeDraft(input)
        let c = json(draft?.contract)
        XCTAssertEqual(c["tipAmount"] as? String, "50")
        XCTAssertEqual(c["billDiscountAmount"] as? String, "100")
        XCTAssertEqual(c["customerCreditApplied"] as? String, "50")
        XCTAssertEqual(c["serviceMasterId"] as? String, "s1")
        XCTAssertEqual(c["sacCode"] as? String, "999721")
        let split = c["splitPayments"] as? [NSDictionary]
        XCTAssertEqual(split?.count, 2)
        XCTAssertEqual(split?.first?["method"] as? String, "UPI")
        XCTAssertEqual(ConsumerP1.payablePreview(gross: 1000, extras: extras), 950)
        XCTAssertEqual(ConsumerP1.cashDue(payable: 950, deposit: nil, extras: extras), 900)
        XCTAssertNotNil(ConsumerP1.splitMismatch(extras, cashNow: 900))
        XCTAssertNil(ConsumerP1.splitMismatch(extras, cashNow: 950))

        var over = extras
        over.customerCreditApplied = "500"
        over.billDiscountAmount = "2000"
        let errors = ConsumerCapture.validateCharge(ConsumerCapture.ChargeInput(
            entryMode: "Walk-in charge", amount: "1000", paymentState: "Collect now", counterpartyName: "Riya", p1: over, creditBalance: 80
        ))
        XCTAssertNotNil(errors[ConsumerP1.fieldCredit])
        XCTAssertNotNil(errors[ConsumerP1.fieldDiscount])

        let redeem = ConsumerP1.ChargeExtras(redeemGrantEventId: "g1", redeemNextSession: 3)
        let r = json(ConsumerCapture.chargeDraft(ConsumerCapture.ChargeInput(
            entryMode: "From booking", amount: "0", paymentState: "Collect now", counterpartyName: "Riya", p1: redeem
        ))?.contract)
        XCTAssertEqual((r["packageRedemption"] as? NSDictionary)?["grantEventId"] as? String, "g1")
        XCTAssertEqual((r["packageRedemption"] as? NSDictionary)?["sessionNumber"] as? Int, 3)
        XCTAssertNil(r["tipAmount"])
    }

    // P1-3b package sell + retail add-on line.
    func testPackageGrantAndRetailLine() {
        let sell = ConsumerP1.ChargeExtras(sellPackage: true, packageMasterId: "s1", packageSessions: "6", packageValidUntil: "2027-02-25")
        let c = json(ConsumerCapture.chargeDraft(ConsumerCapture.ChargeInput(
            entryMode: "Walk-in charge", amount: "6000", paymentState: "Collect now", counterpartyName: "Riya", p1: sell
        ))?.contract)
        let grant = c["packageGrant"] as? NSDictionary
        XCTAssertEqual(grant?["totalSessions"] as? Int, 6)
        XCTAssertEqual(grant?["validUntil"] as? String, "2027-02-25")
        XCTAssertNotNil(ConsumerP1.validateChargeExtras(sell, gross: 6000, paymentState: "Collect now", counterpartyName: nil)[ConsumerP1.fieldGrant])

        let line = ConsumerP1.retailLine(master("p1", kind: "PRODUCT", name: "Shampoo", sellPrice: "450"), quantity: "2", unitPrice: nil)
        XCTAssertEqual(line.lineKind, "RETAIL")
        XCTAssertEqual(line.itemMasterId, "p1")
        XCTAssertEqual(line.quantity, "2")
        XCTAssertEqual(line.unitPrice, "450")
        XCTAssertEqual(ConsumerP1.grossOf(amount: nil, lines: [line]), 900)
        XCTAssertNotNil(ConsumerP1.validateChargeExtras(.init(), gross: 900, paymentState: "Collect now", counterpartyName: "R", lines: [line], itemized: false)[ConsumerP1.fieldRetail])
    }

    // P1-4 cancel / no-show fee with deposit disposition.
    func testCancelDispositionAndFeePreview() {
        let p = ConsumerP1.feePreview(deposit: 500, fee: 200, disposition: "Refund balance")
        XCTAssertEqual(p, ConsumerP1.FeePreview(retained: 200, refunded: 300, credited: 0, feeDue: 0))
        XCTAssertEqual(ConsumerP1.feePreview(deposit: 500, fee: nil, disposition: "Forfeit deposit").retained, 500)
        XCTAssertEqual(ConsumerP1.feePreview(deposit: 500, fee: 200, disposition: "Keep as credit").credited, 300)
        XCTAssertNotNil(ConsumerP1.validateCancel(action: "Cancel", extras: .init(), hasDeposit: true)[ConsumerP1.fieldDisposition])
        XCTAssertTrue(ConsumerP1.validateCancel(action: "Start", extras: .init(), hasDeposit: true).isEmpty)

        let booking = row("b1", "APPOINTMENT", extra: ["counterpartyName": "Riya"])
        let input = ConsumerCapture.StatusInput(action: "No-show", bookingId: "b1", booking: booking, cancel: .init(disposition: "Keep as credit", fee: "150"), hasDeposit: true)
        let c = json(ConsumerCapture.statusDraft(input)?.contract)
        XCTAssertEqual(c["appointmentAction"] as? String, "NO_SHOW")
        XCTAssertEqual(c["depositDisposition"] as? String, "CREDIT")
        XCTAssertEqual(c["noShowFee"] as? String, "150")
        XCTAssertNil(c["cancellationFee"])
        XCTAssertNil(ConsumerCapture.statusDraft(ConsumerCapture.StatusInput(action: "Cancel", bookingId: "b1", booking: booking, cancel: .init(), hasDeposit: true)))

        let activity = [booking, row("d1", "COLLECTION", extra: ["parentEventId": "b1", "amount": "500"]),
                        row("d2", "COLLECTION", extra: ["parentEventId": "b1", "amount": "100", "status": "VOIDED"])]
        XCTAssertEqual(ConsumerP1.depositOn(activity, bookingId: "b1"), 500)
    }

    // P1-5 RETURN refund / credit note.
    func testRefundDraft() {
        let charge = row("c1", "SERVICE", extra: ["amount": "1180", "counterpartyName": "Riya", "channelName": "Studio"])
        let cash = ConsumerP1.refundDraft(.init(parentEventId: "c1", parent: charge, amount: "200", disposition: "Cash refund", reason: "Unhappy", method: "upi", idempotencyKey: "k", occurredAt: at))
        XCTAssertEqual(cash?.eventType, "RETURN")
        XCTAssertEqual(cash?.paymentStatus, "PAID")
        XCTAssertEqual(cash?.counterpartyName, "Riya")
        let c = json(cash?.contract)
        XCTAssertEqual(c["refundDisposition"] as? String, "CASH_REFUND")
        XCTAssertEqual(c["returnDirection"] as? String, "CUSTOMER")
        XCTAssertEqual(c["goodsOutcome"] as? String, "NOT_RETURNED")
        XCTAssertEqual(c["paymentMethod"] as? String, "UPI")

        let credit = ConsumerP1.refundDraft(.init(parentEventId: "c1", parent: charge, amount: "200", disposition: "Customer credit"))
        XCTAssertEqual(credit?.paymentStatus, "NONE")
        XCTAssertNil(json(credit?.contract)["paymentMethod"])
        XCTAssertNotNil(ConsumerP1.validateRefund(.init(parentEventId: "c1", parent: charge, amount: "5000", disposition: "Cash refund"))[ConsumerP1.fieldRefundAmount])
        let anon = row("c2", "SERVICE", extra: ["amount": "500"])
        XCTAssertNotNil(ConsumerP1.validateRefund(.init(parentEventId: "c2", parent: anon, amount: "100", disposition: "Customer credit"))[ConsumerCapture.fieldCounterparty])
        XCTAssertEqual(ConsumerP1.refundTargets([charge, row("b9", "APPOINTMENT")]).map(\.id), ["c1"])
    }

    // P1-6 packages + credit balance from projection.consumerService.
    func testProjectionDecodeAndBalances() {
        let block = decode(OperatingProjectionPayloadProbe.self, """
        {"consumerService":{"timeZone":"Asia/Kolkata","today":"2026-11-27","schedule":[{"eventId":"b1","title":"Cut","startLabel":"10:00","endLabel":"10:45","durationMinutes":45}],
         "packages":[{"grantEventId":"g1","customer":"Riya","title":"Spa x6","totalSessions":6,"usedSessions":2,"remainingSessions":4,"expired":false,"label":"2 of 6 used"},
                     {"grantEventId":"g2","customer":"Riya","title":"Old","totalSessions":3,"usedSessions":3,"remainingSessions":0,"expired":false,"label":"3 of 3"}],
         "credits":[{"clientName":"Riya","balance":"250.00"}],
         "lowStock":[{"masterId":"m1","itemName":"Dye","onHand":"2","reorderLevel":5,"shortBy":3}]}}
        """).consumerService
        XCTAssertEqual(block?.schedule.first?.durationMinutes, 45)
        XCTAssertEqual(block?.lowStock.first?.onHand, 2)
        let redeemable = ConsumerP1.redeemablePackages(block, client: " riya ")
        XCTAssertEqual(redeemable.map(\.grantEventId), ["g1"])
        XCTAssertEqual(ConsumerP1.nextSession(redeemable[0]), 3)
        XCTAssertEqual(ConsumerP1.creditBalance(block, client: "Riya"), 250)
        XCTAssertEqual(ConsumerP1.creditBalance(block, client: "Nobody"), 0)
        XCTAssertNil(ConsumerP1.creditBalance(block, client: ""))
    }

    // P1-7 invoice extras + View-all cards.
    func testInvoiceRowsAndViewAllCards() {
        let invoice = decode(ConsumerServiceInvoicePayload.self, """
        {"invoiceNumber":"SVC-2026-0001","sacCode":"999721","grossAmount":"1000","billDiscountAmount":"100","tipAmount":"50",
         "splitPayments":[{"method":"UPI","amount":"600"}],"packageRedemption":{"grantEventId":"g1","sessionNumber":3,"totalSessions":6}}
        """)
        let rows = ConsumerP1.invoiceRows(invoice, currency: "INR")
        XCTAssertEqual(rows.first, ConsumerP1.Row(label: "Invoice", value: "SVC-2026-0001"))
        XCTAssertTrue(rows.contains(ConsumerP1.Row(label: "Tip (not taxed)", value: "₹50.00")))
        XCTAssertTrue(rows.contains(ConsumerP1.Row(label: "Package session", value: "3 of 6")))

        let detail = decode(ConsumerWidgetDetailPayload.self, """
        {"schedule":[],"staff":[{"staffName":"Asha","bookedMinutes":120,"completedMinutes":90,"completionPct":75,"commissionEarned":"120","commissionRatePct":"10","tips":"50"}],
         "winBack":{"over30":[{"clientName":"Riya","visits":3,"daysSinceLastVisit":41}],"over60":[]},
         "deposits":{"retained":"200","refunded":"300"}}
        """)
        let cards = ConsumerP1.viewAllCards(detail, currency: "INR")
        XCTAssertEqual(cards.map(\.title), ["Today's schedule (IST)", "Staff utilization & commission", "Cancel / no-show deposits", "Win-back · 30+ days"])
        XCTAssertEqual(cards[0].rows.first?.label, "No bookings today")
        XCTAssertTrue(cards[1].rows[0].value.contains("commission ₹120.00 @ 10%"))
        XCTAssertEqual(cards[3].tone, "WARNING")
        XCTAssertTrue(ConsumerP1.viewAllCards(nil, currency: nil).isEmpty)
    }

    // P1-8 IST calendar day + widget sources decode keeps `consumer`.
    func testIstTodayAndWidgetSourcesDecode() {
        let now = ConsumerCapture.parseISO("2026-11-27T20:00:00Z")!  // 01:30 IST on Nov 28
        XCTAssertTrue(ConsumerP1.isIstToday("2026-11-27T19:00:00Z", now: now))
        XCTAssertFalse(ConsumerP1.isIstToday("2026-11-27T18:00:00Z", now: now))
        let sources = decode(WidgetSourcesPayload.self, """
        {"widgetId":"L01","formula":"f","coverage":"FULL","sources":[],"consumer":{"credits":[{"clientName":"Riya","balance":"10"}]}}
        """)
        XCTAssertEqual(sources.consumer?.credits?.first?.clientName, "Riya")
        let bad = decode(ConsumerP1ProjectionPayload.self, #"{"packages":"oops","credits":[{"clientName":"A","balance":5}]}"#)
        XCTAssertTrue(bad.packages.isEmpty)
        XCTAssertEqual(bad.credits.first?.balance, "5")
    }
}

/// Minimal wrapper so the test decodes only the `consumerService` block.
private struct OperatingProjectionPayloadProbe: Decodable {
    let consumerService: ConsumerP1ProjectionPayload?
}
