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
 * Trading & Distribution Life surface (V5 authority inventory).
 * Widgets: Current business, Buyers & channels, Money moving, People & activity,
 * Territory performance (capability-gated), Product & brand performance.
 */
@Composable
fun TradingLifeSurface(
    snapshot: TradingProjectionSnapshot,
    onOpenDetail: (TradingWidgetDetail) -> Unit,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
    onMasterData: () -> Unit,
) {
    fun money(raw: String?) = TradingCapabilityResolver.formatMoney(raw, snapshot.currencyCode)
    val finance = snapshot.financeProjection
    val booksOpen = !snapshot.lifecycleStatus.equals("CLOSED", ignoreCase = true) &&
        !snapshot.lifecycleStatus.equals("ARCHIVED", ignoreCase = true)

    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        // Editorial header
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            TradingEyebrow("TODAY · LIFE", MomentraTokens.Business)
            TradingHeading("Business Life", size = 27)
            TradingMuted("How your business operates today")
            TradingChipWrap(
                listOf(
                    (if (booksOpen) "Books open" else "Books closed") to (
                        if (booksOpen) MomentraTokens.Business else MomentraTokens.Signal.Warning
                        ),
                    (snapshot.operatingModel ?: "TRADING_DISTRIBUTION") to MomentraTokens.Signal.Info,
                ),
            )
        }

        // 1. Current business
        TradingCard(
            accent = MomentraTokens.Business,
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Current business",
                        badge = snapshot.lifecycleStatus,
                        summary = "Live workspace structure from /v1/biz/. Operational daily volume projections " +
                            "appear once server activity & sales projections ship.",
                        lines = listOf(
                            "Operating model" to (snapshot.operatingModel ?: "Not recorded"),
                            "Active products" to snapshot.products.size.toString(),
                            "Active locations" to snapshot.locations.size.toString(),
                            "Named parties" to snapshot.parties.size.toString(),
                            "Enabled capabilities" to (
                                snapshot.enabledCapabilities.takeIf { it.isNotEmpty() }?.joinToString(", ") ?: "Baseline trading"
                                ),
                        ),
                        primaryActionLabel = "Sell something",
                        primaryQuickAdd = BizQuickAddAction.RECORD_SALE,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("Current business")
                TradingStatusPill("As of today", MomentraTokens.Business)
            }
            TradingMetricRow("Operating model", snapshot.operatingModel ?: "Baseline trading")
            TradingMetricRow("Catalog & locations", "${snapshot.products.size} products · ${snapshot.locations.size} locations")
            TradingMetricRow(
                "Today’s sales volume",
                finance?.recognisedSales?.let(::money) ?: "Projection unavailable",
                rightColor = UnifiedObsidian.TextSecondary,
            )
        }

        // 2. Buyers & channels
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Buyers & channels",
                        badge = "${snapshot.channels.size} CHANNELS",
                        summary = "Commercial channels load from /v1/biz/moments/:id/channels and buyers from parties. " +
                            "Channel revenue mix awaits server projection.",
                        lines = listOf(
                            "Active channels" to snapshot.channels.size.toString(),
                            "Customer / buyer parties" to snapshot.customers.size.toString(),
                        ) + snapshot.channels.take(4).map {
                            (it.displayName ?: "Channel") to (it.channelKind ?: "ACTIVE")
                        },
                        primaryActionLabel = "Manage business essentials",
                        openMasterData = true,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("Buyers & channels")
                TradingStatusPill("${snapshot.channels.size} channels", MomentraTokens.Signal.Info)
            }
            TradingMuted("Channel & buyer mix · attributed sales projection pending")
            if (snapshot.channels.isEmpty()) {
                TradingMuted("No commercial channels configured yet")
            } else {
                snapshot.channels.take(3).forEach { ch ->
                    TradingMetricRow(ch.displayName ?: "Channel", ch.channelKind ?: "Active")
                }
            }
            TradingMetricRow("Named buyers", snapshot.customers.size.toString())
        }

        // 3. Money moving
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Money moving",
                        badge = if (finance != null) "LIVE" else "CASH PROJECTION PENDING",
                        summary = "Cash-basis in/out flow requires server cash-flow projection. " +
                            "Open receivable and payable balances reflect live /v1/biz/companies/:id/obligations.",
                        lines = listOf(
                            "Cash collected" to (finance?.collectedCash?.let(::money) ?: "Not recorded"),
                            "Cash paid" to (finance?.paidCash?.let(::money) ?: "Not recorded"),
                            "Net cash movement" to (finance?.netCashMovement?.let(::money) ?: "Not recorded"),
                            "Open receivables" to obligationValueLabel(snapshot.receivables, snapshot.currencyCode),
                            "Open payables" to obligationValueLabel(snapshot.payables, snapshot.currencyCode),
                        ),
                        primaryActionLabel = "Collect money",
                        primaryQuickAdd = BizQuickAddAction.COLLECT_MONEY,
                    ),
                )
            },
        ) {
            TradingCardTitle("Money moving")
            TradingMuted("Cash in / out · cash basis")
            Text(
                finance?.netCashMovement?.let(::money) ?: "Not recorded",
                color = UnifiedObsidian.TextPrimary,
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            TradingMetricRow("Cash in", finance?.collectedCash?.let(::money) ?: "Projection unavailable")
            TradingMetricRow("Cash out", finance?.paidCash?.let(::money) ?: "Projection unavailable")
            TradingMetricRow("Open receivables", obligationValueLabel(snapshot.receivables, snapshot.currencyCode))
            TradingMetricRow("Open payables", obligationValueLabel(snapshot.payables, snapshot.currencyCode))
        }

        // 4. People & activity
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "People & activity",
                        badge = "${snapshot.parties.size} PARTIES",
                        summary = "Tracks counterparties, pending approvals, and assigned operational follow-ups.",
                        lines = listOf(
                            "Named counterparties" to snapshot.parties.size.toString(),
                            "Pending approvals" to when (snapshot.approvalsAvailability) {
                                ProjectionAvailability.LIVE -> snapshot.pendingApprovals.size.toString()
                                ProjectionAvailability.RESTRICTED -> "Role-gated"
                                ProjectionAvailability.INSUFFICIENT_DATA -> "0"
                                ProjectionAvailability.PROJECTION_UNAVAILABLE -> "Unavailable"
                            },
                            "Assigned follow-ups" to "Projection unavailable",
                        ),
                        primaryActionLabel = "Open Quick Add",
                        primaryQuickAdd = null,
                    ),
                )
            },
        ) {
            TradingCardTitle("People & activity")
            TradingMuted("Counterparties, approvals & assigned follow-ups")
            TradingMetricRow("Named counterparties", snapshot.parties.size.toString())
            TradingMetricRow(
                "Pending approvals",
                when (snapshot.approvalsAvailability) {
                    ProjectionAvailability.LIVE -> "${snapshot.pendingApprovals.size} pending"
                    ProjectionAvailability.RESTRICTED -> "Role-gated"
                    ProjectionAvailability.INSUFFICIENT_DATA -> "0 pending"
                    ProjectionAvailability.PROJECTION_UNAVAILABLE -> "Unavailable"
                },
            )
            TradingMetricRow("Assigned follow-ups", "Projection unavailable", rightColor = UnifiedObsidian.TextSecondary)
        }

        // 5. Territory performance (capability-gated: Distribute / Dealership)
        if (snapshot.hasDistributionCapability) {
            TradingCard(
                accent = MomentraTokens.Signal.Info,
                onClick = {
                    onOpenDetail(
                        TradingWidgetDetail(
                            title = "Territory performance",
                            badge = "CAPABILITY-GATED",
                            summary = "Visible because Distribute or Dealership capability is enabled. " +
                                "Territory sales & route coverage projections will populate once server territory analytics ship.",
                            lines = listOf(
                                "Active dealers" to snapshot.dealers.size.toString(),
                                "Active hubs / locations" to snapshot.locations.size.toString(),
                                "Territory sales share" to "Insufficient data · projection unavailable",
                            ),
                            primaryActionLabel = "Manage locations & parties",
                            openMasterData = true,
                        ),
                    )
                },
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    TradingCardTitle("Territory performance")
                    TradingStatusPill("Distribution", MomentraTokens.Signal.Info)
                }
                TradingMuted("Territory & route coverage · projection unavailable")
                TradingMetricRow("Active dealers", snapshot.dealers.size.toString())
                TradingMetricRow("Warehouses / territories", snapshot.locations.size.toString())
                TradingMetricRow("Territory mix", "Not recorded", rightColor = UnifiedObsidian.TextSecondary)
            }
        }

        // 6. Product & brand performance
        TradingCard(
            onClick = {
                onOpenDetail(
                    TradingWidgetDetail(
                        title = "Product & brand performance",
                        badge = "${snapshot.products.size} PRODUCTS",
                        summary = "Catalog products and categories load live from /v1/biz/. " +
                            "Sales velocity and top-brand rankings require server performance projections.",
                        lines = listOf(
                            "Active products" to snapshot.products.size.toString(),
                            "Product categories" to snapshot.categories.size.toString(),
                            "Top movers" to "Projection unavailable",
                        ),
                        primaryActionLabel = "Manage catalog",
                        openMasterData = true,
                    ),
                )
            },
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TradingCardTitle("Product & brand performance")
                TradingStatusPill("${snapshot.categories.size} categories", MomentraTokens.Context.Group)
            }
            TradingMetricRow("Catalog products", snapshot.products.size.toString())
            TradingMetricRow("Categories / brands", snapshot.categories.size.toString())
            if (snapshot.products.isNotEmpty()) {
                TradingMuted(snapshot.products.take(4).mapNotNull { it.displayName }.joinToString(" · "))
            } else {
                TradingMuted("Add products in Business essentials to build your catalog.")
            }
            TradingMuted("Revenue & margin ranking awaiting server projection", size = 11)
        }
    }
}
