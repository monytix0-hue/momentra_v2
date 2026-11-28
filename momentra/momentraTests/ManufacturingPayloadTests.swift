import XCTest
@testable import momentra

/// Exact send-payload assertions for Manufacturing writes (Batch 1 backend wire contract).
final class ManufacturingPayloadTests: XCTestCase {
    private let at = "2026-11-27T10:00:00Z"

    private func body(_ request: ManufacturingWriteRequest) -> NSDictionary {
        let data = try! JSONEncoder().encode(request)
        return try! JSONSerialization.jsonObject(with: data) as! NSDictionary
    }

    private func assertBody(_ request: ManufacturingWriteRequest, _ expected: [String: Any], file: StaticString = #filePath, line: UInt = #line) {
        let actual = body(request)
        XCTAssertEqual(actual, expected as NSDictionary, "\(actual)", file: file, line: line)
    }

    private func draft(_ mode: String, subtype: String = "STANDARD_PRODUCTION") -> ManufacturingDraft {
        var d = ManufacturingDraft(mode: mode, subtype: subtype)
        d.occurredAt = at
        return d
    }

    private func row(
        id: String,
        type: String,
        quotationStatus: String? = nil,
        status: String? = nil,
        approvalStatus: String? = nil,
        version: Int? = nil
    ) -> OperatingActivityPayload {
        var obj: [String: Any] = ["id": id, "title": "Row \(id)", "eventType": type, "occurredAt": at]
        if let quotationStatus { obj["quotationStatus"] = quotationStatus }
        if let status { obj["status"] = status }
        if let approvalStatus { obj["approvalStatus"] = approvalStatus }
        if let version { obj["version"] = version }
        let data = try! JSONSerialization.data(withJSONObject: obj)
        return try! JSONDecoder().decode(OperatingActivityPayload.self, from: data)
    }

    func testDetailedBatchSendsItemizedAcceptedRejectedScrapAndConsumption() {
        var d = draft("PRODUCTION")
        d.entryChoice = ManufacturingPayload.detailedBatch
        d.itemName = "Bracket"
        d.quantity = "100"
        d.acceptedQuantity = "95"
        d.rejectedQuantity = "3"
        d.scrapQuantity = "2"
        d.unit = "pcs"
        d.parentId = "wo-1"
        d.productionStatusChoice = "Completed"
        d.consumptionLines = [
            OperatingConsumptionLineInput(itemName: "Steel", quantity: "20", unit: "kg"),
            OperatingConsumptionLineInput(itemName: "  ", quantity: "", unit: ""),
        ]
        XCTAssertTrue(ManufacturingPayload.validate(d).isEmpty)
        assertBody(ManufacturingPayload.build(d), [
            "eventType": "PRODUCTION",
            "title": "Bracket",
            "occurredAt": at,
            "parentEventId": "wo-1",
            "quantity": "100",
            "unit": "pcs",
            "rejectedQuantity": "3",
            "contract": [
                "entryMode": "ITEMIZED",
                "acceptedQuantity": "95",
                "scrapQuantity": "2",
                "productionStatus": "COMPLETED",
                "consumptionLines": [["itemName": "Steel", "quantity": "20", "unit": "kg"]],
            ],
        ])
    }

    func testQuickOutputSendsQuickEntryOnly() {
        var d = draft("PRODUCTION")
        d.itemName = "Bracket"
        d.quantity = "40"
        d.acceptedQuantity = "39"
        d.scrapQuantity = "1"
        assertBody(ManufacturingPayload.build(d), [
            "eventType": "PRODUCTION",
            "title": "Bracket",
            "occurredAt": at,
            "quantity": "40",
            "contract": ["entryMode": "QUICK", "productionStatus": "IN_PROGRESS"],
        ])
    }

    func testDetailedBatchRequiresProductAndAcceptedQuantity() {
        var d = draft("PRODUCTION")
        d.entryChoice = ManufacturingPayload.detailedBatch
        let errors = ManufacturingPayload.validate(d)
        XCTAssertNotNil(errors[ManufacturingPayload.fieldTitle])
        XCTAssertNotNil(errors[ManufacturingPayload.fieldAccepted])
    }

