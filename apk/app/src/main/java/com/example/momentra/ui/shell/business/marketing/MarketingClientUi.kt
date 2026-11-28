package com.example.momentra.ui.shell.business.marketing

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.shell.business.shared.OperatingLovOption
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.theme.PlusJakartaSans

/** Small MKT Client sheet kit (indigo chrome) shared by QA, utilities and masters. */
internal object MkUi {
    val Danger = Color(0xFFF87171)
    val Rose = Color(0xFFF43F5E)
}

@Composable
internal fun MkSheetHeader(title: String, context: String, theme: OperatingSheetTheme, onClose: () -> Unit, chip: String? = null) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text("Plan. Launch. Measure.", color = theme.accentSoft, fontFamily = PlusJakartaSans, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            Text(title, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            Text(context, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp)
            if (chip != null) {
                Text(
                    chip,
                    color = MkUi.Rose,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .border(1.dp, MkUi.Rose.copy(alpha = 0.6f), RoundedCornerShape(999.dp))
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                )
            }
        }
        Text(
            "✕",
            color = theme.body,
            fontSize = 18.sp,
            modifier = Modifier.clip(RoundedCornerShape(999.dp)).clickable(onClick = onClose).padding(8.dp),
        )
    }
}

@Composable
internal fun MkSection(title: String, theme: OperatingSheetTheme) {
    Text(title, color = theme.accentSoft, fontFamily = PlusJakartaSans, fontSize = 12.sp, fontWeight = FontWeight.Bold)
}

@Composable
internal fun MkLabel(label: String, theme: OperatingSheetTheme, error: Boolean = false) {
    Text(label, color = if (error) MkUi.Danger else theme.body, fontFamily = PlusJakartaSans, fontSize = 12.sp, fontWeight = FontWeight.Medium)
}

@Composable
internal fun MkError(message: String?) {
    val m = message?.takeIf { it.isNotBlank() } ?: return
    Text(m, color = MkUi.Danger, fontFamily = PlusJakartaSans, fontSize = 12.sp)
}

@Composable
internal fun MkField(
    label: String,
    value: String,
    placeholder: String,
    theme: OperatingSheetTheme,
    error: String? = null,
    modifier: Modifier = Modifier.fillMaxWidth(),
    numeric: Boolean = false,
    prefix: String? = null,
    helper: String? = null,
    onValue: (String) -> Unit,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
        MkLabel(label, theme, error != null)
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(theme.inset)
                .border(1.dp, if (error != null) MkUi.Danger else theme.border, RoundedCornerShape(14.dp))
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (prefix != null) {
                Text("$prefix ", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            BasicTextField(
                value = value,
                onValueChange = onValue,
                singleLine = true,
                keyboardOptions = if (numeric) KeyboardOptions(keyboardType = KeyboardType.Decimal) else KeyboardOptions.Default,
                textStyle = TextStyle(color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 15.sp),
                cursorBrush = SolidColor(theme.accent),
                decorationBox = { inner ->
                    if (value.isEmpty()) Text(placeholder, color = theme.body.copy(alpha = 0.7f), fontFamily = PlusJakartaSans, fontSize = 15.sp)
                    inner()
                },
                modifier = Modifier.weight(1f),
            )
        }
        if (error != null) MkError(error) else if (helper != null) {
            Text(helper, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun MkChips(
    options: List<String>,
    selected: String?,
    theme: OperatingSheetTheme,
    onSelect: (String) -> Unit,
) {
    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        options.forEach { opt ->
            val on = opt.equals(selected, ignoreCase = true)
            Text(
                opt,
                color = if (on) Color.White else theme.ink,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                fontWeight = if (on) FontWeight.SemiBold else FontWeight.Normal,
                modifier = Modifier
                    .clip(RoundedCornerShape(999.dp))
                    .background(if (on) theme.accent else theme.inset)
                    .border(1.dp, if (on) theme.accent else theme.border, RoundedCornerShape(999.dp))
                    .clickable { onSelect(opt) }
                    .padding(horizontal = 14.dp, vertical = 8.dp),
            )
        }
    }
}

/** Inline searchable select — opens an option list under the field (draft is preserved). */
@Composable
internal fun MkSelect(
    label: String,
    value: String?,
    placeholder: String,
    options: List<OperatingLovOption>,
    theme: OperatingSheetTheme,
    error: String? = null,
    emptyText: String = "Nothing to pick yet.",
    helper: String? = null,
    footerAction: Pair<String, () -> Unit>? = null,
    onSelect: (OperatingLovOption) -> Unit,
) {
    var open by remember { mutableStateOf(false) }
    var query by remember { mutableStateOf("") }
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        MkLabel(label, theme, error != null)
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(theme.inset)
                .border(1.dp, if (error != null) MkUi.Danger else theme.border, RoundedCornerShape(14.dp))
                .clickable { open = !open }
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                value?.takeIf { it.isNotBlank() } ?: placeholder,
                color = if (value.isNullOrBlank()) theme.body.copy(alpha = 0.7f) else theme.ink,
                fontFamily = PlusJakartaSans,
                fontSize = 15.sp,
                modifier = Modifier.weight(1f),
            )
            Text(if (open) "⌃" else "›", color = theme.body, fontSize = 16.sp)
        }
        if (open) {
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(theme.surface)
                    .border(1.dp, theme.border, RoundedCornerShape(14.dp))
                    .padding(8.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                if (options.size > 6) {
                    BasicTextField(
                        value = query,
                        onValueChange = { query = it },
                        singleLine = true,
                        textStyle = TextStyle(color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 13.sp),
                        cursorBrush = SolidColor(theme.accent),
                        decorationBox = { inner ->
                            if (query.isEmpty()) Text("Search…", color = theme.body, fontFamily = PlusJakartaSans, fontSize = 13.sp)
                            inner()
                        },
                        modifier = Modifier.fillMaxWidth().padding(8.dp),
                    )
                }
                val shown = options.filter {
                    query.isBlank() || it.name.contains(query, true) || it.subtitle?.contains(query, true) == true
                }
                if (shown.isEmpty()) {
                    Text(emptyText, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 13.sp, modifier = Modifier.padding(8.dp))
                }
                shown.take(40).forEach { opt ->
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(10.dp))
                            .clickable {
                                onSelect(opt)
                                open = false
                                query = ""
                            }
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                    ) {
                        Text(opt.name, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 14.sp)
                        val sub = listOfNotNull(opt.subtitle, opt.detailAmount?.let { "₹$it" }).joinToString(" · ")
                        if (sub.isNotBlank()) Text(sub, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                    }
                }
                if (footerAction != null) {
                    Text(
                        footerAction.first,
                        color = theme.accentSoft,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                open = false
                                footerAction.second()
                            }
                            .padding(10.dp),
                    )
                }
            }
        }
        if (error != null) MkError(error) else if (helper != null) {
            Text(helper, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp)
        }
    }
}

