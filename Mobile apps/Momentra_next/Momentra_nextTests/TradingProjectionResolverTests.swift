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

    func testStoryEntryContractIsLivePreview() {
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
        XCTAssertTrue(contract.available)
        XCTAssertEqual(contract.period, .thisQuarter)
        XCTAssertTrue(contract.subtitle.localizedCaseInsensitiveContains("live preview"))
        XCTAssertTrue(contract.unavailableReason.localizedCaseInsensitiveContains("saving a story snapshot is not available"))
    }

    func testStoryCatalogTitlesAndKindResolution() {
        XCTAssertEqual(BusinessStoryCatalog.pageTitles(for: .trading), [
            "The Business Moment",
            "The Business in Motion",
            "The Sales & Order Story",
            "The Money Story",
            "Purchases, Goods & Stock",
            "People & Channels",
            "What Needs Attention",
            "The Story So Far",
        ])
        XCTAssertEqual(BusinessStoryCatalog.pageTitles(for: .retail)[1], "A Business in Motion")
        XCTAssertEqual(BusinessStoryCatalog.pageTitles(for: .manufacturing)[0], "The Manufacturing Moment")
        XCTAssertEqual(BusinessStoryCatalog.pageTitles(for: .manufacturing)[2], "What We Made / What We Promised")
        XCTAssertEqual(BusinessStoryCatalog.pageTitles(for: .client)[7], "The Campaign Chapter")
        XCTAssertEqual(BusinessStoryCatalog.pageTitles(for: .own)[7], "What This Campaign Taught Us")
        XCTAssertEqual(BusinessStoryCatalog.resolveKind(momentType: "TRADING_DISTRIBUTION", operatingModel: "OWN_STOCK"), .trading)
        XCTAssertEqual(BusinessStoryCatalog.resolveKind(momentType: nil, operatingModel: "OWN_STOCK"), .trading)
        XCTAssertEqual(BusinessStoryCatalog.resolveKind(momentType: "RETAIL_STORE", operatingModel: "STORE"), .retail)
        XCTAssertEqual(BusinessStoryCatalog.resolveKind(momentType: "MANUFACTURING", operatingModel: "MIXED"), .manufacturing)
        XCTAssertEqual(BusinessStoryCatalog.resolveKind(momentType: "CLIENT_CAMPAIGN", operatingModel: nil), .client)
        XCTAssertEqual(BusinessStoryCatalog.resolveKind(momentType: "OWN_BUSINESS_CAMPAIGN", operatingModel: "OWN_BUSINESS"), .own)
    }

    func testTradingStoryDoesNotInventMoneyOrLeakIdentity() {
        let snapshot = TradingProjectionSnapshot(
            companyId: "c-1",
            momentId: "m-1",
            momentName: "North Trade",
            lifecycleStatus: "ACTIVE",
            operatingModel: "OWN_STOCK",
            currencyCode: "INR"
        )
        let document = BusinessStoryComposer.composeTrading(
            snapshot: snapshot,
            period: .thisMonth,
            userId: "uid-secret"
        )
        XCTAssertEqual(document.pages.count, 8)
        XCTAssertEqual(document.pages.map(\.title), BusinessStoryCatalog.pageTitles(for: .trading))
        XCTAssertTrue(document.previewOnly)
        let money = document.pages.flatMap(\.metrics).filter {
            ["recognised_sales", "collections", "payments", "cash_position", "purchases", "expenses"].contains($0.id)
        }
        XCTAssertFalse(money.isEmpty)
        for metric in money {
            XCTAssertNotEqual(metric.coverage, .recorded)
            XCTAssertFalse(metric.displayValue.contains("₹"))
        }
        let share = BusinessStoryShare.text(for: document, redacting: "uid-secret")
        XCTAssertFalse(share.contains("uid-secret"))
        XCTAssertFalse(share.contains("c-1"))
        XCTAssertFalse(share.contains("m-1"))
    }

    func testOwnStoryOmitsClientCommercialMetrics() {
        let document = BusinessStoryComposer.composeOwn(
            momentName: "Brand",
            period: .thisMonth,
            userId: "user-should-not-appear",
            cash: "INR 10.00",
            spend: "INR 4.00",
            pulseFailed: false
        )
        XCTAssertEqual(document.pages.map(\.title), BusinessStoryCatalog.pageTitles(for: .own))
        let blob = document.pages.flatMap { page in
            [page.narrative] + page.metrics.flatMap { [$0.id, $0.label, $0.displayValue, $0.source] }
        }.joined(separator: "\n").lowercased()
        XCTAssertFalse(blob.contains("invoice"))
        XCTAssertFalse(blob.contains("collection"))
        XCTAssertFalse(blob.contains("receivable"))
        XCTAssertFalse(blob.contains("user-should-not-appear"))
        let share = BusinessStoryShare.text(for: document, redacting: "user-should-not-appear")
        XCTAssertFalse(share.lowercased().contains("invoice"))
        XCTAssertFalse(share.lowercased().contains("collection"))
        XCTAssertFalse(share.lowercased().contains("receivable"))
        XCTAssertFalse(share.contains("user-should-not-appear"))
    }

    func testStoryShareStripsIdentifiers() {
        let dirty = "Preview 11111111-1111-4111-8111-111111111111 token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U bearer abcdefghijklmnopqrstuvwxyz012345"
        let clean = BusinessStorySanitizer.sanitize(dirty)
        XCTAssertFalse(clean.contains("11111111-1111-4111-8111-111111111111"))
        XCTAssertFalse(clean.contains("eyJ"))
        XCTAssertFalse(clean.localizedCaseInsensitiveContains("bearer"))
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
