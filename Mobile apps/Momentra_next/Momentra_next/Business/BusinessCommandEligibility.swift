import Foundation

/// B03/B04 eligibility — Trading baseline; industry contracts gate exceptions.
/// RecordSale / RecordExpense are executable; AllocateProductionCost stays deferred.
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
    case recordMaterialConsumption
    case recordProductionOutput
    case dispatchCustody
    case receiveCustody
    case allocateProductionCost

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
        case .recordMaterialConsumption: return "RecordMaterialConsumption"
        case .recordProductionOutput: return "RecordProductionOutput"
        case .dispatchCustody: return "DispatchCustody"
        case .receiveCustody: return "ReceiveCustody"
        case .allocateProductionCost: return "AllocateProductionCost"
        }
    }

    var title: String {
        switch self {
        case .recordSale: return "Sell something"
        case .recordPurchase: return "Buy something"
        case .collectMoney: return "Collect money"
        case .paySomeone: return "Pay someone"
        case .recordExpense: return "Add expense"
        case .customerOrder: return "Customer order"
        case .supplierOrder: return "Supplier order"
        case .receiveGoods: return "Receive goods"
        case .issueStock: return "Dispatch goods"
        case .adjustStock: return "Update stock"
        case .transferStock: return "Move goods"
        case .returnGoods: return "Return goods"
        case .recordMaterialConsumption: return "Materials used"
        case .recordProductionOutput: return "Record output"
        case .dispatchCustody: return "Send job materials"
        case .receiveCustody: return "Receive job materials"
        case .allocateProductionCost: return "Production cost"
        }
    }

    var subtitle: String {
        switch self {
        case .recordSale: return "Posted commercial sale — AR accrual; stock only on dispatch"
        case .recordPurchase: return "Stock up — posted commercial purchase"
        case .collectMoney: return "Money received — settle an eligible receivable"
        case .paySomeone: return "Money paid — settle an eligible payable"
        case .recordExpense: return "Everyday spending — JT_EXPENSE; no independent GST rate"
        case .customerOrder: return "Commercial commitment"
        case .supplierOrder: return "Purchase commitment"
        case .receiveGoods: return "Incoming stock receipt"
        case .issueStock: return "Dispatch / issue owned stock"
        case .adjustStock: return "Count or reconcile stock"
        case .transferStock: return "Request stock transfer between locations"
        case .returnGoods: return "Source-linked return"
        case .recordMaterialConsumption: return "Actual material consumption into a production batch"
        case .recordProductionOutput: return "Accepted finished / semi-finished production output"
        case .dispatchCustody: return "Outward custody — processor or customer-owned"
        case .receiveCustody: return "Inward custody — processed return or customer intake"
        case .allocateProductionCost: return "Allocate posted expense into WIP"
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
        case .receiveGoods, .issueStock, .adjustStock, .transferStock,
             .recordMaterialConsumption, .recordProductionOutput, .dispatchCustody, .receiveCustody:
            return true
        default: return false
        }
    }

    /// False = architecture catalog only; must not submit.
    var executable: Bool { true }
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
                .recordMaterialConsumption, .recordProductionOutput,
                .dispatchCustody, .receiveCustody, .allocateProductionCost,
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
        "RejectRetailOrderCreation",
    ]
}
