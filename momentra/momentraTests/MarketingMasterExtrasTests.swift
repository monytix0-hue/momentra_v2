import XCTest
@testable import momentra

/// MKT Client masters (APK `MarketingMasterCopyTest` parity).
final class MarketingMasterExtrasTests: XCTestCase {

    func testTabsAndFrames() {
        XCTAssertEqual(MarketingMasterCopy.Tab.allCases.map(\.figmaList), ["5:31960", "5:32029", "5:32134", "5:31876"])
        XCTAssertEqual(MarketingMasterCopy.Tab.clientsVendors.figmaForm, "5:32207")
        XCTAssertEqual(MarketingMasterCopy.Tab.services.figmaForm, "5:32390")
        XCTAssertEqual(MarketingMasterCopy.Tab.channelsTeams.figmaForm, "5:32307")
        XCTAssertEqual(MarketingMasterCopy.rateCardFigma, "5:32521")
        XCTAssertEqual(MarketingMasterCopy.tabForLabel("Catalogue"), .services)
        XCTAssertEqual(MarketingMasterCopy.tabForLabel("People"), .invite)
        XCTAssertEqual(MarketingMasterCopy.tabForLabel("Channels & teams"), .channelsTeams)
        XCTAssertEqual(MarketingMasterCopy.tabForLabel(nil), .clientsVendors)
        XCTAssertEqual(MarketingMasterCopy.tabForTile("SERVICES_RATE_CARD"), "Services & rate card")
        XCTAssertNil(MarketingMasterCopy.tabForTile("SPEND"))
    }

    func testKinds() {
        XCTAssertEqual(MarketingMasterCopy.partyKind("Vendor"), "VENDOR")
        XCTAssertEqual(MarketingMasterCopy.partyKind("Client"), "CUSTOMER")
        XCTAssertEqual(MarketingMasterCopy.channelTeamKind("Channel"), "CHANNEL")
        XCTAssertEqual(MarketingMasterCopy.channelTeamKind("Team member"), "STAFF")
        XCTAssertEqual(MarketingMasterCopy.partyLabel(kind: "SUPPLIER"), "Vendor")
        XCTAssertEqual(MarketingMasterCopy.rateUnits, ["HOUR", "DAY", "DELIVERABLE", "MONTH", "RETAINER", "FIXED"])
    }

    func testPayloadBuildersDropBlanks() {
        let party = MarketingMasterCopy.partyPayload(
            contactName: " Asha ", phone: "", email: nil, paymentTerms: "NET 30", billingAddress: nil,
            gstRegistration: "REGISTERED", clientCode: nil, poNumber: nil, retainerActive: true
        )
        XCTAssertEqual(party["contactName"], .string("Asha"))
        XCTAssertEqual(party["paymentTerms"], .string("NET_30"))
        XCTAssertEqual(party["retainerActive"], .bool(true))
        XCTAssertNil(party["phone"])

        let channel = MarketingMasterCopy.channelPayload(group: "Paid", platform: "Meta", primaryMetric: "ctr")
        XCTAssertEqual(channel["channelGroup"], .string("PAID"))
        XCTAssertEqual(channel["defaultUnit"], .string("%"))

        let card = MarketingMasterCopy.rateCardPayload(
            clientMasterId: nil, serviceMasterId: "s1", rateUnit: "MONTH", rate: "₹45,000",
            minimumFee: "", retainerMonthly: nil, billingCycle: "One-time"
        )
        XCTAssertEqual(card["rateCard"], .bool(true))
        XCTAssertEqual(card["rate"], .string("45000"))
        XCTAssertEqual(card["billingCycle"], .string("ONE_TIME"))
        XCTAssertNil(card["minimumFee"])
    }

    func testRateCardDetectionAndTableIds() throws {
        let json = #"{"rateCard":true,"x":"y"}"#
        let payload = try JSONDecoder().decode([String: AnyDecodable].self, from: Data(json.utf8))
        XCTAssertTrue(MarketingMasterCopy.isRateCard(payload))
        XCTAssertFalse(MarketingMasterCopy.isRateCard(nil))
        XCTAssertTrue(MarketingMasterCopy.isTableId("3f2504e0-4f89-11d3-9a0c-0305e82c3301"))
        XCTAssertFalse(MarketingMasterCopy.isTableId("new:Acme"))
    }

    func testValidation() {
        XCTAssertEqual(MarketingMasterCopy.validateParty(name: " ", email: "bad")["name"], "Name is required.")
        XCTAssertEqual(MarketingMasterCopy.validateParty(name: "A", email: "bad")["email"], "Enter a valid email.")
        let rc = MarketingMasterCopy.validateRateCard(name: "FY26", serviceId: "new:x", rate: "0", validFrom: "")
        XCTAssertEqual(Set(rc.keys), ["service", "rate", "validFrom"])
    }
}
