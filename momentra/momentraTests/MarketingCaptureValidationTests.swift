import XCTest
@testable import momentra

/// MKT Client QA-01…10 validation + draft building + idempotency (APK `MarketingClientValidationTest` parity).
final class MarketingCaptureValidationTests: XCTestCase {

    private func values(_ mode: String, _ edit: (inout MarketingClientFormValues) -> Void = { _ in }) -> MarketingClientFormValues {
        var v = MarketingClientFormValues(mode: mode)
        edit(&v)
        return v
    }

    // MARK: Modes / Figma

    func testModeCodesAndFigmaFrames() {
        XCTAssertEqual(MarketingClientModes.forCode("budget"), MarketingClientModes.revision)
        XCTAssertEqual(MarketingClientModes.forCode("ISSUE"), MarketingClientModes.update)
        XCTAssertNil(MarketingClientModes.forCode("HOLD"))
        let frames = MarketingClientModes.all.map(MarketingClientModes.figmaNode)
        XCTAssertEqual(frames, ["5:30680", "5:30760", "5:30834", "5:30911", "5:30982",
                                "5:31111", "5:31186", "5:31253", "5:31319", "5:31387"])
    }

    // MARK: Client-side validation

    func testActivityNeedsDueDate() {
        XCTAssertEqual(MarketingCaptureValidation.validate(values(MarketingClientModes.activity))["dueDate"], "Due date is required.")
        XCTAssertTrue(MarketingCaptureValidation.validate(values(MarketingClientModes.activity) { $0.dueDate = "2026-12-01" }).isEmpty)
    }

    func testProgressRequiresParentAndProofWhenDone() {
        let e = MarketingCaptureValidation.validate(values(MarketingClientModes.progress) {
            $0.activityStatus = "Done"; $0.proofRequired = true; $0.occurredOn = "2026-11-26"; $0.percentComplete = "140"
        })
        XCTAssertEqual(e["parentEventId"], "Progress belongs to an open activity.")
        XCTAssertEqual(e["evidenceUrl"], "Add proof before marking this done.")
        XCTAssertEqual(e["percentComplete"], "Percent complete must be between 0 and 100.")
    }

    func testSpendNeedsVendorAmountAndActivity() {
        let e = MarketingCaptureValidation.validate(values(MarketingClientModes.spend) { $0.occurredOn = "2026-11-26" })
        XCTAssertNotNil(e["parentEventId"])
        XCTAssertEqual(e["amount"], "Spend amount must be more than 0.")
        XCTAssertEqual(e["counterparty"], "Choose a saved vendor.")
        XCTAssertEqual(MarketingCaptureValidation.rowFor(mode: MarketingClientModes.spend, key: "counterparty"), "vendor")
        XCTAssertEqual(MarketingCaptureValidation.rowFor(mode: MarketingClientModes.invoice, key: "counterparty"), "client")
    }

    func testPaymentCannotExceedOpenAmount() {
        let e = MarketingCaptureValidation.validate(values(MarketingClientModes.payment) {
            $0.parentEventId = "e1"; $0.parentOpenAmount = "10000"; $0.amount = "9000"; $0.tdsAmount = "2000"; $0.occurredOn = "2026-11-26"
        })
        XCTAssertEqual(e["amount"], "That is more than the amount still open.")
        XCTAssertEqual(MarketingClientDrafts.remainingAfter(open: "10000", amount: "9000", tds: "500"), Decimal(500))
    }

    func testInvoiceDateMustNotPassDueDate() {
        let e = MarketingCaptureValidation.validate(values(MarketingClientModes.invoice) {
            $0.client = "Brightline"; $0.amount = "50000"; $0.invoiceDate = "2026-12-10"; $0.dueDate = "2026-12-01"
        })
        XCTAssertEqual(e["invoiceDate"], "Invoice date must be on or before the due date.")
    }

    func testChannelAllocationMustNetToZero() {
        let e = MarketingCaptureValidation.validate(values(MarketingClientModes.revision) {
            $0.revisionKind = "CHANNEL_ALLOCATION"; $0.reason = "Performance"; $0.effectiveFrom = "2026-11-26"
            $0.channelMoves = [.init(channelName: "Meta", amount: "-5000"), .init(channelName: "Google", amount: "4000")]
        })
        XCTAssertEqual(e["channelMoves"], "A channel transfer must net to zero.")
        XCTAssertEqual(MarketingCaptureValidation.rowFor(mode: MarketingClientModes.revision, key: "channel"), "channelMoves")
    }

