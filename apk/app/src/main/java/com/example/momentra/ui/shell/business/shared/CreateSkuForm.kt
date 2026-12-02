package com.example.momentra.ui.shell.business.shared

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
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
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.HsnLookupResultDto
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * International-standard Create / Edit SKU form: sticky moment chrome,
 * grouped cards, wrapping unit chips, and a keyboard-safe sticky CTA.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun CreateSkuForm(
    theme: OperatingSheetTheme,
    badgeLabel: String,
    title: String,
    saveLabel: String,
    canSave: Boolean,
    saving: Boolean,
    localError: String?,
    name: String,
    onName: (String) -> Unit,
    code: String,
    onCode: (String) -> Unit,
    showTradeExtras: Boolean,
    skuCategories: List<Pair<String, String>>,
    skuCategory: String,
    onSkuCategory: (String) -> Unit,
    pack: String,
    onPack: (String) -> Unit,
    unitCategory: String,
    onUnitCategory: (String) -> Unit,
    unit: String,
    onUnit: (OperatingMomentCatalog.UnitMasterEntry) -> Unit,
    conversionToBase: String,
    onConversionToBase: (String) -> Unit,
    sellPrice: String,
    onSellPrice: (String) -> Unit,
    purchasePrice: String,
    onPurchasePrice: (String) -> Unit,
    mrp: String,
    onMrp: (String) -> Unit,
    saleIncludes: String,
    onSaleIncludes: (String) -> Unit,
    hsn: String,
    onHsn: (String) -> Unit,
    hsnHits: List<HsnLookupResultDto>,
    hsnNote: String?,
    onPickHsn: (HsnLookupResultDto) -> Unit,
    gstRate: String,
    onGstRate: (String) -> Unit,
    barcode: String,
    onBarcode: (String) -> Unit,
    warehouses: List<OperatingMasterDto>,
    defaultWarehouseId: String,
    onDefaultWarehouse: (String) -> Unit,
    trackBatch: Boolean,
    onTrackBatch: (Boolean) -> Unit,
    showStatus: Boolean,
    masterStatus: String,
    onMasterStatus: (String) -> Unit,
    statusOptions: List<Pair<String, String>>,
    parents: List<OperatingMasterDto>,
    parentId: String,
    onParent: (String) -> Unit,
    showArchive: Boolean,
    onArchive: () -> Unit,
    footnote: String?,
    onClose: () -> Unit,
    onSave: () -> Unit,
    /** Vertical-specific block under the optional card (Manufacturing kind / reorder / BOM). */
    extraContent: (@Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit)? = null,
) {
    val onAccent = remember(theme.accent) { CreateSkuRules.onAccent(theme.accent) }
    val packaging = CreateSkuRules.needsPackConversion(unit)
    val optionalCount = listOf(
        barcode.isNotBlank(),
        defaultWarehouseId.isNotBlank(),
        trackBatch,
        showStatus && masterStatus.equals("INACTIVE", ignoreCase = true),
        parentId.isNotBlank(),
    ).count { it }
    var optionalOpen by remember { mutableStateOf(false) }

    Column(
        Modifier
            .fillMaxSize()
            .background(theme.canvas)
            .imePadding()
            .navigationBarsPadding(),
    ) {
        CreateSkuHeader(
            theme = theme,
            badgeLabel = badgeLabel,
            title = title,
            onClose = onClose,
        )
        Column(
            Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            SkuSectionCard(theme, "Identity") {
                SkuField(
                    label = "Name *",
                    value = name,
                    theme = theme,
                    placeholder = "e.g. Aashirvaad Atta 10 kg",
                    onValueChange = onName,
                )
                SkuField(
                    label = "Code",
                    value = code,
                    theme = theme,
                    placeholder = "Optional SKU code",
                    onValueChange = onCode,
                )
                if (showTradeExtras && skuCategories.isNotEmpty()) {
                    SkuChipRow(
                        label = "Category",
                        options = skuCategories,
                        selected = skuCategory,
                        theme = theme,
                        onAccent = onAccent,
                        onSelect = { onSkuCategory(if (skuCategory == it) "" else it) },
                    )
                    SkuField(
                        label = "Pack / case size",
                        value = pack,
                        theme = theme,
                        placeholder = "Optional, e.g. 10×1 kg",
                        onValueChange = onPack,
                    )
                }
            }

            SkuSectionCard(theme, "Units & packaging") {
                Text(
                    "Unit category",
                    color = theme.body,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                )
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    OperatingMomentCatalog.unitCategories.forEach { category ->
                        val on = unitCategory == category
                        Text(
                            category,
                            color = if (on) onAccent else theme.ink,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 12.sp,
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (on) theme.accent else theme.inset)
                                .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(999.dp))
                                .clickable { onUnitCategory(category) }
                                .padding(horizontal = 12.dp, vertical = 7.dp),
                        )
                    }
                }
                Text(
                    "Unit",
                    color = theme.body,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                )
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    CreateSkuRules.unitsForCategory(unitCategory).forEach { entry ->
                        val on = unit == entry.label || unit.equals(entry.code, ignoreCase = true)
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (on) theme.accent else theme.inset)
                                .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(10.dp))
                                .clickable { onUnit(entry) }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            if (on) {
                                Icon(
                                    Icons.Filled.Check,
                                    contentDescription = null,
                                    tint = onAccent,
                                    modifier = Modifier.size(12.dp),
                                )
                            }
                            Text(
                                entry.label,
                                color = if (on) onAccent else theme.ink,
                                fontFamily = PlusJakartaSans,
                                fontWeight = if (on) FontWeight.SemiBold else FontWeight.Medium,
                                fontSize = 12.sp,
                            )
                        }
                    }
                }
                if (packaging) {
                    SkuField(
                        label = "Conversion to base",
                        value = conversionToBase,
                        theme = theme,
                        placeholder = "How many base units this pack holds",
                        keyboard = KeyboardType.Decimal,
                        onValueChange = onConversionToBase,
                    )
                    Text(
                        "Required for pack, box, carton and dozen. Dozen defaults to 12.",
                        color = theme.body,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                    )
                } else {
                    Text(
                        "Base unit — no conversion needed",
                        color = theme.body,
                        fontFamily = PlusJakartaSans,
                        fontSize = 11.sp,
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .background(theme.accent.copy(alpha = 0.12f))
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                    )
                }
            }

            SkuSectionCard(theme, "Pricing & tax") {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(Modifier.weight(1f)) {
                        SkuField("Sell price", sellPrice, theme, "0.00", KeyboardType.Decimal, prefix = "₹", onValueChange = onSellPrice)
                    }
                    Box(Modifier.weight(1f)) {
                        SkuField("Purchase price", purchasePrice, theme, "0.00", KeyboardType.Decimal, prefix = "₹", onValueChange = onPurchasePrice)
                    }
                    Box(Modifier.weight(1f)) {
                        SkuField("MRP", mrp, theme, "0.00", KeyboardType.Decimal, prefix = "₹", onValueChange = onMrp)
                    }
                }
                Text(
                    "GST pricing",
                    color = theme.body,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    listOf("Default" to "", "Included" to "YES", "Added" to "NO").forEach { (label, wire) ->
                        val on = saleIncludes == wire || (saleIncludes.isBlank() && wire.isEmpty())
                        Text(
                            label,
                            color = if (on) onAccent else theme.ink,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 12.sp,
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (on) theme.accent else theme.inset)
                                .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(999.dp))
                                .clickable { onSaleIncludes(wire) }
                                .padding(horizontal = 12.dp, vertical = 7.dp),
                        )
                    }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(Modifier.weight(1.2f)) {
                        SkuField("HSN", hsn, theme, "2/4/6/8 digits", KeyboardType.Number, onValueChange = onHsn)
                    }
                    Box(Modifier.weight(1f)) {
                        SkuField("GST %", gstRate, theme, "e.g. 18", KeyboardType.Decimal, onValueChange = onGstRate)
                    }
                }
                hsnHits.take(6).forEach { row ->
                    Text(
                        listOfNotNull(row.code, row.description.takeIf { it.isNotBlank() }, row.gstRate?.let { "$it%" }).joinToString(" · "),
                        color = theme.ink,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .border(1.dp, theme.border, RoundedCornerShape(10.dp))
                            .clickable { onPickHsn(row) }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    )
                }
                hsnNote?.takeIf { it.isNotBlank() }?.let {
                    Text(it, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                }
            }

            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(theme.surface)
                    .border(1.dp, theme.border, RoundedCornerShape(16.dp)),
            ) {
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clickable { optionalOpen = !optionalOpen }
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            "OPTIONAL DETAILS",
                            color = theme.body,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 10.sp,
                            letterSpacing = 1.1.sp,
                        )
                        if (optionalCount > 0) {
                            Text(
                                "$optionalCount filled",
                                color = theme.accent,
                                fontFamily = PlusJakartaSans,
                                fontSize = 11.sp,
                            )
                        }
                    }
                    Icon(
                        if (optionalOpen) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore,
                        contentDescription = if (optionalOpen) "Collapse" else "Expand",
                        tint = theme.body,
                        modifier = Modifier.size(20.dp),
                    )
                }
                AnimatedVisibility(visible = optionalOpen) {
                    Column(
                        Modifier.padding(start = 14.dp, end = 14.dp, bottom = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        SkuField(
                            label = "Barcode",
                            value = barcode,
                            theme = theme,
                            placeholder = "EAN / UPC (optional)",
                            keyboard = KeyboardType.Number,
                            onValueChange = onBarcode,
                        )
                        if (warehouses.isNotEmpty()) {
                            SkuChipRow(
                                label = "Default warehouse",
                                options = warehouses.map { it.name to it.id },
                                selected = defaultWarehouseId,
                                theme = theme,
                                onAccent = onAccent,
                                onSelect = { onDefaultWarehouse(if (defaultWarehouseId == it) "" else it) },
                            )
                        }
                        SkuChipRow(
                            label = "Track batch / expiry",
                            options = listOf("On" to "ON", "Off" to "OFF"),
                            selected = if (trackBatch) "ON" else "OFF",
                            theme = theme,
                            onAccent = onAccent,
                            onSelect = { onTrackBatch(it == "ON") },
                        )
                        if (showStatus) {
                            SkuChipRow(
                                label = "Status",
                                options = statusOptions,
                                selected = masterStatus,
                                theme = theme,
                                onAccent = onAccent,
                                onSelect = onMasterStatus,
                            )
                        }
                        if (parents.isNotEmpty()) {
                            Text(
                                "Attach to",
                                color = theme.body,
                                fontFamily = PlusJakartaSans,
                                fontSize = 11.sp,
                            )
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                parents.forEach { parent ->
                                    val on = parentId == parent.id
                                    Text(
                                        parent.name,
                                        color = if (on) onAccent else theme.ink,
                                        fontFamily = PlusJakartaSans,
                                        fontSize = 12.sp,
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(10.dp))
                                            .background(if (on) theme.accent else theme.inset)
                                            .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(10.dp))
                                            .clickable { onParent(if (on) "" else parent.id) }
                                            .padding(horizontal = 10.dp, vertical = 8.dp),
                                    )
                                }
                            }
                        }
                    }
                }
            }

            extraContent?.invoke(this)

            if (showArchive) {
                Text(
                    "Archive",
                    color = theme.negative,
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .border(1.dp, theme.negative.copy(alpha = 0.5f), RoundedCornerShape(10.dp))
                        .clickable(enabled = !saving, onClick = onArchive)
                        .padding(horizontal = 12.dp, vertical = 9.dp),
                )
            }
            if (localError != null) {
                Text(localError, color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            }
            Spacer(Modifier.height(8.dp))
        }

        Column(
            Modifier
                .fillMaxWidth()
                .background(theme.surface)
                .border(width = 1.dp, color = theme.border, shape = RoundedCornerShape(0.dp))
                .padding(horizontal = 16.dp, vertical = 12.dp),
        ) {
            val enabled = canSave && !saving
            Text(
                saveLabel,
                color = if (enabled) onAccent else onAccent.copy(alpha = 0.5f),
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 14.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (enabled) theme.accent else theme.accent.copy(alpha = 0.4f))
                    .clickable(enabled = enabled, onClick = onSave)
                    .padding(vertical = 14.dp),
            )
            if (footnote != null) {
                Text(
                    footnote,
                    color = theme.body,
                    fontFamily = PlusJakartaSans,
                    fontSize = 10.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp),
                )
            }
        }
    }
}

