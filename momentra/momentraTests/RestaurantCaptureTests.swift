import XCTest
@testable import momentra

final class RestaurantCaptureTests: XCTestCase {
    func testDraftIdempotencyKeyIsPreservedUntilRotatedByCaller() {
        let key = "draft-key-rst-001"
        let draft = RestaurantCapture.posSaleDraft(
            RestaurantCapture.PosInput(
                lane: "In-dining",
                entryMode: "Quick amount",
                amount: "840.00",
                lines: [],
                channelName: "In-dining",
                paymentState: "Received",
                tableName: "12",
                idempotencyKey: key
            )
        )
        XCTAssertEqual(draft.idempotencyKey, key)
        XCTAssertEqual(draft.eventType, "SALE")
        XCTAssertEqual(draft.amount, "840.00")
        XCTAssertEqual(RestaurantCapture.preservedIdempotencyKey(key), key)
        XCTAssertNil(RestaurantCapture.preservedIdempotencyKey("  "))
        let retry = RestaurantCapture.posSaleDraft(
            RestaurantCapture.PosInput(
                lane: "In-dining",
                entryMode: "Quick amount",
                amount: "840.00",
                lines: [],
                channelName: "In-dining",
                paymentState: "Received",
                tableName: "12",
                idempotencyKey: key
            )
        )
        XCTAssertEqual(retry.idempotencyKey, key)
    }

    func testPosInDiningCloudTakeawayDraftsPostRealContractAndNeverMoveStockOnQuickAmount() {
        let inDining = RestaurantCapture.posSaleDraft(
            RestaurantCapture.PosInput(
                lane: "In-dining",
                entryMode: "Quick amount",
                amount: "640.00",
                lines: [],
                channelName: "Floor",
                paymentState: "Received",
                tableName: "T12",
                covers: "4",
                serviceCharge: "40",
                idempotencyKey: "pos-in"
            )
        )
        XCTAssertEqual(inDining.eventType, "SALE")
        XCTAssertEqual(inDining.amount, "640.00")
        XCTAssertEqual(inDining.contract?.entryMode, "QUICK")
        XCTAssertEqual(inDining.contract?.tableName, "T12")
        XCTAssertEqual(inDining.contract?.tableNumber, "T12")
        XCTAssertEqual(inDining.contract?.covers, "4")
        XCTAssertEqual(inDining.contract?.serviceCharge, "40")
        XCTAssertEqual(inDining.contract?.paymentState, "RECEIVED")
        XCTAssertEqual(inDining.idempotencyKey, "pos-in")
        XCTAssertNil(inDining.lines)

        let cloud = RestaurantCapture.posSaleDraft(
            RestaurantCapture.PosInput(
                lane: "Cloud",
                entryMode: "Itemized",
                amount: nil,
                lines: [OperatingLineInput(itemName: "Biryani", quantity: "1", unit: "plate", unitPrice: "320.00")],
                channelName: "Swiggy",
                paymentState: "Pay later",
                counterpartyName: "Walk-in later",
                platformOrderId: "SWG-441",
                idempotencyKey: "pos-cloud"
            )
        )
        XCTAssertEqual(cloud.contract?.platformOrderId, "SWG-441")
        XCTAssertEqual(cloud.contract?.entryMode, "ITEMIZED")
        XCTAssertEqual(cloud.contract?.paymentState, "PAY_LATER")
        XCTAssertTrue(cloud.note?.contains("Platform settlement is a later Collection") == true)
        XCTAssertEqual(cloud.lines?.count, 1)

        let takeaway = RestaurantCapture.posSaleDraft(
            RestaurantCapture.PosInput(
                lane: "Takeaway",
                entryMode: "Quick amount",
                amount: "180.00",
                lines: [],
                channelName: "Counter",
                paymentState: "Received",
                packaging: "Parcel box",
                idempotencyKey: "pos-take"
            )
        )
        XCTAssertEqual(takeaway.contract?.packaging, "Parcel box")
        XCTAssertEqual(takeaway.title, "Takeaway")
    }