    func testReworkPostsStockWithReworkDisposition() {
        var d = draft("REWORK")
        d.itemName = "Bracket"
        d.quantity = "5"
        d.unit = "pcs"
        d.parentId = "run-1"
        d.dispositionChoice = "Rework"
        assertBody(ManufacturingPayload.build(d), [
            "eventType": "STOCK",
            "title": "Bracket",
            "occurredAt": at,
            "parentEventId": "run-1",
            "quantity": "5",
            "unit": "pcs",
            "contract": ["stockDisposition": "REWORK"],
        ])
    }

    func testConfirmWritesNewAcceptedOrderThatSupersedesTheQuoteWithoutSelfParent() {
        var d = draft("CONFIRM", subtype: "MADE_TO_ORDER")
        d.parentId = "q-1"
        d.parentTitle = "Quote 12"
        d.parentCounterparty = "Acme"
        d.parentVersion = 3
        d.quantity = "10"
        d.unit = "pcs"
        let request = ManufacturingPayload.build(d)
        XCTAssertNil(request.revisesEventId)
        assertBody(request, [
            "eventType": "CUSTOMER_ORDER",
            "title": "Quote 12",
            "occurredAt": at,
            "counterpartyName": "Acme",
            "quantity": "10",
            "unit": "pcs",
            "contract": ["quotationStatus": "ACCEPTED", "supersedesQuotationId": "q-1"],
        ])
    }

    func testQuoteReviseSendsCustomerOrderWithRevisedValueAndStatus() {
        var d = draft("QUOTE_REVISE", subtype: "MADE_TO_ORDER")
        d.parentId = "q-1"
        d.parentTitle = "Quote 12"
        d.amount = "1,25,000"
        d.quotationStatus = "EXPIRED"
        d.expectedVersion = 4
        let request = ManufacturingPayload.build(d)
        XCTAssertEqual(request.revisesEventId, "q-1")
        assertBody(request, [
            "eventType": "CUSTOMER_ORDER",
            "title": "Quote 12",
            "amount": "125000",
            "expectedVersion": 4,
            "contract": ["quotationStatus": "EXPIRED"],
        ])
    }

    func testOpenJobPostsPlannedUpdate() {
        var d = draft("OPEN_JOB", subtype: "MADE_TO_ORDER")
        d.title = "Open job"
        d.parentId = "ord-1"
        assertBody(ManufacturingPayload.build(d), [
            "eventType": "UPDATE",
            "title": "Open job",
            "occurredAt": at,
            "parentEventId": "ord-1",
            "contract": ["productionStatus": "PLANNED"],
        ])
    }

    func testStandardWorkOrderPostsCustomerOrder() {
        var d = draft("ORDER")
        d.title = "WO 7"
        d.counterparty = "Acme"
        d.amount = "9000"
        let b = body(ManufacturingPayload.build(d))
        XCTAssertEqual(b["eventType"] as? String, "CUSTOMER_ORDER")
        XCTAssertNil(b["contract"])
        XCTAssertNil(b["parentEventId"])
    }

    func testItemizedSaleSendsPaymentStateAndLinesNeverPaymentStatus() {
        var d = draft("SALE")
        d.title = "Invoice"
        d.amount = "5000"
        d.counterparty = "Acme"
        d.paymentChoice = "Part paid"
        d.paidNow = "2000"
        d.itemName = "Bracket"
        d.quantity = "10"
        d.unit = "pcs"
        XCTAssertTrue(ManufacturingPayload.validate(d).isEmpty)
        assertBody(ManufacturingPayload.build(d), [
            "eventType": "SALE",
            "title": "Invoice",
            "amount": "5000",
            "counterpartyName": "Acme",
            "occurredAt": at,
            "lines": [["itemName": "Bracket", "quantity": "10", "unit": "pcs"]],
            "contract": ["entryMode": "ITEMIZED", "paymentState": "PART_PAID", "receivedAmount": "2000"],
        ])
    }

