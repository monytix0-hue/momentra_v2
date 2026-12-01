import Foundation

/// Shared DST/TRD picker kind catalog (APK `OperatingLovKind` / `OperatingLovSeeds` parity).
enum OperatingLovKind {
    static let product = "PRODUCT"
    static let buyer = "BUYER"
    static let customer = "CUSTOMER"
    static let supplier = "SUPPLIER"
    static let payee = "PAYEE"
    /// Trading expense payee — saved SPEND names only; not party masters.
    static let expensePayee = "EXPENSE_PAYEE"
    static let staff = "STAFF"
    static let channel = "CHANNEL"
    static let location = "LOCATION"
    static let uom = "UOM"
    static let paymentMethod = "PAYMENT_METHOD"
    static let paymentTerms = "PAYMENT_TERMS"
    static let carrier = "CARRIER"
    static let obligation = "OBLIGATION"
    static let openInvoices = "OPEN_INVOICES"
    static let openPayables = "OPEN_PAYABLES"
    static let openOrders = "OPEN_ORDERS"
    static let salesOrder = "SALES_ORDER"
    static let purchaseOrder = "PURCHASE_ORDER"
    static let pendingDeliveries = "PENDING_DELIVERIES"
    static let returnable = "RETURNABLE"
    static let pendingRequests = "PENDING_REQUESTS"
    static let linkedSource = "LINKED_SOURCE"
    static let expenseType = "EXPENSE_TYPE"
    static let expenseCategory = "EXPENSE_CATEGORY"
    static let stockReason = "STOCK_REASON"
    static let returnReason = "RETURN_REASON"
    static let reason = "REASON"
    static let note = "NOTE"
    static let amountNow = "AMOUNT_NOW"
    static let documentAmount = "DOCUMENT_AMOUNT"
    static let lineQty = "LINE_QTY"
    static let stockQty = "STOCK_QTY"
    static let price = "PRICE"
    static let gstRate = "GST_RATE"
    static let decision = "DECISION"
    static let billKind = "BILL_KIND"
    static let movementType = "MOVEMENT_TYPE"
    static let notify = "NOTIFY"
    static let dateValue = "DATE_VALUE"

    // MKT Client (CLIENT_CAMPAIGN) pickers — `buildMarketingClientLovOptions`.
    static let client = "CLIENT"
    static let vendor = "VENDOR"
    static let service = "SERVICE"
    static let openActivities = "OPEN_ACTIVITIES"
    static let teamMember = "TEAM_MEMBER"
    static let approvalItem = "APPROVAL_ITEM"
    static let postedInvoice = "POSTED_INVOICE"
    static let metric = "METRIC"
    static let attributionModel = "ATTRIBUTION_MODEL"
    static let marketingSpendCategory = "MARKETING_SPEND_CATEGORY"

    static let marketingClientKinds: Set<String> = [
        client, vendor, service, openActivities, teamMember, approvalItem, postedInvoice,
        metric, attributionModel, marketingSpendCategory,
    ]

    static func title(for kind: String) -> String {
        switch kind.uppercased() {
        case product: return "Product"
        case buyer, customer: return "Customer"
        case supplier: return "Supplier"
        case payee, expensePayee: return "Payee"
        case staff: return "Staff"
        case channel: return "Channel / route"
        case location: return "Location"
        case uom: return "Unit of measure"
        case paymentMethod: return "Payment method"
        case paymentTerms: return "Payment terms"
        case carrier: return "Reference / carrier"
        case obligation: return "Open record"
        case openInvoices: return "Open invoices"
        case openPayables: return "Open payables"
        case openOrders, salesOrder, purchaseOrder: return "Open orders"
        case pendingDeliveries: return "Pending deliveries"
        case returnable: return "Returnable sources"
        case pendingRequests: return "Pending requests"
        case linkedSource: return "Linked source"
        case expenseType, expenseCategory: return "Expense type"
        case stockReason: return "Stock reason"
        case returnReason: return "Return reason"
        case reason: return "Reason"
        case note: return "Note"
        case amountNow: return "Amount now"
        case documentAmount: return "Document amount"
        case lineQty: return "Line quantity"
        case stockQty: return "Stock quantity"
        case price: return "Price"
        case gstRate: return "GST rate"
        case decision: return "Decision"
        case billKind: return "Bill / print"
        case movementType: return "Type"
        case notify: return "Notify / title"
        case dateValue: return "Date value"
        case client: return "Client"
        case vendor: return "Vendor"
        case service: return "Service"
        case openActivities: return "Activity"
        case teamMember: return "Team member"
        case approvalItem: return "Approval item"
        case postedInvoice: return "Posted invoice"
        case metric: return "Metric"
        case attributionModel: return "Attribution model"
        case marketingSpendCategory: return "Spend category"
        default:
            let lower = kind.lowercased()
            return lower.prefix(1).uppercased() + lower.dropFirst()
        }
    }

