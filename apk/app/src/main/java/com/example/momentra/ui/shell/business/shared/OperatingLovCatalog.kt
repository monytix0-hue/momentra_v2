package com.example.momentra.ui.shell.business.shared

import com.example.momentra.ui.shell.business.setup.BusinessSetupAmountFormatting
import java.math.BigDecimal

/**
 * Shared DST/TRD picker kind catalog — titles, search hints, footers, and seed rows
 * for [SearchableOperatingLovSheet] (Figma DST-PICKER / TRD pickers).
 */
object OperatingLovKind {
    const val PRODUCT = "PRODUCT"
    const val BUYER = "BUYER"
    const val CUSTOMER = "CUSTOMER"
    const val SUPPLIER = "SUPPLIER"
    const val PAYEE = "PAYEE"
    /** Trading expense payee — saved SPEND names only; not party masters. */
    const val EXPENSE_PAYEE = "EXPENSE_PAYEE"
    const val STAFF = "STAFF"
    const val CHANNEL = "CHANNEL"
    const val LOCATION = "LOCATION"
    const val UOM = "UOM"
    const val PAYMENT_METHOD = "PAYMENT_METHOD"
    const val PAYMENT_TERMS = "PAYMENT_TERMS"
    const val CARRIER = "CARRIER"
    const val OBLIGATION = "OBLIGATION"
    const val OPEN_INVOICES = "OPEN_INVOICES"
    const val OPEN_PAYABLES = "OPEN_PAYABLES"
    const val OPEN_ORDERS = "OPEN_ORDERS"
    const val SALES_ORDER = "SALES_ORDER"
    const val PURCHASE_ORDER = "PURCHASE_ORDER"
    const val PENDING_DELIVERIES = "PENDING_DELIVERIES"
    const val RETURNABLE = "RETURNABLE"
    const val PENDING_REQUESTS = "PENDING_REQUESTS"
    const val LINKED_SOURCE = "LINKED_SOURCE"
    const val EXPENSE_TYPE = "EXPENSE_TYPE"
    const val EXPENSE_CATEGORY = "EXPENSE_CATEGORY"
    const val STOCK_REASON = "STOCK_REASON"
    const val RETURN_REASON = "RETURN_REASON"
    const val REASON = "REASON"
    const val NOTE = "NOTE"
    const val AMOUNT_NOW = "AMOUNT_NOW"
    const val DOCUMENT_AMOUNT = "DOCUMENT_AMOUNT"
    const val LINE_QTY = "LINE_QTY"
    const val STOCK_QTY = "STOCK_QTY"
    const val PRICE = "PRICE"
    /** Harbor Mart RTL-PICKER extras. */
    const val GST_RATE = "GST_RATE"
    const val DECISION = "DECISION"
    const val TABLE_COVERS = "TABLE_COVERS"
    const val BILL_PRINT = "BILL_PRINT"
    const val PLATFORM = "PLATFORM"
    const val TIME_SLOT = "TIME_SLOT"
    const val PACKAGING = "PACKAGING"
    const val BILL_KIND = "BILL_KIND"
    const val MOVEMENT_TYPE = "MOVEMENT_TYPE"
    const val NOTIFY = "NOTIFY"
    const val DATE_VALUE = "DATE_VALUE"
    /** MKT Client (CLIENT_CAMPAIGN) pickers — QA-01…QA-10 + utilities. */
    const val CLIENT = "CLIENT"
    const val VENDOR = "VENDOR"
    const val SERVICE = "SERVICE"
    const val OPEN_ACTIVITIES = "OPEN_ACTIVITIES"
    const val TEAM_MEMBER = "TEAM_MEMBER"
    const val APPROVAL_ITEM = "APPROVAL_ITEM"
    const val METRIC = "METRIC"
    const val ATTRIBUTION_MODEL = "ATTRIBUTION_MODEL"
    const val POSTED_INVOICE = "POSTED_INVOICE"
    const val MARKETING_SPEND_CATEGORY = "MARKETING_SPEND_CATEGORY"

