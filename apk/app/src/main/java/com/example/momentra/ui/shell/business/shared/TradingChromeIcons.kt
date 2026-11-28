package com.example.momentra.ui.shell.business.shared

import com.example.momentra.R

/**
 * Locked TRD-v12 pulse + Quick Add hub icon catalog (Figma chrome parity).
 * Keep in sync with iOS `TradingChromeIcons`.
 */
object TradingChromeIcons {
    /** Pulse quick-action row — Sale / Purchase / Collection / Payment. */
    val pulseActionCodes: List<String> = listOf("SALE", "PURCHASE", "COLLECTION", "PAYMENT")

    fun pulseActionDrawable(code: String): Int = when (code.uppercase()) {
        "SALE" -> R.drawable.ic_rest_tile_sale
        "PURCHASE" -> R.drawable.ic_rest_tile_purchase
        "COLLECTION" -> R.drawable.ic_rest_tile_collection
        "PAYMENT" -> R.drawable.ic_rest_tile_payment
        // Server can add action codes without a client release; a generic tile beats
        // crashing the whole Business hub on render (matches iOS TradingChromeIcons).
        else -> R.drawable.qa_receipt
    }

    /** Hub tile id → `qa_*` drawable. Masters / captures share this map. */
    fun hubDrawable(tileId: String): Int = when (tileId.uppercase()) {
        "SALE", "REPRINT", "INVOICE" -> R.drawable.qa_receipt
        "PURCHASE" -> R.drawable.qa_wallet
        "COLLECTION", "RETURN" -> R.drawable.qa_arrow_left_right
        "PAYMENT" -> R.drawable.qa_credit_card
        "SPEND", "BUDGET", "REVISION", "TARGET", "BUDGET_REVISION" -> R.drawable.qa_budget
        "STOCK", "CATALOGUE", "SERVICES_RATE_CARD", "VENDOR_RATES" -> R.drawable.qa_package
        "ORDER", "ACTIVITY", "RESULT" -> R.drawable.qa_clipboard
        "SHIPMENT", "DELIVERY", "TRANSFER" -> R.drawable.qa_shipment
        "PRINCIPALS", "CLIENTS_VENDORS", "VENDORS_CREATORS", "CHANNELS_TEAMS" -> R.drawable.qa_users
        "LOCATIONS" -> R.drawable.qa_truck
        "INVITE", "INVITE_QR" -> R.drawable.qa_qr
        "UPDATE", "ISSUE", "PROGRESS" -> R.drawable.qa_alert
        "APPROVAL", "HOLD" -> R.drawable.qa_shield
        "PRODUCTION" -> R.drawable.qa_factory
        "SEARCH" -> R.drawable.qa_search
        // Generic fallback so unknown/new server codes cannot crash the hub (iOS parity).
        else -> R.drawable.qa_clipboard
    }

    val tradingHubCoreIds: List<String> = listOf(
        "SALE", "PURCHASE", "COLLECTION", "PAYMENT", "SPEND",
        "STOCK", "RETURN", "BUDGET", "ORDER", "SHIPMENT", "APPROVAL",
    )

    val tradingHubSupportIds: List<String> = listOf(
        "PRINCIPALS", "CATALOGUE", "LOCATIONS", "INVITE", "UPDATE",
    )
}
