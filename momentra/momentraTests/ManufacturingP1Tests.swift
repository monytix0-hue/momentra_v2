import XCTest
@testable import momentra

/// Phase 2 Batch 2 — Manufacturing P1 workflows (twin of Android `ManufacturingP1Test.kt`).
final class ManufacturingP1Tests: XCTestCase {
    private let at = "2026-11-27T10:00:00Z"

    private func body(_ request: ManufacturingWriteRequest) -> NSDictionary {
        let data = try! JSONEncoder().encode(request)
        return try! JSONSerialization.jsonObject(with: data) as! NSDictionary
    }

    private func contract(_ request: ManufacturingWriteRequest) -> NSDictionary {
        (body(request)["contract"] as? NSDictionary) ?? [:]
    }

    private func draft(_ mode: String, subtype: String = "MADE_TO_ORDER") -> ManufacturingDraft {
        var d = ManufacturingDraft(mode: mode, subtype: subtype)
        d.occurredAt = at
        return d
    }

    private func decode<T: Decodable>(_ type: T.Type, _ json: String) -> T {
        try! JSONDecoder().decode(T.self, from: Data(json.utf8))
    }

    private func row(_ id: String, _ type: String, extra: [String: Any] = [:]) -> OperatingActivityPayload {
        var obj: [String: Any] = ["id": id, "title": id, "eventType": type, "occurredAt": at]
        for (k, v) in extra { obj[k] = v }
        let data = try! JSONSerialization.data(withJSONObject: obj)
        return try! JSONDecoder().decode(OperatingActivityPayload.self, from: data)
    }

    private func master(_ id: String, kind: String, name: String, unit: String? = nil, payload: [String: Any]? = nil) -> OperatingMasterPayload {
        var obj: [String: Any] = ["id": id, "kind": kind, "name": name]
        if let unit { obj["unit"] = unit }
        if let payload { obj["payload"] = payload }
        let data = try! JSONSerialization.data(withJSONObject: obj)
        return try! JSONDecoder().decode(OperatingMasterPayload.self, from: data)
    }

    // MARK: Quote lifecycle

    func testQuoteCarriesValidUntilOnCreate() {
        var d = draft("QUOTATION")
        d.counterparty = "Acme"
        d.quotationStatus = "SENT"
        d.quoteValidUntil = "2026-12-15"
        let c = contract(ManufacturingPayload.build(d))
        XCTAssertEqual(c["quoteValidUntil"] as? String, "2026-12-15")
        XCTAssertEqual(c["quotationStatus"] as? String, "SENT")
        d.quoteValidUntil = "15/12/2026"
        XCTAssertNil(contract(ManufacturingPayload.build(d))["quoteValidUntil"])
    }

    func testReissueSupersedesWithNewValidity() {
        var d = draft("QUOTE_REVISE")
        d.parentId = "q-1"
        d.parentTitle = "Quote 12"
        d.counterparty = "Acme"
        d.quotationStatus = "SENT"
        d.quoteValidUntil = "2027-01-10"
        let request = ManufacturingPayload.build(d)
        XCTAssertNil(request.revisesEventId)
        let c = contract(request)
        XCTAssertEqual(c["supersedesQuotationId"] as? String, "q-1")
        XCTAssertEqual(c["quoteValidUntil"] as? String, "2027-01-10")
        XCTAssertNil(body(request)["parentEventId"])
        XCTAssertEqual(body(request)["counterpartyName"] as? String, "Acme")
    }

    func testRejectIsStatusPatchWithParentVersion() {
        var d = draft("QUOTE_REVISE")
        d.parentId = "q-1"
        d.parentTitle = "Quote 12"
        d.parentVersion = 5
        d.quotationStatus = "REJECTED"
        d.quoteValidUntil = "2027-01-10"
        let request = ManufacturingPayload.build(d)
        XCTAssertEqual(request.revisesEventId, "q-1")
        XCTAssertEqual(body(request)["expectedVersion"] as? Int, 5)
        XCTAssertNil(contract(request)["supersedesQuotationId"])
        XCTAssertNil(contract(request)["quoteValidUntil"])
    }