    static func searchHint(for kind: String) -> String {
        switch kind.uppercased() {
        case product: return "Search product or SKU"
        case buyer, customer: return "Search customer or GSTIN"
        case payee: return "Search payee"
        case expensePayee: return "Search or type expense payee"
        case staff: return "Search staff"
        case channel: return "Search channel or route"
        case location: return "Search a stock location"
        case uom: return "Search unit"
        case paymentMethod: return "Search method"
        case paymentTerms: return "Search payment terms"
        case carrier: return "Search carrier or reference"
        case openInvoices, obligation: return "Search invoice or party"
        case openPayables: return "Search bill or supplier"
        case openOrders, salesOrder, purchaseOrder: return "Search order no. or party"
        case pendingDeliveries, returnable: return "Search invoice, PO or party"
        case pendingRequests: return "Search request or person"
        case expenseType, expenseCategory: return "Search expense type"
        case stockReason, returnReason, reason: return "Search reason"
        case note: return "Search or pick a note"
        case amountNow: return "Search or pick an amount"
        case documentAmount: return "Search or pick the document total"
        case lineQty: return "Search or pick a quantity"
        case stockQty: return "Search or pick a stock qty"
        case price: return "Search or pick a unit price"
        case gstRate: return "Search GST rate"
        case decision: return "Search decision"
        case billKind: return "Search bill or print kind"
        case movementType: return "Search movement type"
        case notify: return "Search notify preset"
        case dateValue: return "Search or pick a date"
        default: return "Search \(title(for: kind).lowercased())"
        }
    }

    static func footerLeft(for kind: String) -> String {
        switch kind.uppercased() {
        case product, payee, buyer, customer, supplier: return "Saved to masters"
        case staff: return "Saved to the people list"
        case channel: return "Channels set in Setup"
        case location, paymentMethod, paymentTerms, carrier: return "Options set in Setup"
        case uom: return "Conversions from product"
        case expensePayee: return "+ Add custom payee"
        case openInvoices: return "Only unpaid / part-paid sales"
        case openPayables: return "Only unpaid / part-paid bills"
        case pendingDeliveries: return "Cannot deliver against an order"
        case returnable: return "Credit ≤ remaining returnable"
        case pendingRequests: return "Role-gated actions only"
        case stockReason, returnReason, reason: return "Reason is audited"
        case expenseType, expenseCategory: return "+ Add expense type"
        case note: return "Note writes back to the field"
        case amountNow, documentAmount, lineQty, stockQty, price: return "Amount writes back to the field"
        case openOrders, salesOrder, purchaseOrder: return "Creates a commitment only"
        default: return ""
        }
    }

    static func footerRight(for kind: String) -> String {
        switch kind.uppercased() {
        case product, payee, buyer, customer, supplier: return "+ Add"
        case staff: return "+ Add staff"
        case channel: return "Optional field"
        case location, paymentMethod, paymentTerms, carrier: return "Owner / Admin manage"
        case uom: return "Product master"
        case expensePayee: return "Not saved to masters"
        case openInvoices: return "Never posts a sale"
        case openPayables: return "No new purchase"
        case pendingDeliveries: return "Physical movement only"
        case returnable: return "No source, no return"
        case pendingRequests: return "No unlinked approvals"
        case stockReason: return "Never a purchase or sale"
        case returnReason, reason: return "Goods outcome is separate"
        case expenseType, expenseCategory: return "Owner / Admin (D4)"
        case note, amountNow, documentAmount, lineQty, stockQty, price:
            return "Nothing is posted until you save"
        case openOrders, salesOrder, purchaseOrder: return "+ New order"
        default: return ""
        }
    }

