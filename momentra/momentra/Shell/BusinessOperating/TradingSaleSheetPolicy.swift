import Foundation

/// Trading Sale sheet (Quick amount / Itemized): Open orders sits on its own row above Item,
/// below the mode chips. SKU browser and Batch FEFO stay on the row under Item.
enum TradingSaleSheetPolicy {
    static let openOrdersLabel = "Open orders"
    static let linksBelowItemWithoutOpenOrders = ["SKU browser", "Batch FEFO"]
    static let linksBelowItemDefault = ["SKU browser", "Open orders", "Batch FEFO"]

    /// Sale moves Open orders out of the shared itemized link row. Purchase, Order, and Return keep it.
    static func linksBelowItem(isTradingSale: Bool) -> [String] {
        isTradingSale ? linksBelowItemWithoutOpenOrders : linksBelowItemDefault
    }
}
