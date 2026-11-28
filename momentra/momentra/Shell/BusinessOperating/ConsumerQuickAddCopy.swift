import Foundation

enum ConsumerQuickAddCopy {
    static let tagline = "Book. Deliver. Charge."
    static let bookingEstimate = ConsumerCapture.bookingEstimateLabel

    static func title(_ code: String) -> String {
        switch code.uppercased() {
        case "SERVICE", "CHARGE", "FINALIZE", "SALE": return "Finalize Charge"
        case "PURCHASE", "VENDOR": return "Record Purchase"
        case "COLLECTION": return "Record Collection"
        case "PAYMENT", "REIMBURSE": return "Record Payment"
        case "SPEND", "EXPENSE": return "Record Expense"
        case "STOCK": return "Stock Update"
        case "APPOINTMENT", "BOOKING": return "Booking"
        case "STATUS": return "Status / Assignment"
        case "BUDGET", "TARGET": return "Budget / Target Revision"
        case "ISSUE", "UPDATE", "APPROVAL": return "Issue / Approval / Update"
        case "HOLD": return "Appointment hold"
        case "TRANSFER": return "Staff / room transfer"
        case "REPRINT": return "Reprint invoice"
        case "RETURN", "REFUND", "CREDIT_NOTE": return "Refund / credit note"
        default: return code.replacingOccurrences(of: "_", with: " ").capitalized
        }
    }

    static func why(_ code: String) -> String {
        switch code.uppercased() {
        case "SERVICE", "CHARGE", "FINALIZE", "SALE":
            return "Finalized charge posts revenue + output GST once. Booking and completion alone do not."
        case "COLLECTION":
            return "Allocates charge AR — never creates new revenue. A deposit on a booking stays unearned until Finalize Charge."
        case "APPOINTMENT", "BOOKING":
            return "Commitment only — no revenue, no GST. \(ConsumerCapture.bookingEstimateLabel)."
        case "STATUS":
            return "Operational / appointment state only — \(ConsumerCapture.statusNoCharge)."
        case "HOLD":
            return "Hold reserves a slot only. No booking commitment, no revenue, no GST until confirmed or finalized."
        case "TRANSFER":
            return "Transfer reassigns staff or room on an open booking. No revenue, no charge, no GST."
        case "REPRINT":
            return "Reprint re-renders the posted invoice with the same number. No new charge, no revenue or tender change."
        case "RETURN", "REFUND", "CREDIT_NOTE":
            return "Refund pays back cash or keeps customer credit against a posted charge or deposit. No stock return."
        case "STOCK":
            return "Optional consumables — never invent usage from a charge or booking."
        default:
            return "One capture posts one event. Booking is not revenue; GST posts on Finalize Charge."
        }
    }
}
