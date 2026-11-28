import Foundation

enum RestaurantQuickAddCopy {
    static func title(_ code: String) -> String {
        switch code.uppercased() {
        case "SALE": return "POS Sale"
        case "PURCHASE": return "Record Purchase"
        case "COLLECTION": return "Record Collection"
        case "PAYMENT": return "Record Payment"
        case "SPEND", "EXPENSE": return "Record Expense"
        case "STOCK": return "Stock Update"
        case "ORDER", "CUSTOMER_ORDER", "SALE_ORDER", "SALES_ORDER": return "Sales Order"
        case "PURCHASE_ORDER": return "Purchase Order"
        case "STATUS": return "Status / Assignment"
        case "BUDGET", "TARGET": return "Budget / Target Revision"
        case "ISSUE", "UPDATE": return "Post Update / Issue"
        case "APPROVAL", "REIMBURSE": return "Approval / Reimbursement"
        case "KOT_SEND": return "KOT Send"
        case "KOT_FIRE": return "KOT Fire"
        case "KOT_REPRINT": return "KOT Reprint"
        default: return code.replacingOccurrences(of: "_", with: " ").capitalized
        }
    }
}