    func testApprovalRejectNeedsReasonAndDelegateNeedsPerson() {
        let reject = MarketingCaptureValidation.validate(values(MarketingClientModes.approval) { $0.decisionAction = "REJECT"; $0.parentEventId = "a1" })
        XCTAssertEqual(reject["reason"], "Add a reason for this decision.")
        let delegate = MarketingCaptureValidation.validate(values(MarketingClientModes.approval) { $0.decisionAction = "DELEGATE"; $0.parentEventId = "a1" })
        XCTAssertEqual(delegate["delegateTo"], "Choose who decides instead.")
    }

    func testResultAllowsExplicitZeroAndOptionalParent() {
        let ok = MarketingCaptureValidation.validate(values(MarketingClientModes.result) {
            $0.channel = "Search Ads"
            $0.periodStart = "2026-11-01"
            $0.periodEnd = "2026-11-30"
            $0.asOf = "2026-11-20"
            $0.metricRows = [
                MarketingMetricRow(metricCode: "LEADS", value: ""),
                MarketingMetricRow(metricCode: "CTR", value: "0"),
            ]
            $0.parentEventId = "act-1"
        })
        XCTAssertTrue(ok.isEmpty)
        let empty = MarketingCaptureValidation.validate(values(MarketingClientModes.result) {
            $0.channel = "Search Ads"
            $0.periodStart = "2026-11-01"
            $0.periodEnd = "2026-11-30"
            $0.asOf = "2026-11-20"
            $0.metricRows = [MarketingMetricRow(metricCode: "LEADS", value: "")]
        })
        XCTAssertNotNil(empty["metricRows"])
    }

    func testRiskNeedsSeverity() {
        let e = MarketingCaptureValidation.validate(values(MarketingClientModes.update) { $0.updateLabel = "Risk"; $0.title = "Creative late" })
        XCTAssertEqual(e["severity"], "Choose a severity for this issue or risk.")
    }

    func testResultBlankIsNotMeasuredAndRoasNeedsAttribution() {
        let blank = MarketingCaptureValidation.validate(values(MarketingClientModes.result) {
            $0.channel = "Meta"; $0.periodStart = "2026-11-01"; $0.periodEnd = "2026-11-26"; $0.asOf = "2026-11-26"
        })
        XCTAssertNotNil(blank["metricRows"])
        let roas = MarketingCaptureValidation.validate(values(MarketingClientModes.result) {
            $0.channel = "Meta"; $0.periodStart = "2026-11-01"; $0.periodEnd = "2026-11-26"; $0.asOf = "2026-11-26"
            $0.metricRows = [MarketingMetricRow(metricCode: "ROAS", value: "3.2")]
        })
        XCTAssertEqual(roas["attributionModel"], "Select attribution model for sales / ROAS.")
    }

    // MARK: Date conflict

    func testDateConflictCardUntilConfirmed() {
        var v = values(MarketingClientModes.collection) {
            $0.occurredOn = "2026-11-26"; $0.conflictingDate = "2026-11-20"
        }
        let card = MarketingCaptureValidation.dateConflict(v)
        XCTAssertEqual(card?.title, "Review collection date")
        XCTAssertTrue(card?.body.contains("2026-11-20") == true)
        XCTAssertNotNil(MarketingCaptureValidation.validate(v)["dateConflict"])
        v.conflictConfirmed = true
        XCTAssertNil(MarketingCaptureValidation.dateConflict(v))
    }

    // MARK: Server errors

    func testServerMessageMapsToField() {
        XCTAssertEqual(MarketingCaptureValidation.fieldForMessage("That invoice number is already used in this campaign."), "invoiceNumber")
        XCTAssertEqual(MarketingCaptureValidation.fieldForMessage("A channel transfer must net to zero."), "channelMoves")
        XCTAssertNil(MarketingCaptureValidation.fieldForMessage("Something odd"))
    }

    func testFailurePrefersServerFieldErrorsAndForbiddenIsPermission() {
        let f = MarketingCaptureValidation.failure(APIErrorKind.validation("Bad input"), serverFieldErrors: ["amount": "Too much"])
        XCTAssertEqual(f.state, OperatingQaState.validation)
        XCTAssertEqual(f.fieldErrors, ["amount": "Too much"])
        XCTAssertEqual(MarketingCaptureValidation.failure(APIErrorKind.forbidden("No grant")).state, .permission)
        let mapped = MarketingCaptureValidation.failure(APIErrorKind.validation("That invoice number is already used in this campaign."))
        XCTAssertEqual(mapped.fieldErrors.keys.first, "invoiceNumber")
        XCTAssertEqual(mapped.message, "That invoice number is already used in this campaign.")
        let merged = MarketingCaptureValidation.inlineErrors(mode: MarketingClientModes.spend, client: [:], server: ["counterparty": "x"])
        XCTAssertEqual(merged, ["vendor": "x"])
    }

