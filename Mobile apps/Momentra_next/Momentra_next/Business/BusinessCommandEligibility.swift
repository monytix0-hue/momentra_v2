import Foundation

/// B03 eligibility — Trading baseline; industry contracts gate exceptions.
/// Architecture-only sale/expense are not exposed as functioning Quick Adds.
enum BizQuickAddAction: String, CaseIterable, Identifiable {
    case recordSale
    case recordPurchase
    case collectMoney
    case paySomeone
    case recordExpense
    case customerOrder
    case supplierOrder
    case receiveGoods
    case issueStock
    case adjustStock
    case transferStock
    case returnGoods

    var id: String { rawValue }

    var commandType: String {
        switch self {
        case .recordSale: return "RecordSale"
        case .recordPurchase: return "RecordPurchase"
        case .collectMoney: return "CollectMoney"
        case .paySomeone: return "PaySomeone"
        case .recordExpense: return "RecordExpense"
        case .customerOrder: return "CreateCustomerOrder"
        case .supplierOrder: return "CreateSupplierOrder"
        case .receiveGoods: return "ReceiveGoods"
        case .issueStock: return "DispatchGoods"
        case .adjustStock: return "AdjustStock"
        case .transferStock: return "RequestStockTransfer"
        case .returnGoods: return "ReturnGoods"
        }
    }

    var title: String {
        switch self {
        case .recordSale: return "Record sale"
        case .recordPurchase: return "Record purchase"
        case .collectMoney: return "Collect money"
        case .paySomeone: return "Pay someone"
        case .recordExpense: return "Record expense"
        case .customerOrder: return "Customer order"
        case .supplierOrder: return "Supplier order"
        case .receiveGoods: return "Receive goods"
        case .issueStock: return "Issue stock"
        case .adjustStock: return "Adjust stock"
        case .transferStock: return "Move goods"
        case .returnGoods: return "Return goods"
        }
    }

    var subtitle: String {
        switch self {
        case .recordSale: return "Posted commercial sale — backend command not executable yet"
        case .recordPurchase: return "Posted commercial purchase"
        case .collectMoney: return "Settle an eligible receivable"
        case .paySomeone: return "Settle an eligible payable"
        case .recordExpense: return "Operating expense — backend command not executable yet"
        case .customerOrder: return "Commercial commitment"
        case .supplierOrder: return "Purchase commitment"
        case .receiveGoods: return "Stock receipt"
        case .issueStock: return "Dispatch / issue owned stock"
        case .adjustStock: return "Stock adjustment"
        case .transferStock: return "Request stock transfer"
        case .returnGoods: return "Source-linked return"
        }
    }

    var allowsGstFields: Bool {
        switch self {
        case .recordSale, .recordPurchase, .customerOrder, .supplierOrder: return true
        default: return false
        }
    }

    var isPhysicalMovement: Bool {
        switch self {
        case .receiveGoods, .issueStock, .adjustStock, .transferStock: return true
        default: return false
        }
    }

    /// False = architecture catalog only; must not submit.
    var executable: Bool {
        switch self {
        case .recordSale, .recordExpense: return false
        default: return true
        }
    }
}

enum BusinessCommandEligibility {
    static func quickAdds(for momentType: String?) -> [BizQuickAddAction] {
        catalog(for: momentType).filter(\.executable)
    }

    static func catalog(for momentType: String?) -> [BizQuickAddAction] {
        switch (momentType ?? "").uppercased() {
        case "TRADING_DISTRIBUTION":
            return BizQuickAddAction.allCases
        case "RETAIL_STORE":
            return [
                .recordSale, .recordPurchase, .collectMoney, .paySomeone, .recordExpense,
                .receiveGoods, .issueStock, .adjustStock, .transferStock, .returnGoods,
            ]
        case "MANUFACTURING":
            return [
                .recordSale, .recordPurchase, .collectMoney, .paySomeone, .recordExpense,
                .customerOrder, .supplierOrder, .receiveGoods, .issueStock, .adjustStock,
                .transferStock, .returnGoods,
            ]
        case "CLIENT_CAMPAIGN":
            return [.recordSale, .collectMoney, .recordExpense, .paySomeone]
        case "OWN_BUSINESS_CAMPAIGN":
            return [.recordExpense, .paySomeone]
        default:
            return []
        }
    }

    static func isEligible(momentType: String?, action: BizQuickAddAction) -> Bool {
        action.executable && catalog(for: momentType).contains(action)
    }

    static func showGstFields(_ action: BizQuickAddAction) -> Bool {
        action.allowsGstFields && action.executable
    }

    static let deferredArchitectureOnly = [
        "RecordSale", "RecordExpense", "AllocateProductionCost", "RejectRetailOrderCreation",
    ]
}
