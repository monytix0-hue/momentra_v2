import Foundation
import Testing
@testable import momentra

struct OperatingV12MoneyTests {

    @Test func groupedUsesIndianCommasAndTwoDecimals() {
        #expect(OperatingV12Money.grouped(940000, currency: "INR") == "₹9,40,000")
        #expect(OperatingV12Money.grouped(86000.5, currency: "INR") == "₹86,000.50")
        #expect(OperatingV12Money.amount("86000.50", currency: "INR") == "₹86,000.50")
        #expect(OperatingV12Money.amount("940000.00", currency: "INR") == "₹9,40,000")
    }

    @Test func tileCountSalesHasNoCurrencySymbol() {
        let metric = OperatingBoardMetricPayload(key: "sales", label: "Sales", value: "3", unit: "count", tone: nil)
        #expect(OperatingV12Money.tile(metric, currency: "INR") == "3")
        #expect(!OperatingV12Money.tile(metric, currency: "INR").contains("₹"))
    }

    @Test func tileCountBuyersChannelsSuppliersPeopleHaveNoCurrency() {
        for key in ["buyers", "channels", "suppliers", "people"] {
            let metric = OperatingBoardMetricPayload(key: key, label: key, value: "12", unit: "count", tone: nil)
            #expect(OperatingV12Money.tile(metric, currency: "INR") == "12")
        }
    }

    @Test func tileOnHandWithPcHasNoCurrency() {
        let metric = OperatingBoardMetricPayload(key: "onHand", label: "On hand", value: "12", unit: "pc", tone: nil)
        #expect(OperatingV12Money.tile(metric, currency: "INR") == "12 pc")
    }

    @Test func tileOnHandWithNullUnitStaysPlain() {
        let metric = OperatingBoardMetricPayload(key: "onHand", label: "On hand", value: "12", unit: nil, tone: nil)
        #expect(OperatingV12Money.tile(metric, currency: "INR") == "12")
        #expect(OperatingV12Money.isMoneyTile(key: "onhand", unit: "") == false)
    }

    @Test func tileNetSalesWithNullUnitKeepsCurrency() {
        let metric = OperatingBoardMetricPayload(key: "netSales", label: "Net sales", value: "940000", unit: nil, tone: nil)
        #expect(OperatingV12Money.tile(metric, currency: "INR") == "₹9,40,000")
        #expect(OperatingV12Money.isMoneyTile(key: "netsales", unit: "") == true)
    }

    @Test func tileAttributedSalesWithNullUnitKeepsCurrency() {
        let metric = OperatingBoardMetricPayload(
            key: "sales",
            label: "Attributed sales",
            value: "1500.00 INR",
            unit: nil,
            tone: nil
        )
        let text = OperatingV12Money.tile(metric, currency: "INR")
        #expect(text.contains("₹") || text.contains("1,500"))
        #expect(OperatingV12Money.isMoneyTile(key: "sales", unit: "") == true)
    }
}
