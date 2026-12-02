import Foundation
import Testing
@testable import momentra

struct OperatingLovCatalogTests {
    @Test func pricePresetsOmitsEmptyListAndZeroConfirmRow() {
        let rows = OperatingLovSeeds.pricePresets(list: nil, trading: nil, promo: nil)
        #expect(rows.map(\.id) == ["seed-price-custom"])
        #expect(rows.contains(where: { $0.id == "seed-price-open" }) == false)
        #expect(rows.contains(where: { $0.name.localizedCaseInsensitiveContains("to be confirmed") }) == false)
    }

    @Test func pricePresetsHidesZeroListPrice() {
        let rows = OperatingLovSeeds.pricePresets(list: "0", trading: "₹0", promo: "0.00")
        #expect(rows.map(\.id) == ["seed-price-custom"])
    }

    @Test func pricePresetsShowsMasterListPrice() {
        let rows = OperatingLovSeeds.pricePresets(list: "120.00", trading: "110", promo: nil)
        #expect(rows.map(\.id) == ["seed-price-list", "seed-price-trading", "seed-price-custom"])
        #expect(rows[0].name == "List price")
        #expect(rows[0].detailAmount == "120.00")
        #expect(rows[1].name == "₹110")
    }

    @Test func lovChipCategoriesDropsDuplicateAll() {
        let options = [
            OperatingLovOption(id: "a", name: "List price", kind: OperatingLovKind.price, category: "All"),
            OperatingLovOption(id: "b", name: "Custom price", kind: OperatingLovKind.price, category: "All"),
        ]
        #expect(OperatingLovSeeds.lovChipCategories(from: options).isEmpty)
    }

    @Test func lovChipCategoriesListsAllOnceThenExtras() {
        let options = [
            OperatingLovOption(id: "a", name: "Kg", kind: "UOM", category: "Weight"),
            OperatingLovOption(id: "b", name: "Pc", kind: "UOM", category: "Count"),
            OperatingLovOption(id: "c", name: "Custom", kind: "UOM", category: "All"),
        ]
        #expect(OperatingLovSeeds.lovChipCategories(from: options) == ["All", "Count", "Weight"])
    }

    @Test func mergeProductLovCommercialAppendsTableSkus() {
        let options = [
            OperatingLovOption(id: "proj-1", name: "Existing oil", kind: "PRODUCT", sellPrice: nil),
        ]
        let products = [
            master("proj-1", kind: "PRODUCT", name: "Existing oil", sellPrice: "80"),
            master("new-1", kind: "SKU", name: "virgin coconut oils", sellPrice: "199"),
        ]
        let merged = mergeProductLovCommercial(options: options, tableMasters: products)
        #expect(merged.count == 2)
        #expect(merged[0].sellPrice == "80")
        #expect(merged.contains(where: { $0.id == "new-1" && $0.name == "virgin coconut oils" && $0.sellPrice == "199" }))
    }

    @Test func mergeProductLovCommercialDoesNotDuplicateByName() {
        let options = [
            OperatingLovOption(id: "event-1", name: "Virgin Coconut Oils", kind: "PRODUCT"),
        ]
        let products = [
            master("table-1", kind: "SKU", name: "virgin coconut oils", sellPrice: "199"),
        ]
        let merged = mergeProductLovCommercial(options: options, tableMasters: products)
        #expect(merged.count == 1)
        #expect(merged[0].sellPrice == "199")
    }

    @Test func resolveProductMasterForPrefillPrefersCatalogueHsnOverPricedEventDuplicate() {
        let option = OperatingLovOption(id: "event-1", name: "Coconut Oil", kind: "PRODUCT", sellPrice: "80")
        let masters = [
            master("event-1", kind: "PRODUCT", name: "Coconut Oil", sellPrice: "80", source: "EVENT", mrp: "99"),
            master("table-1", kind: "SKU", name: "Coconut Oil", purchasePrice: "60", source: "MASTER", hsn: "1513", gstRate: "5"),
        ]
        let resolved = resolveProductMasterForPrefill(option: option, masters: masters)
        #expect(resolved?.id == "table-1")
        #expect(resolved?.hsn == "1513")
        #expect(resolved?.gstRate == "5")
    }

    @Test func mergeProductLovCommercialOverlaysHsnFromTable() {
        let options = [
            OperatingLovOption(id: "proj-1", name: "Coconut Oil", kind: "PRODUCT", sellPrice: "80"),
        ]
        let products = [
            master("proj-1", kind: "SKU", name: "Coconut Oil", sellPrice: "80", source: "MASTER", hsn: "1513", gstRate: "5"),
        ]
        let merged = mergeProductLovCommercial(options: options, tableMasters: products)
        #expect(merged[0].hsn == "1513")
        #expect(merged[0].gstRate == "5")
    }

    private func master(
        _ id: String,
        kind: String,
        name: String,
        sellPrice: String? = nil,
        purchasePrice: String? = nil,
        source: String? = nil,
        mrp: String? = nil,
        hsn: String? = nil,
        gstRate: String? = nil
    ) -> OperatingMasterPayload {
        var obj: [String: Any] = ["id": id, "kind": kind, "name": name, "unit": "jar"]
        if let sellPrice { obj["sellPrice"] = sellPrice }
        if let purchasePrice { obj["purchasePrice"] = purchasePrice }
        if let source { obj["source"] = source }
        if let mrp { obj["mrp"] = mrp }
        if let hsn { obj["hsn"] = hsn }
        if let gstRate { obj["gstRate"] = gstRate }
        let data = try! JSONSerialization.data(withJSONObject: obj)
        return try! JSONDecoder().decode(OperatingMasterPayload.self, from: data)
    }
}
