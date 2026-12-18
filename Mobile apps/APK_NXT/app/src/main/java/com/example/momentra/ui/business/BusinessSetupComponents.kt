package com.example.momentra.ui.business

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
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

@Composable
fun BizSetupProgress(
    current: Int,
    total: Int,
    accent: Color = MomentraTokens.Business,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        repeat(total.coerceAtLeast(1)) { i ->
            Box(
                Modifier
                    .weight(1f)
                    .height(4.dp)
                    .clip(RoundedCornerShape(99.dp))
                    .background(if (i <= current) accent else UnifiedObsidian.Control),
            )
        }
    }
}

@Composable
fun BizSelectionCard(
    title: String,
    body: String,
    tags: String,
    accent: Color,
    tint: Color,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    leading: (@Composable () -> Unit)? = null,
) {
    Row(
        modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(if (selected) accent.copy(alpha = 0.14f) else UnifiedObsidian.Raised)
            .border(
                width = 1.dp,
                color = if (selected) accent else UnifiedObsidian.Border,
                shape = RoundedCornerShape(18.dp),
            )
            .clickable(onClick = onClick)
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier
                .size(52.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(tint),
            contentAlignment = Alignment.Center,
        ) {
            if (leading != null) leading()
            else Text("◆", color = accent, fontSize = 20.sp)
        }
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
            Spacer(Modifier.height(2.dp))
            Text(body, color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
            Spacer(Modifier.height(6.dp))
            Text(tags, color = accent, fontSize = 11.sp, fontWeight = FontWeight.Medium)
        }
        Box(
            Modifier
                .size(20.dp)
                .clip(CircleShape)
                .border(2.dp, if (selected) accent else UnifiedObsidian.Border, CircleShape)
                .background(if (selected) accent else Color.Transparent),
        )
    }
}

@Composable
fun BizSetupField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
    singleLine: Boolean = true,
) {
    Column(modifier.fillMaxWidth()) {
        Text(label, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontWeight = FontWeight.Medium)
        Spacer(Modifier.height(6.dp))
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            singleLine = singleLine,
            textStyle = TextStyle(
                color = UnifiedObsidian.TextPrimary,
                fontSize = 15.sp,
                fontFamily = PlusJakartaSans,
            ),
            cursorBrush = SolidColor(MomentraTokens.Business),
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(UnifiedObsidian.Control)
                .padding(horizontal = 14.dp, vertical = 14.dp),
            decorationBox = { inner ->
                if (value.isEmpty()) {
                    Text(placeholder, color = UnifiedObsidian.TextSecondary.copy(alpha = 0.7f), fontSize = 15.sp)
                }
                inner()
            },
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun BizChipRow(
    options: List<Pair<String, String>>,
    selected: Set<String>,
    onToggle: (String) -> Unit,
    multi: Boolean = true,
    accent: Color = MomentraTokens.Business,
    modifier: Modifier = Modifier,
) {
    FlowRow(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        options.forEach { (code, label) ->
            val on = selected.contains(code)
            Text(
                text = label,
                color = if (on) Color(0xFF081426) else UnifiedObsidian.TextPrimary,
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier
                    .clip(RoundedCornerShape(99.dp))
                    .background(if (on) accent else UnifiedObsidian.Control)
                    .clickable { onToggle(code) }
                    .padding(horizontal = 14.dp, vertical = 10.dp),
            )
        }
    }
}

@Composable
fun BizReviewSummary(
    rows: List<Pair<String, String>>,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Raised)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        rows.forEach { (k, v) ->
            Column {
                Text(k, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                Text(v.ifBlank { "—" }, color = UnifiedObsidian.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.Medium)
            }
        }
    }
}

@Composable
fun BizSetupTopBar(
    title: String,
    onBack: () -> Unit,
    onClose: () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .background(UnifiedObsidian.TopBar)
            .padding(horizontal = 8.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            "←",
            color = UnifiedObsidian.TextPrimary,
            fontSize = 20.sp,
            modifier = Modifier
                .clip(RoundedCornerShape(10.dp))
                .clickable(onClick = onBack)
                .padding(horizontal = 10.dp, vertical = 6.dp),
        )
        Text(
            title,
            color = UnifiedObsidian.TextPrimary,
            fontWeight = FontWeight.SemiBold,
            fontSize = 16.sp,
            modifier = Modifier.weight(1f),
        )
        Text(
            "×",
            color = UnifiedObsidian.TextSecondary,
            fontSize = 22.sp,
            modifier = Modifier
                .clip(RoundedCornerShape(10.dp))
                .clickable(onClick = onClose)
                .padding(horizontal = 10.dp, vertical = 4.dp),
        )
    }
}