    func testFieldErrorsRegistryIsTakenOnce() {
        OperatingFieldErrorsRegistry.record(["amount": "Too much"], key: "k-test")
        XCTAssertEqual(OperatingFieldErrorsRegistry.take(key: "k-test"), ["amount": "Too much"])
        XCTAssertTrue(OperatingFieldErrorsRegistry.take(key: "k-test").isEmpty)
    }

    // MARK: Drafts + idempotency

    func testApprovalWithTargetDecides() {
        let s = MarketingClientDrafts.build(values(MarketingClientModes.approval) {
            $0.decisionAction = "CHANGES"; $0.parentEventId = "evt-1"; $0.reason = "Tighten copy"
        }, idempotencyKey: "K")
        guard case let .decide(eventId, decision, reason, key) = s else { return XCTFail("expected decide") }
        XCTAssertEqual(eventId, "evt-1")
        XCTAssertEqual(decision, "CHANGES_REQUESTED")
        XCTAssertEqual(reason, "Tighten copy")
        XCTAssertEqual(key, "K")
    }

    func testResultRowsShareKeyGroup() {
        let s = MarketingClientDrafts.build(values(MarketingClientModes.result) {
            $0.metricRows = [MarketingMetricRow(metricCode: "LEADS", value: "120"), MarketingMetricRow(metricCode: "CLICKS", value: ""),
                             MarketingMetricRow(metricCode: "CTR", value: "2.5")]
        }, idempotencyKey: "G")
        XCTAssertEqual(s.drafts.map(\.idempotencyKey), ["G", "G-r1"])
        XCTAssertEqual(s.drafts.map(\.metricCode), ["LEADS", "CTR"])
        XCTAssertEqual(s.drafts.last?.unit, "%")
    }

    func testSpendStatusMapsToPaymentStatus() {
        let s = MarketingClientDrafts.build(values(MarketingClientModes.spend) {
            $0.amount = "₹12,500"
            $0.spendStatus = "Part paid"
            $0.paidAmount = "4000"
            $0.vendor = "PixelCraft"
            $0.parentEventId = "act-1"
            $0.occurredOn = "2026-11-26"
        }, idempotencyKey: "S")
        XCTAssertEqual(s.drafts.first?.paymentState, "PART_PAID")
        XCTAssertEqual(s.drafts.first?.contract?.receivedAmount, "4000")
        XCTAssertEqual(s.drafts.first?.amount, "12500")
        XCTAssertEqual(s.drafts.first?.counterpartyName, "PixelCraft")
    }

    func testSaveFlowReusesKeyUntilSavedOrDiscarded() {
        var n = 0
        let flow = ClientMarketingSaveFlow(newKey: { n += 1; return "key-\(n)" })
        let scope = ClientMarketingSaveFlow.scope(mode: "spend", momentId: "m1")
        XCTAssertEqual(scope, "m1:SPEND")
        XCTAssertEqual(flow.keyFor(scope), "key-1")
        XCTAssertEqual(flow.keyFor(scope), "key-1", "retry reuses the draft key")
        flow.onSaved(scope)
        XCTAssertEqual(flow.keyFor(scope), "key-2", "rotates after a confirmed save")
        flow.discard(scope)
        XCTAssertEqual(flow.keyFor(scope), "key-3", "rotates after discard")
    }

    func testSubmitStopsAtFirstFailure() async {
        let flow = ClientMarketingSaveFlow()
        let s = MarketingClientSubmission.record([
            MarketingEventDraft(eventType: "RESULT", title: "a", idempotencyKey: "a"),
            MarketingEventDraft(eventType: "RESULT", title: "b", idempotencyKey: "b"),
            MarketingEventDraft(eventType: "RESULT", title: "c", idempotencyKey: "c"),
        ])
        var posted: [String] = []
        do {
            try await flow.submit(s, record: { d in
                if d.title == "b" { throw APIErrorKind.validation("rejected") }
                posted.append(d.title)
            }, decide: { _, _, _, _ in })
            XCTFail("expected throw")
        } catch {
            XCTAssertEqual(posted, ["a"])
        }
    }

    // MARK: QA copy

    func testMarketingQaCopySaysCampaign() {
        for state in [OperatingQaState.validation, .saving, .permission, .discard] {
            XCTAssertTrue(OperatingQaStates.marketing(state).body.contains("in this campaign"), "\(state)")
        }
    }
}