    func testExpiredBadgeIsReadTime() {
        let past = row("q-1", "CUSTOMER_ORDER", extra: ["quotationStatus": "SENT", "quoteValidUntil": "2026-11-20"])
        let future = row("q-2", "CUSTOMER_ORDER", extra: ["quotationStatus": "SENT", "quoteValidUntil": "2026-12-20"])
        let flagged = row("q-3", "CUSTOMER_ORDER", extra: ["quotationStatus": "EXPIRED"])
        let superseded = row("q-4", "CUSTOMER_ORDER", extra: ["quotationStatus": "SENT", "supersededByEventId": "q-5"])
        XCTAssertEqual(ManufacturingP1.quoteBadge(past, today: "2026-11-27"), "EXPIRED")
        XCTAssertEqual(ManufacturingP1.quoteBadge(future, today: "2026-11-27"), "SENT")
        XCTAssertEqual(ManufacturingP1.quoteBadge(flagged, today: "2026-11-27"), "EXPIRED")
        XCTAssertEqual(ManufacturingP1.quoteBadge(superseded, today: "2026-11-27"), "SUPERSEDED")
        XCTAssertNil(ManufacturingP1.quoteBadge(row("s", "SALE"), today: "2026-11-27"))
        XCTAssertEqual(ManufacturingP1.openQuotes([past, future, flagged, superseded]).map(\.id), ["q-1", "q-2", "q-3"])
    }

    // MARK: BOM / recipe

    func testBomPayloadRoundTripAndMerge() {
        let bom = [ManufacturingBomLine(materialMasterId: "m-1", materialName: "Steel", qtyPerUnit: "2.50", unit: "kg")]
        let extras = ManufacturingP1.masterPayloadExtras(kind: "PRODUCT", reorderPoint: "10", minStock: "", bom: bom)
        let merged = DistributionMasterExtras.merge(existing: ["category": "Brackets", "minStock": 3], extras: extras)
        XCTAssertEqual(merged["reorderPoint"], .number(10))
        XCTAssertNil(merged["minStock"])
        XCTAssertEqual(merged["category"], .string("Brackets"))
        XCTAssertEqual(merged["bom"], .objects([["materialMasterId": "m-1", "materialName": "Steel", "qtyPerUnit": "2.5", "unit": "kg"]]))
        let json = String(data: try! JSONEncoder().encode(merged["bom"]!), encoding: .utf8)!
        XCTAssertTrue(json.contains("\"qtyPerUnit\":\"2.5\""))
        // A MATERIAL never carries a BOM.
        XCTAssertNil(ManufacturingP1.masterPayloadExtras(kind: "MATERIAL", reorderPoint: "", minStock: "", bom: bom)["bom"]!)
        // Stored numbers read back as editable lines and survive an unrelated edit.
        let stored: [String: Any] = ["bom": [["materialMasterId": "m-1", "materialName": "Steel", "qtyPerUnit": 2.5, "unit": "kg"]], "reorderPoint": 10]
        XCTAssertEqual(ManufacturingP1.bomFromPayload(stored), [ManufacturingBomLine(materialMasterId: "m-1", materialName: "Steel", qtyPerUnit: "2.5", unit: "kg")])
        XCTAssertEqual(ManufacturingP1.readPayloadDecimal(stored, "reorderPoint"), "10")
        XCTAssertNotNil(DistributionMasterExtras.merge(existing: stored, extras: [:])["bom"])
    }

    func testMasterExtrasValidation() {
        XCTAssertTrue(ManufacturingP1.validateMasterExtras(kind: "SKU", reorderPoint: "5", minStock: "2", bom: [ManufacturingBomLine(materialMasterId: "m-1", materialName: "S", qtyPerUnit: "1")]).isEmpty)
        XCTAssertEqual(Set(ManufacturingP1.validateMasterExtras(kind: "SKU", reorderPoint: "-1", minStock: "x", bom: []).keys), ["reorderPoint", "minStock"])
        XCTAssertNotNil(ManufacturingP1.validateMasterExtras(kind: "MATERIAL", reorderPoint: "", minStock: "", bom: [ManufacturingBomLine(materialMasterId: "m-1", materialName: "S", qtyPerUnit: "1")])["bom"])
        XCTAssertNotNil(ManufacturingP1.validateMasterExtras(kind: "SKU", reorderPoint: "", minStock: "", bom: [ManufacturingBomLine(materialMasterId: "m-1", materialName: "S", qtyPerUnit: "0")])["bom"])
        XCTAssertEqual(ManufacturingP1.masterKinds, ["SKU", "PRODUCT", "MATERIAL", "CONSUMABLE"])
    }

