package com.example.momentra.ui.designsystem

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimePicker
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.example.momentra.ui.theme.PlusJakartaSans
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

data class MomentraPickerOption(
    val id: String,
    val label: String,
    val caption: String? = null,
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MomentraCategoryPicker(
    categories: List<String>,
    selected: String?,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
    subcategories: List<String> = emptyList(),
    selectedSubcategory: String? = null,
    onSelectSubcategory: (String) -> Unit = {},
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(10.dp)) {
        MomentraFieldLabel("Category")
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            categories.forEach { cat ->
                MomentraCategoryChip(label = cat, selected = selected == cat, onClick = { onSelect(cat) })
            }
        }
        if (subcategories.isNotEmpty()) {
            MomentraFieldLabel("Subcategory")
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                subcategories.forEach { sub ->
                    MomentraCategoryChip(
                        label = sub,
                        selected = selectedSubcategory == sub,
                        onClick = { onSelectSubcategory(sub) },
                    )
                }
            }
        }
    }
}

@Composable
fun MomentraSearchableMemberPicker(
    members: List<MomentraPickerOption>,
    selectedId: String?,
    onSelect: (MomentraPickerOption) -> Unit,
    modifier: Modifier = Modifier,
    query: String,
    onQueryChange: (String) -> Unit,
    emptyLabel: String = "No members match",
) {
    val filtered = remember(members, query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) members
        else members.filter {
            it.label.lowercase().contains(q) || (it.caption?.lowercase()?.contains(q) == true)
        }
    }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MomentraFieldLabel("Members")
        MomentraTextInput(value = query, onValueChange = onQueryChange, placeholder = "Search members")
        if (filtered.isEmpty()) {
            Text(
                emptyLabel,
                color = LocalDesignSystemColors.current.textSecondary,
                fontFamily = PlusJakartaSans,
                modifier = Modifier.padding(vertical = 8.dp),
            )
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 280.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                items(filtered, key = { it.id }) { member ->
                    MomentraSelectionRow(
                        label = listOfNotNull(member.label, member.caption).joinToString(" · "),
                        selected = selectedId == member.id,
                        onClick = { onSelect(member) },
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MomentraCurrencyPicker(
    currencies: List<String>,
    selected: String,
    onSelect: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MomentraFieldLabel("Currency")
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            currencies.forEach { code ->
                MomentraCategoryChip(label = code, selected = selected == code, onClick = { onSelect(code) })
            }
        }
    }
}

@Composable
fun MomentraAccountPickerList(
    accounts: List<MomentraPickerOption>,
    selectedId: String?,
    onSelect: (MomentraPickerOption) -> Unit,
    modifier: Modifier = Modifier,
    loading: Boolean = false,
    error: String? = null,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        MomentraFieldLabel("Account")
        when {
            loading -> Text(
                "Loading accounts…",
                color = LocalDesignSystemColors.current.textSecondary,
                fontFamily = PlusJakartaSans,
            )
            error != null -> MomentraValidationMessage(error)
            accounts.isEmpty() -> Text(
                "No accounts yet",
                color = LocalDesignSystemColors.current.textSecondary,
                fontFamily = PlusJakartaSans,
            )
            else -> accounts.forEach { account ->
                MomentraSelectionRow(
                    label = listOfNotNull(account.label, account.caption).joinToString(" · "),
                    selected = selectedId == account.id,
                    onClick = { onSelect(account) },
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MomentraDatePickerButton(
    label: String,
    selectedEpochDay: Long?,
    modifier: Modifier = Modifier,
    onSelectEpochDay: (Long) -> Unit,
) {
    var open by remember { mutableStateOf(false) }
    val display = selectedEpochDay?.let {
        LocalDate.ofEpochDay(it).format(DateTimeFormatter.ISO_LOCAL_DATE)
    } ?: "Choose date"
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        MomentraFieldLabel(label)
        MomentraSecondaryButton(label = display, onClick = { open = true })
    }
    if (open) {
        val state = rememberDatePickerState(
            initialSelectedDateMillis = selectedEpochDay?.let {
                LocalDate.ofEpochDay(it).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli()
            },
        )
        DatePickerDialog(
            onDismissRequest = { open = false },
            confirmButton = {
                TextButton(onClick = {
                    state.selectedDateMillis?.let { millis ->
                        val day = Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate().toEpochDay()
                        onSelectEpochDay(day)
                    }
                    open = false
                }) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { open = false }) { Text("Cancel") }
            },
        ) {
            DatePicker(state = state)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MomentraTimePickerButton(
    label: String,
    hour: Int,
    minute: Int,
    modifier: Modifier = Modifier,
    onSelect: (hour: Int, minute: Int) -> Unit,
) {
    var open by remember { mutableStateOf(false) }
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        MomentraFieldLabel(label)
        MomentraSecondaryButton(
            label = "%02d:%02d".format(hour, minute),
            onClick = { open = true },
        )
    }
    if (open) {
        val state = rememberTimePickerState(initialHour = hour, initialMinute = minute, is24Hour = true)
        AlertDialog(
            onDismissRequest = { open = false },
            confirmButton = {
                TextButton(onClick = {
                    onSelect(state.hour, state.minute)
                    open = false
                }) { Text("Save") }
            },
            dismissButton = {
                TextButton(onClick = { open = false }) { Text("Cancel") }
            },
            text = { TimePicker(state = state) },
        )
    }
}
