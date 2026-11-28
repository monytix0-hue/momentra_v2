package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.OperatingQuickAddHubGroupDto
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.generated.BusinessTokens

/**
 * Shared header card for hub surfaces with search field.
 * Matches the pattern from ClientMarketingHub.kt and OwnMarketingHub.kt.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HubHeaderCard(
    projection: OperatingProjectionDto?,
    palette: HubPalette,
    query: String,
    onQueryChange: (String) -> Unit,
) {
    val subtype = projection?.subtype?.takeIf { it.isNotBlank() } ?: "QUICK ADDS"
    val eyebrow = when (subtype.uppercase()) {
        "STANDARD_PRODUCTION" -> "QUICK ADDS · v5"
        "MADE_TO_ORDER" -> "QUICK ADDS · v5"
        else -> "QUICK ADDS · v5"
    }

    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(palette.card)
            .border(1.dp, palette.border, RoundedCornerShape(20.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            eyebrow,
            color = BusinessTokens.Colors.MANUFACTURINGAccentSoft,
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        Text(
            "Quick Adds",
            color = palette.text,
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = PlusJakartaSans,
        )
        val tagline = projection?.tagline?.takeIf { it.isNotBlank() } ?: "Plan, execute, measure."
        Text(
            tagline,
            color = palette.accent,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = PlusJakartaSans,
        )
        val meta = listOfNotNull(
            projection?.partyName?.takeIf { it.isNotBlank() },
            projection?.title?.takeIf { it.isNotBlank() },
            when (subtype.uppercase()) {
                "STANDARD_PRODUCTION" -> "Plant"
                "MADE_TO_ORDER" -> "MTO"
                else -> subtype
            },
            projection?.currency?.takeIf { it.isNotBlank() },
        ).joinToString(" · ")
        if (meta.isNotEmpty()) {
            Text(meta, color = palette.muted, fontSize = 12.sp, fontFamily = PlusJakartaSans)
        }
        BasicTextField(
            value = query,
            onValueChange = onQueryChange,
            singleLine = true,
            textStyle = TextStyle(color = palette.text, fontSize = 13.sp, fontFamily = PlusJakartaSans),
            cursorBrush = SolidColor(palette.accent),
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(BusinessTokens.Colors.MANUFACTURINGSurface)
                .border(1.dp, palette.border, RoundedCornerShape(12.dp))
                .padding(12.dp),
            decorationBox = { inner ->
                if (query.isEmpty()) {
                    Text("Search actions…", color = palette.muted, fontSize = 13.sp, fontFamily = PlusJakartaSans)
                }
                inner()
            },
        )
    }
}

/**
 * `TRD-HUB-v11` / `DST-HUB-v11` / `MFG-HUB-v3` (Figma).
 *
 * Core / Support / Fulfilment / Utilities tile grids, hub hero, search, and the save-rules why card.
 */
