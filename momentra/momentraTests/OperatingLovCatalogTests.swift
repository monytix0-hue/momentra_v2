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
        let merged = mergeProductLovCommercial(options: options, products: products)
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
        let merged = mergeProductLovCommercial(options: options, products: products)
        #expect(merged.count == 1)
        #expect(merged[0].sellPrice == "199")
    }

    private func master(_ id: String, kind: String, name: String, sellPrice: String? = nil) -> OperatingMasterPayload {
        var obj: [String: Any] = ["id": id, "kind": kind, "name": name, "unit": "jar"]
        if let sellPrice { obj["sellPrice"] = sellPrice }
        let data = try! JSONSerialization.data(withJSONObject: obj)
        return try! JSONDecoder().decode(OperatingMasterPayload.self, from: data)
    }
}