    func testDetailedBatchPrefillsConsumptionWithMasterId() {
        let product = master("p-1", kind: "PRODUCT", name: "Bracket", payload: ["bom": [["materialMasterId": "m-1", "materialName": "Steel", "qtyPerUnit": 2.5, "unit": "kg"]]])
        let bom = ManufacturingP1.bomForProduct([product], productMasterId: nil, productName: "bracket")
        let lines = ManufacturingP1.prefillConsumption(bom, outputQuantity: "4")
        XCTAssertEqual(lines, [OperatingConsumptionLineInput(itemName: "Steel", quantity: "10", unit: "kg", masterId: "m-1")])
        XCTAssertTrue(ManufacturingP1.prefillConsumption(bom, outputQuantity: "0").isEmpty)
        var d = draft("PRODUCTION", subtype: "STANDARD_PRODUCTION")
        d.entryChoice = ManufacturingPayload.detailedBatch
        d.itemName = "Bracket"
        d.quantity = "4"
        d.acceptedQuantity = "4"
        d.productMasterId = "p-1"
        d.consumptionLines = lines
        let c = contract(ManufacturingPayload.build(d))
        XCTAssertEqual(((c["consumptionLines"] as? [NSDictionary])?.first?["masterId"]) as? String, "m-1")
        XCTAssertEqual(c["productMasterId"] as? String, "p-1")
    }

    func testShortageWarningBeforeSave() {
        let projection = ManufacturingProjectionPayload(stock: [ManufacturingStockPayload(item: "Steel", unit: "kg", onHand: 6, masterId: "m-1")])
        let warnings = ManufacturingP1.shortageWarnings(projection, lines: [
            OperatingConsumptionLineInput(itemName: "Steel", quantity: "10", unit: "kg", masterId: "m-1"),
            OperatingConsumptionLineInput(itemName: "Unknown", quantity: "3", unit: "kg"),
        ])
        XCTAssertEqual(warnings, ["Steel: short 4 kg (need 10 kg, on hand 6 kg)"])
    }

    // MARK: Work orders, job status, order cancel

    func testStandardWorkOrderIsPlannedUpdate() {
        var d = draft("ORDER", subtype: "STANDARD_PRODUCTION")
        d.action = ManufacturingP1.actionWorkOrder
        d.title = "WO-12 Brackets"
        d.parentId = "ord-1"
        d.quantity = "50"
        d.locationMasterId = "wh-1"
        XCTAssertTrue(ManufacturingPayload.validate(d).isEmpty)
        let request = ManufacturingPayload.build(d)
        let b = body(request)
        XCTAssertEqual(b["eventType"] as? String, "UPDATE")
        XCTAssertEqual(b["title"] as? String, "WO-12 Brackets")
        XCTAssertEqual(b["parentEventId"] as? String, "ord-1")
        XCTAssertEqual(contract(request)["productionStatus"] as? String, "PLANNED")
        XCTAssertNil(contract(request)["updateType"])
        XCTAssertEqual(contract(request)["locationMasterId"] as? String, "wh-1")
        var blank = draft("ORDER", subtype: "STANDARD_PRODUCTION")
        blank.action = ManufacturingP1.actionWorkOrder
        XCTAssertFalse(ManufacturingPayload.validate(blank).isEmpty)
    }

    func testWorkOrdersAreOpenProductionParents() {
        let rows = [
            row("wo-1", "UPDATE", extra: ["productionStatus": "PLANNED"]),
            row("st-1", "UPDATE", extra: ["productionStatus": "IN_PROGRESS", "parentEventId": "wo-1"]),
            row("wo-2", "UPDATE", extra: ["productionStatus": "PLANNED", "jobStatus": "COMPLETED"]),
            row("wo-3", "UPDATE", extra: ["productionStatus": "IN_PROGRESS", "autoOpened": true]),
            row("o-9", "CUSTOMER_ORDER", extra: ["orderStatus": "CANCELLED"]),
        ]
        let ids = Set(ManufacturingP1.openProductionParents(rows, subtype: "STANDARD_PRODUCTION").map(\.id))
        XCTAssertTrue(ids.isSuperset(of: ["wo-1", "wo-3"]))
        XCTAssertFalse(ids.contains("wo-2"))
        XCTAssertFalse(ids.contains("o-9"))
        XCTAssertEqual(Set(ManufacturingP1.openWorkOrders(rows).map(\.id)), ["wo-1", "wo-3"])
    }