    func testPosValidationRequiresLaneFieldsAndNamedCustomerOnPayLater() {
        let missingTable = RestaurantCapture.validatePos(
            RestaurantCapture.PosInput(
                lane: "In-dining",
                entryMode: "Quick amount",
                amount: "100",
                lines: [],
                channelName: "Floor",
                paymentState: "Received"
            )
        )
        XCTAssertEqual(missingTable["tableName"], "Add the table name.")

        let missingPlatform = RestaurantCapture.validatePos(
            RestaurantCapture.PosInput(
                lane: "Cloud",
                entryMode: "Quick amount",
                amount: "100",
                lines: [],
                channelName: "Swiggy",
                paymentState: "Received"
            )
        )
        XCTAssertEqual(missingPlatform["platformOrderId"], "Add the platform order id.")

        let credit = RestaurantCapture.validatePos(
            RestaurantCapture.PosInput(
                lane: "Takeaway",
                entryMode: "Quick amount",
                amount: "100",
                lines: [],
                channelName: "Counter",
                paymentState: "Pay later"
            )
        )
        XCTAssertEqual(Array(credit.keys), [RestaurantCapture.fieldCounterparty])
    }

    func testKotSendFireReprintHelpersStayNonRevenue() {
        let held = [OperatingKotHeldLineInput(itemName: "Dosa", quantity: "2", unit: "plate", held: true)]
        let send = RestaurantCapture.kotSendDraft(
            RestaurantCapture.KotSendInput(
                tableName: "T4",
                covers: "2",
                channelName: "In-dining",
                heldLines: held,
                kotId: "KOT-12",
                idempotencyKey: "send-1"
            )
        )
        XCTAssertEqual(send.eventType, "ORDER")
        XCTAssertEqual(send.paymentStatus, "NONE")
        XCTAssertNil(send.amount)
        XCTAssertEqual(send.contract?.kotAction, "SEND")
        XCTAssertEqual(send.contract?.kotId, "KOT-12")
        XCTAssertEqual(send.contract?.tableName, "T4")
        XCTAssertEqual(send.contract?.orderStatus, "PLACED")
        XCTAssertEqual(send.contract?.heldLines, held)

        let fire = RestaurantCapture.kotFireDraft(
            RestaurantCapture.KotFireInput(
                parentEventId: "evt-kot",
                kotId: "KOT-12",
                heldLines: held,
                idempotencyKey: "fire-1"
            )
        )
        XCTAssertEqual(fire.eventType, "UPDATE")
        XCTAssertEqual(fire.paymentStatus, "NONE")
        XCTAssertNil(fire.amount)
        XCTAssertEqual(fire.parentEventId, "evt-kot")
        XCTAssertEqual(fire.contract?.kotAction, "FIRE")
        XCTAssertEqual(fire.contract?.kotId, "KOT-12")

        let document = OperatingDocumentPayload(
            kind: "KOT",
            eventId: "evt-kot",
            momentId: "mom-1",
            documentNumber: "KOT-12",
            issuedAt: "2026-11-26T00:00:00Z",
            currency: nil,
            seller: nil,
            buyer: nil,
            lines: nil,
            subTotal: nil,
            discount: nil,
            tax: nil,
            grandTotal: nil,
            notes: nil,
            reprint: true,
            jobCard: nil,
            kot: OperatingDocumentKotPayload(kotId: "KOT-12", kotAction: "SEND", tableName: "T4", covers: "2")
        )
        XCTAssertTrue(RestaurantCapture.isValidKotReprint(document, expectedKotId: "KOT-12"))
        XCTAssertEqual(RestaurantCapture.reprintKind, "KOT")
        let notReprint = OperatingDocumentPayload(
            kind: "KOT",
            eventId: "evt-kot",
            momentId: "mom-1",
            documentNumber: "KOT-12",
            issuedAt: "2026-11-26T00:00:00Z",
            currency: nil,
            seller: nil,
            buyer: nil,
            lines: nil,
            subTotal: nil,
            discount: nil,
            tax: nil,
            grandTotal: nil,
            notes: nil,
            reprint: false,
            jobCard: nil,
            kot: OperatingDocumentKotPayload(kotId: "KOT-12", kotAction: "SEND", tableName: "T4", covers: "2")
        )
        XCTAssertFalse(RestaurantCapture.isValidKotReprint(notReprint, expectedKotId: "KOT-12"))
    }

    func testOrderStatusAliasesNormalizeToCanonicalFoodStatuses() {
        XCTAssertEqual(RestaurantCapture.normalizeOrderStatus("Accepted"), "PLACED")
        XCTAssertEqual(RestaurantCapture.normalizeOrderStatus("Preparing"), "PREPARING")
        XCTAssertEqual(RestaurantCapture.normalizeOrderStatus("Ready"), "READY")
        XCTAssertEqual(RestaurantCapture.normalizeOrderStatus("Fulfilled"), "COMPLETED")
        XCTAssertEqual(RestaurantCapture.normalizeOrderStatus("Served"), "COMPLETED")
        XCTAssertEqual(RestaurantCapture.normalizeOrderStatus("Cancelled"), "CANCELLED")
        XCTAssertEqual(RestaurantCapture.normalizeOrderStatus("Canceled"), "CANCELLED")
        XCTAssertEqual(RestaurantCapture.normalizeOrderStatus("Confirmed"), "CONFIRMED")
        XCTAssertNil(RestaurantCapture.normalizeOrderStatus("Mystery"))
        XCTAssertTrue(RestaurantCapture.isPurchaseOrder(mode: "PURCHASE_ORDER", sideLabel: nil))
        XCTAssertFalse(RestaurantCapture.isPurchaseOrder(mode: "ORDER", sideLabel: "Sales order"))
    }

