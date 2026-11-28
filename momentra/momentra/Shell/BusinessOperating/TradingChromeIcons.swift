import Foundation

/// Locked TRD-v12 pulse + Quick Add hub icon catalog (Figma chrome parity).
/// Keep in sync with Android `TradingChromeIcons`.
enum TradingChromeIcons {
    /// Pulse quick-action row — Sale / Purchase / Collection / Payment.
    static let pulseActionCodes: [String] = ["SALE", "PURCHASE", "COLLECTION", "PAYMENT"]

    static func pulseActionAsset(_ code: String) -> String {
        switch code.uppercased() {
        case "SALE": return "ic_rest_tile_sale"
        case "PURCHASE": return "ic_rest_tile_purchase"
        case "COLLECTION": return "ic_rest_tile_collection"
        case "PAYMENT": return "ic_rest_tile_payment"
        default:
            // Server can add new action codes without a client release; a generic tile
            // beats crashing the whole Business hub on render.
            return "qa_receipt"
        }
    }

    /// Hub tile id → Asset Catalog name (`qa_*` / `biz_qa_*`).
    ///
    /// The Quick Add hub is server-driven (`quickAddHub.groups[].tiles[].code`), so any
    /// code the backend adds — or a `mapsTo` we don't recognise — must render a generic
    /// icon rather than trap. `preconditionFailure` here crashed the entire Business
    /// shell the moment a business moment's hub was built.
    static func hubAsset(_ tileId: String) -> String {
        switch tileId.uppercased() {
        case "SALE", "REPRINT", "INVOICE": return "qa_receipt"
        case "PURCHASE": return "biz_qa_wallet"
        case "COLLECTION", "RETURN": return "qa_arrow_left_right"
        case "PAYMENT": return "qa_credit_card"
        case "SPEND", "BUDGET", "REVISION", "TARGET", "BUDGET_REVISION": return "qa_budget"
        case "STOCK", "CATALOGUE", "SERVICES_RATE_CARD", "VENDOR_RATES": return "qa_package"
        case "ORDER", "ACTIVITY", "RESULT": return "qa_clipboard"
        case "SHIPMENT", "DELIVERY", "TRANSFER": return "qa_shipment"
        case "PRINCIPALS", "CLIENTS_VENDORS", "VENDORS_CREATORS", "CHANNELS_TEAMS": return "biz_qa_users"
        case "LOCATIONS": return "qa_truck"
        case "INVITE", "INVITE_QR": return "qa_qr"
        case "UPDATE", "ISSUE", "PROGRESS": return "qa_alert"
        case "APPROVAL", "HOLD": return "qa_shield"
        case "PRODUCTION": return "qa_factory"
        case "SEARCH": return "biz_qa_search"
        default:
            // Generic fallback so unknown/new server codes cannot crash the hub.
            return "qa_clipboard"
        }
    }

    static let tradingHubCoreIds: [String] = [
        "SALE", "PURCHASE", "COLLECTION", "PAYMENT", "SPEND",
        "STOCK", "RETURN", "BUDGET", "ORDER", "SHIPMENT",
    ]

    static let tradingHubSupportIds: [String] = [
        "PRINCIPALS", "CATALOGUE", "LOCATIONS", "INVITE", "UPDATE", "APPROVAL",
    ]
}
