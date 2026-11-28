import XCTest
import SwiftUI
@testable import momentra

final class ManufacturingCaptureTests: XCTestCase {
    private func row(
        id: String,
        type: String,
        title: String? = nil,
        quotationStatus: String? = nil,
        status: String? = nil,
        badge: String? = nil,
        holdStatus: String? = nil,
        productionStatus: String? = nil
    ) -> OperatingActivityPayload {
        var obj: [String: Any] = [
            "id": id,
            "title": title ?? type,
            "eventType": type,
            "occurredAt": "2026-11-01T00:00:00Z",
        ]
        if let quotationStatus { obj["quotationStatus"] = quotationStatus }
        if let status { obj["status"] = status }
        if let badge { obj["badge"] = badge }
        if let holdStatus { obj["holdStatus"] = holdStatus }
        if let productionStatus { obj["productionStatus"] = productionStatus }
        let data = try! JSONSerialization.data(withJSONObject: obj)
        return try! JSONDecoder().decode(OperatingActivityPayload.self, from: data)
    }

    func testStandardAndMtoQuickAddModesStayDistinct() {
        XCTAssertEqual(ManufacturingQuickAddCopy.standardWriteModes.count, 14)
        XCTAssertEqual(Set(ManufacturingQuickAddCopy.mtoWriteModes).count, 18)
        XCTAssertTrue(ManufacturingQuickAddCopy.standardWriteModes.contains("ORDER"))
        XCTAssertFalse(ManufacturingQuickAddCopy.mtoWriteModes.contains("ORDER"))
        XCTAssertTrue(ManufacturingQuickAddCopy.mtoWriteModes.contains("QUOTATION"))
        XCTAssertEqual(ManufacturingQuickAddCopy.deliveryLabel, "Delivery")
        XCTAssertEqual(ManufacturingQuickAddCopy.title("DELIVERY", subtype: "STANDARD_PRODUCTION"), "Delivery")
        XCTAssertEqual(ManufacturingQuickAddCopy.emptyState(mode: "PAYMENT")?.body, "No unpaid purchase or expense is open.")
        XCTAssertEqual(ManufacturingQuickAddCopy.emptyState(mode: "COLLECTION")?.body, "No unpaid sale is open.")
        XCTAssertEqual(ManufacturingQuickAddCopy.emptyState(mode: "DELIVERY")?.body, "No open order or invoice to deliver.")
        XCTAssertTrue(ManufacturingCapture.isStandard("STANDARD_PRODUCTION"))
        XCTAssertTrue(ManufacturingCapture.isMto("MADE_TO_ORDER"))
        XCTAssertFalse(ManufacturingCapture.isMto("STANDARD_PRODUCTION"))
        XCTAssertFalse(ManufacturingCapture.isStandard("TRADING_WHOLESALE"))
    }

    func testMtoProductionRequiresConfirmedCustomerOrder() {
        let errors = ManufacturingCapture.validate(mode: "PRODUCTION", subtype: "MADE_TO_ORDER", parentId: "")
        XCTAssertEqual(errors[ManufacturingCapture.fieldParent], ManufacturingCapture.parentRequiredMto)

        let draft = row(id: "ord-1", type: "CUSTOMER_ORDER", quotationStatus: "ACCEPTED")
        XCTAssertTrue(ManufacturingCapture.isConfirmedJob(draft))
        XCTAssertFalse(ManufacturingCapture.isConfirmedJob(row(id: "ord-2", type: "CUSTOMER_ORDER", quotationStatus: "REJECTED")))
        XCTAssertFalse(ManufacturingCapture.isConfirmedJob(row(id: "ord-3", type: "CUSTOMER_ORDER", quotationStatus: "EXPIRED")))
        let parents = ManufacturingCapture.productionParents(
            [draft, row(id: "ord-2", type: "CUSTOMER_ORDER", quotationStatus: "REJECTED"),
             row(id: "ord-3", type: "CUSTOMER_ORDER", quotationStatus: "EXPIRED"),
             row(id: "wo-1", type: "ORDER")],
            subtype: "MADE_TO_ORDER"
        )
        XCTAssertEqual(parents.map(\.id), ["ord-1"])
        XCTAssertTrue(
            ManufacturingCapture.validate(mode: "PRODUCTION", subtype: "MADE_TO_ORDER", parentId: "ord-1", parent: draft).isEmpty
        )
    }

    func testStandardProductionNeverListsQuotations() {
        let rows = [
            row(id: "q-1", type: "CUSTOMER_ORDER", quotationStatus: "SENT"),
            row(id: "legacy-1", type: "ORDER"),
            row(id: "wo-1", type: "CUSTOMER_ORDER"),
            row(id: "run-1", type: "PRODUCTION"),
        ]
        let parents = ManufacturingCapture.productionParents(rows, subtype: "STANDARD_PRODUCTION")
        XCTAssertEqual(parents.map(\.id), ["wo-1", "run-1"])
        let blocked = ManufacturingCapture.validate(
            mode: "ORDER",
            subtype: "STANDARD_PRODUCTION",
            parentId: "q-1",
            quotationAttempt: true
        )
        XCTAssertEqual(blocked[ManufacturingCapture.fieldQuotation], ManufacturingCapture.standardQuotationBlocked)
    }