@Composable
fun OperatingV12HubScreen(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    onCapture: (String) -> Unit,
    onOpenMasters: (String) -> Unit,
    /** Optional palette for header card (falls back to theme if null). */
    palette: HubPalette? = null,
) {
    var query by remember { mutableStateOf("") }
    // Empty capabilities ⇒ leave tiles open (projection still loading). Same honesty as Retail/MTO hubs.
    val allowed = model.quickAdds.map { it.code.uppercase() }.toSet()

    // Use provided palette or derive from theme
    val hubPalette = palette ?: hubPaletteFor(model.subtype?.takeIf { it.isNotBlank() }, null)

    // MFG plant / MTO job-order / SVC BrightCare / RTL Harbor Mart hubs.
    val plantHub = theme.verticalKey == "manufacturing"
    val mtoHub = theme.verticalKey == "madeToOrder"
    val svcHub = theme.verticalKey == "consumerService"
    val rtlHub = theme.verticalKey == "retailStore"
    val rstHub = theme.verticalKey == "restaurantFood"
    val distHub = theme.verticalKey == "distribution"

    val projectionGroups = model.quickAddHub?.groups.orEmpty()
    val useProjectionPlant = plantHub && projectionGroups.isNotEmpty()
    val useProjectionMto = mtoHub && projectionGroups.isNotEmpty()
    val useProjectionSvc = svcHub && projectionGroups.isNotEmpty()
    val useProjectionRtl = rtlHub && projectionGroups.isNotEmpty()
    val useProjectionRst = rstHub && projectionGroups.isNotEmpty()

    val core = when {
        useProjectionRst -> tilesFromGroup(projectionGroups, "CORE")
        useProjectionRtl -> tilesFromGroup(projectionGroups, "CORE")
        useProjectionSvc -> tilesFromGroup(projectionGroups, "CORE")
        useProjectionMto -> tilesFromGroup(projectionGroups, "CORE")
        useProjectionPlant -> tilesFromGroup(projectionGroups, "CORE")
        rstHub -> rstCoreFallback()
        rtlHub -> rtlCoreFallback()
        svcHub -> svcCoreFallback()
        mtoHub -> mtoCoreFallback()
        plantHub -> plantCoreFallback()
        distHub -> listOf(
            HubTile("SALE", "Sale", "DST-QA-01 · invoice · dealer · GST", TradingChromeIcons.hubDrawable("SALE"), requires = listOf("SALE")),
            HubTile("PURCHASE", "Purchase", "DST-QA-02 · principal · GRN", TradingChromeIcons.hubDrawable("PURCHASE"), requires = listOf("PURCHASE")),
            HubTile("COLLECTION", "Collection", "DST-QA-03 · allocate AR", TradingChromeIcons.hubDrawable("COLLECTION"), requires = listOf("COLLECTION")),
            HubTile("PAYMENT", "Payment", "DST-QA-04 · settle AP", TradingChromeIcons.hubDrawable("PAYMENT"), requires = listOf("PAYMENT")),
            HubTile("SPEND", "Expense", "DST-QA-05 · route · van · depot", TradingChromeIcons.hubDrawable("SPEND"), requires = listOf("SPEND")),
            HubTile("STOCK", "Stock", "DST-QA-06 · adjust · count · batch", TradingChromeIcons.hubDrawable("STOCK"), requires = listOf("STOCK")),
            HubTile("ORDER", "Order", "DST-QA-11 · SO · PO commitment", TradingChromeIcons.hubDrawable("ORDER"), requires = listOf("ORDER", "CUSTOMER_ORDER")),
            HubTile("SHIPMENT", "Delivery", "DST-QA-12 · dispatch · POD", TradingChromeIcons.hubDrawable("SHIPMENT"), requires = listOf("SHIPMENT", "DELIVERY")),
            HubTile("BUDGET", "Budget", "DST-QA-08 · versioned revise", TradingChromeIcons.hubDrawable("BUDGET"), requires = listOf("BUDGET")),
            HubTile("RETURN", "Return", "DST-QA-07 · credit · goods explicit", TradingChromeIcons.hubDrawable("RETURN"), requires = listOf("RETURN")),
            HubTile("APPROVAL", "Approval", "DST-QA-10 · decide · reimburse", TradingChromeIcons.hubDrawable("APPROVAL"), requires = listOf("UPDATE", "ISSUE", "PAYMENT")),
        )
        theme.isTrading -> {
            TradingChromeIcons.tradingHubCoreIds.map { id ->
                val (title, subtitle, requires) = when (id) {
                    "SALE" -> Triple("Sale", "TRD-QA-01 · amount · buyer", listOf("SALE"))
                    "PURCHASE" -> Triple("Purchase", "TRD-QA-02 · supplier · goods", listOf("PURCHASE"))
                    "COLLECTION" -> Triple("Collection", "TRD-QA-03 · allocate AR", listOf("COLLECTION"))
                    "PAYMENT" -> Triple("Payment", "TRD-QA-04 · settle AP", listOf("PAYMENT"))
                    "SPEND" -> Triple("Expense", "TRD-QA-05 · paid / later", listOf("SPEND"))
                    "STOCK" -> Triple("Stock", "TRD-QA-06 · set · add · reduce", listOf("STOCK"))
                    "RETURN" -> Triple("Return", "TRD-QA-07 · credit note", listOf("RETURN"))
                    "BUDGET" -> Triple("Budget", "TRD-QA-08 · versioned revise", listOf("BUDGET"))
                    "ORDER" -> Triple("Order", "TRD-QA-11 · commitment only", listOf("ORDER", "CUSTOMER_ORDER"))
                    "SHIPMENT" -> Triple("Delivery", "TRD-QA-12 · goods move", listOf("SHIPMENT", "DELIVERY"))
                    "APPROVAL" -> Triple("Approval", "TRD-QA-10 · decide · reimburse", listOf("UPDATE", "ISSUE", "PAYMENT"))
                    else -> Triple(id, "", listOf(id))
                }
                HubTile(id, title, subtitle, TradingChromeIcons.hubDrawable(id), requires = requires)
            }
        }
        else -> emptyList()
    }
    val support = when {
        useProjectionRst -> tilesFromGroup(projectionGroups, "SUPPORT", masterMap = rstMasterMap)
        useProjectionRtl -> tilesFromGroup(projectionGroups, "SUPPORT", masterMap = rtlMasterMap)
        useProjectionSvc -> tilesFromGroup(projectionGroups, "SUPPORT", masterMap = svcMasterMap)
        useProjectionMto -> tilesFromGroup(projectionGroups, "SUPPORT", masterMap = plantMasterMap)
        useProjectionPlant -> tilesFromGroup(projectionGroups, "SUPPORT", masterMap = plantMasterMap)
        rstHub -> rstSupportFallback()
        rtlHub -> rtlSupportFallback()
        svcHub -> svcSupportFallback()
        mtoHub -> mtoSupportFallback()
        plantHub -> plantSupportFallback()
        distHub -> listOf(
            HubTile(
                "PRINCIPALS",
                "Principals & dealers",
                "Suppliers · retailers",
                TradingChromeIcons.hubDrawable("PRINCIPALS"),
                master = "Principals",
            ),
            HubTile("CATALOGUE", "Catalogue & SKU", "SKU · batch · price", TradingChromeIcons.hubDrawable("CATALOGUE"), master = "Catalogue"),
            HubTile("LOCATIONS", "Warehouses & routes", "Depots · beats", TradingChromeIcons.hubDrawable("LOCATIONS"), master = "Locations"),
            HubTile("INVITE", "Invite & QR", "Join · people · roles", TradingChromeIcons.hubDrawable("INVITE"), master = "Invite"),
            HubTile("UPDATE", "Update / Issue", "Update · blocker · risk", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("UPDATE", "ISSUE")),
        )
        else -> listOf(
            HubTile(
                "PRINCIPALS",
                when {
                    theme.isTrading -> "Suppliers & buyers"
                    else -> "Business contacts"
                },
                when {
                    theme.isTrading -> "Suppliers · retailers"
                    else -> "Principals · dealers"
                },
                TradingChromeIcons.hubDrawable("PRINCIPALS"),
                master = "Principals",
            ),
            HubTile(
                "CATALOGUE",
                "Catalogue & SKU",
                "SKU · batch · price",
                TradingChromeIcons.hubDrawable("CATALOGUE"),
                master = "Catalogue",
            ),
            HubTile(
                "LOCATIONS",
                when {
                    theme.isTrading -> "Godowns & branches"
                    else -> "Warehouses & routes"
                },
                "Depots · beats",
                TradingChromeIcons.hubDrawable("LOCATIONS"),
                master = "Locations",
            ),
            HubTile("INVITE", "Invite & QR", "Join · people · roles", TradingChromeIcons.hubDrawable("INVITE"), master = "Invite"),
            HubTile(
                "UPDATE",
                if (theme.isTrading) "Update / Issue" else "Issue",
                if (theme.isTrading) "TRD-QA-09 · ops signal" else "Update · blocker · risk",
                TradingChromeIcons.hubDrawable("UPDATE"),
                requires = listOf("UPDATE", "ISSUE"),
            ),
        )
    }
    val journey = when {
        useProjectionMto -> tilesFromGroup(projectionGroups, "JOURNEY")
        mtoHub -> mtoJourneyFallback()
        else -> emptyList()
    }
    val fulfilment = when {
        useProjectionMto -> tilesFromGroup(projectionGroups, "FULFILMENT")
        useProjectionPlant -> tilesFromGroup(projectionGroups, "FULFILMENT")
        mtoHub -> mtoFulfilmentFallback()
        plantHub -> plantFulfilmentFallback()
        else -> emptyList()
    }
    val utilities = when {
        useProjectionRst -> tilesFromGroup(projectionGroups, "UTILITIES")
        useProjectionRtl -> tilesFromGroup(projectionGroups, "UTILITIES")
        useProjectionSvc -> tilesFromGroup(projectionGroups, "UTILITIES")
        useProjectionMto -> tilesFromGroup(projectionGroups, "UTILITIES")
        useProjectionPlant -> tilesFromGroup(projectionGroups, "UTILITIES")
        rstHub -> rstUtilitiesFallback()
        rtlHub -> rtlUtilitiesFallback()
        svcHub -> svcUtilitiesFallback()
        mtoHub -> mtoUtilitiesFallback()
        plantHub -> plantUtilitiesFallback()
        distHub -> listOf(
            HubTile("HOLD", "Hold", "Park order · DO", TradingChromeIcons.hubDrawable("HOLD"), requires = listOf("ORDER", "CUSTOMER_ORDER")),
            HubTile("TRANSFER", "Transfer", "Depots · vans", TradingChromeIcons.hubDrawable("TRANSFER"), requires = listOf("STOCK")),
            HubTile("REPRINT", "Reprint", "Invoice · challan", TradingChromeIcons.hubDrawable("REPRINT"), requires = listOf("SALE")),
        )
        theme.isTrading -> listOf(
            HubTile("HOLD", "Hold", "Freeze open order or DO", TradingChromeIcons.hubDrawable("HOLD"), requires = listOf("ORDER", "CUSTOMER_ORDER")),
            HubTile("TRANSFER", "Transfer", "Move stock between locations", TradingChromeIcons.hubDrawable("TRANSFER"), requires = listOf("STOCK")),
            HubTile("REPRINT", "Reprint", "Invoice · duplicate copy", TradingChromeIcons.hubDrawable("REPRINT"), requires = listOf("SALE")),
        )
        else -> emptyList()
    }

    fun filtered(tiles: List<HubTile>): List<HubTile> {
        val q = query.trim()
        return tiles.filter { tile ->
            if (q.isEmpty()) return@filter true
            return@filter tile.title.contains(q, ignoreCase = true) || tile.subtitle.contains(q, ignoreCase = true)
        }
    }

    fun lockedReason(tile: HubTile): String? {
        if (tile.master != null || tile.requires.isEmpty() || allowed.isEmpty()) return null
        if (tile.requires.any { it in allowed }) return null
        return if (
            tile.id == "RETURN" || tile.id == "HOLD" || tile.id == "TRANSFER" || tile.id == "REPRINT" ||
            tile.id == "QUOTATION" || tile.id == "CONFIRM" || tile.id == "OPEN_JOB" ||
            tile.id == "QUOTE_REVISE" || tile.id == "JOB_STATUS" ||
            tile.id == "STATUS" || tile.id == "APPOINTMENT" || tile.id == "SERVICE" ||
            tile.id == "PURCHASE_ORDER" || tile.id == "ORDER" ||
            tile.id == "KOT_SEND" || tile.id == "KOT_FIRE" || tile.id == "KOT_REPRINT"
        ) {
            // Journey / utilities / service soft-lock: Unavailable when capability missing.
            if (tile.requires.any { it in allowed }) null else "Unavailable"
        } else {
            "Role locked"
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
        // Figma Hub Hero — Trading / Distribution / MFG / MTO / Service / Retail / Restaurant.
        if (theme.isTrading || distHub || plantHub || mtoHub || svcHub || rtlHub || rstHub) {
            OperatingV12HubHero(model = model, theme = theme)
        }
        searchBar(hubPalette, query) { query = it }

        val coreTrailing = when {
            rstHub -> "RFC Food Journey"
            rtlHub -> "Stock · sell · settle"
            svcHub -> "Services journey"
            mtoHub -> "Make-to-order journey"
            plantHub -> "Make for stock"
            else -> "Tap to record"
        }

        val hasAnyTiles = core.isNotEmpty() || support.isNotEmpty() || journey.isNotEmpty() || fulfilment.isNotEmpty() || utilities.isNotEmpty()
        val hasAnyGroups = model.quickAddHub?.groups.orEmpty().isNotEmpty()

        if (!hasAnyGroups && !hasAnyTiles) {
            // Empty state when no quick adds available
            BusinessEmptyState(
                title = "No quick adds yet",
                body = "This moment has no Quick Add tiles ready. Check back after setup is complete.",
                accent = hubPalette.accent,
                glyph = "📋",
                compact = true,
            )
        } else {
            tileGrid("Core actions · ${filtered(core).size}", coreTrailing, filtered(core), theme, hubPalette, ::lockedReason) { tile ->
                onCapture(tile.id)
            }
            tileGrid("Support & management · ${filtered(support).size}", "Role-gated", filtered(support), theme, hubPalette, ::lockedReason) { tile ->
                if (tile.master != null) onOpenMasters(tile.master) else onCapture(tile.id)
            }
            if (journey.isNotEmpty()) {
                tileGrid(
                    "Journey · ${filtered(journey).size}",
                    "Quote · job · status",
                    filtered(journey),
                    theme,
                    hubPalette,
                    ::lockedReason,
                ) { tile ->
                    onCapture(tile.id)
                }
            }
            if (fulfilment.isNotEmpty()) {
                tileGrid(
                    "Fulfilment · ${filtered(fulfilment).size}",
                    if (mtoHub) "Returns · dispatch · QC" else "Credit · dispatch · govern",
                    filtered(fulfilment),
                    theme,
                    hubPalette,
                    ::lockedReason,
                ) { tile ->
                    onCapture(tile.id)
                }
            }
            if (utilities.isNotEmpty()) {
                tileGrid(
                    "Utilities · ${filtered(utilities).size}",
                    "Hold · transfer · reprint",
                    filtered(utilities),
                    theme,
                    hubPalette,
                    ::lockedReason,
                ) { tile ->
                    onCapture(tile.id)
                }
            }
            whyCard(distribution = distHub, plant = plantHub, mto = mtoHub, svc = svcHub, rtl = rtlHub, rst = rstHub)
        }
    }
}

private val plantMasterMap = mapOf(
    "VENDORS_BUYERS" to "Principals",
    "PRODUCTS_BOM" to "Catalogue",
    "LINES_STORES" to "Locations",
    "INVITE_QR" to "Invite",
)

private val svcMasterMap = mapOf(
    "CLIENTS" to "Principals",
    "SERVICES_RATE_CARD" to "Catalogue",
    "ROOMS_STAFF" to "Locations",
    "INVITE_QR" to "Invite",
)

private val rtlMasterMap = mapOf(
    "SUPPLIERS" to "Principals",
    "CATALOGUE" to "Catalogue",
    "LOCATIONS" to "Locations",
    "INVITE_QR" to "Invite",
)

private val rstMasterMap = mapOf(
    "VENDORS" to "Principals",
    "MENU" to "Catalogue",
    "STATIONS" to "Locations",
    "INVITE_QR" to "Invite",
)

private fun plantCoreFallback(): List<HubTile> = listOf(
    HubTile("SALE", "Sale", "Invoice · customer · GST", TradingChromeIcons.hubDrawable("SALE"), requires = listOf("SALE")),
    HubTile("PURCHASE", "Purchase", "Materials · supplier", TradingChromeIcons.hubDrawable("PURCHASE"), requires = listOf("PURCHASE")),
    HubTile("COLLECTION", "Collection", "Allocate open AR", TradingChromeIcons.hubDrawable("COLLECTION"), requires = listOf("COLLECTION")),
    HubTile("PAYMENT", "Payment", "Settle open AP", TradingChromeIcons.hubDrawable("PAYMENT"), requires = listOf("PAYMENT")),
    HubTile("SPEND", "Expense", "Running cost · job", TradingChromeIcons.hubDrawable("SPEND"), requires = listOf("SPEND")),
    HubTile("STOCK", "Stock", "Adjust · count · custody", TradingChromeIcons.hubDrawable("STOCK"), requires = listOf("STOCK")),
    HubTile("ORDER", "Order", "SO · PO · work order", TradingChromeIcons.hubDrawable("ORDER"), requires = listOf("ORDER", "CUSTOMER_ORDER")),
    HubTile("PRODUCTION", "Production", "Batch · accept / reject", TradingChromeIcons.hubDrawable("PRODUCTION"), requires = listOf("PRODUCTION")),
    HubTile("BUDGET", "Budget", "Versioned revise", TradingChromeIcons.hubDrawable("BUDGET"), requires = listOf("BUDGET")),
)

private fun plantSupportFallback(): List<HubTile> = listOf(
    HubTile("VENDORS_BUYERS", "Vendors & buyers", "Suppliers · buyers", TradingChromeIcons.hubDrawable("PRINCIPALS"), master = "Principals"),
    HubTile("PRODUCTS_BOM", "Products & BOM", "Parts · WIP · FG", TradingChromeIcons.hubDrawable("CATALOGUE"), master = "Catalogue"),
    HubTile("LINES_STORES", "Lines & stores", "Stations · floors", TradingChromeIcons.hubDrawable("LOCATIONS"), master = "Locations"),
    HubTile("INVITE_QR", "Invite & QR", "Join · people · roles", TradingChromeIcons.hubDrawable("INVITE"), master = "Invite"),
    HubTile("ISSUE", "Issue", "Update · blocker · risk", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("UPDATE", "ISSUE")),
)

private fun plantFulfilmentFallback(): List<HubTile> = listOf(
    HubTile("RETURN", "Credit note", "Credit note · restock", TradingChromeIcons.hubDrawable("RETURN"), requires = listOf("RETURN")),
    HubTile("DELIVERY", "Delivery", "Dispatch out · receipt in", TradingChromeIcons.hubDrawable("DELIVERY"), requires = listOf("DELIVERY", "SHIPMENT")),
    HubTile("APPROVAL", "Governed", "Governed decision", TradingChromeIcons.hubDrawable("APPROVAL"), requires = listOf("APPROVAL", "UPDATE", "ISSUE")),
    HubTile("REWORK", "Scrap · job", "Scrap · job work", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("STOCK")),
)

private fun plantUtilitiesFallback(): List<HubTile> = listOf(
    HubTile("HOLD", "Hold", "Work order pause", TradingChromeIcons.hubDrawable("HOLD")),
    HubTile("TRANSFER", "Transfer", "Stock · WIP move", TradingChromeIcons.hubDrawable("TRANSFER")),
    HubTile("REPRINT", "Reprint", "Invoice · job card", TradingChromeIcons.hubDrawable("REPRINT")),
)

private fun mtoCoreFallback(): List<HubTile> = listOf(
    HubTile("SALE", "Sale", "Against order · GST", TradingChromeIcons.hubDrawable("SALE"), requires = listOf("SALE")),
    HubTile("PURCHASE", "Purchase", "Materials · supplier", TradingChromeIcons.hubDrawable("PURCHASE"), requires = listOf("PURCHASE")),
    HubTile("COLLECTION", "Collection", "Allocate open AR", TradingChromeIcons.hubDrawable("COLLECTION"), requires = listOf("COLLECTION")),
    HubTile("PAYMENT", "Payment", "Settle open AP", TradingChromeIcons.hubDrawable("PAYMENT"), requires = listOf("PAYMENT")),
    HubTile("SPEND", "Expense", "Running cost · job link", TradingChromeIcons.hubDrawable("SPEND"), requires = listOf("SPEND")),
    HubTile("STOCK", "Stock", "Adjust · count · custody", TradingChromeIcons.hubDrawable("STOCK"), requires = listOf("STOCK")),
    HubTile("QUOTATION", "Quotation", "Quote → accept → job", TradingChromeIcons.hubDrawable("ORDER"), requires = listOf("CUSTOMER_ORDER", "ORDER")),
    HubTile("PRODUCTION", "Production", "Against job · accept / reject", TradingChromeIcons.hubDrawable("PRODUCTION"), requires = listOf("PRODUCTION")),
    HubTile("BUDGET", "Budget", "Versioned revise", TradingChromeIcons.hubDrawable("BUDGET"), requires = listOf("BUDGET")),
)

private fun mtoSupportFallback(): List<HubTile> = listOf(
    HubTile("VENDORS_BUYERS", "Customers & suppliers", "Customers · suppliers", TradingChromeIcons.hubDrawable("PRINCIPALS"), master = "Principals"),
    HubTile("PRODUCTS_BOM", "Products & BOM", "Parts · WIP · FG", TradingChromeIcons.hubDrawable("CATALOGUE"), master = "Catalogue"),
    HubTile("LINES_STORES", "Lines & stores", "Stations · floors", TradingChromeIcons.hubDrawable("LOCATIONS"), master = "Locations"),
    HubTile("INVITE_QR", "Invite & QR", "Join · people · roles", TradingChromeIcons.hubDrawable("INVITE"), master = "Invite"),
    HubTile("ISSUE", "Issue", "Update · blocker · risk", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("UPDATE", "ISSUE")),
)

private fun mtoJourneyFallback(): List<HubTile> = listOf(
    HubTile("CONFIRM", "Accept order", "Confirm quote · SO", TradingChromeIcons.hubDrawable("ORDER"), requires = listOf("CUSTOMER_ORDER", "ORDER")),
    HubTile("OPEN_JOB", "Open job", "From confirmed order", TradingChromeIcons.hubDrawable("PRODUCTION"), requires = listOf("UPDATE", "PRODUCTION")),
    HubTile("QUOTE_REVISE", "Quote revise", "Version · expire", TradingChromeIcons.hubDrawable("ORDER"), requires = listOf("CUSTOMER_ORDER", "ORDER")),
    HubTile("JOB_STATUS", "Job status", "Active · blocked · hold", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("UPDATE", "ISSUE")),
)

private fun mtoFulfilmentFallback(): List<HubTile> = plantFulfilmentFallback()

private fun mtoUtilitiesFallback(): List<HubTile> = listOf(
    HubTile("HOLD", "Hold", "Job pause", TradingChromeIcons.hubDrawable("HOLD")),
    HubTile("TRANSFER", "Transfer", "WIP · job move", TradingChromeIcons.hubDrawable("TRANSFER")),
    HubTile("REPRINT", "Reprint", "Invoice · job card", TradingChromeIcons.hubDrawable("REPRINT")),
)

private fun svcCoreFallback(): List<HubTile> = listOf(
    HubTile("SERVICE", "Charge", "Finalize / walk-in", TradingChromeIcons.hubDrawable("SALE"), requires = listOf("SERVICE")),
    HubTile("PURCHASE", "Purchase", "Supplies · receive", TradingChromeIcons.hubDrawable("PURCHASE"), requires = listOf("PURCHASE")),
    HubTile("COLLECTION", "Collection", "Charge AR", TradingChromeIcons.hubDrawable("COLLECTION"), requires = listOf("COLLECTION")),
    HubTile("PAYMENT", "Payment", "Settle AP", TradingChromeIcons.hubDrawable("PAYMENT"), requires = listOf("PAYMENT")),
    HubTile("SPEND", "Expense", "Service running", TradingChromeIcons.hubDrawable("SPEND"), requires = listOf("SPEND")),
    HubTile("STOCK", "Stock", "Supply count", TradingChromeIcons.hubDrawable("STOCK"), requires = listOf("STOCK")),
    HubTile("APPOINTMENT", "Booking", "Appoint / walk-in", TradingChromeIcons.hubDrawable("ORDER"), requires = listOf("APPOINTMENT")),
    HubTile("STATUS", "Status", "Start · complete", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("UPDATE", "ISSUE")),
    HubTile("BUDGET", "Budget", "Versioned revise", TradingChromeIcons.hubDrawable("BUDGET"), requires = listOf("BUDGET")),
    HubTile("ISSUE", "Issue", "Update · approval", TradingChromeIcons.hubDrawable("ISSUE"), requires = listOf("ISSUE", "UPDATE", "APPROVAL")),
)

private fun svcSupportFallback(): List<HubTile> = listOf(
    HubTile("CLIENTS", "Clients", "Guests · patients", TradingChromeIcons.hubDrawable("PRINCIPALS"), master = "Principals"),
    HubTile("SERVICES_RATE_CARD", "Services", "Offerings · packages", TradingChromeIcons.hubDrawable("CATALOGUE"), master = "Catalogue"),
    HubTile("ROOMS_STAFF", "Rooms", "Rooms · chairs · staff", TradingChromeIcons.hubDrawable("LOCATIONS"), master = "Locations"),
    HubTile("INVITE_QR", "Invite & QR", "Join · people · roles", TradingChromeIcons.hubDrawable("INVITE"), master = "Invite"),
)

private fun svcUtilitiesFallback(): List<HubTile> = listOf(
    HubTile("HOLD", "Hold", "Pause a slot", TradingChromeIcons.hubDrawable("HOLD")),
    HubTile("TRANSFER", "Transfer", "Staff · room", TradingChromeIcons.hubDrawable("TRANSFER")),
    HubTile("REPRINT", "Reprint", "Invoice copy", TradingChromeIcons.hubDrawable("REPRINT")),
)

private fun rtlCoreFallback(): List<HubTile> = listOf(
    HubTile("SALE", "Sale", "Quick or itemized", TradingChromeIcons.hubDrawable("SALE"), requires = listOf("SALE")),
    HubTile("PURCHASE", "Purchase", "Goods · receive", TradingChromeIcons.hubDrawable("PURCHASE"), requires = listOf("PURCHASE")),
    HubTile("COLLECTION", "Collection", "Allocate open AR", TradingChromeIcons.hubDrawable("COLLECTION"), requires = listOf("COLLECTION")),
    HubTile("PAYMENT", "Payment", "Settle open AP", TradingChromeIcons.hubDrawable("PAYMENT"), requires = listOf("PAYMENT")),
    HubTile("SPEND", "Expense", "Store running", TradingChromeIcons.hubDrawable("SPEND"), requires = listOf("SPEND")),
    HubTile("STOCK", "Stock", "Count · damage", TradingChromeIcons.hubDrawable("STOCK"), requires = listOf("STOCK")),
    HubTile("ORDER", "Order", "Optional customer", TradingChromeIcons.hubDrawable("ORDER"), requires = listOf("ORDER", "CUSTOMER_ORDER")),
    HubTile("STATUS", "Status", "Dispatch / fulfil", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("UPDATE", "ISSUE")),
    HubTile("BUDGET", "Budget", "Versioned revise", TradingChromeIcons.hubDrawable("BUDGET"), requires = listOf("BUDGET")),
    HubTile("ISSUE", "Issue", "Update · approval", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("ISSUE", "UPDATE", "APPROVAL")),
)

private fun rtlSupportFallback(): List<HubTile> = listOf(
    HubTile("SUPPLIERS", "Suppliers", "Vendors", TradingChromeIcons.hubDrawable("PRINCIPALS"), master = "Principals"),
    HubTile("CATALOGUE", "Catalogue", "SKU · UOM", TradingChromeIcons.hubDrawable("CATALOGUE"), master = "Catalogue"),
    HubTile("LOCATIONS", "Locations", "Stores · aisles", TradingChromeIcons.hubDrawable("LOCATIONS"), master = "Locations"),
    HubTile("INVITE_QR", "Invite & QR", "Join · people · roles", TradingChromeIcons.hubDrawable("INVITE"), master = "Invite"),
)

private fun rtlUtilitiesFallback(): List<HubTile> = listOf(
    HubTile("HOLD", "Hold", "Park a bill", TradingChromeIcons.hubDrawable("HOLD")),
    HubTile("TRANSFER", "Transfer", "Move stock", TradingChromeIcons.hubDrawable("TRANSFER")),
    HubTile("REPRINT", "Reprint", "Receipt copy", TradingChromeIcons.hubDrawable("REPRINT")),
    HubTile(
        "PURCHASE_ORDER",
        "Purchase Order",
        "Supplier",
        TradingChromeIcons.hubDrawable("ORDER"),
        requires = listOf("ORDER", "CUSTOMER_ORDER"),
    ),
)

private fun rstCoreFallback(): List<HubTile> = listOf(
    HubTile("SALE", "Sale", "Bill / direct sale", TradingChromeIcons.hubDrawable("SALE"), requires = listOf("SALE")),
    HubTile("PURCHASE", "Purchase", "Ingredients", TradingChromeIcons.hubDrawable("PURCHASE"), requires = listOf("PURCHASE")),
    HubTile("COLLECTION", "Collection", "AR · platform", TradingChromeIcons.hubDrawable("COLLECTION"), requires = listOf("COLLECTION")),
    HubTile("PAYMENT", "Payment", "Settle AP", TradingChromeIcons.hubDrawable("PAYMENT"), requires = listOf("PAYMENT")),
    HubTile("SPEND", "Expense", "Kitchen · platform", TradingChromeIcons.hubDrawable("SPEND"), requires = listOf("SPEND")),
    HubTile("STOCK", "Stock", "Count · waste", TradingChromeIcons.hubDrawable("STOCK"), requires = listOf("STOCK")),
    HubTile("ORDER", "Order", "Food / catering", TradingChromeIcons.hubDrawable("ORDER"), requires = listOf("ORDER", "CUSTOMER_ORDER")),
    HubTile("STATUS", "Status", "Prep · fulfill", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("UPDATE", "ISSUE")),
    HubTile("BUDGET", "Budget", "Versioned revise", TradingChromeIcons.hubDrawable("BUDGET"), requires = listOf("BUDGET")),
    HubTile("ISSUE", "Issue", "Update · approval", TradingChromeIcons.hubDrawable("UPDATE"), requires = listOf("ISSUE", "UPDATE", "APPROVAL")),
)

private fun rstSupportFallback(): List<HubTile> = listOf(
    HubTile("VENDORS", "Vendors", "Suppliers", TradingChromeIcons.hubDrawable("PRINCIPALS"), master = "Principals"),
    HubTile("MENU", "Menu", "Items · modifiers", TradingChromeIcons.hubDrawable("CATALOGUE"), master = "Catalogue"),
    HubTile("STATIONS", "Stations", "Prep · pass", TradingChromeIcons.hubDrawable("LOCATIONS"), master = "Locations"),
    HubTile("INVITE_QR", "Invite & QR", "Join Moment", TradingChromeIcons.hubDrawable("INVITE"), master = "Invite"),
)

private fun rstUtilitiesFallback(): List<HubTile> = listOf(
    HubTile(
        "KOT_SEND",
        "KOT Send",
        "Kitchen ticket",
        TradingChromeIcons.hubDrawable("ORDER"),
        requires = listOf("ORDER", "CUSTOMER_ORDER"),
    ),
    HubTile(
        "KOT_FIRE",
        "KOT Fire",
        "Release held lines",
        TradingChromeIcons.hubDrawable("UPDATE"),
        requires = listOf("UPDATE", "ISSUE"),
    ),
    HubTile("KOT_REPRINT", "KOT Reprint", "Same ticket id", TradingChromeIcons.hubDrawable("REPRINT")),
    HubTile(
        "PURCHASE_ORDER",
        "Purchase Order",
        "Supplier",
        TradingChromeIcons.hubDrawable("ORDER"),
        requires = listOf("ORDER", "CUSTOMER_ORDER"),
    ),
)

private fun tilesFromGroup(
    groups: List<OperatingQuickAddHubGroupDto>,
    id: String,
    masterMap: Map<String, String> = emptyMap(),
): List<HubTile> {
    val group = groups.firstOrNull { it.id.equals(id, ignoreCase = true) } ?: return emptyList()
    return group.tiles.map { tile ->
        val code = tile.code.uppercase()
        val writeCode = tile.mapsTo?.uppercase()?.takeIf { it.isNotBlank() } ?: code
        val master = masterMap[code]
        val iconId = when (code) {
            "VENDORS_BUYERS", "CLIENTS_VENDORS", "VENDORS_CREATORS" -> "PRINCIPALS"
            "PRODUCTS_BOM", "SERVICES_RATE_CARD", "VENDOR_RATES" -> "CATALOGUE"
            "LINES_STORES", "CHANNELS_TEAMS" -> "LOCATIONS"
            "INVITE_QR" -> "INVITE"
            "ISSUE", "JOB_STATUS", "STATUS" -> "UPDATE"
            "REWORK" -> "UPDATE"
            "CUSTOMER_ORDER", "QUOTATION", "CONFIRM", "QUOTE_REVISE", "APPOINTMENT" -> "ORDER"
            "OPEN_JOB" -> "PRODUCTION"
            "SERVICE", "CHARGE" -> "SALE"
            "CLIENTS", "SUPPLIERS", "VENDORS" -> "PRINCIPALS"
            "SERVICES_RATE_CARD", "MENU" -> "CATALOGUE"
            "ROOMS_STAFF", "STATIONS" -> "LOCATIONS"
            "PURCHASE_ORDER", "KOT_SEND" -> "ORDER"
            "KOT_FIRE" -> "UPDATE"
            "KOT_REPRINT" -> "REPRINT"
            else -> code
        }
        // Keep hub `code` as tile id so Journey modes (CONFIRM / OPEN_JOB / …) reach capture,
        // not only mapsTo write codes (CUSTOMER_ORDER / UPDATE).
        HubTile(
            id = code,
            title = tile.label,
            subtitle = tile.subtitle.orEmpty().ifBlank { tile.label },
            icon = TradingChromeIcons.hubDrawable(iconId),
            master = master,
            requires = when {
                master != null -> emptyList()
                tile.chromeOnly -> emptyList()
                else -> listOf(writeCode, code).distinct()
            },
        )
    }
}

private data class HubTile(
    val id: String,
    val title: String,
    val subtitle: String,
    val icon: Int,
    val master: String? = null,
    val requires: List<String> = emptyList(),
)

@Composable
private fun searchBar(palette: HubPalette, query: String, onChange: (String) -> Unit) {
    // RTL-SHEET · Search actions (hub) `70:27248` — elevated rose chrome when Retail query is active.
    val shape = RoundedCornerShape(14.dp)
    Column(
        Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(palette.card)
            .border(1.dp, palette.border, shape)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            "Search actions",
            color = palette.text,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 14.sp,
        )
        Row(
            Modifier
                .fillMaxWidth()
                .height(48.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(Color.White.copy(alpha = 0.04f))
                .border(
                    1.dp,
                    palette.border.copy(alpha = 0.35f),
                    RoundedCornerShape(14.dp),
                )
                .padding(horizontal = 16.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Icon(painterResource(TradingChromeIcons.hubDrawable("SEARCH")), contentDescription = null, tint = Color(0xFF64748B), modifier = Modifier.size(15.dp))
            BasicTextField(
                value = query,
                onValueChange = onChange,
                textStyle = TextStyle(color = palette.text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Medium, fontSize = 14.sp),
                cursorBrush = SolidColor(palette.accent),
                singleLine = true,
                decorationBox = { inner ->
                    if (query.isEmpty()) {
                        Text("Search actions...", color = Color(0xFF64748B), fontFamily = PlusJakartaSans, fontSize = 14.sp)
                    }
                    inner()
                },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun tileGrid(
    title: String,
    trailing: String,
    tiles: List<HubTile>,
    theme: OperatingV12Theme,
    palette: HubPalette,
    lockedReason: (HubTile) -> String?,
    onOpen: (HubTile) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        OperatingV12SectionHead(title, trailing, OperatingV12.cyan)
        if (tiles.isEmpty()) {
            BusinessEmptyState(
                title = "No actions match",
                body = "Try clearing the mode filter or checking your setup.",
                accent = palette.accent,
                glyph = "🔍",
                compact = true,
            )
        } else {
            tiles.chunked(3).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    row.forEach { tile ->
                        val locked = lockedReason(tile)
                        OperatingV12ActionTile(
                            theme = theme,
                            title = tile.title,
                            subtitle = tile.subtitle,
                            icon = tile.icon,
                            locked = locked,
                            onClick = { if (locked == null) onOpen(tile) },
                            modifier = Modifier.weight(1f),
                        )
                    }
                    repeat(3 - row.size) {
                        androidx.compose.foundation.layout.Spacer(Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
private fun whyCard(
    distribution: Boolean = false,
    plant: Boolean = false,
    mto: Boolean = false,
    svc: Boolean = false,
    rtl: Boolean = false,
    rst: Boolean = false,
) {
    val rules = when {
        rst -> listOf(
            "Order → prep → ready → fulfill → bill posted → collect",
            "KOT / Status ≠ revenue — only posted bill owns AR/GST",
            "Spoilage and aggregator fees must not duplicate facts",
            "Recipe stock deduction excluded in v5",
            "Empty analytics = Unavailable, never fabricated zero",
        )
        rtl -> listOf(
            "Posted sale = revenue once — Collection/Payment allocate only",
            "Quick amount ≠ SKU movement; itemized sale may move stock",
            "Order = commitment only — not revenue, cash, or stock",
            "Credit sales need a named customer",
            "Empty analytics = Unavailable, never fabricated zero",
        )
        svc -> listOf(
            "Book → assign → perform → finalize charge + collect",
            "Appointment state ≠ financial state",
            "Booking / completion / hold ≠ revenue — only finalized charge posts AR/GST",
            "Deposits stay distinct until allocated on Finalize Charge",
            "Empty analytics = Unavailable, never fabricated zero",
        )
        mto -> listOf(
            "Quote / order / advance ≠ revenue — only posted invoice owns revenue/AR",
            "Confirm = commitment only; open job reserves capacity, not stock",
            "Only accepted job output becomes sellable",
            "Production alone never posts finance",
            "Empty analytics = Unavailable, never fabricated zero",
            "Rework / scrap maps to stock — never silent overwrite",
        )
        plant -> listOf(
            "Quote / order / advance ≠ revenue — posted invoice owns revenue/AR",
            "Only accepted production quantity becomes sellable stock",
            "Production alone never posts finance",
            "Payment settles payable only — Collection settles receivable",
            "Return / credit note reuses tax + physical return outcome",
            "Rework / scrap maps to stock — never silent overwrite",
        )
        else -> listOf(
            "Sale ≠ receipt — cash lands only via Collection",
            "Order = commitment only, no stock or ledger move",
            "Delivery = physical movement only",
            "Submit ≠ approval ≠ payment",
            "Stock changes only on receipt / dispatch",
            if (distribution) {
                "Principal stock in → dealer dispatch out → route settles collections"
            } else {
                "Supplier stock in → buyer dispatch out → route settles collections"
            },
        )
    }
    Column(
        Modifier
            .fillMaxWidth()
            .shadow(24.dp, RoundedCornerShape(16.dp), ambientColor = OperatingV12.cyan.copy(alpha = 0.25f), spotColor = OperatingV12.cyan.copy(alpha = 0.25f))
            .clip(RoundedCornerShape(16.dp))
            .background(OperatingV12.cyan.copy(alpha = 0.08f))
            .border(1.dp, OperatingV12.cyan.copy(alpha = 0.4f), RoundedCornerShape(16.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            "Why these tiles save differently",
            color = OperatingV12.cyan,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp,
        )
        rules.forEach { rule ->
            Text(
                "• $rule",
                color = Color(0xFFCBD5E1),
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = 12.sp,
            )
        }
    }
}
