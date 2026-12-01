import XCTest
@testable import momentra

/// TRD-FORM master extras: party `5:17995`, godown `5:18086`, SKU `5:18165`, price list `5:18290`.
final class TradingMasterExtrasTests: XCTestCase {

    func testTitlesCtasAndFootnotes() {
        XCTAssertEqual(TradingMasterExtras.formTitle(.principals, editingName: nil), "New supplier / buyer")
        XCTAssertEqual(TradingMasterExtras.formTitle(.locations, editingName: nil), "Add godown / branch")
        XCTAssertEqual(TradingMasterExtras.formTitle(.catalogue, editingName: nil), "Create SKU")
        XCTAssertEqual(TradingMasterExtras.formTitle(.priceLists, editingName: nil), "Create price list")
        XCTAssertEqual(TradingMasterExtras.saveCta(.principals), "Save party")
        XCTAssertEqual(TradingMasterExtras.saveCta(.locations), "Save godown / branch")
        XCTAssertEqual(TradingMasterExtras.saveCta(.catalogue), "Save SKU")
        XCTAssertEqual(TradingMasterExtras.saveCta(.priceLists), "Save price list")
        XCTAssertEqual(TradingMasterExtras.saveFootnote(.principals), "Party saved · available in PO / SO")
    }

    func testPartyStatusPreferredMapping() {
        XCTAssertEqual(TradingMasterExtras.partyStatusWire("PREFERRED").status, "ACTIVE")
        XCTAssertTrue(TradingMasterExtras.partyStatusWire("PREFERRED").preferred)
        XCTAssertEqual(TradingMasterExtras.partyStatusWire("INACTIVE").status, "INACTIVE")
        XCTAssertEqual(TradingMasterExtras.partyStatusChip(status: "ACTIVE", preferred: true), "PREFERRED")
        XCTAssertEqual(TradingMasterExtras.partyStatusChip(status: "INACTIVE", preferred: true), "INACTIVE")
    }

    func testGstRegularIsRegisteredAndPausedIsInactive() {
        XCTAssertEqual(TradingMasterExtras.gstRegistrations.first { $0.label == "Regular" }?.code, "REGISTERED")
        XCTAssertEqual(TradingMasterExtras.locationStatuses.first { $0.label == "Paused" }?.code, "INACTIVE")
    }