    /** Kinds only the MKT Client capture uses (never read by DST/TRD sheets). */
    val MARKETING_CLIENT_KINDS: Set<String> = setOf(
        CLIENT, VENDOR, SERVICE, OPEN_ACTIVITIES, TEAM_MEMBER, APPROVAL_ITEM, METRIC,
        ATTRIBUTION_MODEL, POSTED_INVOICE, MARKETING_SPEND_CATEGORY,
    )

    fun title(kind: String): String = when (kind.uppercase()) {
        PRODUCT -> "Product"
        BUYER, CUSTOMER -> "Customer"
        SUPPLIER -> "Supplier"
        PAYEE -> "Payee"
        EXPENSE_PAYEE -> "Payee"
        STAFF -> "Staff"
        CHANNEL -> "Channel / route"
        LOCATION -> "Location"
        UOM -> "Unit of measure"
        PAYMENT_METHOD -> "Payment method"
        PAYMENT_TERMS -> "Payment terms"
        CARRIER -> "Reference / carrier"
        OBLIGATION -> "Open record"
        OPEN_INVOICES -> "Open invoices"
        OPEN_PAYABLES -> "Open payables"
        CLIENT -> "Client"
        VENDOR -> "Vendor"
        SERVICE -> "Service or rate card"
        OPEN_ACTIVITIES -> "Open activity"
        TEAM_MEMBER -> "Team member"
        APPROVAL_ITEM -> "Item to decide"
        METRIC -> "Metric"
        ATTRIBUTION_MODEL -> "Attribution model"
        POSTED_INVOICE -> "Posted invoice"
        MARKETING_SPEND_CATEGORY -> "Spend category"
        OPEN_ORDERS, SALES_ORDER, PURCHASE_ORDER -> "Open orders"
        PENDING_DELIVERIES -> "Pending deliveries"
        RETURNABLE -> "Returnable sources"
        PENDING_REQUESTS -> "Pending requests"
        LINKED_SOURCE -> "Linked source"
        EXPENSE_TYPE, EXPENSE_CATEGORY -> "Expense type"
        STOCK_REASON -> "Stock reason"
        RETURN_REASON -> "Return reason"
        REASON -> "Reason"
        NOTE -> "Note"
        AMOUNT_NOW -> "Amount now"
        DOCUMENT_AMOUNT -> "Document amount"
        LINE_QTY -> "Line quantity"
        STOCK_QTY -> "Stock quantity"
        PRICE -> "Price"
        GST_RATE -> "GST rate"
        DECISION -> "Decision"
        BILL_KIND -> "Bill / print"
        MOVEMENT_TYPE -> "Type"
        NOTIFY -> "Notify / title"
        DATE_VALUE -> "Date value"
        else -> kind.lowercase().replaceFirstChar { it.uppercase() }
    }

    fun searchHint(kind: String): String = when (kind.uppercase()) {
        PRODUCT -> "Search product or SKU"
        BUYER, CUSTOMER -> "Search customer or GSTIN"
        SUPPLIER -> "Search supplier"
        PAYEE -> "Search payee"
        EXPENSE_PAYEE -> "Search or type expense payee"
        STAFF -> "Search staff"
        CHANNEL -> "Search channel or route"
        LOCATION -> "Search a stock location"
        UOM -> "Search unit"
        PAYMENT_METHOD -> "Search method"
        PAYMENT_TERMS -> "Search payment terms"
        CARRIER -> "Search carrier or reference"
        OPEN_INVOICES, OBLIGATION -> "Search invoice or party"
        OPEN_PAYABLES -> "Search bill or supplier"
        OPEN_ORDERS, SALES_ORDER, PURCHASE_ORDER -> "Search order no. or party"
        PENDING_DELIVERIES -> "Search invoice, PO or party"
        RETURNABLE -> "Search invoice, PO or party"
        PENDING_REQUESTS -> "Search request or person"
        EXPENSE_TYPE, EXPENSE_CATEGORY -> "Search expense type"
        STOCK_REASON, RETURN_REASON, REASON -> "Search reason"
        NOTE -> "Search or pick a note"
        AMOUNT_NOW -> "Search or pick an amount"
        DOCUMENT_AMOUNT -> "Search or pick the document total"
        LINE_QTY -> "Search or pick a quantity"
        STOCK_QTY -> "Search or pick a stock qty"
        PRICE -> "Search or pick a unit price"
        GST_RATE -> "Search GST rate"
        DECISION -> "Search decision"
        BILL_KIND -> "Search bill or print kind"
        MOVEMENT_TYPE -> "Search movement type"
        NOTIFY -> "Search notify preset"
        DATE_VALUE -> "Search or pick a date"
        else -> "Search ${title(kind).lowercase()}"
    }

