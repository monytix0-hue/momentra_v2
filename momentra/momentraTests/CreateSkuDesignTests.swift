import XCTest
@testable import momentra

final class CreateSkuDesignTests: XCTestCase {

    func testDozenAutoFillsTwelveAndRequiresPositiveConversion() {
        XCTAssertTrue(CreateSkuRules.needsPackConversion("dozen"))
        XCTAssertTrue(CreateSkuRules.needsPackConversion("dozen (12 pc)"))
        XCTAssertTrue(CreateSkuRules.needsPackConversion("carton"))
        XCTAssertTrue(CreateSkuRules.needsPackConversion("pack"))
        XCTAssertFalse(CreateSkuRules.needsPackConversion("pc"))
        XCTAssertFalse(CreateSkuRules.needsPackConversion("kg"))
        XCTAssertFalse(CreateSkuRules.needsPackConversion("litre (L)"))

        XCTAssertEqual(CreateSkuRules.defaultConversion("dozen"), "12")
        XCTAssertEqual(CreateSkuRules.defaultConversion("DOZEN"), "12")
        XCTAssertNil(CreateSkuRules.defaultConversion("pc"))
        XCTAssertEqual(CreateSkuRules.conversionAfterSelecting(unit: "dozen", current: ""), "12")
        XCTAssertEqual(CreateSkuRules.conversionAfterSelecting(unit: "dozen", current: "24"), "24")

        XCTAssertTrue(CreateSkuRules.conversionIsValid(unit: "pc", conversion: ""))
        XCTAssertFalse(CreateSkuRules.conversionIsValid(unit: "box", conversion: ""))
        XCTAssertFalse(CreateSkuRules.conversionIsValid(unit: "box", conversion: "0"))
        XCTAssertTrue(CreateSkuRules.conversionIsValid(unit: "box", conversion: "12"))
        XCTAssertTrue(CreateSkuRules.canSave(name: "Atta", unit: "pc", conversion: ""))
        XCTAssertFalse(CreateSkuRules.canSave(name: "", unit: "pc", conversion: ""))
        XCTAssertFalse(CreateSkuRules.canSave(name: "Atta", unit: "dozen", conversion: ""))
        XCTAssertTrue(CreateSkuRules.canSave(name: "Atta", unit: "dozen", conversion: "12"))
        XCTAssertNil(CreateSkuRules.resolvedConversion(unit: "pc", conversion: "12"))
        XCTAssertEqual(CreateSkuRules.resolvedConversion(unit: "dozen", conversion: "12"), "12")
    }

    func testDimensionFollowsUnitCategory() {
        XCTAssertEqual(CreateSkuRules.dimension(forCategory: "Count"), "count")
        XCTAssertEqual(CreateSkuRules.dimension(forCategory: "Mass"), "mass")
        XCTAssertEqual(CreateSkuRules.dimension(forCategory: "Volume"), "volume")
        XCTAssertEqual(CreateSkuRules.dimension(forCategory: "Length"), "length")
        XCTAssertEqual(CreateSkuRules.dimension(forCategory: "Area"), "area")
        XCTAssertEqual(CreateSkuRules.category(forUnit: "pc"), "Count")
        XCTAssertEqual(CreateSkuRules.category(forUnit: "kg"), "Mass")
    }

    func testCreateAndUpdateBodiesMapDimensionBarcodeMrpAndCode() {
        var created = OperatingMasterCreateBody(kind: "SKU", name: "Atta 10 kg")
        CreateSkuPayload.applyCatalogueFields(
            to: &created,
            code: "ATT-10",
            unit: "dozen",
            category: "Count",
            conversion: "12",
            sellPrice: "240",
            purchasePrice: "200",
            mrp: "250",
            barcode: "8901234567890",
            tracked: true,
            saleIncludes: "YES",
            purchaseIncludes: "YES"
        )
        XCTAssertEqual(created.code, "ATT-10")
        XCTAssertEqual(created.unit, "dozen")
        XCTAssertEqual(created.dimension, "count")
        XCTAssertEqual(created.conversionToBase, "12")
        XCTAssertEqual(created.sellPrice, "240")
        XCTAssertEqual(created.purchasePrice, "200")
        XCTAssertEqual(created.mrp, "250")
        XCTAssertEqual(created.barcode, "8901234567890")
        XCTAssertEqual(created.tracked, true)
        XCTAssertEqual(created.salePriceIncludesGst, "YES")
        XCTAssertEqual(created.purchasePriceIncludesGst, "YES")

        var updated = OperatingMasterUpdateBody(expectedVersion: 3)
        CreateSkuPayload.applyCatalogueFields(
            to: &updated,
            code: "ATT-10",
            unit: "kg",
            category: "Mass",
            conversion: "",
            sellPrice: "240",
            purchasePrice: "200",
            mrp: "250",
            barcode: "8901234567890",
            tracked: false,
            saleIncludes: "NO",
            purchaseIncludes: "NO"
        )
        XCTAssertEqual(updated.dimension, "mass")
        XCTAssertNil(updated.conversionToBase)
        XCTAssertEqual(updated.mrp, "250")
        XCTAssertEqual(updated.barcode, "8901234567890")
        XCTAssertEqual(updated.tracked, false)
        XCTAssertEqual(updated.salePriceIncludesGst, "NO")
        XCTAssertEqual(updated.purchasePriceIncludesGst, "NO")
        XCTAssertEqual(updated.expectedVersion, 3)
    }

    func testPerMomentPaletteUsesCanonicalAccents() {
        XCTAssertEqual(OperatingMasterPalette.forSubtype("TRADING_WHOLESALE").accent, 0xFF10B981)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("DISTRIBUTION_DEALERSHIP").accent, 0xFFEA580C)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("RETAIL_STORE").accent, 0xFFF43F5E)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("RESTAURANT_FOOD").accent, 0xFFEA580C)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("CONSUMER_SERVICE").accent, 0xFF0D9488)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("STANDARD_PRODUCTION").accent, 0xFFF59E0B)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("MADE_TO_ORDER").accent, 0xFFFBBF24)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("CLIENT_CAMPAIGN").accent, 0xFF6366F1)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("OWN_BUSINESS_CAMPAIGN").accent, 0xFFD946EF)
        XCTAssertEqual(OperatingMasterPalette.forSubtype(nil).accent, OperatingMasterPalette.trading.accent)
        XCTAssertEqual(OperatingMasterPalette.forSubtype("TRADING_WHOLESALE").badge, "Trading")
    }

    func testOnAccentIsDarkOnBrightAmberAndLimeElseWhite() {
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFF10B981), 0xFFFFFFFF)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFFEA580C), 0xFFFFFFFF)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFFF43F5E), 0xFFFFFFFF)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFF0D9488), 0xFFFFFFFF)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFF6366F1), 0xFFFFFFFF)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFFD946EF), 0xFFFFFFFF)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFFF59E0B), 0xFF1C1917)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFFFBBF24), 0xFF1C1917)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFF84CC16), 0xFF1C1917)
        XCTAssertEqual(CreateSkuRules.onAccentARGB(0xFFFCD34D), 0xFF1C1917)
    }
}
