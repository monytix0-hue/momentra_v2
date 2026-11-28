import Foundation

/// Harbor Mart Quick Add titles and helper copy (Figma RTL-QA / RTL-UTIL).
enum RetailQuickAddCopy {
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
        case "STATUS": return "Status / Fulfil"
        case "BUDGET", "TARGET": return "Budget / Target Revision"
        case "ISSUE", "UPDATE": return "Post Update / Issue"
        case "HOLD": return "Park bill"
        case "TRANSFER": return "Transfer stock"
        case "REPRINT": return "Reprint receipt"
        case "APPROVAL", "REIMBURSE": return "Approval / Reimbursement"
        default: return code.replacingOccurrences(of: "_", with: " ").capitalized
        }
    }
}