    func testHoldsStockRoundTripsThroughPayload() throws {
        let toggled = TradingMasterExtras.toggle(TradingMasterExtras.toggle([], "Staples"), "Snacks")
        XCTAssertEqual(toggled, ["Staples", "Snacks"])
        XCTAssertEqual(TradingMasterExtras.toggle(toggled, "staples"), ["Snacks"])
        let merged = DistributionMasterExtras.merge(
            existing: ["holdsCategories": ["Beverages"], "legacy": "x"],
            extras: ["holdsCategories": .strings(toggled), "displayOrder": .number(2)]
        )
        XCTAssertEqual(merged["holdsCategories"], .strings(["Staples", "Snacks"]))
        XCTAssertEqual(merged["legacy"], .string("x"))
        let cleared = DistributionMasterExtras.merge(existing: ["holdsCategories": ["Beverages"]], extras: ["holdsCategories": .strings([])])
        XCTAssertNil(cleared["holdsCategories"])
        let data = try JSONEncoder().encode(["holdsCategories": OperatingPayloadValue.strings(["Staples"])])
        XCTAssertEqual(String(data: data, encoding: .utf8), #"{"holdsCategories":["Staples"]}"#)
        XCTAssertEqual(TradingMasterExtras.strings(["holdsCategories": ["Snacks", " ", "Staples"]], "holdsCategories"), ["Snacks", "Staples"])
    }

    func testOnlyTradingWholesale() {
        XCTAssertTrue(TradingMasterExtras.isTrading("trading_wholesale"))
        XCTAssertFalse(TradingMasterExtras.isTrading("DISTRIBUTION_DEALERSHIP"))
        XCTAssertFalse(TradingMasterExtras.isTrading(nil))
    }

    func testPartySectionsSplitKindsAndCreateRole() {
        XCTAssertEqual(PartyMasterSection.suppliers.kinds, Set(["SUPPLIER", "PRINCIPAL", "VENDOR"]))
        XCTAssertEqual(PartyMasterSection.buyers.kinds, Set(["BUYER", "CUSTOMER", "DEALER"]))
        XCTAssertTrue(PartyMasterSection.supplierKinds.isDisjoint(with: PartyMasterSection.buyerKinds))
        XCTAssertEqual(PartyMasterSection.suppliers.createKind(distribution: false), "SUPPLIER")
        XCTAssertEqual(PartyMasterSection.buyers.createKind(distribution: false), "BUYER")
        XCTAssertEqual(PartyMasterSection.suppliers.createKind(distribution: true), "PRINCIPAL")
        XCTAssertEqual(PartyMasterSection.buyers.createKind(distribution: true), "DEALER")
        XCTAssertEqual(PartyMasterSection.buyers.newCta(distribution: false), "+ New buyer")
        XCTAssertEqual(PartyMasterSection.suppliers.newCta(distribution: false), "+ New supplier")
        XCTAssertEqual(PartyMasterSection.suppliers.formTitle(distribution: false, editingName: nil), "New supplier")
        XCTAssertEqual(PartyMasterSection.buyers.formTitle(distribution: false, editingName: nil), "New buyer")
        XCTAssertEqual(PartyMasterSection.suppliers.saveCta(distribution: false), "Save supplier")
        XCTAssertEqual(PartyMasterSection.buyers.saveCta(distribution: false), "Save buyer")
        XCTAssertEqual(PartyMasterSection.buyers.title(distribution: false), "Buyers")
        XCTAssertEqual(PartyMasterSection.buyers.title(distribution: true), "Dealers")
    }

    func testFromKindMapsBuyerAndSupplierKindsWithoutUsingDisplayName() {
        for kind in ["BUYER", "CUSTOMER", "DEALER", "buyer"] {
            XCTAssertEqual(PartyMasterSection.section(forKind: kind), .buyers)
        }
        for kind in ["SUPPLIER", "PRINCIPAL", "VENDOR", "vendor"] {
            XCTAssertEqual(PartyMasterSection.section(forKind: kind), .suppliers)
        }
        XCTAssertEqual(PartyMasterSection.section(forKind: "BUYER"), .buyers)
        XCTAssertEqual(PartyMasterSection.section(forKind: "SUPPLIER"), .suppliers)
    }

    func testSalesPickersExcludeSuppliersAndPurchasePickersExcludeBuyers() {
        XCTAssertTrue(OperatingLovKindMatch.masterMatches(pickerKind: "BUYER", masterKind: "BUYER"))
        XCTAssertTrue(OperatingLovKindMatch.masterMatches(pickerKind: "BUYER", masterKind: "CUSTOMER"))
        XCTAssertTrue(OperatingLovKindMatch.masterMatches(pickerKind: "BUYER", masterKind: "DEALER"))
        XCTAssertFalse(OperatingLovKindMatch.masterMatches(pickerKind: "BUYER", masterKind: "SUPPLIER"))
        XCTAssertFalse(OperatingLovKindMatch.masterMatches(pickerKind: "BUYER", masterKind: "PRINCIPAL"))
        XCTAssertTrue(OperatingLovKindMatch.masterMatches(pickerKind: "SUPPLIER", masterKind: "SUPPLIER"))
        XCTAssertTrue(OperatingLovKindMatch.masterMatches(pickerKind: "SUPPLIER", masterKind: "PRINCIPAL"))
        XCTAssertFalse(OperatingLovKindMatch.masterMatches(pickerKind: "SUPPLIER", masterKind: "BUYER"))
        XCTAssertFalse(OperatingLovKindMatch.masterMatches(pickerKind: "SUPPLIER", masterKind: "DEALER"))
        XCTAssertFalse(OperatingLovKindMatch.masterMatches(pickerKind: "SUPPLIER", masterKind: "CUSTOMER"))
    }
}
