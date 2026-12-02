import XCTest
@testable import momentra

final class TradingDeliveryPrefillPolicyTests: XCTestCase {

    func testSalePrefillUsesUnexecutedOrderLines() {
        let order = OperatingActivityPayload(
            id: "ord-1",
            title: "Godavari order",
            eventType: "ORDER",
            occurredAt: "2026-12-01T10:00:00Z",
            amount: "26390",
            channelName: nil,
            counterpartyName: "Godavari grocery supply",
            paymentStatus: nil,
            approvalStatus: nil,
            note: nil,
            quantity: nil,
            unit: nil,
            parentEventId: nil,
            status: "OPEN",
            orderSide: "SALES",
            estimatedAmount: "26390",
            tableNumber: nil,
            covers: nil,
            locationName: nil,
            clientKey: nil,
            badge: nil,
            subtitle: nil,
            lines: [
                OperatingActivityLinePayload(itemName: "Laundry detergent", quantity: "10", unit: "pack", unitPrice: "500", masterId: "m1", tracked: nil, gstRate: "18", hsn: "3402"),
                OperatingActivityLinePayload(itemName: "Premium rice", quantity: "20", unit: "bag", unitPrice: "1069.5", masterId: "m2", tracked: nil, gstRate: "5", hsn: "1006"),
            ]
        )
        let remaining = TradingDeliveryPrefillPolicy.remainingLines(
            parent: order,
            activity: [],
            consumingEventTypes: TradingDeliveryPrefillPolicy.saleConsumingTypes
        )
        XCTAssertEqual(remaining.count, 2)
        XCTAssertEqual(remaining[0].itemName, "Laundry detergent")
        XCTAssertEqual(remaining[0].quantity, "10")
        XCTAssertEqual(remaining[0].gstRate, "18")
        XCTAssertEqual(remaining[1].itemName, "Premium rice")
        XCTAssertEqual(remaining[1].gstRate, "5")
    }

    func testSalePrefillSubtractsPriorSales() {
        let order = OperatingActivityPayload(
            id: "ord-1",
            title: "Godavari order",
            eventType: "ORDER",
            occurredAt: "2026-12-01T10:00:00Z",
            amount: "5000",
            channelName: nil,
            counterpartyName: "Godavari",
            paymentStatus: nil,
            approvalStatus: nil,
            note: nil,
            quantity: nil,
            unit: nil,
            parentEventId: nil,
            status: "OPEN",
            orderSide: "SALES",
            estimatedAmount: "5000",
            tableNumber: nil,
            covers: nil,
            locationName: nil,
            clientKey: nil,
            badge: nil,
            subtitle: nil,
            lines: [
                OperatingActivityLinePayload(itemName: "Laundry detergent", quantity: "10", unit: "pack", unitPrice: "500", masterId: "m1"),
            ]
        )
        let priorSale = OperatingActivityPayload(
            id: "sale-1",
            title: "Partial sale",
            eventType: "SALE",
            occurredAt: "2026-12-01T12:00:00Z",
            amount: "2000",
            channelName: nil,
            counterpartyName: nil,
            paymentStatus: nil,
            approvalStatus: nil,
            note: nil,
            quantity: nil,
            unit: nil,
            parentEventId: "ord-1",
            status: nil,
            orderSide: nil,
            estimatedAmount: nil,
            tableNumber: nil,
            covers: nil,
            locationName: nil,
            clientKey: nil,
            badge: nil,
            subtitle: nil,
            lines: [
                OperatingActivityLinePayload(itemName: "Laundry detergent", quantity: "4", unit: "pack", unitPrice: "500", masterId: "m1"),
            ]
        )
        let remaining = TradingDeliveryPrefillPolicy.remainingLines(
            parent: order,
            activity: [priorSale],
            consumingEventTypes: TradingDeliveryPrefillPolicy.saleConsumingTypes
        )
        XCTAssertEqual(remaining.count, 1)
        XCTAssertEqual(remaining[0].quantity, "6")
    }

    func testConsumingTypesForCaptureModes() {
        XCTAssertEqual(TradingDeliveryPrefillPolicy.consumingTypes(forCaptureMode: "SALE"), ["SALE"])
        XCTAssertEqual(TradingDeliveryPrefillPolicy.consumingTypes(forCaptureMode: "PURCHASE"), ["PURCHASE", "VENDOR"])
        XCTAssertEqual(TradingDeliveryPrefillPolicy.consumingTypes(forCaptureMode: "SHIPMENT"), ["SHIPMENT", "DELIVERY"])
    }
}
