import XCTest
@testable import momentra

final class OperatingLovExpensePayeeTests: XCTestCase {

    func testExpensePayeeSuggestionsExcludePartyMasters() throws {
        let json = """
        {
          "activity": [
            {"id":"sp-1","title":"Diesel","eventType":"SPEND","occurredAt":"2026-01-01","counterpartyName":"Highway Fuels"},
            {"id":"sp-2","title":"Freight","eventType":"SPEND","occurredAt":"2026-01-02","counterpartyName":"  highway fuels  "},
            {"id":"pur-1","title":"Rice","eventType":"PURCHASE","occurredAt":"2026-01-03","counterpartyName":"Northstar Mills"}
          ],
          "paymentReadiness": [
            {"id":"sp-1","title":"Diesel","amount":"4200","relevance":"PAYABLE","status":"OPEN","counterpartyName":"Highway Fuels"}
          ],
          "masters": [
            {"id":"m1","kind":"SUPPLIER","name":"Northstar Mills"},
            {"id":"m2","kind":"BUYER","name":"City Retail"}
          ]
        }
        """
        let projection = try JSONDecoder().decode(OperatingProjectionPayload.self, from: Data(json.utf8))
        let payee = expensePayeeRows(projection).map(\.name)
        XCTAssertEqual(payee, ["Highway Fuels"])
        XCTAssertFalse(payee.contains(where: { $0.localizedCaseInsensitiveContains("Northstar") }))
    }

    func testPayeePickerStillIncludesSuppliers() throws {
        let json = #"{"masters":[{"id":"m1","kind":"SUPPLIER","name":"Northstar Mills"}]}"#
        let projection = try JSONDecoder().decode(OperatingProjectionPayload.self, from: Data(json.utf8))
        let rows = buildOperatingLovOptions(kind: OperatingLovKind.payee, projection: projection).map(\.name)
        XCTAssertTrue(rows.contains("Northstar Mills"))
    }

    func testExpensePayeeAllowsFreeText() {
        XCTAssertTrue(OperatingLovKind.allowsFreeTextEntry(OperatingLovKind.expensePayee))
        XCTAssertFalse(OperatingLovKind.canCreateMaster(OperatingLovKind.expensePayee))
    }
}