package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingMasterDto
import com.example.momentra.ui.shell.business.manufacturing.ManufacturingBomLine
import com.example.momentra.ui.shell.business.manufacturing.ManufacturingP1
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * Manufacturing Catalogue extras: kind (SKU · Product · Material · Consumable), reorder point /
 * minimum stock, and the BOM / recipe editor on SKU / PRODUCT (`payload.bom[]`, picked from
 * MATERIAL / CONSUMABLE masters). Stored in `operating_master.payload` — no migration.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun ManufacturingMasterExtras(
    theme: OperatingSheetTheme,
    kind: String,
    kindEditable: Boolean,
    onKind: (String) -> Unit,
    reorderPoint: String,
    onReorderPoint: (String) -> Unit,
    minStock: String,
    onMinStock: (String) -> Unit,
    bom: List<ManufacturingBomLine>,
    onBom: (List<ManufacturingBomLine>) -> Unit,
    materials: List<OperatingMasterDto>,
    errors: Map<String, String>,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(theme.surface)
            .border(1.dp, theme.border, RoundedCornerShape(14.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text("Manufacturing", color = theme.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
        Label("Kind", theme)
        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            ManufacturingP1.MASTER_KINDS.forEach { option ->
                Chip(ManufacturingP1.kindLabel(option), kind == option, theme, enabled = kindEditable || kind == option) { onKind(option) }
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Column(Modifier.weight(1f)) {
                Label("Reorder point", theme)
                Input(reorderPoint, "Optional", theme) { onReorderPoint(it.filter { c -> c.isDigit() || c == '.' }) }
                errors[ManufacturingP1.FIELD_REORDER_POINT]?.let { Error(it, theme) }
            }
            Column(Modifier.weight(1f)) {
                Label("Minimum stock", theme)
                Input(minStock, "Optional", theme) { onMinStock(it.filter { c -> c.isDigit() || c == '.' }) }
                errors[ManufacturingP1.FIELD_MIN_STOCK]?.let { Error(it, theme) }
            }
        }
        Text(
            "Low-stock alerts fire when on-hand drops to the reorder point (critical at minimum stock).",
            color = theme.body,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
        )
        if (kind.uppercase() in ManufacturingP1.BOM_KINDS) {
            Label("BOM / recipe (per 1 unit)", theme)
            if (materials.isEmpty()) {
                Text("Add Material or Consumable masters first, then pick them here.", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
            }
            bom.forEachIndexed { index, line ->
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        line.materialName.ifBlank { "Pick a material" },
                        color = theme.ink,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                        modifier = Modifier.weight(1.4f),
                    )
                    Input(line.qtyPerUnit, "Qty", theme, Modifier.weight(0.8f)) { typed ->
                        onBom(bom.mapIndexed { i, l -> if (i == index) l.copy(qtyPerUnit = typed.filter { c -> c.isDigit() || c == '.' }) else l })
                    }
                    Text(line.unit.orEmpty(), color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.weight(0.5f))
                    Text(
                        "Remove",
                        color = theme.negative,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                        modifier = Modifier.clickable { onBom(bom.filterIndexed { i, _ -> i != index }) },
                    )
                }
            }
            val used = bom.map { it.materialMasterId }.toSet()
            val available = materials.filter { it.id !in used }
            if (available.isNotEmpty()) {
                Label("Add material / consumable", theme)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    available.take(20).forEach { m ->
                        Chip("+ ${m.name}", false, theme) {
                            onBom(bom + ManufacturingBomLine(materialMasterId = m.id, materialName = m.name, qtyPerUnit = "", unit = m.unit))
                        }
                    }
                }
            }
            errors[ManufacturingP1.FIELD_BOM]?.let { Error(it, theme) }
            Text(
                "A BOM pre-fills consumption on a detailed batch (qty per unit × output). It never consumes stock by itself.",
                color = theme.body,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
            )
        }
    }
}

@Composable
private fun Label(text: String, theme: OperatingSheetTheme) {
    Text(text, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

@Composable
private fun Error(text: String, theme: OperatingSheetTheme) {
    Text(text, color = theme.negative, fontFamily = PlusJakartaSans, fontSize = 11.sp)
}

@Composable
private fun Chip(label: String, on: Boolean, theme: OperatingSheetTheme, enabled: Boolean = true, onClick: () -> Unit) {
    Text(
        label,
        color = if (on) theme.canvas else if (enabled) theme.ink else theme.body,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
        modifier = Modifier
            .clip(RoundedCornerShape(10.dp))
            .background(if (on) theme.accent else theme.inset)
            .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(10.dp))
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 7.dp),
    )
}

@Composable
private fun Input(value: String, placeholder: String, theme: OperatingSheetTheme, modifier: Modifier = Modifier.fillMaxWidth(), onValue: (String) -> Unit) {
    BasicTextField(
        value = value,
        onValueChange = onValue,
        singleLine = true,
        cursorBrush = SolidColor(theme.accent),
        textStyle = TextStyle(color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp),
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(theme.inset)
            .border(1.dp, theme.border, RoundedCornerShape(10.dp))
            .padding(horizontal = 10.dp, vertical = 9.dp),
        decorationBox = { inner ->
            if (value.isEmpty()) Text(placeholder, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            inner()
        },
    )
}
