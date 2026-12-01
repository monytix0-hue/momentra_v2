import XCTest
import SwiftUI
@testable import momentra

/// OWN_BUSINESS_CAMPAIGN parity with APK `MarketingOwnVariantTest`.
final class MarketingOwnVariantTests: XCTestCase {
    private let own = MarketingVariant.own
    private let client = MarketingVariant.client

    override func tearDown() {
        MkUi.activate(.client)
        super.tearDown()
    }

    func testVariantForSubtype() {
        XCTAssertEqual(MarketingVariant.forSubtype("OWN_BUSINESS_CAMPAIGN"), .own)
        XCTAssertEqual(MarketingVariant.forSubtype(" client_campaign "), .client)
        XCTAssertNil(MarketingVariant.forSubtype("TRADING_WHOLESALE"))
        XCTAssertNil(MarketingVariant.forSubtype("DISTRIBUTION_DEALERSHIP"))
    }

    func testOwnNeverCapturesClientOnlyActions() {
        for code in ["INVOICE", "COLLECTION", "SALE", "REPRINT"] {
            XCTAssertNil(MarketingVariantRules.captureMode(own, code), code)
            XCTAssertTrue(MarketingVariantRules.isClientOnly(code), code)
            XCTAssertEqual(MarketingHubTarget.forCode(code, variant: .own), .unavailable(code), code)
        }
        XCTAssertFalse(MarketingVariantRules.modes(own).contains(MarketingClientModes.invoice))
        XCTAssertFalse(MarketingVariantRules.modes(own).contains(MarketingClientModes.collection))
        XCTAssertEqual(MarketingVariantRules.modes(own).count, MarketingClientModes.all.count - 2)
    }

    func testClientKeepsInvoiceAndCollection() {
        XCTAssertEqual(MarketingVariantRules.captureMode(client, "INVOICE"), MarketingClientModes.invoice)
        XCTAssertEqual(MarketingVariantRules.captureMode(client, "COLLECTION"), MarketingClientModes.collection)
        XCTAssertEqual(MarketingVariantRules.modes(client), MarketingClientModes.all)
    }

    func testOwnUtilitiesAreHoldAndTransferOnly() {
        XCTAssertEqual(MarketingVariantRules.utilities(own), ["HOLD", "TRANSFER"])
        XCTAssertTrue(MarketingVariantRules.utilities(client).contains("REPRINT"))
        XCTAssertEqual(MarketingHubTarget.forCode("HOLD", variant: .own), .utility("HOLD"))
        XCTAssertEqual(MarketingHubTarget.forCode("TRANSFER", variant: .own), .utility("TRANSFER"))
        XCTAssertEqual(MarketingHubTarget.forCode("REPRINT", variant: .client), .utility("REPRINT"))
    }

    func testOwnCaptureCodesResolve() {
        XCTAssertEqual(MarketingHubTarget.forCode("SPEND", variant: .own), .capture(MarketingClientModes.spend))
        XCTAssertEqual(MarketingHubTarget.forCode("RESULT", variant: .own), .capture(MarketingClientModes.result))
        XCTAssertEqual(MarketingHubTarget.forCode("PAYMENT", variant: .own), .capture(MarketingClientModes.payment))
    }

    func testOwnMasterTabsForLegacyHubLabels() {
        XCTAssertEqual(MarketingVariantRules.masterTabForTile(own, "Principals"), MarketingMasterCopy.ownTabVendors)
        XCTAssertEqual(MarketingVariantRules.masterTabForTile(own, "Catalogue"), MarketingMasterCopy.ownTabRates)
        XCTAssertEqual(MarketingVariantRules.masterTabForTile(own, "Channels"), MarketingMasterCopy.Tab.channelsTeams.rawValue)
        XCTAssertEqual(MarketingVariantRules.masterTabForTile(own, "People"), MarketingMasterCopy.Tab.invite.rawValue)
        XCTAssertEqual(MarketingVariantRules.masterTabForTile(own, "VENDORS_CREATORS"), MarketingMasterCopy.ownTabVendors)
        XCTAssertEqual(MarketingMasterCopy.tabForOwnLabel(MarketingMasterCopy.ownTabVendors), .clientsVendors)
        XCTAssertEqual(MarketingMasterCopy.tabForOwnLabel(MarketingMasterCopy.ownTabRates), .services)
        XCTAssertEqual(MarketingMasterCopy.tabForOwnLabel("Principals"), .clientsVendors)
    }

