package com.example.momentra.ui.business

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

/**
 * Trading & Distribution Moments surface (V5 authority inventory).
 * Widgets: Customer orders, Supplier orders, Open commitments, Stock & products,
 * People & network, Dealer network (capability-gated), Warehouse & logistics.
 */
@Composable
fun TradingMomentsSurface(
    snapshot: TradingProjectionSnapshot,
    onOpenDetail: (TradingWidgetDetail) -> Unit,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
    onMasterData: () -> Unit,
) {
    val orders = snapshot.ordersProjection
    val stock = snapshot.stockProjection

    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            TradingHeading("Moments.", size = 28)
            TradingMuted("What’s moving in your business · As of today")
        }

        // 1a. Customer orders
        TradingCard(
            accent = MomentraTokens.Signal.Info,
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Customer orders",
                        badge = if (orders?.customerOpenCount != null) "LIVE" else "PROJECTION UNAVAILABLE",
                        summary = "Commercial commitments from customers. CreateCustomerOrder posts via /v1/biz/commands; " +
                            "order list projections will populate here when mounted.",
                        lines = listOf(
                            "Open customer orders" to (orders?.customerOpenCount?.toString() ?: "Projection unavailable"),
                            "Delivered progress" to (orders?.customerDeliveredPct?.let { "$it%" } ?: "—"),
                        ),
                        primaryActionLabel = "New customer order",
                        primaryQuickAdd = BizQuickAddAction.CUSTOMER_ORDER,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("Customer orders ↗", accent = MomentraTokens.Signal.Info)
                TradingStatusPill(
                    if (orders?.customerOpenCount != null) "${orders.customerOpenCount} open" else "Insufficient data",
                    MomentraTokens.Signal.Info,
                )
            }
            Text(
                orders?.customerHeadline ?: "Not recorded",
                color = UnifiedObsidian.TextPrimary,
                fontSize = 24.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            TradingMuted("Commercial progress · Delivery tracked separately")
            TradingProgressBar(orders?.customerDeliveredPct?.div(100f), MomentraTokens.Signal.Info)
        }

        // 1b. Supplier orders
        TradingCard(
            accent = MomentraTokens.Business,
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Supplier orders",
                        badge = if (orders?.supplierOpenCount != null) "LIVE" else "PROJECTION UNAVAILABLE",
                        summary = "Purchase commitments to suppliers. CreateSupplierOrder posts via /v1/biz/commands; " +
                            "supplier order projections will populate here when mounted.",
                        lines = listOf(
                            "Open supplier orders" to (orders?.supplierOpenCount?.toString() ?: "Projection unavailable"),
                            "Received progress" to (orders?.supplierReceivedPct?.let { "$it%" } ?: "—"),
                        ),
                        primaryActionLabel = "New supplier order",
                        primaryQuickAdd = BizQuickAddAction.SUPPLIER_ORDER,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("Supplier orders ↗", accent = MomentraTokens.Business)
                TradingStatusPill(
                    if (orders?.supplierOpenCount != null) "${orders.supplierOpenCount} open" else "Insufficient data",
                    MomentraTokens.Business,
                )
            }
            Text(
                orders?.supplierHeadline ?: "Not recorded",
                color = UnifiedObsidian.TextPrimary,
                fontSize = 24.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            TradingMuted("Purchase execution · Receipt tracked separately")
            TradingProgressBar(orders?.supplierReceivedPct?.div(100f), MomentraTokens.Business)
        }

        TradingMuted("Commercial execution and delivery tracked separately", size = 11)

        // 2. Open commitments
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Open commitments",
                        badge = "LIVE OBLIGATIONS",
                        summary = "Physical dispatch/receipt actions stay separate from financial settlement.",
                        lines = listOf(
                            "To dispatch" to (orders?.pendingDispatchLabel ?: "Projection unavailable"),
                            "To receive" to (orders?.pendingReceiveLabel ?: "Projection unavailable"),
                            "Receivables" to obligationValueLabel(snapshot.receivables, snapshot.currencyCode),
                            "Payables" to obligationValueLabel(snapshot.payables, snapshot.currencyCode),
                        ),
                        primaryActionLabel = "Open Quick Add",
                        primaryQuickAdd = null,
                    ),
                )
            },
        ) {
            TradingCardTitle("Open commitments ↗")
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                TradingActionChipTile(
                    title = orders?.pendingDispatchLabel ?: "—",
                    subtitle = "To dispatch →",
                    accent = MomentraTokens.Signal.Warning,
                    modifier = Modifier.weight(1f),
                    onClick = { onQuickAdd(BizQuickAddAction.ISSUE_STOCK) },
                )
                TradingActionChipTile(
                    title = orders?.pendingReceiveLabel ?: "—",
                    subtitle = "To receive →",
                    accent = MomentraTokens.Signal.Info,
                    modifier = Modifier.weight(1f),
                    onClick = { onQuickAdd(BizQuickAddAction.RECEIVE_GOODS) },
                )
            }
            TradingMetricRow("Receivables", obligationValueLabel(snapshot.receivables, snapshot.currencyCode))
            TradingMetricRow("Payables", obligationValueLabel(snapshot.payables, snapshot.currencyCode))
            val dueFootnote = if (snapshot.receivables.hasDueDates || snapshot.payables.hasDueDates) {
                "Due dates recorded on active obligations"
            } else {
                "No due dates recorded · not overdue"
            }
            TradingMuted(dueFootnote, size = 11)
        }

        // 3. Stock & products
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Stock & products",
                        badge = if (snapshot.products.isNotEmpty()) "${snapshot.products.size} PRODUCTS" else "CATALOG EMPTY",
                        summary = "Catalog products load live from /v1/biz/moments/:id/products. " +
                            "Quantity movements and on-hand stock projections stay explicit until mounted.",
                        lines = listOf(
                            "Active products" to snapshot.products.size.toString(),
                            "Received" to (stock?.receivedUnits ?: "Not recorded"),
                            "Dispatched" to (stock?.dispatchedUnits ?: "Not recorded"),
                        ),
                        primaryActionLabel = "Update stock",
                        primaryQuickAdd = BizQuickAddAction.ADJUST_STOCK,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("Stock & products ↗")
                TradingStatusPill("${snapshot.products.size} SKUs", MomentraTokens.Business)
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    TradingMuted("Received")
                    Text(
                        stock?.receivedUnits ?: "—",
                        color = MomentraTokens.Business,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = PlusJakartaSans,
                    )
                }
                Column(horizontalAlignment = Alignment.End) {
                    TradingMuted("Dispatched")
                    Text(
                        stock?.dispatchedUnits ?: "—",
                        color = MomentraTokens.Signal.Info,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = PlusJakartaSans,
                    )
                }
            }
            TradingProgressBar(null, MomentraTokens.Business)
            val productSummary = if (snapshot.products.isEmpty()) {
                "No catalog products recorded yet"
            } else {
                snapshot.products.take(3).mapNotNull { it.displayName }.joinToString(" · ")
            }
            TradingMuted(productSummary)
            TradingMuted(
                if (stock?.openingStockRecorded == true) "Opening stock recorded"
                else "On hand unavailable · opening stock not recorded",
                size = 11,
            )
            TradingMuted("Reserved / available / in transit: not recorded", size = 11)
        }

        // 4. People & network
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "People & network",
                        badge = "${snapshot.parties.size} PARTIES",
                        summary = "Named customers, suppliers, and dealers loaded from /v1/biz/moments/:id/parties.",
                        lines = snapshot.parties.take(5).map { party ->
                            (party.displayName ?: "Party") to (party.roles?.joinToString(", ")?.ifBlank { null } ?: "Party")
                        },
                        primaryActionLabel = "Manage parties",
                        openMasterData = true,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("People & network ↗")
                TradingStatusPill("${snapshot.parties.size} active", MomentraTokens.Context.Group)
            }
            if (snapshot.parties.isEmpty()) {
                TradingMuted("No named parties recorded")
            } else {
                snapshot.parties.take(3).forEach { party ->
                    TradingMetricRow(
                        party.displayName ?: "Party",
                        party.roles?.joinToString(" · ")?.ifBlank { null } ?: "Party",
                    )
                }
            }
            TradingMuted("${snapshot.parties.size} named part${if (snapshot.parties.size == 1) "y" else "ies"} in this Moment", size = 11)
        }

        // 5. Dealer network (capability-gated: Distribute / Dealership)
        if (snapshot.hasDistributionCapability) {
            TradingCard(
                accent = MomentraTokens.Business,
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Dealer network",
                            badge = "CAPABILITY-GATED",
                            summary = "Visible because Distribute or Dealership capability is enabled. " +
                                "Dealer-role parties load from /v1/biz/moments/:id/parties.",
                            lines = listOf(
                                "Active dealers" to snapshot.dealers.size.toString(),
                                "Credit reviews" to "Projection unavailable",
                            ) + snapshot.dealers.take(3).map { (it.displayName ?: "Dealer") to "Active" },
                            primaryActionLabel = "Manage dealers",
                            openMasterData = true,
                        ),
                    )
                },
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    TradingCardTitle("Dealer network ↗")
                    TradingStatusPill("Distribution", MomentraTokens.Business)
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        TradingMuted("Active dealers")
                        Text(
                            if (snapshot.dealers.isEmpty()) "0" else snapshot.dealers.size.toString(),
                            color = MomentraTokens.Business,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = PlusJakartaSans,
                        )
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        TradingMuted("Credit reviews")
                        Text(
                            "—",
                            color = MomentraTokens.Signal.Warning,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = PlusJakartaSans,
                        )
                    }
                }
                if (snapshot.dealers.isEmpty()) {
                    TradingMuted("No dealer-role parties recorded yet")
                } else {
                    snapshot.dealers.take(3).forEach { dealer ->
                        TradingMetricRow(dealer.displayName ?: "Dealer", "—")
                    }
                }
                TradingMuted("Outstanding · profiles, orders & credit limits", size = 11)
            }
        }

        // 6. Warehouse & logistics
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Warehouse & logistics",
                        badge = "${snapshot.locations.size} LOCATIONS",
                        summary = "Locations load live from /v1/biz/moments/:id/locations. " +
                            "Transfer-in-transit and delivery-proof counts await logistics projections.",
                        lines = listOf(
                            "Warehouses & hubs" to snapshot.locations.size.toString(),
                            "Pending deliveries" to "Projection unavailable",
                            "Transfers in transit" to "Projection unavailable",
                        ) + snapshot.locations.take(4).map {
                            (it.displayName ?: "Location") to (it.locationKind ?: "ACTIVE")
                        },
                        primaryActionLabel = "Move goods",
                        primaryQuickAdd = BizQuickAddAction.TRANSFER_STOCK,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("Warehouse & logistics ↗")
                TradingStatusPill("${snapshot.locations.size} hubs", MomentraTokens.Signal.Info)
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    TradingMuted("Warehouses")
                    Text(
                        snapshot.locations.size.toString(),
                        color = MomentraTokens.Signal.Info,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = PlusJakartaSans,
                    )
                }
                Column(horizontalAlignment = Alignment.End) {
                    TradingMuted("Pending deliveries")
                    Text(
                        "—",
                        color = MomentraTokens.Signal.Warning,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = PlusJakartaSans,
                    )
                }
            }
            if (snapshot.locations.isEmpty()) {
                TradingMuted("No warehouse locations recorded")
            } else {
                snapshot.locations.take(3).forEach { loc ->
                    TradingMetricRow(loc.displayName ?: "Location", loc.locationKind ?: "Active")
                }
            }
            TradingMuted("Stock by location · Transfers · Delivery proof", size = 11)
        }
    }
}