    func testQuickSalePayLaterAndReceivedMapping() {
        var d = draft("SALE")
        d.title = "Invoice"
        d.amount = "800"
        d.counterparty = "Acme"
        d.paymentChoice = "Pay later"
        assertBody(ManufacturingPayload.build(d), [
            "eventType": "SALE",
            "title": "Invoice",
            "amount": "800",
            "counterpartyName": "Acme",
            "occurredAt": at,
            "contract": ["entryMode": "QUICK", "paymentState": "PAY_LATER"],
        ])
        XCTAssertEqual(ManufacturingPayload.salePaymentState("Received"), "RECEIVED")
        XCTAssertEqual(ManufacturingPayload.salePaymentState("UNPAID"), "PAY_LATER")
        XCTAssertEqual(ManufacturingPayload.salePaymentState("PARTIAL"), "PART_PAID")
    }

    func testPurchaseSendsPaymentStateAndReceiptState() {
        var d = draft("PURCHASE")
        d.title = "Steel"
        d.amount = "12000"
        d.counterparty = "Tata Steel"
        d.paymentChoice = "Pay later"
        d.receiptChoice = "Part received"
        d.quantityReceived = "40"
        XCTAssertTrue(ManufacturingPayload.validate(d).isEmpty)
        assertBody(ManufacturingPayload.build(d), [
            "eventType": "PURCHASE",
            "title": "Steel",
            "amount": "12000",
            "counterpartyName": "Tata Steel",
            "occurredAt": at,
            "contract": [
                "entryMode": "QUICK",
                "paymentState": "PAY_LATER",
                "receiptState": "PART_RECEIVED",
                "quantityReceived": "40",
            ],
        ])
        var paid = draft("PURCHASE")
        paid.paymentChoice = ManufacturingPayload.defaultPaymentChoice(mode: "PURCHASE")
        let contract = body(ManufacturingPayload.build(paid))["contract"] as? NSDictionary
        XCTAssertEqual(contract?["paymentState"] as? String, "PAID")
        XCTAssertEqual(contract?["receiptState"] as? String, "RECEIVED")
    }

    func testDeliveryAlwaysSendsDeliveryStatus() {
        var d = draft("DELIVERY")
        d.title = "Dispatch 1"
        d.parentId = "so-1"
        d.deliveryStatusChoice = "Dispatched"
        assertBody(ManufacturingPayload.build(d), [
            "eventType": "DELIVERY",
            "title": "Dispatch 1",
            "occurredAt": at,
            "parentEventId": "so-1",
            "contract": ["entryMode": "QUICK", "deliveryStatus": "DISPATCHED"],
        ])
        var itemized = draft("DELIVERY")
        itemized.title = "Dispatch 2"
        itemized.parentId = "so-1"
        itemized.quantity = "10"
        itemized.unit = "pcs"
        assertBody(ManufacturingPayload.build(itemized), [
            "eventType": "DELIVERY",
            "title": "Dispatch 2",
            "occurredAt": at,
            "parentEventId": "so-1",
            "quantity": "10",
            "unit": "pcs",
            "contract": ["entryMode": "ITEMIZED", "deliveryStatus": "DELIVERED"],
        ])
    }

    func testStockAndTransferSendBackendStockFields() {
        var stock = draft("STOCK")
        stock.itemName = "Steel"
        stock.quantity = "50"
        stock.stockActionChoice = "Add"
        stock.stockReason = "opening"
        let s = body(ManufacturingPayload.build(stock))
        XCTAssertEqual(s["contract"] as? NSDictionary, ["stockAction": "ADD", "stockReason": "opening"] as NSDictionary)
        var transfer = draft("TRANSFER")
        transfer.itemName = "WIP"
        transfer.transferFromName = "Line 1"
        transfer.transferToName = "Store"
        XCTAssertNotNil(ManufacturingPayload.validate(transfer)[ManufacturingPayload.fieldQuantity])
    }