    func testOwnSpendActivityOptionalVendorConditional() {
        // Paid status avoids the unpaid due-date gate so this case only asserts vendor/activity rules.
        var base = MarketingClientFormValues(mode: MarketingClientModes.spend)
        base.amount = "5000"
        base.occurredOn = "2026-11-20"
        base.spendStatus = "Paid"
        var paid = base
        paid.spendCategory = "Paid advertising"
        let e1 = MarketingCaptureValidation.validate(paid, variant: own)
        XCTAssertNil(e1["parentEventId"])
        XCTAssertNotNil(e1["counterparty"], "vendor-billed category needs a vendor on Own")
        var other = base
        other.spendCategory = "Tools"
        let e2 = MarketingCaptureValidation.validate(other, variant: own)
        XCTAssertNil(e2["parentEventId"])
        XCTAssertNil(e2["counterparty"])
        XCTAssertTrue(e2.isEmpty)
        // Client is unchanged: activity + vendor stay mandatory.
        let e3 = MarketingCaptureValidation.validate(paid)
        XCTAssertNotNil(e3["parentEventId"])
        XCTAssertNotNil(e3["counterparty"])
    }

    func testOwnClientOnlyModesBlockedLocally() {
        let e = MarketingCaptureValidation.validate(MarketingClientFormValues(mode: MarketingClientModes.invoice), variant: own)
        XCTAssertEqual(e["server"], MarketingVariantRules.ownClientOnlyMessage)
    }

    func testForbiddenClientOnlyMapsToValidation() {
        let f = MarketingCaptureValidation.failure(
            APIErrorKind.forbidden("Invoices are not allowed on own-business campaigns"),
            serverFieldErrors: [OperatingFieldErrorsRegistry.reasonKey: "CLIENT_ONLY"]
        )
        XCTAssertEqual(f.state, .validation)
        XCTAssertEqual(f.fieldErrors["server"], "Invoices are not allowed on own-business campaigns")
        XCTAssertNil(f.fieldErrors[OperatingFieldErrorsRegistry.reasonKey])
    }

    func testForbiddenClientOnlyKeepsServerFieldErrors() {
        let f = MarketingCaptureValidation.failure(
            APIErrorKind.forbidden("FORBIDDEN"),
            serverFieldErrors: [OperatingFieldErrorsRegistry.reasonKey: "CLIENT_ONLY", "action": "Client only"]
        )
        XCTAssertEqual(f.state, .validation)
        XCTAssertEqual(f.fieldErrors, ["action": "Client only"])
        XCTAssertEqual(f.message, MarketingVariantRules.ownClientOnlyMessage)
    }

    func testPlainForbiddenStaysPermission() {
        let f = MarketingCaptureValidation.failure(APIErrorKind.forbidden("Your role cannot record spend"))
        XCTAssertEqual(f.state, .permission)
    }

    func testRegistryCarriesReason() {
        let key = "own-test-\(UUID().uuidString)"
        OperatingFieldErrorsRegistry.record(nil, reason: "CLIENT_ONLY", key: key)
        XCTAssertEqual(OperatingFieldErrorsRegistry.take(key: key), [OperatingFieldErrorsRegistry.reasonKey: "CLIENT_ONLY"])
        XCTAssertTrue(OperatingFieldErrorsRegistry.take(key: key).isEmpty)
    }

    func testOwnHoldMessageMapsToHoldStatus() {
        let f = MarketingCaptureValidation.failure(APIErrorKind.validation("Activity is on hold — no spend while held"))
        XCTAssertEqual(f.state, .validation)
        XCTAssertNotNil(f.fieldErrors["holdStatus"])
    }

    func testOwnHoldCopyHasNoTax() {
        let why = MarketingVariantRules.why(own, "HOLD")
        XCTAssertTrue(why.contains("no spend while held"))
        for text in [why, MarketingOwnQuickAddCopy.holdSubtitle, MarketingOwnQuickAddCopy.holdSticky] {
            XCTAssertFalse(text.contains("GST"), text)
            XCTAssertFalse(text.lowercased().contains("invoice"), text)
        }
        XCTAssertEqual(MarketingOwnQuickAddCopy.holdNotify, ["Owner", "Team"])
        XCTAssertEqual(MarketingOwnQuickAddCopy.holdFigma, "5:41750")
        XCTAssertEqual(MarketingOwnQuickAddCopy.transferFigma, "5:41933")
    }

