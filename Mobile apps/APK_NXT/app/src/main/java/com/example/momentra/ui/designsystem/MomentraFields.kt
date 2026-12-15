package com.example.momentra.ui.designsystem

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.momentra.ui.theme.PlusJakartaSans

@Composable
fun MomentraDescriptionField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    isError: Boolean = false,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        MomentraFieldLabel("Description")
        MomentraTextInput(value = value, onValueChange = onValueChange, placeholder = "What was this for?", isError = isError)
    }
}

@Composable
fun MomentraNotesField(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        MomentraFieldLabel("Notes")
        MomentraTextInput(value = value, onValueChange = onValueChange, placeholder = "Optional notes")
    }
}

@Composable
fun MomentraQuantityUnitField(
    quantity: String,
    onQuantityChange: (String) -> Unit,
    unit: String,
    onUnitChange: (String) -> Unit,
    units: List<String>,
    modifier: Modifier = Modifier,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MomentraFieldLabel("Quantity")
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MomentraAmountInput(value = quantity, onValueChange = onQuantityChange, currencyCode = "XXX", modifier = Modifier.weight(1f))
        }
        MomentraCurrencyPicker(currencies = units, selected = unit, onSelect = onUnitChange)
    }
}

@Composable
fun MomentraReviewImpactPanel(
    lines: List<String>,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        MomentraFieldLabel("Review & impact")
        lines.forEach { line ->
            Text(line, color = colors.textPrimary, fontFamily = PlusJakartaSans)
        }
        if (lines.isEmpty()) {
            Text("No impact preview until values are entered.", color = colors.textSecondary, fontFamily = PlusJakartaSans)
        }
    }
}

@Composable
fun MomentraSplitAllocationField(
    members: List<MomentraPickerOption>,
    allocations: Map<String, String>,
    onAllocationChange: (String, String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MomentraFieldLabel("Split allocation")
        members.forEach { member ->
            MomentraFieldLabel(member.label)
            MomentraAmountInput(
                value = allocations[member.id].orEmpty(),
                onValueChange = { onAllocationChange(member.id, it) },
            )
        }
    }
}

@Composable
fun MomentraAttachmentStub(
    label: String = "Attachments (optional)",
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        MomentraFieldLabel(label)
        Text("Attachment picker is catalogue-only in NR02 — no production upload.", color = colors.textSecondary, fontFamily = PlusJakartaSans)
    }
}
