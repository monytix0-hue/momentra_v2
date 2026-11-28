import Foundation

/// Copy for Standard Production (14 Quick Adds) and Made-to-Order (18 Quick Adds).
/// Empty states never invent rows. Delivery is always labeled "Delivery".
enum ManufacturingQuickAddCopy {
    static let deliveryLabel = "Delivery"
    static let paymentEmptyTitle = "NOTHING TO PAY"
    static let paymentEmptyBody = "No unpaid purchase or expense is open."
    static let collectionEmptyTitle = "NOTHING TO COLLECT"
    static let collectionEmptyBody = "No unpaid sale is open."
    static let deliveryEmptyTitle = "NOTHING TO DELIVER"
    static let deliveryEmptyBody = "No open order or invoice to deliver."

    static let standardCore = [
        "SALE", "PURCHASE", "COLLECTION", "PAYMENT", "SPEND", "STOCK", "ORDER",
        "PRODUCTION", "BUDGET",
    ]
    static let standardFulfilment = ["RETURN", "DELIVERY", "APPROVAL", "REWORK"]
    static let standardSupportIssue = ["ISSUE"]
    static let utilities = ["HOLD", "TRANSFER", "REPRINT"]
    static let mtoJourney = ["QUOTATION", "CONFIRM", "OPEN_JOB", "QUOTE_REVISE", "JOB_STATUS"]

    /// 14 Standard Production write tiles (masters excluded).
    static var standardWriteModes: [String] {
        standardCore + standardSupportIssue + standardFulfilment
    }

    /// 18 MTO write tiles: Standard without ORDER, plus Quotation + journey.
    static var mtoWriteModes: [String] {
        standardCore.filter { $0 != "ORDER" } + ["QUOTATION"] + mtoJourney + standardSupportIssue + standardFulfilment
    }

    static func title(_ mode: String, subtype: String?) -> String {
        let mto = ManufacturingCapture.isMto(subtype)
        switch mode.uppercased() {
        case "SALE": return mto ? "Record Sale" : "Record Sale"
        case "PURCHASE": return "Record Purchase"
        case "COLLECTION": return "Record Collection"
        case "PAYMENT": return "Record Payment"
        case "SPEND": return "Record Expense"
        case "STOCK": return "Stock Update"
        case "ORDER": return "Work Order"
        case "QUOTATION": return "Create Quotation"
        case "PRODUCTION": return "Record Production"
        case "BUDGET": return "Revise Budget"
        case "ISSUE": return "Post Issue"
        case "RETURN": return "Return / Credit Note"
        case "DELIVERY": return deliveryLabel
        case "APPROVAL": return "Approval / Reimbursement"
        case "REWORK": return "Rework / scrap / job work"
        case "CONFIRM": return "Accept / Confirm Order"
        case "OPEN_JOB": return "Open Production Job"
        case "QUOTE_REVISE": return "Quote revise / expire"
        case "JOB_STATUS": return "Job status change"
        case "HOLD": return mto ? "Hold job" : "Hold work order"
        case "TRANSFER": return mto ? "Transfer WIP / stock" : "Transfer stock / WIP"
        case "REPRINT": return "Reprint invoice / job card"
        default: return mode.replacingOccurrences(of: "_", with: " ").capitalized
        }
    }

    static func emptyState(mode: String) -> (title: String, body: String)? {
        switch mode.uppercased() {
        case "PAYMENT": return (paymentEmptyTitle, paymentEmptyBody)
        case "COLLECTION": return (collectionEmptyTitle, collectionEmptyBody)
        case "DELIVERY": return (deliveryEmptyTitle, deliveryEmptyBody)
        default: return nil
        }
    }
}
