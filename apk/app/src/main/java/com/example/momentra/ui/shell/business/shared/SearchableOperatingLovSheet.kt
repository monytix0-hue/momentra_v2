package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.momentra.ui.theme.PlusJakartaSans

data class OperatingLovOption(
    val id: String,
    val name: String,
    val kind: String,
    val unit: String? = null,
    val subtitle: String? = null,
    val conversionToBase: String? = null,
    val detailAmount: String? = null,
    /** Chip category for DST-PICKER filter row (defaults to All). */
    val category: String? = null,
    /** Commercial fields for product LOV prefill (sale ← sell/mrp, purchase ← buy). */
    val sellPrice: String? = null,
    val purchasePrice: String? = null,
    val mrp: String? = null,
    val hsn: String? = null,
    val gstRate: String? = null,
    val salePriceIncludesGst: String? = null,
    val purchasePriceIncludesGst: String? = null,
)

object OperatingSeedUoms {
    val all: List<OperatingLovOption> = listOf(
        "pc" to "piece (pc)",
        "pair" to "pair",
        "set" to "set",
        "pack" to "pack",
        "box" to "box",
        "carton" to "carton",
        "dozen" to "dozen (12 pc)",
        "kg" to "kg",
        "g" to "g",
        "tonne" to "tonne",
        "L" to "litre (L)",
        "mL" to "mL",
        "m" to "metre (m)",
        "cm" to "cm",
        "foot" to "foot",
        "sq ft" to "sq ft",
        "sq m" to "sq m",
    ).map { (code, label) ->
        OperatingLovOption(id = "seed-uom-$code", name = code, kind = "UOM", unit = code, subtitle = label)
    }

    fun canonical(code: String?): String {
        val raw = code?.trim().orEmpty()
        if (raw.isEmpty()) return ""
        return when (raw.lowercase()) {
            "piece", "pieces", "count", "counts", "pcs" -> "pc"
            "litre", "liter", "litres", "liters" -> "L"
            else -> all.firstOrNull { it.name.equals(raw, ignoreCase = true) || it.subtitle.equals(raw, ignoreCase = true) }?.name ?: raw
        }
    }

    fun dimension(code: String): String? = when (canonical(code).lowercase()) {
        "pc", "pair", "set", "pack", "box", "carton", "dozen" -> "count"
        "kg", "g", "tonne" -> "mass"
        "l", "ml" -> "volume"
        "m", "cm", "foot" -> "length"
        "sq ft", "sq m" -> "area"
        else -> null
    }

    val categories: List<String> = listOf("Count", "Mass", "Volume", "Length", "Area")

    fun categoryLabel(dimension: String): String = when (dimension.lowercase()) {
        "count" -> "Count"
        "mass" -> "Mass"
        "volume" -> "Volume"
        "length" -> "Length"
        "area" -> "Area"
        else -> dimension.replaceFirstChar { it.uppercase() }
    }

    fun forCategory(category: String): List<OperatingLovOption> =
        all.filter { dimension(it.name)?.let { d -> categoryLabel(d) } == category }

    fun needsPackConversion(code: String): Boolean =
        canonical(code).lowercase() in setOf("pack", "box", "carton", "dozen")

    fun compatible(code: String, base: String, conversion: String?): Boolean {
        val left = dimension(code) ?: return true
        val right = dimension(base) ?: return true
        if (left != right) return false
        if (code.trim().lowercase() in setOf("pack", "box", "carton")) {
            return (conversion?.toDoubleOrNull() ?: 0.0) > 0
        }
        return true
    }
}