    static func canCreateMaster(_ kind: String) -> Bool {
        switch kind.uppercased() {
        case product, buyer, customer, supplier, payee, staff, channel, location, expenseType, expenseCategory:
            return true
        default: return false
        }
    }

    static func masterKindForCreate(_ kind: String) -> String {
        switch kind.uppercased() {
        case buyer, customer: return "BUYER"
        case payee: return "VENDOR"
        case expenseType, expenseCategory: return "EXPENSE_CATEGORY"
        default: return kind.uppercased()
        }
    }

    static func allowsFreeTextEntry(_ kind: String) -> Bool {
        kind.uppercased() == expensePayee
    }
}

enum OperatingLovSeeds {
    static let paymentMethods: [OperatingLovOption] = [
        .init(id: "seed-pay-UPI", name: "UPI", kind: OperatingLovKind.paymentMethod, subtitle: "Ref no. required", detailAmount: "Default", category: "All"),
        .init(id: "seed-pay-Cash", name: "Cash", kind: OperatingLovKind.paymentMethod, subtitle: "Counter / route cash", category: "All"),
        .init(id: "seed-pay-Bank", name: "Bank transfer", kind: OperatingLovKind.paymentMethod, subtitle: "NEFT · RTGS · IMPS", category: "All"),
        .init(id: "seed-pay-Cheque", name: "Cheque", kind: OperatingLovKind.paymentMethod, subtitle: "Cheque no. + date", category: "All"),
        .init(id: "seed-pay-Card", name: "Card", kind: OperatingLovKind.paymentMethod, subtitle: "Last 4 digits", category: "All"),
    ]

    static let paymentTerms: [OperatingLovOption] = [
        .init(id: "seed-terms-Immediate", name: "Immediate", kind: OperatingLovKind.paymentTerms, subtitle: "Due on this document", category: "All"),
        .init(id: "seed-terms-7", name: "Net 7", kind: OperatingLovKind.paymentTerms, subtitle: "Due in 7 days", category: "All"),
        .init(id: "seed-terms-15", name: "Net 15", kind: OperatingLovKind.paymentTerms, subtitle: "Due in 15 days", category: "All"),
        .init(id: "seed-terms-30", name: "Net 30", kind: OperatingLovKind.paymentTerms, subtitle: "Due in 30 days", category: "All"),
        .init(id: "seed-terms-Adv", name: "Advance", kind: OperatingLovKind.paymentTerms, subtitle: "Collect before dispatch", category: "All"),
    ]

    static let carriers: [OperatingLovOption] = [
        .init(id: "seed-car-Own", name: "Own truck", kind: OperatingLovKind.carrier, subtitle: "Own fleet", category: "All"),
        .init(id: "seed-car-Hired", name: "Hired freight", kind: OperatingLovKind.carrier, subtitle: "Third-party transporter", category: "All"),
        .init(id: "seed-car-Post", name: "India Post", kind: OperatingLovKind.carrier, subtitle: "Parcel service", category: "All"),
        .init(id: "seed-car-Pickup", name: "Customer pickup", kind: OperatingLovKind.carrier, subtitle: "Ex-godown", category: "All"),
        .init(id: "seed-car-TBA", name: "To be assigned", kind: OperatingLovKind.carrier, subtitle: "Carrier not yet set", category: "All"),
    ]

    static let stockReasons: [OperatingLovOption] = [
        .init(id: "seed-sr-Count", name: "Stock count", kind: OperatingLovKind.stockReason, subtitle: "Reconcile to counted qty", category: "All"),
        .init(id: "seed-sr-Open", name: "Opening stock", kind: OperatingLovKind.stockReason, subtitle: "First-time balance", category: "All"),
        .init(id: "seed-sr-Dmg", name: "Damage", kind: OperatingLovKind.stockReason, subtitle: "Write-off · note needed", category: "All"),
        .init(id: "seed-sr-Loss", name: "Loss / theft", kind: OperatingLovKind.stockReason, subtitle: "Needs approval", category: "All"),
        .init(id: "seed-sr-Exp", name: "Expiry", kind: OperatingLovKind.stockReason, subtitle: "Batch expired", category: "All"),
    ]

