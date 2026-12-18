import XCTest
@testable import Momentra_next

final class TradingProjectionResolverTests: XCTestCase {
    func testDistributionCapabilityGatingFollowsDistributeAndDealership() {
        XCTAssertFalse(
            TradingCapabilityResolver.resolveDistributionCapability(
                enabledCapabilities: ["BUY_RESELL", "WHOLESALE"],
                setupConfig: ["capabilities": ["BUY_RESELL"]],
                operatingModel: "OWN_STOCK"
            )
        )
        XCTAssertTrue(
            TradingCapabilityResolver.resolveDistributionCapability(
                enabledCapabilities: ["DISTRIBUTE"],
                setupConfig: nil,
                operatingModel: "OWN_STOCK"
            )
        )
        XCTAssertTrue(
            TradingCapabilityResolver.resolveDistributionCapability(
                enabledCapabilities: [],
                setupConfig: ["capabilities": ["DEALERSHIP"]],
                operatingModel: "OWN_STOCK"
            )
        )
    }

    func testTaxCapabilityGatingRespectsExplicitTaxConfig() {
        XCTAssertFalse(
            TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities: ["BUY_RESELL"],
                setupConfig: ["taxNote": "None"]
            )
        )
        XCTAssertTrue(
            TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities: ["SETUP_GST"],
                setupConfig: nil
            )
        )
        XCTAssertTrue(
            TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities: [],
                setupConfig: ["gstTracking": "YES"]
            )
        )
        XCTAssertTrue(
            TradingCapabilityResolver.resolveTaxCapability(
                enabledCapabilities: [],
                setupConfig: ["taxNote": "GST registered regular"]
            )
        )
    }

    func testObligationAggregationNeverInventsNumbers() {
        let unavailable = TradingCapabilityResolver.aggregateObligations(nil, kind: "RECEIVABLE")
        XCTAssertEqual(unavailable.availability, .projectionUnavailable)
        XCTAssertNil(unavailable.totalOutstanding)

        let restricted = TradingCapabilityResolver.aggregateObligations([], kind: "PAYABLE", restricted: true)
        XCTAssertEqual(restricted.availability, .restricted)

        let empty = TradingCapabilityResolver.aggregateObligations([], kind: "RECEIVABLE")
        XCTAssertEqual(empty.availability, .insufficientData)
        XCTAssertEqual(empty.openCount, 0)
        XCTAssertNil(empty.totalOutstanding)

        let live = TradingCapabilityResolver.aggregateObligations([
            BizObligation(obligationId: "o1", companyId: "c1", momentId: "m1", obligationKind: "RECEIVABLE", partyId: nil, currencyCode: "INR", originalAmount: "12500.50", outstandingAmount: "12500.50", status: "OPEN", dueOn: "2026-12-30", accountingCompleteness: nil, settlementEligible: true),
            BizObligation(obligationId: "o2", companyId: "c1", momentId: "m1", obligationKind: "RECEIVABLE", partyId: nil, currencyCode: "INR", originalAmount: "2499.50", outstandingAmount: "2499.50", status: "PARTIALLY_SETTLED", dueOn: nil, accountingCompleteness: nil, settlementEligible: true),
            BizObligation(obligationId: "o3", companyId: "c1", momentId: "m1", obligationKind: "RECEIVABLE", partyId: nil, currencyCode: "INR", originalAmount: "9999", outstandingAmount: "9999", status: "SETTLED", dueOn: nil, accountingCompleteness: nil, settlementEligible: false),
        ], kind: "RECEIVABLE")
        XCTAssertEqual(live.availability, .live)
        XCTAssertEqual(live.openCount, 2)
        XCTAssertEqual(live.totalOutstanding, "15000")
        XCTAssertTrue(live.hasDueDates)
    }

    func testStoryEntryContractRemainsDataContractOnlyForB09() {
        let snapshot = TradingProjectionSnapshot(
            companyId: "c-1",
            momentId: "m-1",
            momentName: "North Trade",
            lifecycleStatus: "ACTIVE",
            operatingModel: "OWN_STOCK",
            currencyCode: "INR"
        )
        let contract = snapshot.storyContract(period: .thisQuarter)
        XCTAssertEqual(contract.pageCount, 8)
        XCTAssertFalse(contract.available)
        XCTAssertEqual(contract.period, .thisQuarter)
    }

    func testV5QuickAddLabelsPreserveCommandTypeMapping() {
        XCTAssertEqual(BizQuickAddAction.recordSale.title, "Sell something")
        XCTAssertEqual(BizQuickAddAction.recordSale.commandType, "RecordSale")
        XCTAssertEqual(BizQuickAddAction.recordPurchase.title, "Buy something")
        XCTAssertEqual(BizQuickAddAction.recordPurchase.commandType, "RecordPurchase")
        XCTAssertEqual(BizQuickAddAction.recordExpense.title, "Add expense")
        XCTAssertEqual(BizQuickAddAction.recordExpense.commandType, "RecordExpense")
        XCTAssertTrue(BizQuickAddAction.recordSale.executable)
        XCTAssertTrue(BizQuickAddAction.recordExpense.executable)
    }
}