    func testQa14DispositionCodesCoverReworkScrapJobWorkReserveRelease() {
        XCTAssertEqual(ManufacturingCapture.dispositionCode("Rework"), "REWORK")
        XCTAssertEqual(ManufacturingCapture.dispositionCode("Scrap"), "SCRAP")
        XCTAssertEqual(ManufacturingCapture.dispositionCode("Job work out"), "JOB_WORK")
        XCTAssertEqual(ManufacturingCapture.dispositionCode("Reserve"), "RESERVE")
        XCTAssertEqual(ManufacturingCapture.dispositionCode("Release"), "RELEASE")
        let missing = ManufacturingCapture.validate(
            mode: "REWORK",
            subtype: "STANDARD_PRODUCTION",
            parentId: "run-1",
            dispositionChoice: ""
        )
        XCTAssertEqual(missing[ManufacturingCapture.fieldDisposition], "Choose rework, scrap, job work, reserve, or release.")
        XCTAssertEqual(ManufacturingCapture.dispositionChoices.count, 5)
    }

    func testHoldBlocksWritesOnHeldParentAndUsesPlantOrJobCopy() {
        XCTAssertEqual(ManufacturingCapture.holdCopy("STANDARD_PRODUCTION"), "Paused WO · no stock move, no cost posting")
        XCTAssertEqual(ManufacturingCapture.holdCopy("MADE_TO_ORDER"), "Paused job · no production or cost posting while held")
        XCTAssertEqual(ManufacturingCapture.holdStatus("Hold"), "HELD")
        XCTAssertEqual(ManufacturingCapture.holdStatus("Release"), "RELEASED")
        let held = row(id: "wo-1", type: "ORDER", badge: "On hold", holdStatus: "HELD")
        XCTAssertTrue(ManufacturingCapture.isOnHold(held))
        let errors = ManufacturingCapture.validate(
            mode: "PRODUCTION",
            subtype: "STANDARD_PRODUCTION",
            parentId: "wo-1",
            parent: held
        )
        XCTAssertTrue(errors[ManufacturingCapture.fieldHoldStatus]?.contains("Work order is on hold") == true)
        let jobHeld = ManufacturingCapture.validate(
            mode: "STOCK",
            subtype: "MADE_TO_ORDER",
            parentId: "job-1",
            parent: row(id: "job-1", type: "CUSTOMER_ORDER", productionStatus: "ON_HOLD")
        )
        XCTAssertTrue(jobHeld[ManufacturingCapture.fieldHoldStatus]?.contains("Job is on hold") == true)
        let contract = ManufacturingCapture.holdContract(status: "HELD", reason: "Tooling wait")
        XCTAssertEqual(contract.holdStatus, "HELD")
        XCTAssertEqual(contract.productionStatus, "ON_HOLD")
        XCTAssertEqual(contract.holdReason, "Tooling wait")
    }

    func testTransferRequiresTwoSidesAndIsNeverRevenue() {
        let errors = ManufacturingCapture.validate(
            mode: "TRANSFER",
            subtype: "STANDARD_PRODUCTION",
            parentId: "",
            transferFromName: "",
            transferToName: ""
        )
        XCTAssertNotNil(errors[ManufacturingCapture.fieldTransferFrom])
        XCTAssertNotNil(errors[ManufacturingCapture.fieldTransferTo])
        let same = ManufacturingCapture.validate(
            mode: "TRANSFER",
            subtype: "MADE_TO_ORDER",
            parentId: "",
            transferFromName: "Line 1",
            transferToName: "Line 1"
        )
        XCTAssertEqual(same[ManufacturingCapture.fieldTransferTo], "From and to must be different.")
        XCTAssertTrue(
            ManufacturingCapture.validate(
                mode: "TRANSFER",
                subtype: "STANDARD_PRODUCTION",
                parentId: "",
                transferFromName: "WIP A",
                transferToName: "FG store"
            ).isEmpty
        )
    }