    func testJobStatusSendsStatusAndOnlyAllowedMoves() {
        var d = draft("JOB_STATUS")
        d.parentId = "wo-1"
        d.productionStatusChoice = "In progress"
        let c = contract(ManufacturingPayload.build(d))
        XCTAssertEqual(c["updateType"] as? String, "STATUS")
        XCTAssertEqual(c["productionStatus"] as? String, "IN_PROGRESS")
        XCTAssertEqual(ManufacturingP1.allowedStatusChoices(row("wo-1", "UPDATE", extra: ["productionStatus": "PLANNED"])), ["In progress", "On hold", "Blocked", "Cancelled"])
        XCTAssertEqual(ManufacturingP1.allowedStatusChoices(row("j", "UPDATE", extra: ["jobStatus": "IN_PROGRESS"])), ["Completed", "On hold", "Blocked", "Cancelled"])
        XCTAssertTrue(ManufacturingP1.allowedStatusChoices(row("j", "UPDATE", extra: ["jobStatus": "COMPLETED"])).isEmpty)
    }

    func testOrderCancelPatchesOrderStatusCancelled() {
        var d = draft("JOB_STATUS")
        d.action = ManufacturingP1.actionCancelOrder
        d.parentId = "ord-1"
        d.parentTitle = "Acme · 50 brackets"
        d.parentVersion = 2
        let request = ManufacturingPayload.build(d)
        XCTAssertEqual(request.revisesEventId, "ord-1")
        let b = body(request)
        XCTAssertEqual(b["eventType"] as? String, "CUSTOMER_ORDER")
        XCTAssertEqual(b["title"] as? String, "Acme · 50 brackets")
        XCTAssertEqual(b["expectedVersion"] as? Int, 2)
        XCTAssertNil(b["parentEventId"])
        XCTAssertEqual(contract(request)["orderStatus"] as? String, "CANCELLED")
        var none = draft("ORDER", subtype: "STANDARD_PRODUCTION")
        none.action = ManufacturingP1.actionCancelOrder
        XCTAssertNotNil(ManufacturingPayload.validate(none)[ManufacturingCapture.fieldParent])
    }

    func testClosedOrdersLeavePickersAndSearchFilters() {
        let rows = [
            row("o-1", "CUSTOMER_ORDER", extra: ["status": "CONFIRMED"]),
            row("o-2", "CUSTOMER_ORDER", extra: ["orderStatus": "CANCELLED"]),
            row("o-3", "CUSTOMER_ORDER", extra: ["quotationStatus": "SENT"]),
        ]
        XCTAssertEqual(ManufacturingP1.openOrders(rows).map(\.id), ["o-1"])
        let many = (1...8).map { i in row("o-\(i)", "CUSTOMER_ORDER", extra: ["counterpartyName": i == 4 ? "Zen Ltd" : "Acme"]) }
        XCTAssertTrue(ManufacturingP1.showSearch(many))
        XCTAssertEqual(ManufacturingP1.search(many, query: "zen").map(\.id), ["o-4"])
    }

    // MARK: Challan + advance