    fun footerLeft(kind: String): String = when (kind.uppercase()) {
        PRODUCT, PAYEE, BUYER, CUSTOMER, SUPPLIER -> "Saved to masters"
        STAFF -> "Saved to the people list"
        CHANNEL -> "Channels set in Setup"
        LOCATION, PAYMENT_METHOD, PAYMENT_TERMS, CARRIER -> "Options set in Setup"
        UOM -> "Conversions from product"
        EXPENSE_PAYEE -> "+ Add custom payee"
        OPEN_INVOICES -> "Only unpaid / part-paid sales"
        OPEN_PAYABLES -> "Only unpaid / part-paid bills"
        PENDING_DELIVERIES -> "Cannot deliver against an order"
        RETURNABLE -> "Credit ≤ remaining returnable"
        PENDING_REQUESTS -> "Role-gated actions only"
        STOCK_REASON, RETURN_REASON, REASON -> "Reason is audited"
        EXPENSE_TYPE, EXPENSE_CATEGORY -> "+ Add expense type"
        NOTE, AMOUNT_NOW, DOCUMENT_AMOUNT, LINE_QTY, STOCK_QTY, PRICE ->
            if (kind.uppercase() in setOf(NOTE)) "Note writes back to the field"
            else "Amount writes back to the field"
        GST_RATE, DECISION, BILL_KIND, MOVEMENT_TYPE, NOTIFY, DATE_VALUE ->
            "Writes back to the field"
        OPEN_ORDERS, SALES_ORDER, PURCHASE_ORDER -> "Creates a commitment only"
        else -> ""
    }

    fun footerRight(kind: String): String = when (kind.uppercase()) {
        PRODUCT, PAYEE, BUYER, CUSTOMER, SUPPLIER -> "+ Add"
        STAFF -> "+ Add staff"
        CHANNEL -> "Optional field"
        LOCATION, PAYMENT_METHOD, PAYMENT_TERMS, CARRIER -> "Owner / Admin manage"
        UOM -> "Product master"
        EXPENSE_PAYEE -> "Not saved to masters"
        OPEN_INVOICES -> "Never posts a sale"
        OPEN_PAYABLES -> "No new purchase"
        PENDING_DELIVERIES -> "Physical movement only"
        RETURNABLE -> "No source, no return"
        PENDING_REQUESTS -> "No unlinked approvals"
        STOCK_REASON -> "Never a purchase or sale"
        RETURN_REASON, REASON -> "Goods outcome is separate"
        EXPENSE_TYPE, EXPENSE_CATEGORY -> "Owner / Admin (D4)"
        NOTE, AMOUNT_NOW, DOCUMENT_AMOUNT, LINE_QTY, STOCK_QTY, PRICE,
        GST_RATE, DECISION, BILL_KIND, MOVEMENT_TYPE, NOTIFY, DATE_VALUE,
        -> "Nothing is posted until you save"
        OPEN_ORDERS, SALES_ORDER, PURCHASE_ORDER -> "+ New order"
        else -> ""
    }

    fun canCreateMaster(kind: String): Boolean = when (kind.uppercase()) {
        PRODUCT, BUYER, CUSTOMER, SUPPLIER, PAYEE, STAFF, CHANNEL, LOCATION,
        EXPENSE_TYPE, EXPENSE_CATEGORY,
        -> true
        else -> false
    }

    /** Free-text entry in the LOV sheet without creating a party master. */
    fun allowsFreeTextEntry(kind: String): Boolean = kind.uppercase() == EXPENSE_PAYEE