@Composable
fun SearchableOperatingLovSheet(
    title: String,
    kind: String,
    options: List<OperatingLovOption>,
    canAdd: Boolean,
    accent: Color = Color(0xFF6DDCFF),
    unitChoices: List<OperatingLovOption> = emptyList(),
    pageSize: Int? = null,
    selectedId: String? = null,
    searchHint: String? = null,
    footerLeft: String? = null,
    footerRight: String? = null,
    onSelect: (OperatingLovOption) -> Unit,
    /** name, base unit, optional conversionToBase */
    onAdd: ((String, String?, String?) -> Unit)? = null,
    onDismiss: () -> Unit,
) {
    var query by remember { mutableStateOf("") }
    var adding by remember { mutableStateOf(false) }
    var newName by remember { mutableStateOf("") }
    var newUnit by remember { mutableStateOf("pc") }
    var newConversion by remember { mutableStateOf("") }
    var unitCategory by remember { mutableStateOf("Count") }
    var chip by remember { mutableStateOf("All") }
    var page by remember { mutableIntStateOf(1) }
    LaunchedEffect(query, chip) { page = 1 }
    val categories = remember(options) {
        (listOf("All") + options.mapNotNull { it.category?.takeIf(String::isNotBlank) }).distinct()
    }
    val filtered = remember(query, options, kind, chip) {
        val q = query.trim().lowercase()
        val exact = options.filter { it.kind.equals(kind, ignoreCase = true) }
        // Builders usually stamp the picker kind; fall back to the full list when already scoped.
        val base = if (exact.isNotEmpty()) exact else options
        val byChip = if (chip == "All") base else base.filter {
            it.category.equals(chip, ignoreCase = true)
        }
        if (q.isEmpty()) byChip else byChip.filter {
            it.name.lowercase().contains(q) ||
                (it.subtitle?.lowercase()?.contains(q) == true) ||
                (it.detailAmount?.lowercase()?.contains(q) == true)
        }
    }
    val exactMatch = remember(query, filtered) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) null else filtered.firstOrNull { it.name.equals(q, ignoreCase = true) }
    }
    val visible = if (pageSize == null || pageSize <= 0) filtered else filtered.take(page * pageSize)
    val hint = searchHint ?: OperatingLovKind.searchHint(kind)
    val leftFooter = footerLeft ?: OperatingLovKind.footerLeft(kind)
    val rightFooter = footerRight ?: OperatingLovKind.footerRight(kind)

    // In-sheet Dialog overlay (matches Group's TripSheetFormComponents / MemoryMedia picker).
    // Previously this was a second ModalBottomSheet stacked on the capture sheet, which added a
    // duplicate scrim + drag handle and could pop the parent when dismissed.
    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        val shape = RoundedCornerShape(20.dp)
        Column(
            modifier = Modifier
                .widthIn(max = 480.dp)
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .shadow(24.dp, shape, ambientColor = accent.copy(alpha = 0.4f), spotColor = accent.copy(alpha = 0.4f))
                .clip(shape)
                .background(BusinessSheetTokens.bg)
                .border(1.dp, BusinessSheetTokens.border, shape)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    title,
                    color = BusinessSheetTokens.text,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 18.sp,
                    modifier = Modifier.weight(1f),
                )
                Box(
                    modifier = Modifier
                        .size(32.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(BusinessSheetTokens.field)
                        .clickable(onClick = onDismiss),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("✕", color = BusinessSheetTokens.muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
                }
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(BusinessSheetTokens.field, RoundedCornerShape(12.dp))
                    .padding(horizontal = 12.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    modifier = Modifier.weight(1f),
                    textStyle = TextStyle(color = BusinessSheetTokens.text, fontFamily = PlusJakartaSans, fontSize = 14.sp),
                    placeholder = {
                        Text(hint, color = BusinessSheetTokens.muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
                    },
                    singleLine = true,
                )
                Text(
                    "Filter",
                    color = accent,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    modifier = Modifier.padding(start = 8.dp),
                )
            }
            if (categories.size > 1) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                ) {
                    categories.forEach { cat ->
                        val on = chip == cat
                        Text(
                            cat,
                            color = if (on) BusinessSheetTokens.bg else BusinessSheetTokens.text,
                            fontFamily = PlusJakartaSans,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 13.sp,
                            modifier = Modifier
                                .background(if (on) accent else BusinessSheetTokens.field, RoundedCornerShape(999.dp))
                                .clickable { chip = cat }
                                .padding(horizontal = 14.dp, vertical = 8.dp),
                        )
                    }
                }
            } else {
                Text(
                    "All",
                    color = BusinessSheetTokens.bg,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    modifier = Modifier
                        .background(accent, RoundedCornerShape(999.dp))
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                )
            }
            if (filtered.isEmpty()) {
                Text(
                    "No matching ${title.lowercase()}",
                    color = BusinessSheetTokens.muted,
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                )
                if (!canAdd) {
                    Text(
                        "Ask an admin to add this.",
                        color = BusinessSheetTokens.muted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                    )
                }
            } else {
                LazyColumn(
                    modifier = Modifier.fillMaxWidth().heightIn(max = 360.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    itemsIndexed(visible, key = { index, opt -> "${opt.id}-$index" }) { _, option ->
                        val selected = selectedId != null && (option.id == selectedId || option.name.equals(selectedId, true))
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(BusinessSheetTokens.field, RoundedCornerShape(12.dp))
                                .clickable {
                                    onSelect(option)
                                    onDismiss()
                                }
                                .padding(horizontal = 12.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    option.name,
                                    color = BusinessSheetTokens.text,
                                    fontFamily = PlusJakartaSans,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 15.sp,
                                )
                                option.subtitle?.takeIf { it.isNotBlank() }?.let {
                                    Text(it, color = BusinessSheetTokens.muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                                }
                            }
                            option.detailAmount?.takeIf { it.isNotBlank() && !it.equals("Default", true) }?.let { trail ->
                                Text(
                                    trail,
                                    color = BusinessSheetTokens.text,
                                    fontFamily = PlusJakartaSans,
                                    fontWeight = FontWeight.Medium,
                                    fontSize = 14.sp,
                                    modifier = Modifier.padding(horizontal = 8.dp),
                                )
                            }
                            if (option.detailAmount.equals("Default", true)) {
                                Text(
                                    "Default",
                                    color = BusinessSheetTokens.muted,
                                    fontFamily = PlusJakartaSans,
                                    fontSize = 13.sp,
                                    modifier = Modifier.padding(horizontal = 8.dp),
                                )
                            }
                            Text(
                                if (selected) "Selected" else "Select",
                                color = if (selected) BusinessSheetTokens.bg else BusinessSheetTokens.text,
                                fontFamily = PlusJakartaSans,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 13.sp,
                                modifier = Modifier
                                    .background(
                                        if (selected) accent else BusinessSheetTokens.bg,
                                        RoundedCornerShape(10.dp),
                                    )
                                    .border(
                                        1.dp,
                                        if (selected) accent else BusinessSheetTokens.border,
                                        RoundedCornerShape(10.dp),
                                    )
                                    .padding(horizontal = 12.dp, vertical = 8.dp),
                            )
                        }
                    }
                    if (visible.size < filtered.size) {
                        item {
                            TextButton(onClick = { page += 1 }) {
                                Text("Show more", color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                }
            }
            if ((leftFooter.isNotBlank() || rightFooter.isNotBlank()) && !adding) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(BusinessSheetTokens.field, RoundedCornerShape(12.dp))
                        .clickable(enabled = canAdd && rightFooter.startsWith("+")) {
                            newName = query
                            adding = true
                        }
                        .padding(horizontal = 12.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        if (canAdd && leftFooter.startsWith("+")) leftFooter else leftFooter.ifBlank { rightFooter },
                        color = if (canAdd && (leftFooter.startsWith("+") || rightFooter.startsWith("+"))) accent else BusinessSheetTokens.muted,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 13.sp,
                        modifier = Modifier.weight(1f),
                    )
                    if (rightFooter.isNotBlank() && rightFooter != leftFooter) {
                        Text(
                            rightFooter,
                            color = BusinessSheetTokens.muted,
                            fontFamily = PlusJakartaSans,
                            fontSize = 12.sp,
                        )
                    }
                }
            }
            if (canAdd && !adding && leftFooter.isBlank() && !rightFooter.startsWith("+")) {
                TextButton(onClick = {
                    newName = query
                    adding = true
                }) {
                    Text("+ Add $title", color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                }
            }
            if (adding) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(BusinessSheetTokens.field, RoundedCornerShape(12.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Text(
                        "Add $title",
                        color = BusinessSheetTokens.text,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.SemiBold,
                    )
                    OutlinedTextField(
                        value = newName,
                        onValueChange = { newName = it },
                        modifier = Modifier.fillMaxWidth(),
                        textStyle = TextStyle(color = BusinessSheetTokens.text, fontFamily = PlusJakartaSans, fontSize = 14.sp),
                        placeholder = { Text("Name", color = BusinessSheetTokens.muted, fontFamily = PlusJakartaSans) },
                        singleLine = true,
                    )
                    if (kind.equals("PRODUCT", ignoreCase = true) && unitChoices.isNotEmpty()) {
                        Text("Base unit", color = BusinessSheetTokens.muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                        ) {
                            OperatingSeedUoms.categories.forEach { cat ->
                                val on = unitCategory == cat
                                Text(
                                    cat,
                                    color = if (on) BusinessSheetTokens.bg else BusinessSheetTokens.text,
                                    fontFamily = PlusJakartaSans,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 12.sp,
                                    modifier = Modifier
                                        .background(
                                            if (on) accent else BusinessSheetTokens.field,
                                            RoundedCornerShape(999.dp),
                                        )
                                        .clickable {
                                            unitCategory = cat
                                            OperatingSeedUoms.forCategory(cat).firstOrNull()?.let {
                                                newUnit = it.name
                                            }
                                            if (!OperatingSeedUoms.needsPackConversion(newUnit)) {
                                                newConversion = ""
                                            }
                                        }
                                        .padding(horizontal = 12.dp, vertical = 8.dp),
                                )
                            }
                        }
                        val categoryUnits = remember(unitCategory, unitChoices) {
                            val seeded = OperatingSeedUoms.forCategory(unitCategory)
                            if (unitChoices.isEmpty()) seeded
                            else seeded.filter { seed ->
                                unitChoices.any { it.name.equals(seed.name, ignoreCase = true) }
                            }.ifEmpty { seeded }
                        }
                        categoryUnits.chunked(3).forEach { row ->
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                row.forEach { option ->
                                    Text(
                                        option.subtitle ?: option.name,
                                        color = if (newUnit == option.name) BusinessSheetTokens.bg else BusinessSheetTokens.text,
                                        fontFamily = PlusJakartaSans,
                                        fontWeight = FontWeight.Medium,
                                        fontSize = 12.sp,
                                        modifier = Modifier
                                            .background(
                                                if (newUnit == option.name) accent else BusinessSheetTokens.bg,
                                                RoundedCornerShape(10.dp),
                                            )
                                            .clickable {
                                                newUnit = option.name
                                                if (!OperatingSeedUoms.needsPackConversion(option.name)) {
                                                    newConversion = ""
                                                }
                                            }
                                            .padding(horizontal = 10.dp, vertical = 10.dp),
                                    )
                                }
                            }
                        }
                        if (OperatingSeedUoms.needsPackConversion(newUnit)) {
                            OutlinedTextField(
                                value = newConversion,
                                onValueChange = { newConversion = it },
                                modifier = Modifier.fillMaxWidth(),
                                textStyle = TextStyle(color = BusinessSheetTokens.text, fontFamily = PlusJakartaSans, fontSize = 14.sp),
                                placeholder = {
                                    Text(
                                        "Units of base (e.g. pc) per pack",
                                        color = BusinessSheetTokens.muted,
                                        fontFamily = PlusJakartaSans,
                                    )
                                },
                                singleLine = true,
                            )
                        }
                    } else if (kind.equals("PRODUCT", ignoreCase = true) || kind.equals("UOM", ignoreCase = true)) {
                        OutlinedTextField(
                            value = newUnit,
                            onValueChange = { newUnit = it },
                            modifier = Modifier.fillMaxWidth(),
                            textStyle = TextStyle(color = BusinessSheetTokens.text, fontFamily = PlusJakartaSans, fontSize = 14.sp),
                            placeholder = {
                                Text(
                                    if (kind.equals("UOM", ignoreCase = true)) "Code / unit (required)"
                                    else "Base UOM (required)",
                                    color = BusinessSheetTokens.muted,
                                    fontFamily = PlusJakartaSans,
                                )
                            },
                            singleLine = true,
                        )
                    }
                    exactMatch?.let { match ->
                        Text(
                            "Matching existing: ${match.name}. Choose existing or confirm a distinct name.",
                            color = Color(0xFFF0C674),
                            fontFamily = PlusJakartaSans,
                            fontSize = 11.sp,
                        )
                        TextButton(onClick = {
                            onSelect(match)
                            onDismiss()
                        }) {
                            Text("Use existing", color = accent, fontFamily = PlusJakartaSans)
                        }
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        TextButton(onClick = { adding = false }) {
                            Text("Cancel", color = BusinessSheetTokens.muted, fontFamily = PlusJakartaSans)
                        }
                        TextButton(onClick = {
                            val name = newName.trim()
                            val unitValue = newUnit.trim()
                            if (name.isEmpty()) return@TextButton
                            if ((kind.equals("PRODUCT", ignoreCase = true) || kind.equals("UOM", ignoreCase = true)) &&
                                unitValue.isEmpty()
                            ) {
                                return@TextButton
                            }
                            val conversionValue = newConversion.trim().ifEmpty { null }
                            if (kind.equals("PRODUCT", ignoreCase = true) &&
                                OperatingSeedUoms.needsPackConversion(unitValue) &&
                                conversionValue == null
                            ) {
                                return@TextButton
                            }
                            val match = exactMatch
                            if (match != null) {
                                onSelect(match)
                            } else {
                                onAdd?.invoke(
                                    name,
                                    unitValue.ifEmpty { null },
                                    if (OperatingSeedUoms.needsPackConversion(unitValue)) conversionValue else null,
                                )
                            }
                            onDismiss()
                        }) {
                            Text("Save", color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }
    }
}