    func testChallanReprintListsItemizedDeliveriesAndRendersBatches() {
        let rows = [
            row("d-1", "DELIVERY", extra: ["entryMode": "ITEMIZED", "quantity": "5"]),
            row("d-2", "DELIVERY", extra: ["entryMode": "QUICK"]),
            row("d-3", "DELIVERY", extra: ["entryMode": "ITEMIZED", "quantity": "1", "status": "VOIDED"]),
            row("s-1", "SALE"),
        ]
        XCTAssertEqual(ManufacturingP1.reprintSources(rows, kind: "CHALLAN").map(\.id), ["d-1"])
        XCTAssertEqual(ManufacturingP1.reprintKind("Challan"), "CHALLAN")
        XCTAssertEqual(ManufacturingP1.reprintKind("Job Card"), "JOB_CARD")
        let doc = decode(OperatingDocumentPayload.self, """
        {"kind":"CHALLAN","eventId":"d-1","momentId":"m","documentNumber":"DC-0007","issuedAt":"\(at)",
         "lines":[{"itemName":"Bracket","quantity":"5","unit":"pcs","batchNumber":"B-11"}],
         "challan":{"deliveryStatus":"DISPATCHED","orderId":"o-1","customerName":"Acme","batchNumbers":["B-11"],"lines":[]}}
        """)
        let lines = ManufacturingP1.challanLines(doc)
        XCTAssertEqual(lines.first, "Challan DC-0007")
        XCTAssertTrue(lines.contains("Batches B-11"))
        XCTAssertTrue(lines.contains("Bracket · 5 pcs · Batch B-11"))
    }

    func testApplyAdvanceSendsParentAllocationsAndFlag() {
        var d = draft("COLLECTION")
        d.amount = "2000"
        d.parentCounterparty = "Acme"
        d.applyAdvance = true
        d.advanceId = "adv-1"
        d.allocationSaleId = "sale-9"
        XCTAssertTrue(ManufacturingPayload.validate(d).isEmpty)
        let request = ManufacturingPayload.build(d)
        XCTAssertEqual(body(request)["parentEventId"] as? String, "adv-1")
        let c = contract(request)
        XCTAssertEqual(c["advanceApplied"] as? Bool, true)
        let alloc = (c["allocations"] as? [NSDictionary])?.first
        XCTAssertEqual(alloc?["sourceId"] as? String, "sale-9")
        XCTAssertEqual(alloc?["amount"] as? String, "2000.00")
        d.allocationSaleId = nil
        XCTAssertNotNil(ManufacturingPayload.validate(d)[ManufacturingP1.fieldAllocations])
        let rows = [
            row("ord-1", "CUSTOMER_ORDER", extra: ["status": "CONFIRMED"]),
            row("adv-1", "COLLECTION", extra: ["amount": "5000", "parentEventId": "ord-1"]),
            row("app-1", "COLLECTION", extra: ["amount": "5000", "parentEventId": "adv-1"]),
            row("adv-2", "COLLECTION", extra: ["amount": "3000"]),
            row("sale-9", "SALE", extra: ["amount": "9000", "paymentStatus": "PENDING"]),
        ]
        XCTAssertEqual(ManufacturingP1.advanceSources(rows).map(\.id), ["adv-2"])
        XCTAssertEqual(ManufacturingP1.openInvoices(rows).map(\.id), ["sale-9"])
    }

    // MARK: Batch / location

    func testBatchAndLocationRideOnProductionSaleAndDelivery() {
        var p = draft("PRODUCTION", subtype: "STANDARD_PRODUCTION")
        p.quantity = "10"
        p.batchNumber = "B-11"
        p.batchMasterId = "bm-1"
        p.locationMasterId = "wh-1"
        let pc = contract(ManufacturingPayload.build(p))
        XCTAssertEqual(pc["batchNumber"] as? String, "B-11")
        XCTAssertEqual(pc["batchMasterId"] as? String, "bm-1")
        XCTAssertEqual(pc["locationMasterId"] as? String, "wh-1")
        var s = draft("SALE", subtype: "STANDARD_PRODUCTION")
        s.amount = "900"
        s.itemName = "Bracket"
        s.quantity = "3"
        s.batchNumber = "B-11"
        s.locationMasterId = "wh-1"
        let sale = body(ManufacturingPayload.build(s))
        XCTAssertEqual(((sale["lines"] as? [NSDictionary])?.first?["batchNumber"]) as? String, "B-11")
        XCTAssertEqual((sale["contract"] as? NSDictionary)?["locationMasterId"] as? String, "wh-1")
        var itemized = draft("DELIVERY", subtype: "STANDARD_PRODUCTION")
        itemized.parentId = "o-1"
        itemized.quantity = "3"
        itemized.batchNumber = "B-11"
        XCTAssertEqual(contract(ManufacturingPayload.build(itemized))["batchNumber"] as? String, "B-11")
        var quick = itemized
        quick.quantity = ""
        quick.locationMasterId = "wh-1"
        XCTAssertNil(contract(ManufacturingPayload.build(quick))["batchNumber"])
        XCTAssertEqual(contract(ManufacturingPayload.build(quick))["locationMasterId"] as? String, "wh-1")
    }