@Composable
private fun CreateSkuHeader(
    theme: OperatingSheetTheme,
    badgeLabel: String,
    title: String,
    onClose: () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .background(theme.canvas)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text(
                badgeLabel,
                color = theme.accent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 10.sp,
                letterSpacing = 0.4.sp,
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(theme.accent.copy(alpha = 0.16f))
                    .border(1.dp, theme.accentSoft.copy(alpha = 0.6f), RoundedCornerShape(999.dp))
                    .padding(horizontal = 10.dp, vertical = 4.dp),
            )
            Text(
                title,
                color = theme.ink,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 20.sp,
            )
        }
        Box(
            Modifier
                .size(36.dp)
                .clip(CircleShape)
                .background(theme.inset)
                .border(1.dp, theme.border, CircleShape)
                .clickable(onClick = onClose),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                Icons.Filled.Close,
                contentDescription = "Close",
                tint = theme.ink,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}

@Composable
private fun SkuSectionCard(
    theme: OperatingSheetTheme,
    title: String,
    content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(theme.surface)
            .border(1.dp, theme.border, RoundedCornerShape(16.dp))
            .padding(horizontal = 14.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        content = {
            Text(
                title.uppercase(),
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = 10.sp,
                letterSpacing = 1.1.sp,
            )
            content()
        },
    )
}

