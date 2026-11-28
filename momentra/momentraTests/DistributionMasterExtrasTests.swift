import XCTest
@testable import momentra

/// DST-FORM master extras — payload merge keeps retail keys, blanks clear, bools stay bools.
final class DistributionMasterExtrasTests: XCTestCase {

    func testGstRegistrationIncludesComposition() {
        XCTAssertEqual(DistributionMasterExtras.gstRegistrations.map(\.code), ["REGISTERED", "COMPOSITION", "UNREGISTERED", "NOT_SURE"])
        XCTAssertTrue(DistributionMasterExtras.gstRegistrationNote("COMPOSITION").contains("no GST charged"))
        XCTAssertTrue(DistributionMasterExtras.gstRegistrationNote(nil).hasPrefix("Registered"))
    }

    func testMergeKeepsExistingKeysAndClearsBlanks() {
        let existing: [String: Any] = ["category": "Staples", "phone": "999", "legacy": 3]
        let merged = DistributionMasterExtras.merge(
            existing: existing,
            extras: ["phone": .string("  "), "email": .string(" a@b.in "), "preferred": .bool(true)]
        )
        XCTAssertEqual(merged["category"], .string("Staples"))
        XCTAssertNil(merged["phone"])
        XCTAssertEqual(merged["email"], .string("a@b.in"))
        XCTAssertEqual(merged["preferred"], .bool(true))
        XCTAssertEqual(merged["legacy"], .number(3))
    }

    func testPayloadEncodesBoolAsJsonBool() throws {
        let data = try JSONEncoder().encode(["preferred": OperatingPayloadValue.bool(true), "pack": "12"])
        let json = String(decoding: data, as: UTF8.self)
        XCTAssertTrue(json.contains("\"preferred\":true"))
        XCTAssertTrue(json.contains("\"pack\":\"12\""))
    }

    func testReadersTolerateOlderShapes() {
        XCTAssertTrue(DistributionMasterExtras.bool(["preferred": true], "preferred"))
        XCTAssertTrue(DistributionMasterExtras.bool(["preferred": "YES"], "preferred"))
        XCTAssertFalse(DistributionMasterExtras.bool(nil, "preferred"))
        XCTAssertEqual(DistributionMasterExtras.string(["phone": "98"], "phone"), "98")
        XCTAssertEqual(DistributionMasterExtras.string(["phone": 98], "phone"), "")
    }
}
