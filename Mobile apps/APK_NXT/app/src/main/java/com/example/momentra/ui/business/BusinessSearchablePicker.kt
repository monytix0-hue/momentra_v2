package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

data class BizPickerCategoryChip(
    val id: String?,
    val label: String,
)

data class BizPickerItem(
    val id: String,
    val title: String,
    val subtitle: String,
    /** Must always be the authorized company of the current workspace. */
    val companyId: String,
    /** Optional caller-scoped metadata (e.g., baseUomId, defaultPrice, accountCode). */
    val meta: Map<String, String> = emptyMap(),
)

/**
 * Nested searchable picker — company-scoped only. Caller supplies the search lambda
 * already bound to companyId + momentId so foreign company cache cannot leak in.
 * Supports optional category browse chips (e.g. product catalogue browsing).
 */
@Composable
fun BusinessSearchablePickerSheet(
    title: String,
    companyId: String,
    search: suspend (query: String) -> List<BizPickerItem>,
    onSelect: (BizPickerItem) -> Unit,
    onInlineAdd: (() -> Unit)?,
    onBack: () -> Unit,
    onClose: () -> Unit,
    categories: List<BizPickerCategoryChip> = emptyList(),
    selectedCategoryId: String? = null,
    onSelectCategory: ((String?) -> Unit)? = null,
) {
    var query by remember { mutableStateOf("") }
    var items by remember { mutableStateOf<List<BizPickerItem>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var searchJob by remember { mutableStateOf<Job?>(null) }
    val scope = rememberCoroutineScope()

    fun runSearch(q: String) {
        searchJob?.cancel()
        searchJob = scope.launch {
            delay(180)
            loading = true
            error = null
            runCatching { search(q) }
                .onSuccess { list ->
                    // Hard filter: never show another company's records even if upstream errs.
                    items = list.filter { it.companyId == companyId || it.companyId.isBlank() }
                    loading = false
                }
                .onFailure {
                    error = it.message ?: "Search failed"
                    items = emptyList()
                    loading = false
                }
        }
    }

    LaunchedEffect(selectedCategoryId) { runSearch(query) }

    Column(
        Modifier
            .fillMaxWidth()
            .heightIn(max = 600.dp)
            .clip(RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp))
            .background(UnifiedObsidian.Raised)
            .padding(16.dp),
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("←", color = UnifiedObsidian.TextPrimary, modifier = Modifier.clickable(onClick = onBack).padding(8.dp))
            Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
            Text("×", color = UnifiedObsidian.TextSecondary, modifier = Modifier.clickable(onClick = onClose).padding(8.dp))
        }
        Spacer(Modifier.height(8.dp))
        BasicTextField(
            value = query,
            onValueChange = {
                query = it
                runSearch(it)
            },
            singleLine = true,
            textStyle = TextStyle(color = UnifiedObsidian.TextPrimary, fontSize = 15.sp, fontFamily = PlusJakartaSans),
            cursorBrush = SolidColor(MomentraTokens.Business),
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(UnifiedObsidian.Control)
                .padding(14.dp),
            decorationBox = { inner ->
                if (query.isEmpty()) Text("Search by name or code", color = UnifiedObsidian.TextSecondary)
                inner()
            },
        )
        if (categories.isNotEmpty() && onSelectCategory != null) {
            Spacer(Modifier.height(10.dp))
            Row(
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                categories.forEach { chip ->
                    val on = chip.id == selectedCategoryId
                    Text(
                        chip.label,
                        color = if (on) MomentraTokens.InkOnAccent else UnifiedObsidian.TextPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        modifier = Modifier
                            .clip(RoundedCornerShape(99.dp))
                            .background(if (on) MomentraTokens.Business else UnifiedObsidian.Control)
                            .border(
                                1.dp,
                                if (on) MomentraTokens.Business else UnifiedObsidian.Border,
                                RoundedCornerShape(99.dp),
                            )
                            .clickable { onSelectCategory(chip.id) }
                            .padding(horizontal = 12.dp, vertical = 7.dp),
                    )
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        when {
            loading -> {
                Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    CircularProgressIndicator(color = MomentraTokens.Business)
                }
            }
            error != null -> Text(error!!, color = MomentraTokens.Signal.Error)
            items.isEmpty() -> Text("No matching records", color = UnifiedObsidian.TextSecondary)
            else -> LazyColumn(
                Modifier.weight(1f, fill = false).heightIn(max = 320.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(items, key = { it.id }) { item ->
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(UnifiedObsidian.Control)
                            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                            .clickable { onSelect(item) }
                            .padding(14.dp),
                    ) {
                        Column {
                            Text(item.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Medium)
                            if (item.subtitle.isNotBlank()) {
                                Text(item.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        if (onInlineAdd != null) {
            MomentraPrimaryButton(label = "+ Add new", onClick = onInlineAdd)
        }
        MomentraSecondaryButton(label = "Cancel", onClick = onClose)
    }
}