    func testReprintListsPostedSalesOnlyAndNoChallan() {
        let rows = [
            row(id: "s-1", type: "SALE"),
            row(id: "s-2", type: "SALE", approvalStatus: "PENDING"),
            row(id: "s-3", type: "SALE", status: "CANCELLED"),
            row(id: "i-1", type: "INVOICE"),
            row(id: "p-1", type: "PURCHASE"),
            row(id: "v-1", type: "SERVICE"),
            row(id: "j-1", type: "CUSTOMER_ORDER"),
            row(id: "o-1", type: "ORDER"),
        ]
        XCTAssertEqual(ManufacturingCapture.reprintSources(rows, kind: "INVOICE").map(\.id), ["s-1", "i-1"])
        XCTAssertEqual(ManufacturingCapture.reprintSources(rows, kind: "JOB_CARD").map(\.id), ["j-1"])
        XCTAssertEqual(ManufacturingCapture.reprintKind("Challan"), "INVOICE")
        XCTAssertEqual(ManufacturingPayload.reprintKinds, ["INVOICE", "JOB_CARD", "CHALLAN"])
    }

    func testStandardParentListsNeverUseLegacyOrder() {
        let rows = [
            row(id: "o-1", type: "ORDER"),
            row(id: "wo-1", type: "CUSTOMER_ORDER"),
            row(id: "q-1", type: "CUSTOMER_ORDER", quotationStatus: "SENT"),
            row(id: "run-1", type: "PRODUCTION"),
            row(id: "u-1", type: "UPDATE"),
            row(id: "wo-x", type: "CUSTOMER_ORDER", status: "CANCELLED"),
        ]
        XCTAssertEqual(ManufacturingCapture.productionParents(rows, subtype: "STANDARD_PRODUCTION").map(\.id), ["wo-1", "run-1"])
        XCTAssertEqual(ManufacturingCapture.holdParents(rows, subtype: "STANDARD_PRODUCTION").map(\.id), ["wo-1", "q-1", "run-1", "u-1"])
        XCTAssertFalse(ManufacturingCapture.holdParents(rows, subtype: "MADE_TO_ORDER").contains { $0.eventType == "ORDER" })
    }

    func testStatusAndDispositionCodesAlignWithBackend() {
        XCTAssertEqual(
            ManufacturingPayload.productionStatusChoices.compactMap { ManufacturingCapture.productionStatus($0) }.sorted(),
            ManufacturingPayload.productionStatusCodes.sorted()
        )
        XCTAssertEqual(
            ManufacturingCapture.dispositionChoices.compactMap { ManufacturingCapture.dispositionCode($0) }.sorted(),
            ManufacturingPayload.stockDispositionCodes.sorted()
        )
    }

    func testEditSendsExpectedVersionAndNeverSelfParent() {
        var d = draft("SALE")
        d.title = "Invoice"
        d.amount = "500"
        d.revisesEventId = "s-1"
        d.parentId = "s-1"
        d.expectedVersion = 7
        let request = ManufacturingPayload.build(d)
        let b = body(request)
        XCTAssertEqual(request.revisesEventId, "s-1")
        XCTAssertEqual(b["expectedVersion"] as? Int, 7)
        XCTAssertNil(b["parentEventId"])
        XCTAssertNil(b["revisesEventId"])
        XCTAssertNil(b["paymentStatus"])
        var fresh = draft("SALE")
        fresh.expectedVersion = 7
        XCTAssertNil(body(ManufacturingPayload.build(fresh))["expectedVersion"])
    }

    func testVoidCarriesVersionAndConflictMessagesStayClean() {
        let request = ManufacturingPayload.voidRequest(row(id: "p-1", type: "PURCHASE", version: 2))
        XCTAssertEqual(request.revisesEventId, "p-1")
        let b = body(request)
        XCTAssertEqual(b["activityStatus"] as? String, "CANCELLED")
        XCTAssertEqual(b["expectedVersion"] as? Int, 2)
        XCTAssertEqual(
            ManufacturingPayload.saveFailureMessage(APIErrorKind.conflict("VERSION_CONFLICT")),
            ManufacturingPayload.versionConflictMessage
        )
        let block = "Void the linked receipt first — 2 live records depend on this."
        XCTAssertEqual(ManufacturingPayload.saveFailureMessage(APIErrorKind.conflict(block)), block)
    }
}