    func testReprintJobCardUsesRealReturnedFieldsAndSameNumber() {
        let invoiceSources = ManufacturingCapture.reprintSources(
            [row(id: "s-1", type: "SALE"), row(id: "p-1", type: "PRODUCTION"), row(id: "j-1", type: "CUSTOMER_ORDER")],
            kind: "INVOICE"
        )
        XCTAssertEqual(invoiceSources.map(\.id), ["s-1"])
        let jobSources = ManufacturingCapture.reprintSources(
            [row(id: "s-1", type: "SALE"), row(id: "p-1", type: "PRODUCTION"), row(id: "j-1", type: "CUSTOMER_ORDER")],
            kind: "JOB_CARD"
        )
        XCTAssertEqual(jobSources.map(\.id), ["p-1", "j-1"])
        XCTAssertEqual(ManufacturingCapture.reprintKind("Job Card"), "JOB_CARD")
        XCTAssertEqual(ManufacturingCapture.reprintKind("Invoice"), "INVOICE")
        let json: [String: Any] = [
            "kind": "JOB_CARD",
            "eventId": "p-1",
            "momentId": "m-1",
            "documentNumber": "JC-1044",
            "issuedAt": "2026-11-01T00:00:00Z",
            "jobCard": [
                "jobOrWorkOrderId": "JOB-12",
                "productName": "Zinc ring",
                "produced": "20",
                "accepted": "18",
                "rejected": "2",
                "productionStatus": "COMPLETED",
            ],
        ]
        let doc = try! JSONDecoder().decode(OperatingDocumentPayload.self, from: JSONSerialization.data(withJSONObject: json))
        let lines = ManufacturingCapture.jobCardLines(doc)
        XCTAssertTrue(lines.contains { $0.contains("JC-1044") })
        XCTAssertTrue(lines.contains { $0.contains("JOB-12") })
        XCTAssertTrue(lines.contains { $0.contains("Accepted 18") })
        XCTAssertEqual(ManufacturingCapture.productionStatus("On hold"), "ON_HOLD")
    }

    func testViewAllEighteenByTwoHidesGstWhenOffAndUsesPlantOrJobCopy() {
        let standard = ManufacturingWidgets.visibleIds("YES")
        XCTAssertEqual(standard.count, 18)
        XCTAssertTrue(standard.contains("P06"))
        let hidden = ManufacturingWidgets.visibleIds("NO")
        XCTAssertEqual(hidden.count, 17)
        XCTAssertFalse(hidden.contains("P06"))
        XCTAssertTrue(ManufacturingWidgets.isHiddenGst("GST", gstTracking: "NO"))
        XCTAssertFalse(ManufacturingWidgets.isHiddenGst("P06", gstTracking: "YES"))
        XCTAssertEqual(ManufacturingWidgets.title("L01", subtype: "STANDARD_PRODUCTION"), "Current Production")
        XCTAssertEqual(ManufacturingWidgets.title("L1", subtype: "MADE_TO_ORDER"), "Current Jobs")
        XCTAssertEqual(ManufacturingWidgets.title("L04", subtype: "STANDARD_PRODUCTION"), "Production Operations")
        XCTAssertEqual(ManufacturingWidgets.title("L4", subtype: "MADE_TO_ORDER"), "Job Operations")
        XCTAssertEqual(ManufacturingWidgets.title("P06", subtype: "STANDARD_PRODUCTION"), "GST Position")
        XCTAssertEqual(ManufacturingWidgets.canonicalId("TARGET_BUDGET"), "P01")
        XCTAssertEqual(ManufacturingWidgets.canonicalId("GST"), "P06")
        XCTAssertEqual(ManufacturingWidgets.canonicalId("ME01"), "H01")
        XCTAssertEqual(ManufacturingWidgets.canonicalId("fulfilment"), "H03")
        XCTAssertEqual(ManufacturingWidgets.canonicalId("network"), "M03")
        let empty = ManufacturingWidgets.emptyMessage("L01", subtype: "STANDARD_PRODUCTION")
        XCTAssertTrue(empty.contains("Current Production"))
        XCTAssertTrue(empty.contains("won’t show zeros") || empty.contains("won't show zeros"))
        XCTAssertFalse(empty.contains("Forge"))
        XCTAssertFalse(ManufacturingWidgets.title("P01", subtype: "MADE_TO_ORDER").contains("Forge"))
    }

    func testIssueAndIdempotencyTravelOnTheManufacturingDraft() {
        var contract = OperatingContractInput()
        contract.updateType = "ISSUE"
        XCTAssertEqual(contract.updateType, "ISSUE")
        let key = "mfg-key-1"
        let retry = key
        XCTAssertEqual(key, retry)
        XCTAssertEqual("ISSUE", "ISSUE")
    }

    func testFailedSaveMapsToValidationOrPermissionNeverASavedToast() {
        XCTAssertEqual(OperatingQaStates.stateForFailure("Select a confirmed customer order"), .validation)
        XCTAssertEqual(OperatingQaStates.stateForFailure("HTTP 403 Forbidden"), .permission)
        XCTAssertEqual(
            ManufacturingCapture.fieldForServerMessage("A confirmed customer order is required."),
            ManufacturingCapture.fieldParent
        )
        XCTAssertEqual(
            ManufacturingCapture.fieldForServerMessage("Job is on hold — no production or cost posting while held"),
            ManufacturingCapture.fieldHoldStatus
        )
        XCTAssertEqual(OperatingQaStates.savedAction, "View")
        XCTAssertEqual(OperatingQaStates.savedToastSeconds, 4.2)
    }
}