    static let returnReasons: [OperatingLovOption] = [
        .init(id: "seed-rr-Dmg", name: "Damage / defect", kind: OperatingLovKind.returnReason, subtitle: "Inspect before restock", category: "All"),
        .init(id: "seed-rr-Cust", name: "Customer return", kind: OperatingLovKind.returnReason, subtitle: "No fault", category: "All"),
        .init(id: "seed-rr-Wrong", name: "Wrong item", kind: OperatingLovKind.returnReason, subtitle: "Swap or credit", category: "All"),
        .init(id: "seed-rr-Exp", name: "Expired", kind: OperatingLovKind.returnReason, subtitle: "Write-off", category: "All"),
        .init(id: "seed-rr-Ex", name: "Excess / not ordered", kind: OperatingLovKind.returnReason, subtitle: "Back to stock", category: "All"),
    ]

    static let reasons: [OperatingLovOption] = [
        .init(id: "seed-r-Price", name: "Price correction", kind: OperatingLovKind.reason, subtitle: "List vs billed amount", category: "All"),
        .init(id: "seed-r-Short", name: "Short supply", kind: OperatingLovKind.reason, subtitle: "Qty received is less", category: "All"),
        .init(id: "seed-r-Qual", name: "Quality hold", kind: OperatingLovKind.reason, subtitle: "Inspect before release", category: "All"),
        .init(id: "seed-r-Req", name: "Customer request", kind: OperatingLovKind.reason, subtitle: "Asked in writing", category: "All"),
        .init(id: "seed-r-Other", name: "Other", kind: OperatingLovKind.reason, subtitle: "Write the reason in notes", category: "All"),
    ]

    static let notes: [OperatingLovOption] = [
        .init(id: "seed-n-Hold", name: "Hold for confirmation", kind: OperatingLovKind.note, subtitle: "Do not dispatch yet", category: "All"),
        .init(id: "seed-n-Pick", name: "Customer will collect", kind: OperatingLovKind.note, subtitle: "Ex-godown pickup", category: "All"),
        .init(id: "seed-n-Split", name: "Split delivery", kind: OperatingLovKind.note, subtitle: "Ship remaining later", category: "All"),
        .init(id: "seed-n-Urg", name: "Urgent", kind: OperatingLovKind.note, subtitle: "Same-day dispatch", category: "All"),
        .init(id: "seed-n-Custom", name: "Write a custom note", kind: OperatingLovKind.note, subtitle: "Saved on this document", category: "All"),
    ]

    static let expenseTypes: [OperatingLovOption] = [
        .init(id: "seed-ex-Freight", name: "Logistics · Freight", kind: OperatingLovKind.expenseType, subtitle: "Inbound · outbound", category: "All"),
        .init(id: "seed-ex-Rent", name: "Rent", kind: OperatingLovKind.expenseType, subtitle: "Godown · office", category: "All"),
        .init(id: "seed-ex-Sal", name: "Salaries & wages", kind: OperatingLovKind.expenseType, subtitle: "Staff · helpers", category: "All"),
        .init(id: "seed-ex-Util", name: "Utilities", kind: OperatingLovKind.expenseType, subtitle: "Power · internet", category: "All"),
        .init(id: "seed-ex-Pack", name: "Packaging", kind: OperatingLovKind.expenseType, subtitle: "Cartons · tape", category: "All"),
    ]

    static let lineQtys: [OperatingLovOption] = [
        .init(id: "seed-lq-1", name: "1", kind: OperatingLovKind.lineQty, subtitle: "Single unit", detailAmount: "1", category: "All"),
        .init(id: "seed-lq-2", name: "2", kind: OperatingLovKind.lineQty, subtitle: "Pair", detailAmount: "2", category: "All"),
        .init(id: "seed-lq-5", name: "5", kind: OperatingLovKind.lineQty, subtitle: "Small pack", detailAmount: "5", category: "All"),
        .init(id: "seed-lq-10", name: "10", kind: OperatingLovKind.lineQty, subtitle: "Case-size", detailAmount: "10", category: "All"),
        .init(id: "seed-lq-custom", name: "Custom qty", kind: OperatingLovKind.lineQty, subtitle: "Type it on the sheet", category: "All"),
    ]