    // MARK: Projection / widget decoding + View-all

    func testProjectionAndWidgetManufacturingDecodeAndRender() {
        let block = decode(ManufacturingProjectionPayload.self, """
        {"quotes":{"open":2,"openValue":"12000.00","expired":1,"superseded":0,"validityDays":15},
         "stock":[{"item":"Steel","unit":"kg","onHand":6,"masterId":"m-1"}],
         "lowStock":[{"masterId":"m-1","name":"Steel","unit":"kg","onHand":6,"reorderPoint":10,"minStock":null,"severity":"LOW"}],
         "warehouses":[{"locationId":"wh-1","locationName":"Main","positions":[{"item":"Steel","unit":"kg","onHand":6}]}],
         "shortages":[{"jobId":"wo-1","productName":"Bracket","plannedQuantity":4,"lines":[{"materialMasterId":"m-1","materialName":"Steel","unit":"kg","required":10,"onHand":6,"shortage":4}]}],
         "costing":{"materials":[],"batches":[],"sales":[],"jobs":[],"totals":{"materialCost":"500.00","expenseCost":null,"revenue":"900.00","cogs":"500.00","grossMargin":"400.00","grossMarginPercent":44.44}}}
        """)
        XCTAssertEqual(block.lowStock.first?.reorderPoint, 10)
        XCTAssertNil(block.lowStock.first?.minStock)
        let l04 = ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("L04", block: block), currency: "INR")
        XCTAssertEqual(l04.map(\.title), ["Low stock", "Material shortages", "Batch yield & cost"])
        XCTAssertEqual(l04[0].rows.first?.value, "On hand 6 kg · reorder 10 kg · min —")
        XCTAssertEqual(l04[2].rows.first?.value, "Not recorded")
        let l01 = ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("L01", block: block), currency: "INR")
        XCTAssertEqual(l01.map(\.title), ["Warehouses", "Costing"])
        XCTAssertEqual(l01[1].rows.first { $0.label == "Linked expenses" }?.value, "Not recorded")
        XCTAssertEqual(l01[1].rows.first { $0.label == "Gross margin %" }?.value, "44.4%")
        XCTAssertEqual(ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("P02", block: block), currency: "INR").map(\.title), ["Costing", "Job P&L"])
        XCTAssertEqual(ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("P04", block: block), currency: "INR").map(\.title), ["Low stock", "Material shortages"])
        XCTAssertEqual(ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("M03", block: block), currency: "INR").map(\.title), ["Warehouses"])
        XCTAssertEqual(ManufacturingP1.detailSections(ManufacturingP1.detailFromProjection("M04", block: block), currency: "INR").map(\.title), ["Quotes", "Job P&L"])
        XCTAssertNil(ManufacturingP1.detailFromProjection("L02", block: block))
        XCTAssertEqual(ManufacturingP1.boardChips(block, mto: true), ["Open quotes 2", "Expired 1", "Low stock 1", "Shortages 1", "Warehouses 1"])
        XCTAssertEqual(ManufacturingP1.boardChips(block, mto: false), ["Low stock 1", "Shortages 1", "Warehouses 1"])
        XCTAssertTrue(ManufacturingP1.boardChips(nil, mto: true).isEmpty)

        let sources = decode(WidgetSourcesPayload.self, """
        {"widgetId":"M04","formula":"","coverage":"FULL","sources":[],"manufacturing":{"quotes":{"open":0,"openValue":null,"expired":null}}}
        """)
        let quotes = ManufacturingP1.detailSections(sources.manufacturing, currency: "INR")
        XCTAssertEqual(quotes.count, 1)
        XCTAssertEqual(quotes[0].rows.first { $0.label == "Open quote value" }?.value, "Not recorded")
        XCTAssertEqual(quotes[0].rows.first { $0.label == "Expired" }?.value, "—")
    }
}
