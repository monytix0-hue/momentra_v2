package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * Parts / Materials browsers for MFG + MTO.
 *
 * Figma: `MTO-SHEET · Parts browser (Quote / Job)` `2706:37762`,
 * `MTO-SHEET · Materials browser (Job PO)` `2706:37822`,
 * `MFG-SHEET · Parts browser (SO / WO)` `2547:29629`.
 *
 * Lists catalogue masters already on the projection — no invented stock math.
 */

enum class OperatingBrowserKind {
    Parts,
    Materials,
    /** Consumer Service catalogue picker (`SVC-SHEET · Services browser`). */
    Services,
    /** DST-SHEET Batch FEFO (`5:8568`). */
    Batch,
    /** DST-SHEET Open orders (`36:15726`). */
    OpenOrders,
}

data class OperatingBrowserItem(
    val id: String,
    val name: String,
    val meta: String,
    val priceLabel: String?,
    val category: String,
    val unit: String? = null,
    /** Raw catalogue price (no currency glyph) for capture prefills. */
    val unitPrice: String? = null,
    val masterKind: String? = null,
    val code: String? = null,
    val party: String? = null,
    val onHand: String? = null,
)

/** Selection handed from Parts/Materials browser into an open or soon-to-open capture. */
data class OperatingBrowserSelection(
    val id: String,
    val name: String,
    val unit: String? = null,
    val unitPrice: String? = null,
    val masterKind: String? = null,
    val code: String? = null,
    val party: String? = null,
    val onHand: String? = null,
    val browserKind: OperatingBrowserKind,
    /** Quick Add mode to open when no capture is already mounted. */
    val captureHint: String,
)

fun OperatingBrowserItem.toSelection(
    browserKind: OperatingBrowserKind,
    subtype: String?,
): OperatingBrowserSelection = OperatingBrowserSelection(
    id = id,
    name = name,
    unit = unit,
    unitPrice = unitPrice,
    masterKind = masterKind,
    code = code,
    party = party,
    onHand = onHand,
    browserKind = browserKind,
    captureHint = captureHintForBrowser(browserKind, subtype),
)

fun captureHintForBrowser(kind: OperatingBrowserKind, subtype: String?): String = when (kind) {
    OperatingBrowserKind.Materials -> "PURCHASE"
    OperatingBrowserKind.Services -> "SERVICE"
    OperatingBrowserKind.Batch -> "STOCK"
    OperatingBrowserKind.OpenOrders -> "SALE"
    OperatingBrowserKind.Parts -> when (subtype) {
        "TRADING_WHOLESALE", "DISTRIBUTION_DEALERSHIP", "RETAIL_STORE" -> "SALE"
        else -> "ORDER"
    }
}