    func testOwnQuickAddFigmaNodes() {
        XCTAssertEqual(MarketingOwnQuickAddCopy.figmaNode("ACTIVITY"), "5:38980")
        XCTAssertEqual(MarketingOwnQuickAddCopy.figmaNode("PROGRESS"), "5:39056")
        XCTAssertEqual(MarketingOwnQuickAddCopy.figmaNode("SPEND"), "5:39127")
        XCTAssertEqual(MarketingOwnQuickAddCopy.figmaNode("PAYMENT"), "5:39202")
        XCTAssertEqual(MarketingOwnQuickAddCopy.figmaNode("REVISION"), "5:39273")
        XCTAssertEqual(MarketingOwnQuickAddCopy.figmaNode("APPROVAL"), "5:39340")
        XCTAssertEqual(MarketingOwnQuickAddCopy.figmaNode("UPDATE"), "5:39406")
        XCTAssertEqual(MarketingOwnQuickAddCopy.figmaNode("RESULT"), "5:39474")
        XCTAssertEqual(MarketingOwnQuickAddCopy.paymentEmptyFigma, "57:15992")
    }

    func testOwnSpendVendorLabelFollowsCategory() {
        XCTAssertEqual(MarketingOwnQuickAddCopy.spendVendorRowLabel(category: "Production"), MarketingOwnQuickAddCopy.spendVendorLabel)
        XCTAssertEqual(MarketingOwnQuickAddCopy.spendVendorRowLabel(category: "Tools"), MarketingOwnQuickAddCopy.spendVendorOptionalLabel)
    }

    func testOwnPartyPayloadHasPartyTypeNoClientKeys() {
        let p = MarketingMasterCopy.ownPartyPayload(
            partyType: "Creator", contactName: "Riya", phone: nil, email: nil, paymentTerms: "NET 30",
            billingAddress: nil, gstRegistration: "REGISTERED"
        )
        XCTAssertEqual(p["partyType"], .string("CREATOR"))
        XCTAssertEqual(p["paymentTerms"], .string("NET_30"))
        for key in ["clientCode", "poNumber", "retainerActive"] { XCTAssertNil(p[key], key) }
        XCTAssertEqual(MarketingMasterCopy.ownPartyTypes.map(\.code), ["CREATOR", "RETAINER", "MEDIA", "EVENTS", "CONTENT", "VENDOR"])
    }

    func testOwnRateCardUsesVendorMasterId() {
        let p = MarketingMasterCopy.ownRateCardPayload(
            vendorMasterId: "v1", serviceMasterId: nil, rateUnit: "DELIVERABLE", rate: "45000",
            minimumFee: nil, retainerMonthly: nil, billingCycle: "One-time"
        )
        XCTAssertEqual(p["vendorMasterId"], .string("v1"))
        XCTAssertNil(p["clientMasterId"])
        XCTAssertEqual(p["rateCard"], .bool(true))
        XCTAssertNotNil(MarketingMasterCopy.validateOwnRate(name: "Reel", vendorMasterId: nil, rate: "45000", validFrom: "2026-11-01")["vendorMasterId"])
        XCTAssertTrue(MarketingMasterCopy.validateOwnRate(name: "Reel", vendorMasterId: "v1", rate: "45000", validFrom: "2026-11-01").isEmpty)
    }

    func testOwnStripsClientParties() {
        XCTAssertTrue(MarketingMasterCopy.isClientParty(kind: "CUSTOMER", name: "Northstar"))
        XCTAssertTrue(MarketingMasterCopy.isClientParty(kind: "VENDOR", name: "Zest Foods (client)"))
        XCTAssertFalse(MarketingMasterCopy.isClientParty(kind: "VENDOR", name: "Meta Ads"))
        XCTAssertEqual(MarketingMasterCopy.ownKinds(.services), [])
        XCTAssertEqual(MarketingMasterCopy.ownKinds(.clientsVendors), ["VENDOR", "SUPPLIER"])
    }

    func testOwnMastersFigma() {
        XCTAssertEqual(MarketingMasterCopy.ownFigma(.clientsVendors), "5:40128")
        XCTAssertEqual(MarketingMasterCopy.ownFigma(.services), "5:40188")
        XCTAssertEqual(MarketingMasterCopy.ownFigma(.channelsTeams), "5:40270")
        XCTAssertEqual(MarketingMasterCopy.ownFigma(.invite), "5:40327")
        XCTAssertEqual(MarketingMasterCopy.ownPartyFormFigma, "5:42093")
        XCTAssertEqual(MarketingMasterCopy.ownRateCardFigma, "5:42184")
        XCTAssertEqual(MarketingMasterCopy.ownTitle(.clientsVendors), "Vendors & creators")
        XCTAssertEqual(MarketingMasterCopy.ownTitle(.services), "Vendor rates")
    }