@Composable
private fun SkuField(
    label: String,
    value: String,
    theme: OperatingSheetTheme,
    placeholder: String = "",
    keyboard: KeyboardType = KeyboardType.Text,
    prefix: String? = null,
    onValueChange: (String) -> Unit,
) {
    var focused by remember { mutableStateOf(false) }
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(label, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(theme.inset)
                .border(1.dp, if (focused) theme.accent else theme.border, RoundedCornerShape(12.dp))
                .padding(horizontal = 12.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            if (prefix != null) {
                Text(prefix, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            }
            Box(Modifier.weight(1f)) {
                if (value.isEmpty() && placeholder.isNotEmpty()) {
                    Text(placeholder, color = theme.body.copy(alpha = 0.7f), fontFamily = PlusJakartaSans, fontSize = 14.sp)
                }
                BasicTextField(
                    value = value,
                    onValueChange = onValueChange,
                    singleLine = true,
                    textStyle = TextStyle(color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp),
                    cursorBrush = SolidColor(theme.accent),
                    keyboardOptions = KeyboardOptions(keyboardType = keyboard),
                    modifier = Modifier
                        .fillMaxWidth()
                        .onFocusChanged { focused = it.isFocused },
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SkuChipRow(
    label: String,
    options: List<Pair<String, String>>,
    selected: String,
    theme: OperatingSheetTheme,
    onAccent: Color,
    onSelect: (String) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(label, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            options.forEach { (caption, value) ->
                val on = selected.equals(value, ignoreCase = true)
                Text(
                    caption,
                    color = if (on) onAccent else theme.ink,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (on) theme.accent else theme.inset)
                        .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(10.dp))
                        .clickable { onSelect(value) }
                        .padding(horizontal = 10.dp, vertical = 7.dp),
                )
            }
        }
    }
}