@Composable
fun OperatingPartsBrowserSheet(
    model: OperatingProjectionDto,
    kind: OperatingBrowserKind,
    theme: OperatingSheetTheme,
    contextLabel: String? = null,
    onAdd: (OperatingBrowserItem) -> Unit,
    onCreateNew: () -> Unit,
    onDismiss: () -> Unit,
) {
    val accent = theme.accent
    val surface = theme.surface
    val inset = theme.inset
    val border = theme.border
    val ink = theme.ink
    val body = theme.body

    val distSku = kind == OperatingBrowserKind.Parts &&
        (model.subtype.equals("DISTRIBUTION_DEALERSHIP", ignoreCase = true) ||
            OperatingChromeState.distributionChrome)
    val retailSku = kind == OperatingBrowserKind.Parts &&
        (model.subtype.equals("RETAIL_STORE", ignoreCase = true) ||
            OperatingChromeState.retailChrome)
    // MKT Client Services browser (`5:33019`) — CLIENT_CAMPAIGN only; other verticals unchanged.
    val mktClientServices = kind == OperatingBrowserKind.Services &&
        ClientMarketingHub.isClient(model.subtype)
    val categories = when (kind) {
        OperatingBrowserKind.Batch -> listOf("All", "Expiring", "Godown", "Route")
        OperatingBrowserKind.OpenOrders -> listOf("All", "Customer", "Supplier")
        OperatingBrowserKind.Parts -> when {
            distSku -> listOf("All") + DistributionMasterCopy.skuCategories
            retailSku -> listOf("All", "Grocery", "FMCG", "Apparel", "Electronics", "Other")
            else -> listOf("All", "Raw", "WIP", "Jobs", "Consumables", "Spares")
        }
        OperatingBrowserKind.Materials -> listOf("All", "Raw", "Consumables", "Finished", "Packing", "Spares")
        OperatingBrowserKind.Services -> if (mktClientServices) {
            listOf("All", "Retainer", "Project", "Content", "Media", "Strategy")
        } else {
            listOf("All", "Hair", "Skin", "Spa", "Wellness", "Nails")
        }
    }
    var query by remember { mutableStateOf("") }
    var selectedCat by remember(categories) { mutableStateOf(categories.first()) }
    var tableMasters by remember { mutableStateOf<List<OperatingMasterDto>>(emptyList()) }
    val companyId = model.companyId
    val momentId = OperatingChromeState.momentId
    val repo = remember { BusinessSliceRepository() }
    LaunchedEffect(companyId, momentId, kind) {
        if (companyId.isNullOrBlank()) return@LaunchedEffect
        repo.listMasters(companyId, momentId = momentId).fold(
            onSuccess = { tableMasters = it },
            onFailure = { },
        )
    }

    val items = remember(model, kind, tableMasters) { browserItemsFromProjection(model, kind, tableMasters) }
    val filtered = items.filter { item ->
        val q = query.trim()
        val matchesQuery = q.isEmpty() ||
            item.name.contains(q, ignoreCase = true) ||
            item.meta.contains(q, ignoreCase = true)
        val matchesCat = selectedCat.equals("All", true) ||
            selectedCat == categories.first() ||
            item.category.equals(selectedCat, ignoreCase = true)
        matchesQuery && matchesCat
    }

    val title = when (kind) {
        OperatingBrowserKind.Batch -> "Batch · FEFO"
        OperatingBrowserKind.OpenOrders -> "Open orders"
        OperatingBrowserKind.Parts -> when {
            distSku -> DistributionMasterCopy.SKU_BROWSER_TITLE
            retailSku -> "Item browser"
            else -> "Parts & products"
        }
        OperatingBrowserKind.Materials -> "Materials"
        OperatingBrowserKind.Services -> "Services"
    }
    val hint = when (kind) {
        OperatingBrowserKind.Batch -> "FEFO · earliest expiry first\nSelect writes back to the line"
        OperatingBrowserKind.OpenOrders -> "Open ORDER events only\nSelect prefills party + amount"
        OperatingBrowserKind.Parts -> when {
            distSku -> DistributionMasterCopy.SKU_BROWSER_HINT
            retailSku -> "Tap Add · qty on the sale / stock line"
            else -> "Tap Add · qty\nper quote / job line"
        }
        OperatingBrowserKind.Materials -> contextLabel ?: "Job materials + on-hand"
        OperatingBrowserKind.Services -> if (mktClientServices) "Tap Add · qty per line" else "Tap Add · service or package"
    }
    val searchPlaceholder = when (kind) {
        OperatingBrowserKind.Batch -> "Search batch, SKU or location"
        OperatingBrowserKind.OpenOrders -> "Search order no. or party"
        OperatingBrowserKind.Parts -> when {
            distSku -> DistributionMasterCopy.SKU_BROWSER_SEARCH
            retailSku -> "Search item, barcode or HSN"
            else -> "Search part, drawing or HSN"
        }
        OperatingBrowserKind.Materials -> "Search material or HSN"
        OperatingBrowserKind.Services -> if (mktClientServices) "Search service or SAC" else "Search service, package or SAC"
    }
    val createLabel = when (kind) {
        OperatingBrowserKind.Batch -> "Batches from receipts"
        OperatingBrowserKind.OpenOrders -> "+ New order"
        OperatingBrowserKind.Parts -> when {
            distSku -> DistributionMasterCopy.SKU_BROWSER_CREATE
            retailSku -> "+ New item / SKU"
            else -> "+ New part / SKU"
        }
        OperatingBrowserKind.Materials -> "+ New BOM"
        OperatingBrowserKind.Services -> "+ New service"
    }
    val createHint = when (kind) {
        OperatingBrowserKind.Batch -> "Honest FEFO · no invented expiry"
        OperatingBrowserKind.OpenOrders -> "Opens Sale / Purchase capture"
        OperatingBrowserKind.Parts -> when {
            distSku -> DistributionMasterCopy.SKU_BROWSER_CREATE_HINT
            retailSku -> "Name · barcode · GST · UOM"
            else -> "Name · HSN · GST · UOM"
        }
        OperatingBrowserKind.Materials -> "Components · qty · scrap %"
        OperatingBrowserKind.Services -> if (mktClientServices) "Name · SAC · GST · rate" else "Name · SAC · GST · duration"
    }

    val sheetShape = RoundedCornerShape(16.dp)
    Column(
        Modifier
            .fillMaxWidth()
            .heightIn(max = 640.dp)
            .clip(sheetShape)
            .background(surface)
            .border(1.dp, accent.copy(alpha = 0.40f), sheetShape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(title, color = ink, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                Text(hint, color = body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
            Box(
                Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(inset)
                    .clickable(onClick = onDismiss),
                contentAlignment = Alignment.Center,
            ) {
                Text("✕", color = body, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            }
        }

        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(inset)
                .border(1.dp, border, RoundedCornerShape(12.dp))
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            BasicTextField(
                value = query,
                onValueChange = { query = it },
                singleLine = true,
                textStyle = TextStyle(
                    color = ink,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Medium,
                    fontSize = 13.sp,
                ),
                cursorBrush = SolidColor(accent),
                modifier = Modifier.weight(1f),
                decorationBox = { inner ->
                    if (query.isEmpty()) {
                        Text(searchPlaceholder, color = body, fontFamily = PlusJakartaSans, fontSize = 13.sp)
                    }
                    inner()
                },
            )
            Text(
                "Scan",
                color = accent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 12.sp,
            )
        }

        Row(
            Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            categories.forEach { cat ->
                val selected = cat == selectedCat
                Box(
                    Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (selected) accent else inset)
                        .border(1.dp, if (selected) accent else border, RoundedCornerShape(999.dp))
                        .clickable { selectedCat = cat }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                ) {
                    Text(
                        cat,
                        color = if (selected) Color(0xFF16181F) else body,
                        fontFamily = PlusJakartaSans,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        fontSize = 12.sp,
                    )
                }
            }
        }

        Column(
            Modifier
                .fillMaxWidth()
                .weight(1f, fill = false)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (filtered.isEmpty()) {
                Text(
                    "No parts recorded yet — add a catalogue SKU, or create one below. Missing stock never shows as 0.",
                    color = body,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                    modifier = Modifier.padding(vertical = 8.dp),
                )
            } else {
                filtered.forEach { item ->
                    BrowserRow(
                        item = item,
                        accent = accent,
                        inset = inset,
                        ink = ink,
                        body = body,
                        onAdd = { onAdd(item) },
                        onSelect = { onAdd(item) },
                    )
                }
            }
        }

        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(accent.copy(alpha = 0.08f))
                .border(1.dp, accent.copy(alpha = 0.40f), RoundedCornerShape(12.dp))
                .clickable(onClick = onCreateNew)
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(createLabel, color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Spacer(Modifier.weight(1f))
            Text(createHint, color = body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
    }
}

@Composable
private fun BrowserRow(
    item: OperatingBrowserItem,
    accent: Color,
    inset: Color,
    ink: Color,
    body: Color,
    onAdd: () -> Unit,
    onSelect: () -> Unit = onAdd,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(inset)
            .border(1.dp, accent.copy(alpha = 0.30f), RoundedCornerShape(14.dp))
            .clickable(onClick = onSelect)
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                item.name,
                color = ink,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                item.meta,
                color = body,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (!item.priceLabel.isNullOrBlank()) {
            Text(
                item.priceLabel,
                color = accent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
            )
        }
        Box(
            Modifier
                .clip(RoundedCornerShape(10.dp))
                .background(accent)
                .clickable(onClick = onAdd)
                .padding(horizontal = 12.dp, vertical = 8.dp),
        ) {
            Text("Add", color = Color(0xFF16181F), fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 12.sp)
        }
    }
}

internal fun unionOperatingMasters(
    table: List<OperatingMasterDto>,
    projection: List<OperatingMasterDto>?,
): List<OperatingMasterDto> {
    val seen = mutableSetOf<String>()
    val rows = mutableListOf<OperatingMasterDto>()
    for (master in table + projection.orEmpty()) {
        val nameKey = master.name.trim().lowercase()
        val key = if (master.id.isBlank()) "${master.kind.uppercase()}|$nameKey" else master.id
        if (seen.add(key)) rows += master
    }
    return rows
}

internal fun browserItemsFromProjection(
    model: OperatingProjectionDto,
    kind: OperatingBrowserKind,
    tableMasters: List<OperatingMasterDto> = emptyList(),
): List<OperatingBrowserItem> {
    when (kind) {
        OperatingBrowserKind.OpenOrders -> {
            return model.activity.mapNotNull { row ->
                if (row.eventType != "ORDER") return@mapNotNull null
                if (row.status.equals("COMPLETED", true) || row.status.equals("CANCELLED", true)) {
                    return@mapNotNull null
                }
                if (!openOrderMatchesPicker(row.orderSide, OperatingLovKind.OPEN_ORDERS)) return@mapNotNull null
                val side = if (row.orderSide == "PURCHASE") "Supplier" else "Customer"
                val meta = listOfNotNull(
                    side,
                    row.counterpartyName?.takeIf { it.isNotBlank() },
                    row.status?.takeIf { it.isNotBlank() } ?: "Open",
                    row.occurredAt.take(10).takeIf { it.isNotBlank() },
                ).joinToString(" · ")
                val amount = row.estimatedAmount ?: row.amount
                OperatingBrowserItem(
                    id = row.id,
                    name = row.title,
                    meta = meta.ifBlank { "Open order" },
                    priceLabel = amount?.takeIf { it.isNotBlank() }?.let { if (it.startsWith("₹")) it else "₹$it" },
                    category = side,
                    unit = row.unit,
                    unitPrice = amount,
                    party = row.counterpartyName,
                    onHand = row.quantity,
                )
            }
        }
        OperatingBrowserKind.Batch -> {
            return unionOperatingMasters(tableMasters, model.masters)
                .filter { it.kind.equals("BATCH", true) }
                .map { master ->
                    val code = master.code?.takeIf { it.isNotBlank() }
                    val meta = listOfNotNull(
                        code?.let { "Batch $it" } ?: "Batch",
                        "expiry Unavailable",
                        master.unit?.takeIf { it.isNotBlank() },
                        master.category?.takeIf { it.isNotBlank() } ?: "Godown",
                    ).joinToString(" · ")
                    OperatingBrowserItem(
                        id = master.id,
                        name = master.name.ifBlank { "Unnamed batch" },
                        meta = meta,
                        priceLabel = null,
                        category = master.category?.takeIf { it.isNotBlank() } ?: "Godown",
                        unit = master.unit,
                        masterKind = master.kind,
                        code = master.code,
                    )
                }
        }
        else -> Unit
    }
    val masters = unionOperatingMasters(tableMasters, model.masters)
    val kinds = when (kind) {
        OperatingBrowserKind.Parts -> setOf("SKU", "PRODUCT", "BATCH", "PART", "BOM")
        OperatingBrowserKind.Materials -> setOf("SKU", "PRODUCT", "BATCH", "MATERIAL", "RAW")
        OperatingBrowserKind.Services -> setOf("PRODUCT", "ITEM", "SERVICE", "PACKAGE", "CONSUMABLE")
        else -> emptySet()
    }
    return masters
        .filter { it.kind?.uppercase() in kinds || it.kind.isNullOrBlank() }
        .map { it.toBrowserItem() }
}

private fun OperatingMasterDto.toBrowserItem(): OperatingBrowserItem {
    val category = when {
        kind.equals("BATCH", true) -> "WIP"
        name.contains("wip", true) -> "WIP"
        name.contains("spare", true) -> "Spares"
        name.contains("pack", true) -> "Packing"
        name.contains("consum", true) -> "Consumables"
        else -> "Raw"
    }
    // Prefer sell for catalogue display; purchase/MRP are fallbacks when sell is unset.
    val rawPrice = listOfNotNull(sellPrice, mrp, purchasePrice)
        .firstOrNull { !it.isNullOrBlank() }
        ?.removePrefix("₹")
        ?.trim()
    val metaParts = listOfNotNull(
        unit?.takeIf { it.isNotBlank() },
        code?.takeIf { it.isNotBlank() },
        hsn?.takeIf { it.isNotBlank() }?.let { "HSN $it" },
        gstRate?.takeIf { it.isNotBlank() }?.let { if (it.endsWith("%")) it else "$it%" },
        // Honest FEFO: masters expose batch identity, not expiry math.
        when {
            kind.equals("BATCH", true) -> "FEFO · Unavailable"
            else -> null
        },
    )
    return OperatingBrowserItem(
        id = id,
        name = name.ifBlank { "Unnamed part" },
        meta = metaParts.joinToString(" · ").ifBlank { "Catalogue · details unavailable" },
        priceLabel = rawPrice?.let { if (it.startsWith("₹")) it else "₹$it" },
        category = category,
        unit = unit?.takeIf { it.isNotBlank() },
        unitPrice = rawPrice?.takeIf { it.isNotBlank() },
        masterKind = kind.takeIf { it.isNotBlank() },
        code = code?.takeIf { it.isNotBlank() },
    )
}

/** Projection FEFO line for a selected catalogue master — never invents an expiry date. */
fun fefoFactLabel(master: OperatingMasterDto?): String {
    if (master == null) return "Unavailable"
    val batch = master.kind.equals("BATCH", ignoreCase = true)
    val code = master.code?.takeIf { it.isNotBlank() }
    return when {
        batch && code != null -> "Batch $code · expiry Unavailable"
        batch -> "Batch · expiry Unavailable"
        code != null -> "SKU $code · FEFO Unavailable"
        else -> "Unavailable"
    }
}