    func testOwnViewAllSeventeenSpecs() {
        let specs = ClientMarketingViewAll.specs(own)
        XCTAssertEqual(specs.count, 17)
        XCTAssertEqual(Set(specs.map(\.widgetId)).count, 17)
        XCTAssertEqual(ClientMarketingViewAll.spec("P01", variant: .own)?.figmaNodeId, "5:39609")
        XCTAssertEqual(ClientMarketingViewAll.spec("ME04", variant: .own)?.figmaNodeId, "5:41413")
        XCTAssertEqual(ClientMarketingViewAll.spec("P03", variant: .own)?.footerCta, "Record payment")
        XCTAssertEqual(ClientMarketingViewAll.spec("M04", variant: .own)?.footerCta, "Resolve commitments")
        XCTAssertEqual(ClientMarketingViewAll.spec("P01", variant: .client)?.figmaNodeId, "5:34152")
        XCTAssertEqual(ClientMarketingViewAll.specs(client).map(\.widgetId), specs.map(\.widgetId))
        XCTAssertTrue(Set(specs.map(\.figmaNodeId)).isDisjoint(with: Set(ClientMarketingViewAll.specs.map(\.figmaNodeId))))
    }

    func testWidgetForSection() {
        XCTAssertEqual(ClientMarketingViewAll.widgetForSection("M1"), "M01")
        XCTAssertEqual(ClientMarketingViewAll.widgetForSection("L5"), "L04")
        XCTAssertEqual(ClientMarketingViewAll.widgetForSection("ME3"), "ME03")
        XCTAssertEqual(ClientMarketingViewAll.widgetForSection("me02"), "ME02")
        XCTAssertNil(ClientMarketingViewAll.widgetForSection("MKT-RESULTS"))
        XCTAssertNil(ClientMarketingViewAll.widgetForSection(nil))
    }

    func testOwnViewAllDropsClientBillingRows() {
        let rows = ["SPEND", "SALE", "INVOICE", "COLLECTION", "RESULT"].map {
            WidgetSourceRowPayload(sourceEventId: $0, eventType: $0, title: $0, amount: nil, occurredAt: "2026-11-01", ledgerStatus: nil)
        }
        XCTAssertEqual(ClientMarketingViewAll.visibleRows(rows, variant: .own).map(\.eventType), ["SPEND", "RESULT"])
        XCTAssertEqual(ClientMarketingViewAll.visibleRows(rows, variant: .client).count, 5)
    }

    func testOwnObservedRowCaption() throws {
        let json = #"{"sourceEventId":"e1","eventType":"RESULT","title":"Orders","amount":null,"occurredAt":"2026-11-02","ledgerStatus":null,"attributedSales":"120000","metricCode":"ORDERS","observational":true}"#
        let row = try JSONDecoder().decode(WidgetSourceRowPayload.self, from: Data(json.utf8))
        XCTAssertEqual(row.attributedSales, "120000")
        XCTAssertEqual(row.metricCode, "ORDERS")
        XCTAssertEqual(row.observational, true)
        XCTAssertEqual(ClientMarketingViewAll.ownRowCaption(row), "Attributed sales (observed) · not booked revenue")
        let plain = #"{"sourceEventId":"e2","eventType":"SPEND","title":"Meta","occurredAt":"2026-11-02"}"#
        let row2 = try JSONDecoder().decode(WidgetSourceRowPayload.self, from: Data(plain.utf8))
        XCTAssertNil(row2.observational)
        XCTAssertNil(ClientMarketingViewAll.ownRowCaption(row2))
    }

    func testOwnThemes() {
        XCTAssertEqual(MarketingVariantRules.sheetTheme(own).accent, BusinessTokens.Colors.marketingOwnAccent)
        XCTAssertEqual(MarketingVariantRules.sheetTheme(client).accent, BusinessTokens.Colors.marketingAccent)
        MkUi.activate(.own)
        XCTAssertEqual(MkUi.theme.accent, BusinessTokens.Colors.marketingOwnAccent)
        MkUi.activate(.client)
        XCTAssertEqual(MkUi.theme.accent, BusinessTokens.Colors.marketingAccent)
    }
}