    static func amountPresets(kind: String, fullAmount: String?) -> [OperatingLovOption] {
        var rows: [OperatingLovOption] = [
            .init(id: "seed-\(kind)-full", name: "Full document", kind: kind, subtitle: "Settle the open amount", detailAmount: fullAmount, category: "All"),
        ]
        for raw in ["50000", "25000", "10000"] {
            rows.append(.init(id: "seed-\(kind)-\(raw)", name: "₹\(raw)", kind: kind, subtitle: "Round figure", detailAmount: raw, category: "All"))
        }
        rows.append(.init(id: "seed-\(kind)-custom", name: "Custom amount", kind: kind, subtitle: "Type it on the sheet", category: "All"))
        return rows
    }

    static func stockQtyPresets(onHand: String?) -> [OperatingLovOption] {
        var rows: [OperatingLovOption] = []
        if let onHand, !onHand.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            rows.append(.init(
                id: "seed-stock-qty-onhand",
                name: "On hand \(onHand)",
                kind: OperatingLovKind.stockQty,
                subtitle: "From stock position",
                detailAmount: onHand,
                category: "All"
            ))
        }
        for raw in ["1", "5", "10", "25"] {
            rows.append(.init(
                id: "seed-stock-qty-\(raw)",
                name: raw,
                kind: OperatingLovKind.stockQty,
                subtitle: "Preset qty",
                detailAmount: raw,
                category: "All"
            ))
        }
        rows.append(.init(
            id: "seed-stock-qty-custom",
            name: "Custom qty",
            kind: OperatingLovKind.stockQty,
            subtitle: "Type it on the sheet",
            category: "All"
        ))
        return rows
    }

    /// Positive (non-zero) amount, or nil when the field is blank / zero / junk.
    static func positivePriceAmount(_ raw: String?) -> String? {
        guard let t = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return nil }
        let plain = t.replacingOccurrences(of: "₹", with: "").replacingOccurrences(of: ",", with: "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        guard let value = Decimal(string: plain), value > 0 else { return nil }
        return plain
    }

    static func pricePresets(list: String?, trading: String?, promo: String?) -> [OperatingLovOption] {
        var rows: [OperatingLovOption] = []
        if let list = positivePriceAmount(list) {
            rows.append(.init(
                id: "seed-price-list",
                name: "List price",
                kind: OperatingLovKind.price,
                subtitle: "From the product master",
                detailAmount: list,
                category: "All"
            ))
        }
        if let trading = positivePriceAmount(trading), trading != positivePriceAmount(list) {
            rows.append(.init(
                id: "seed-price-trading",
                name: "₹\(trading)",
                kind: OperatingLovKind.price,
                subtitle: "Current trading price",
                detailAmount: trading,
                category: "All"
            ))
        }
        if let promo = positivePriceAmount(promo) {
            rows.append(.init(
                id: "seed-price-promo",
                name: "₹\(promo)",
                kind: OperatingLovKind.price,
                subtitle: "Promotional / buy price",
                detailAmount: promo,
                category: "All"
            ))
        }
        // Never add a ₹0 "To be confirmed" row — hide rows with no data.
        rows.append(.init(
            id: "seed-price-custom",
            name: "Custom price",
            kind: OperatingLovKind.price,
            subtitle: "Type it on the sheet",
            category: "All"
        ))
        return rows
    }

    /// Chip labels for a LOV sheet. "All" is listed once; the row is empty when every option is uncategorised.
    static func lovChipCategories(from options: [OperatingLovOption]) -> [String] {
        let extras = Set(
            options.compactMap { $0.category?.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty && $0.caseInsensitiveCompare("All") != .orderedSame }
        )
        if extras.isEmpty { return [] }
        return ["All"] + extras.sorted()
    }

    static func isCustomSentinel(_ option: OperatingLovOption) -> Bool {
        let n = option.name.lowercased()
        return n.hasPrefix("custom") || n.contains("type it") || option.id.contains("-custom")
    }

    static let gstRates: [OperatingLovOption] = [
        .init(id: "seed-gst-0", name: "0%", kind: OperatingLovKind.gstRate, subtitle: "Exempt / nil-rated", category: "All"),
        .init(id: "seed-gst-5", name: "5%", kind: OperatingLovKind.gstRate, subtitle: "Reduced", category: "All"),
        .init(id: "seed-gst-12", name: "12%", kind: OperatingLovKind.gstRate, subtitle: "Standard low", category: "All"),
        .init(id: "seed-gst-18", name: "18%", kind: OperatingLovKind.gstRate, subtitle: "Standard", category: "All"),
        .init(id: "seed-gst-28", name: "28%", kind: OperatingLovKind.gstRate, subtitle: "Luxury / sin", category: "All"),
    ]

    static let decisions: [OperatingLovOption] = [
        .init(id: "seed-dec-Approve", name: "Approve", kind: OperatingLovKind.decision, subtitle: "Release the request", category: "All"),
        .init(id: "seed-dec-Reject", name: "Reject", kind: OperatingLovKind.decision, subtitle: "Send back with a note", category: "All"),
        .init(id: "seed-dec-Hold", name: "Hold", kind: OperatingLovKind.decision, subtitle: "Need more detail", category: "All"),
        .init(id: "seed-dec-Reimburse", name: "Reimburse", kind: OperatingLovKind.decision, subtitle: "Pay the claimant", category: "All"),
    ]

    static let billKinds: [OperatingLovOption] = [
        .init(id: "seed-bill-Tax", name: "Tax invoice", kind: OperatingLovKind.billKind, subtitle: "GST invoice copy", category: "All"),
        .init(id: "seed-bill-Receipt", name: "Receipt", kind: OperatingLovKind.billKind, subtitle: "Counter receipt", category: "All"),
        .init(id: "seed-bill-Challan", name: "Challan", kind: OperatingLovKind.billKind, subtitle: "Delivery challan", category: "All"),
        .init(id: "seed-bill-Dup", name: "Duplicate", kind: OperatingLovKind.billKind, subtitle: "Reprint same number", category: "All"),
    ]

    static let movementTypes: [OperatingLovOption] = [
        .init(id: "seed-move-In", name: "In", kind: OperatingLovKind.movementType, subtitle: "Receive into location", category: "All"),
        .init(id: "seed-move-Out", name: "Out", kind: OperatingLovKind.movementType, subtitle: "Issue from location", category: "All"),
        .init(id: "seed-move-Transfer", name: "Transfer", kind: OperatingLovKind.movementType, subtitle: "Move between locations", category: "All"),
        .init(id: "seed-move-Adjust", name: "Adjust", kind: OperatingLovKind.movementType, subtitle: "Count correction", category: "All"),
    ]

    static let notifyPresets: [OperatingLovOption] = [
        .init(id: "seed-notify-Customer", name: "Customer", kind: OperatingLovKind.notify, subtitle: "SMS / WhatsApp to buyer", category: "All"),
        .init(id: "seed-notify-Supplier", name: "Supplier", kind: OperatingLovKind.notify, subtitle: "Notify the vendor", category: "All"),
        .init(id: "seed-notify-Staff", name: "Staff", kind: OperatingLovKind.notify, subtitle: "Floor / counter alert", category: "All"),
        .init(id: "seed-notify-None", name: "None", kind: OperatingLovKind.notify, subtitle: "No notification", category: "All"),
    ]

    static let dateValues: [OperatingLovOption] = [
        .init(id: "seed-date-Today", name: "Today", kind: OperatingLovKind.dateValue, subtitle: "Business date · now", category: "All"),
        .init(id: "seed-date-Yesterday", name: "Yesterday", kind: OperatingLovKind.dateValue, subtitle: "Backdated one day", category: "All"),
        .init(id: "seed-date-Week", name: "This week", kind: OperatingLovKind.dateValue, subtitle: "Week start", category: "All"),
        .init(id: "seed-date-Pick", name: "Pick date…", kind: OperatingLovKind.dateValue, subtitle: "Open calendar", category: "All"),
    ]
}