    func testSpiceRouteViewAllTitlesCoverAllEighteenWidgetsAndHideP06WhenGstOff() {
        let expected: [String: String] = [
            "P01": "Target & Budget",
            "P02": "Finance",
            "P03": "Payment Readiness",
            "P04": "Needs Attention",
            "P05": "Activity",
            "P06": "GST Position",
            "M01": "My Restaurant",
            "M02": "People",
            "M03": "Business Network",
            "M04": "Open Commitments",
            "L01": "Current Service",
            "L02": "Sales & Orders",
            "L03": "Money Moving",
            "L04": "Operations / Stock",
            "ME01": "Monthly Memory",
            "ME02": "Money Memory",
            "ME03": "People & Activity",
            "ME04": "Patterns & Decisions",
        ]
        XCTAssertEqual(RestaurantCapture.allWidgetIds.count, 18)
        for (id, title) in expected {
            XCTAssertEqual(RestaurantCapture.title(id), title)
        }
        XCTAssertEqual(RestaurantCapture.title("L1"), "Current Service")
        XCTAssertEqual(RestaurantCapture.title("L2"), "Sales & Orders")
        XCTAssertEqual(RestaurantCapture.title("fulfilment"), "People & Activity")
        XCTAssertEqual(RestaurantCapture.title("ME4"), "Patterns & Decisions")
        XCTAssertNotEqual(RestaurantCapture.title("L01"), "Current Business")
        XCTAssertNotEqual(RestaurantCapture.title("L02"), "Buyers & Channels")
        XCTAssertNotEqual(RestaurantCapture.title("L04"), "People & Activity")
        XCTAssertNotEqual(RestaurantCapture.title("ME03"), "Fulfilment Memory")
        XCTAssertTrue(RestaurantCapture.isHiddenGst("P06", gstTracking: "NO"))
        XCTAssertFalse(RestaurantCapture.isHiddenGst("P06", gstTracking: "YES"))
        XCTAssertEqual(RestaurantCapture.visibleWidgetIds("NO").count, 17)
        XCTAssertEqual(RestaurantCapture.visibleWidgetIds("YES").count, 18)
        XCTAssertFalse(RestaurantCapture.visibleWidgetIds("NO").contains("P06"))
        XCTAssertEqual(RestaurantQuickAddCopy.title("SALE"), "POS Sale")
        XCTAssertEqual(RestaurantQuickAddCopy.title("KOT_SEND"), "KOT Send")
        XCTAssertEqual(RestaurantQuickAddCopy.title("KOT_FIRE"), "KOT Fire")
        XCTAssertEqual(RestaurantQuickAddCopy.title("KOT_REPRINT"), "KOT Reprint")
        XCTAssertEqual(RestaurantQuickAddCopy.title("PURCHASE_ORDER"), "Purchase Order")
        XCTAssertEqual(RestaurantQuickAddCopy.title("ORDER"), "Sales Order")
    }

    func testKotTicketHelpersReadRealActivityIds() {
        let row = OperatingActivityPayload(
            id: "evt-1",
            title: "KOT Table T4",
            eventType: "ORDER",
            occurredAt: "2026-11-26T00:00:00Z",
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
            tableNumber: "T4",
            covers: nil,
            locationName: nil,
            clientKey: nil,
            badge: nil,
            subtitle: nil,
            lines: nil,
            tableName: "T4",
            kotId: "KOT-12"
        )
        XCTAssertTrue(RestaurantCapture.isKotTicket(row))
        XCTAssertEqual(RestaurantCapture.kotTicketId(row), "KOT-12")
        let sale = OperatingActivityPayload(
            id: "evt-sale",
            title: "Bill",
            eventType: "SALE",
            occurredAt: "2026-11-26T00:00:00Z",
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
            lines: nil
        )
        XCTAssertFalse(RestaurantCapture.isKotTicket(sale))
        XCTAssertNotNil(RestaurantCapture.fieldForServerMessage("A named customer is required"))
    }
}