@Composable
internal fun MkRow(content: @Composable RowScope.() -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp), content = content)
}

@Composable
internal fun MkInfoCard(title: String?, body: String, theme: OperatingSheetTheme, tone: Color = theme.accentSoft) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(tone.copy(alpha = 0.10f))
            .border(1.dp, tone.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        if (title != null) Text(title, color = tone, fontFamily = PlusJakartaSans, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Text(body, color = theme.ink.copy(alpha = 0.85f), fontFamily = PlusJakartaSans, fontSize = 12.sp)
    }
}

/** Date-conflict card with a confirm action (Figma `Review … date`). */
@Composable
internal fun MkConflictCard(conflict: MarketingClientValidation.DateConflict, theme: OperatingSheetTheme, onConfirm: () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(theme.warning.copy(alpha = 0.10f))
            .border(1.dp, theme.warning.copy(alpha = 0.5f), RoundedCornerShape(14.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(conflict.title, color = theme.warning, fontFamily = PlusJakartaSans, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Text(conflict.body, color = theme.ink, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        Text(
            "Confirm this date",
            color = theme.warning,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable(onClick = onConfirm).padding(vertical = 4.dp),
        )
    }
}

@Composable
internal fun MkWhy(body: String, theme: OperatingSheetTheme) {
    MkInfoCard("Details", body, theme, theme.accent)
}

@Composable
internal fun MkCta(label: String, theme: OperatingSheetTheme, enabled: Boolean = true, sticky: String? = null, onClick: () -> Unit) {
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
            label,
            color = Color.White,
            fontFamily = PlusJakartaSans,
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(if (enabled) theme.accent else theme.accent.copy(alpha = 0.35f))
                .then(if (enabled) Modifier.clickable(onClick = onClick) else Modifier)
                .padding(vertical = 14.dp),
        )
        if (sticky != null) {
            Text(sticky, color = theme.body, fontFamily = PlusJakartaSans, fontSize = 11.sp, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
        }
    }
}

@Composable
internal fun MkLink(label: String, theme: OperatingSheetTheme, onClick: () -> Unit) {
    Text(
        label,
        color = theme.accentSoft,
        fontFamily = PlusJakartaSans,
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable(onClick = onClick).padding(vertical = 4.dp),
    )
}
