package com.example.momentra.ui.business

/**
 * B03 command eligibility — Trading commercial baseline; industry contracts gate exceptions.
 * Only executable P28 commands are exposed as functioning Quick Adds.
 * Architecture-only / missing sale & expense stay unavailable (B03 §7).
 */
enum class BizQuickAddAction(
    val commandType: String,
    val title: String,
    val subtitle: String,
    val allowsGstFields: Boolean,
    val isPhysicalMovement: Boolean,
    /** False = architecture catalog only; must not submit. */
    val executable: Boolean,
) {
    // RecordSale is architecture-defined but not in P28_IMPLEMENTED_COMMANDS.
    RECORD_SALE(
        "RecordSale",
        "Record sale",
        "Posted commercial sale — backend command not executable yet",
        true,
        false,
        false,
    ),
    RECORD_PURCHASE("RecordPurchase", "Record purchase", "Posted commercial purchase", true, false, true),
    COLLECT_MONEY("CollectMoney", "Collect money", "Settle an eligible receivable", false, false, true),
    PAY_SOMEONE("PaySomeone", "Pay someone", "Settle an eligible payable", false, false, true),
    // Expense journal command not activated (AllocateProductionCost blocked on missing expense source).
    RECORD_EXPENSE(
        "RecordExpense",
        "Record expense",
        "Operating expense — backend command not executable yet",
        false,
        false,
        false,
    ),
    CUSTOMER_ORDER("CreateCustomerOrder", "Customer order", "Commercial commitment", true, false, true),
    SUPPLIER_ORDER("CreateSupplierOrder", "Supplier order", "Purchase commitment", true, false, true),
    RECEIVE_GOODS("ReceiveGoods", "Receive goods", "Stock receipt", false, true, true),
    // Physical issue uses DispatchGoods (owned stock out), not a fictional IssueStock.
    ISSUE_STOCK("DispatchGoods", "Issue stock", "Dispatch / issue owned stock", false, true, true),
    ADJUST_STOCK("AdjustStock", "Adjust stock", "Stock adjustment", false, true, true),
    // Transfer starts as a request; dispatch/receive are follow-on commands.
    TRANSFER_STOCK("RequestStockTransfer", "Move goods", "Request stock transfer", false, true, true),
    RETURN_GOODS("ReturnGoods", "Return goods", "Source-linked return", false, false, true),
}

object BusinessCommandEligibility {
    /** Commands exposed as Quick Adds for a Moment type (executable only). */
    fun quickAddsFor(momentType: String?): List<BizQuickAddAction> =
        catalogFor(momentType).filter { it.executable }

    /** Full catalog including non-executable architecture placeholders (docs / gates). */
    fun catalogFor(momentType: String?): List<BizQuickAddAction> {
        val type = momentType?.uppercase().orEmpty()
        return when (type) {
            "TRADING_DISTRIBUTION" -> BizQuickAddAction.entries.toList()
            "RETAIL_STORE" -> listOf(
                BizQuickAddAction.RECORD_SALE,
                BizQuickAddAction.RECORD_PURCHASE,
                BizQuickAddAction.COLLECT_MONEY,
                BizQuickAddAction.PAY_SOMEONE,
                BizQuickAddAction.RECORD_EXPENSE,
                BizQuickAddAction.RECEIVE_GOODS,
                BizQuickAddAction.ISSUE_STOCK,
                BizQuickAddAction.ADJUST_STOCK,
                BizQuickAddAction.TRANSFER_STOCK,
                BizQuickAddAction.RETURN_GOODS,
                // Retail V2.3: no obsolete order/fulfilment navigation (no CUSTOMER_ORDER / SUPPLIER_ORDER).
            )
            "MANUFACTURING" -> listOf(
                BizQuickAddAction.RECORD_SALE,
                BizQuickAddAction.RECORD_PURCHASE,
                BizQuickAddAction.COLLECT_MONEY,
                BizQuickAddAction.PAY_SOMEONE,
                BizQuickAddAction.RECORD_EXPENSE,
                BizQuickAddAction.CUSTOMER_ORDER,
                BizQuickAddAction.SUPPLIER_ORDER,
                BizQuickAddAction.RECEIVE_GOODS,
                BizQuickAddAction.ISSUE_STOCK,
                BizQuickAddAction.ADJUST_STOCK,
                BizQuickAddAction.TRANSFER_STOCK,
                BizQuickAddAction.RETURN_GOODS,
            )
            "CLIENT_CAMPAIGN" -> listOf(
                BizQuickAddAction.RECORD_SALE,
                BizQuickAddAction.COLLECT_MONEY,
                BizQuickAddAction.RECORD_EXPENSE,
                BizQuickAddAction.PAY_SOMEONE,
            )
            "OWN_BUSINESS_CAMPAIGN" -> listOf(
                BizQuickAddAction.RECORD_EXPENSE,
                BizQuickAddAction.PAY_SOMEONE,
                // No external client invoices / collections / receivables.
            )
            else -> emptyList()
        }
    }

    fun isEligible(momentType: String?, action: BizQuickAddAction): Boolean =
        action.executable && catalogFor(momentType).contains(action)

    /** GST UI only on eligible sale/purchase/order workflows per B03 §11. */
    fun showGstFields(action: BizQuickAddAction): Boolean = action.allowsGstFields && action.executable

    val deferredArchitectureOnly = listOf(
        "RecordSale",
        "RecordExpense",
        "AllocateProductionCost",
        "RejectRetailOrderCreation",
    )

    /**
     * Backend-supported lifecycle labels (do not invent client-only state names).
     * Actual transitions remain server-authoritative.
     */
    val supportedLifecycleStates = listOf(
        "DRAFT",
        "PENDING_VALIDATION",
        "PENDING_APPROVAL",
        "APPROVED",
        "POSTED",
        "PARTIALLY_SETTLED",
        "SETTLED",
        "CORRECTED",
        "REVERSED",
        "CANCELLED",
        "REJECTED",
    )
}
