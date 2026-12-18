package com.example.momentra.ui.business

/**
 * B03/B04 command eligibility — Trading commercial baseline; industry contracts gate exceptions.
 * Only executable commands are exposed as functioning Quick Adds.
 * AllocateProductionCost remains architecture-only until expense-source contracts activate.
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
    RECORD_SALE(
        "RecordSale",
        "Sell something",
        "Posted commercial sale — AR accrual; stock only on dispatch",
        true,
        false,
        true,
    ),
    RECORD_PURCHASE("RecordPurchase", "Buy something", "Stock up — posted commercial purchase", true, false, true),
    COLLECT_MONEY("CollectMoney", "Collect money", "Money received — settle an eligible receivable", false, false, true),
    PAY_SOMEONE("PaySomeone", "Pay someone", "Money paid — settle an eligible payable", false, false, true),
    RECORD_EXPENSE(
        "RecordExpense",
        "Add expense",
        "Everyday spending — JT_EXPENSE; no independent GST rate",
        false,
        false,
        true,
    ),
    CUSTOMER_ORDER("CreateCustomerOrder", "Customer order", "Commercial commitment", true, false, true),
    SUPPLIER_ORDER("CreateSupplierOrder", "Supplier order", "Purchase commitment", true, false, true),
    RECEIVE_GOODS("ReceiveGoods", "Receive goods", "Incoming stock receipt", false, true, true),
    // Physical issue uses DispatchGoods (owned stock out), not a fictional IssueStock.
    ISSUE_STOCK("DispatchGoods", "Dispatch goods", "Dispatch / issue owned stock", false, true, true),
    ADJUST_STOCK("AdjustStock", "Update stock", "Count or reconcile stock", false, true, true),
    // Transfer starts as a request; dispatch/receive are follow-on commands.
    TRANSFER_STOCK("RequestStockTransfer", "Move goods", "Request stock transfer between locations", false, true, true),
    RETURN_GOODS("ReturnGoods", "Return goods", "Source-linked return", false, false, true),
    /** NXT-B06 Manufacturing production inventory. */
    RECORD_MATERIAL_CONSUMPTION(
        "RecordMaterialConsumption",
        "Materials used",
        "Actual material consumption into a production batch",
        false,
        true,
        true,
    ),
    RECORD_PRODUCTION_OUTPUT(
        "RecordProductionOutput",
        "Record output",
        "Accepted finished / semi-finished production output",
        false,
        true,
        true,
    ),
    DISPATCH_CUSTODY(
        "DispatchCustody",
        "Send job materials",
        "Outward custody — processor or customer-owned",
        false,
        true,
        true,
    ),
    RECEIVE_CUSTODY(
        "ReceiveCustody",
        "Receive job materials",
        "Inward custody — processed return or customer intake",
        false,
        true,
        true,
    ),
    ALLOCATE_PRODUCTION_COST(
        "AllocateProductionCost",
        "Production cost",
        "Allocate posted expense into WIP (JT_PRODUCTION_COST)",
        false,
        false,
        true,
    ),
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
                BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION,
                BizQuickAddAction.RECORD_PRODUCTION_OUTPUT,
                BizQuickAddAction.DISPATCH_CUSTODY,
                BizQuickAddAction.RECEIVE_CUSTODY,
                BizQuickAddAction.ALLOCATE_PRODUCTION_COST,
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