    fun masterKindForCreate(kind: String): String = when (kind.uppercase()) {
        BUYER, CUSTOMER -> "BUYER"
        PAYEE -> "VENDOR"
        EXPENSE_TYPE, EXPENSE_CATEGORY -> "EXPENSE_CATEGORY"
        else -> kind.uppercase()
    }

    /** Document / amount / reason pickers that are not filtered by master.kind equality. */
    fun isDocumentOrPreset(kind: String): Boolean = kind.uppercase() in setOf(
        OBLIGATION, OPEN_INVOICES, OPEN_PAYABLES, OPEN_ORDERS, SALES_ORDER, PURCHASE_ORDER,
        PENDING_DELIVERIES, RETURNABLE, PENDING_REQUESTS, LINKED_SOURCE,
        PAYMENT_METHOD, PAYMENT_TERMS, CARRIER, STOCK_REASON, RETURN_REASON, REASON, NOTE,
        EXPENSE_TYPE, EXPENSE_CATEGORY, AMOUNT_NOW, DOCUMENT_AMOUNT, LINE_QTY, STOCK_QTY, PRICE,
        UOM, STAFF, LOCATION, CHANNEL, PAYEE, EXPENSE_PAYEE,
        GST_RATE, DECISION, BILL_KIND, MOVEMENT_TYPE, NOTIFY, DATE_VALUE,
    )
}

object OperatingLovSeeds {
    val paymentMethods: List<OperatingLovOption> = listOf(
        Triple("UPI", "Ref no. required", "Default"),
        Triple("Cash", "Counter / route cash", null),
        Triple("Bank transfer", "NEFT · RTGS · IMPS", null),
        Triple("Cheque", "Cheque no. + date", null),
        Triple("Card", "Last 4 digits", null),
    ).map { (name, sub, trail) ->
        OperatingLovOption(
            id = "seed-pay-method-$name",
            name = name,
            kind = OperatingLovKind.PAYMENT_METHOD,
            subtitle = sub,
            detailAmount = trail,
            category = "All",
        )
    }

