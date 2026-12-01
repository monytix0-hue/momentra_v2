package com.example.momentra.ui.shell.business.shared

/**
 * Trading Sale sheet (Quick amount / Itemized): Open orders sits on its own row above Item,
 * below the mode chips. SKU browser and Batch FEFO stay on the row under Item.
 */
object TradingSaleSheetPolicy {
    const val OPEN_ORDERS_LABEL = "Open orders"
    val linksBelowItemWithoutOpenOrders: List<String> = listOf("SKU browser", "Batch FEFO")
    val linksBelowItemDefault: List<String> = listOf("SKU browser", "Batch FEFO", "Open orders")

    /** Sale moves Open orders out of the shared launch row. Other Trading sheets keep it. */
    fun linksBelowItem(isTradingSale: Boolean): List<String> =
        if (isTradingSale) linksBelowItemWithoutOpenOrders else linksBelowItemDefault
}
