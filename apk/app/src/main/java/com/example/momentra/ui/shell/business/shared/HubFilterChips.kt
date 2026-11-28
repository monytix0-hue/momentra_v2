package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.PlusJakartaSans

/**
 * Pill-shaped filter chips for hub surfaces that use [HubPalette] (not [OperatingSheetTheme]).
 * Mirrors the [MkChips] styling from `MarketingClientUi.kt` so hubs and sheets share the same
 * chip language. The "All" option calls [onSelect] with `null` to clear the filter.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun HubFilterChips(
    options: List<String>,
    selected: String?,
    palette: HubPalette,
    onSelect: (String?) -> Unit,
) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        options.forEach { opt ->
            val isAll = opt.equals("All", ignoreCase = true)
            val on = if (isAll) selected == null else opt.equals(selected, ignoreCase = true)
            Text(
                opt,
                color = if (on) Color.White else palette.muted,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                fontWeight = if (on) FontWeight.SemiBold else FontWeight.Normal,
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(if (on) palette.accent else palette.card)
                    .border(1.dp, if (on) palette.accent else palette.border, RoundedCornerShape(999.dp))
                    .clickable { onSelect(if (isAll) null else opt) }
                    .padding(horizontal = 14.dp, vertical = 8.dp),
            )
        }
    }
}