    val paymentTerms: List<OperatingLovOption> = listOf(
        "Immediate" to "Due on this document",
        "Net 7" to "Due in 7 days",
        "Net 15" to "Due in 15 days",
        "Net 30" to "Due in 30 days",
        "Advance" to "Collect before dispatch",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-pay-terms-$name",
            name = name,
            kind = OperatingLovKind.PAYMENT_TERMS,
            subtitle = sub,
            category = "All",
        )
    }

    val carriers: List<OperatingLovOption> = listOf(
        "Own truck" to "Own fleet",
        "Hired freight" to "Third-party transporter",
        "India Post" to "Parcel service",
        "Customer pickup" to "Ex-godown",
        "To be assigned" to "Carrier not yet set",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-carrier-$name",
            name = name,
            kind = OperatingLovKind.CARRIER,
            subtitle = sub,
            category = "All",
        )
    }

    val stockReasons: List<OperatingLovOption> = listOf(
        "Stock count" to "Reconcile to counted qty",
        "Opening stock" to "First-time balance",
        "Damage" to "Write-off · note needed",
        "Loss / theft" to "Needs approval",
        "Expiry" to "Batch expired",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-stock-reason-$name",
            name = name,
            kind = OperatingLovKind.STOCK_REASON,
            subtitle = sub,
            category = "All",
        )
    }

    /** RST-PICKER · Stock reason — Opening · stocktake · damage · waste · return · correction. */
    val restaurantStockReasons: List<OperatingLovOption> = listOf(
        "Opening" to "First-time balance",
        "Stocktake" to "Reconcile to counted qty",
        "Damage" to "Write-off · note needed",
        "Waste" to "Spoilage · not recipe deduction",
        "Return" to "Back to supplier / stock",
        "Correction" to "Fix a prior count",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-rst-stock-reason-$name",
            name = name,
            kind = OperatingLovKind.STOCK_REASON,
            subtitle = sub,
            category = "All",
        )
    }

    val tableCovers: List<OperatingLovOption> = listOf(
        "Table" to "In-dining seat",
        "Covers" to "Guest count",
        "Counter" to "Bar / counter",
        "Takeaway" to "Pickup ticket",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-table-$name",
            name = name,
            kind = OperatingLovKind.TABLE_COVERS,
            subtitle = sub,
            category = "All",
        )
    }

    val billPrintActions: List<OperatingLovOption> = listOf(
        "Print bill" to "Chrome · printer API not wired",
        "Tax invoice" to "GST invoice copy",
        "KOT reprint" to "Same ticket id · no PDF API",
        "Split" to "Split check · honesty chrome",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-bill-$name",
            name = name,
            kind = OperatingLovKind.BILL_PRINT,
            subtitle = sub,
            category = "All",
        )
    }

    val platforms: List<OperatingLovOption> = listOf(
        "Walk-in" to "In-dining / counter",
        "Swiggy" to "Cloud channel",
        "Zomato" to "Cloud channel",
        "Phone / WhatsApp" to "Remote order",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-platform-$name",
            name = name,
            kind = OperatingLovKind.PLATFORM,
            subtitle = sub,
            category = "All",
        )
    }

    val timeSlots: List<OperatingLovOption> = listOf(
        "Now" to "Immediate",
        "Seating" to "Guests seated",
        "Held" to "Fire later",
        "Dinner" to "Dinner service",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-time-$name",
            name = name,
            kind = OperatingLovKind.TIME_SLOT,
            subtitle = sub,
            category = "All",
        )
    }

    val packaging: List<OperatingLovOption> = listOf(
        "Dine-in" to "Serve on plate",
        "Parcel" to "Takeaway pack",
        "Platform pack" to "Aggregator bag",
        "Own bag" to "Outlet packaging",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-pack-$name",
            name = name,
            kind = OperatingLovKind.PACKAGING,
            subtitle = sub,
            category = "All",
        )
    }

    /** RST-PICKER · Decision (restaurant approvals); the shared `decisions` seed stays the default. */
    val restaurantDecisions: List<OperatingLovOption> = listOf(
        "Approve" to "Post the decision",
        "Hold" to "Keep pending",
        "Reject" to "Decline · reason needed",
        "Send back" to "Return for changes",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-decision-$name",
            name = name,
            kind = OperatingLovKind.DECISION,
            subtitle = sub,
            category = "All",
        )
    }

    val expenseCategoriesRestaurant: List<OperatingLovOption> = listOf(
        "Premises" to "Rent · utilities",
        "Kitchen" to "Gas · consumables",
        "Staff" to "Wages · tips pool",
        "Platform fees" to "Aggregator charges",
        "Other" to "Write the category in notes",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-rst-expense-$name",
            name = name,
            kind = OperatingLovKind.EXPENSE_CATEGORY,
            subtitle = sub,
            category = "All",
        )
    }

    val returnReasons: List<OperatingLovOption> = listOf(
        "Damage / defect" to "Inspect before restock",
        "Customer return" to "No fault",
        "Wrong item" to "Swap or credit",
        "Expired" to "Write-off",
        "Excess / not ordered" to "Back to stock",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-return-reason-$name",
            name = name,
            kind = OperatingLovKind.RETURN_REASON,
            subtitle = sub,
            category = "All",
        )
    }

    val reasons: List<OperatingLovOption> = listOf(
        "Price correction" to "List vs billed amount",
        "Short supply" to "Qty received is less",
        "Quality hold" to "Inspect before release",
        "Customer request" to "Asked in writing",
        "Other" to "Write the reason in notes",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-reason-$name",
            name = name,
            kind = OperatingLovKind.REASON,
            subtitle = sub,
            category = "All",
        )
    }

    val notes: List<OperatingLovOption> = listOf(
        "Hold for confirmation" to "Do not dispatch yet",
        "Customer will collect" to "Ex-godown pickup",
        "Split delivery" to "Ship remaining later",
        "Urgent" to "Same-day dispatch",
        "Write a custom note" to "Saved on this document",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-note-$name",
            name = name,
            kind = OperatingLovKind.NOTE,
            subtitle = sub,
            category = "All",
        )
    }

    val expenseTypes: List<OperatingLovOption> = listOf(
        "Logistics · Freight" to "Inbound · outbound",
        "Rent" to "Godown · office",
        "Salaries & wages" to "Staff · helpers",
        "Utilities" to "Power · internet",
        "Packaging" to "Cartons · tape",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-expense-type-$name",
            name = name,
            kind = OperatingLovKind.EXPENSE_TYPE,
            subtitle = sub,
            category = "All",
        )
    }

    val lineQtys: List<OperatingLovOption> = listOf(
        "1" to "Single unit",
        "2" to "Pair",
        "5" to "Small pack",
        "10" to "Case-size",
        "Custom qty" to "Type it on the sheet",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-line-qty-$name",
            name = name,
            kind = OperatingLovKind.LINE_QTY,
            subtitle = sub,
            category = "All",
        )
    }

    fun amountPresets(
        kind: String,
        fullAmount: String?,
        currencySymbol: String = "₹",
    ): List<OperatingLovOption> {
        val full = fullAmount?.trim().orEmpty()
        val rounds = listOf("50000", "25000", "10000")
        val rows = mutableListOf<OperatingLovOption>()
        rows += OperatingLovOption(
            id = "seed-$kind-full",
            name = "Full document",
            kind = kind,
            subtitle = "Settle the open amount",
            detailAmount = full.ifBlank { null },
            category = "All",
        )
        rounds.forEach { raw ->
            rows += OperatingLovOption(
                id = "seed-$kind-$raw",
                name = "$currencySymbol${BusinessSetupAmountFormatting.formatIndianAmount(raw)}",
                kind = kind,
                subtitle = "Round figure",
                detailAmount = raw,
                category = "All",
            )
        }
        rows += OperatingLovOption(
            id = "seed-$kind-custom",
            name = "Custom amount",
            kind = kind,
            subtitle = "Type it on the sheet",
            category = "All",
        )
        return rows
    }

    /** Non-zero amount with currency glyphs stripped, or null when blank / zero / junk. */
    fun positivePriceAmount(raw: String?): String? {
        val trimmed = raw?.trim()?.takeIf { it.isNotBlank() } ?: return null
        val plain = trimmed.replace("₹", "").replace(",", "").trim()
        val value = plain.toBigDecimalOrNull() ?: return null
        return if (value > BigDecimal.ZERO) plain else null
    }

    fun pricePresets(
        listPrice: String?,
        tradingPrice: String?,
        promoPrice: String?,
        currencySymbol: String = "₹",
    ): List<OperatingLovOption> {
        val list = positivePriceAmount(listPrice)
        val trading = positivePriceAmount(tradingPrice)
        val promo = positivePriceAmount(promoPrice)
        val rows = mutableListOf<OperatingLovOption>()
        if (list != null) {
            rows += OperatingLovOption(
                id = "seed-price-list",
                name = "List price",
                kind = OperatingLovKind.PRICE,
                subtitle = "From the product master",
                detailAmount = list,
                category = "All",
            )
        }
        if (trading != null && (list == null || trading.toBigDecimal() != list.toBigDecimal())) {
            rows += OperatingLovOption(
                id = "seed-price-trading",
                name = "$currencySymbol${BusinessSetupAmountFormatting.formatIndianAmount(trading)}",
                kind = OperatingLovKind.PRICE,
                subtitle = "Current trading price",
                detailAmount = trading,
                category = "All",
            )
        }
        if (promo != null) {
            rows += OperatingLovOption(
                id = "seed-price-promo",
                name = "$currencySymbol${BusinessSetupAmountFormatting.formatIndianAmount(promo)}",
                kind = OperatingLovKind.PRICE,
                subtitle = "Promotional price",
                detailAmount = promo,
                category = "All",
            )
        }
        // Never add a ₹0 "To be confirmed" row — hide rows with no data.
        rows += OperatingLovOption(
            id = "seed-price-custom",
            name = "Custom price",
            kind = OperatingLovKind.PRICE,
            subtitle = "Type it on the sheet",
            category = "All",
        )
        return rows
    }

    /** Chip labels for a LOV sheet. "All" is listed once; empty when every option is uncategorised. */
    fun lovChipCategories(options: List<OperatingLovOption>): List<String> {
        val extras = options.mapNotNull { option ->
            option.category?.trim()?.takeIf { it.isNotEmpty() && !it.equals("All", ignoreCase = true) }
        }.toSortedSet()
        if (extras.isEmpty()) return emptyList()
        return listOf("All") + extras
    }

    fun stockQtyPresets(onHand: String?): List<OperatingLovOption> {
        val hand = onHand?.trim().orEmpty()
        return listOf(
            OperatingLovOption(
                id = "seed-stock-qty-onhand",
                name = "On hand",
                kind = OperatingLovKind.STOCK_QTY,
                subtitle = "Current warehouse qty",
                detailAmount = hand.ifBlank { null },
                category = "All",
            ),
            OperatingLovOption(
                id = "seed-stock-qty-10",
                name = "10",
                kind = OperatingLovKind.STOCK_QTY,
                subtitle = "Counted units",
                detailAmount = "10",
                category = "All",
            ),
            OperatingLovOption(
                id = "seed-stock-qty-25",
                name = "25",
                kind = OperatingLovKind.STOCK_QTY,
                subtitle = "One bag / tin lot",
                detailAmount = "25",
                category = "All",
            ),
            OperatingLovOption(
                id = "seed-stock-qty-0",
                name = "0",
                kind = OperatingLovKind.STOCK_QTY,
                subtitle = "Out of stock",
                detailAmount = "0",
                category = "All",
            ),
            OperatingLovOption(
                id = "seed-stock-qty-custom",
                name = "Custom qty",
                kind = OperatingLovKind.STOCK_QTY,
                subtitle = "Type it on the sheet",
                category = "All",
            ),
        )
    }

    val gstRates: List<OperatingLovOption> = listOf(
        "0%" to "Exempt / nil-rated",
        "5%" to "Reduced",
        "12%" to "Standard low",
        "18%" to "Standard",
        "28%" to "Luxury / sin",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-gst-$name",
            name = name,
            kind = OperatingLovKind.GST_RATE,
            subtitle = sub,
            category = "All",
        )
    }

    val decisions: List<OperatingLovOption> = listOf(
        "Approve" to "Release the request",
        "Reject" to "Send back with a note",
        "Hold" to "Need more detail",
        "Reimburse" to "Pay the claimant",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-decision-$name",
            name = name,
            kind = OperatingLovKind.DECISION,
            subtitle = sub,
            category = "All",
        )
    }

    val billKinds: List<OperatingLovOption> = listOf(
        "Tax invoice" to "GST invoice copy",
        "Receipt" to "Counter receipt",
        "Challan" to "Delivery challan",
        "Duplicate" to "Reprint same number",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-bill-$name",
            name = name,
            kind = OperatingLovKind.BILL_KIND,
            subtitle = sub,
            category = "All",
        )
    }

    val movementTypes: List<OperatingLovOption> = listOf(
        "In" to "Receive into location",
        "Out" to "Issue from location",
        "Transfer" to "Move between locations",
        "Adjust" to "Count correction",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-move-$name",
            name = name,
            kind = OperatingLovKind.MOVEMENT_TYPE,
            subtitle = sub,
            category = "All",
        )
    }

    val notifyPresets: List<OperatingLovOption> = listOf(
        "Customer" to "SMS / WhatsApp to buyer",
        "Supplier" to "Notify the vendor",
        "Staff" to "Floor / counter alert",
        "None" to "No notification",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-notify-$name",
            name = name,
            kind = OperatingLovKind.NOTIFY,
            subtitle = sub,
            category = "All",
        )
    }

    val dateValues: List<OperatingLovOption> = listOf(
        "Today" to "Business date · now",
        "Yesterday" to "Backdated one day",
        "This week" to "Week start",
        "Pick date…" to "Open calendar",
    ).map { (name, sub) ->
        OperatingLovOption(
            id = "seed-date-$name",
            name = name,
            kind = OperatingLovKind.DATE_VALUE,
            subtitle = sub,
            category = "All",
        )
    }
}
