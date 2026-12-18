package com.example.momentra.ui.designsystem

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDefaults
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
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
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.max
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.momentra.ui.personal.rememberReduceMotion
import com.example.momentra.ui.shell.AppContext
import com.example.momentra.ui.theme.AmbientDarkC
import com.example.momentra.ui.theme.MomentraNextTheme
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import com.example.momentra.ui.theme.ambientCard
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset

internal val MomentraContextSheetFill = UnifiedObsidian.Raised
internal val MomentraContextSheetScrim = Color(0x99000000)

data class MomentraContextChrome(
    val themeId: DesignSystemThemeId,
    val appContext: AppContext,
    val eyebrow: String,
    val accent: Color,
    val chipOnAccent: Color,
    val selectedOnAccent: Color,
) {
    companion object {
        val Personal = MomentraContextChrome(
            themeId = DesignSystemThemeId.PERSONAL,
            appContext = AppContext.Personal,
            eyebrow = "PERSONAL / MOMENTRA",
            accent = MomentraTokens.Personal,
            chipOnAccent = MomentraTokens.InkOnAccent,
            selectedOnAccent = MomentraTokens.Ink.OnAccent,
        )
        val Group = MomentraContextChrome(
            themeId = DesignSystemThemeId.GROUP,
            appContext = AppContext.Group,
            eyebrow = "GROUP / MOMENTRA",
            accent = MomentraTokens.Group,
            chipOnAccent = MomentraTokens.InkOnAccent,
            selectedOnAccent = MomentraTokens.Ink.OnLavenderSelected,
        )
        val Business = MomentraContextChrome(
            themeId = DesignSystemThemeId.BUSINESS,
            appContext = AppContext.Business,
            eyebrow = "BUSINESS / MOMENTRA",
            accent = MomentraTokens.Business,
            chipOnAccent = MomentraTokens.InkOnAccent,
            selectedOnAccent = MomentraTokens.Ink.OnMintSelected,
        )
    }
}

fun momentraContextChrome(themeId: DesignSystemThemeId): MomentraContextChrome = when (themeId) {
    DesignSystemThemeId.GROUP -> MomentraContextChrome.Group
    DesignSystemThemeId.BUSINESS -> MomentraContextChrome.Business
    else -> MomentraContextChrome.Personal
}

@Composable
fun MomentraContextCard(
    chrome: MomentraContextChrome,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .ambientCard(AmbientDarkC.of(chrome.appContext))
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        content = content,
    )
}

@Composable
fun MomentraContextChipRow(
    chrome: MomentraContextChrome,
    labels: List<String>,
    selected: String,
    onSelect: (String) -> Unit,
    verticalPadding: Dp = 8.dp,
    labelFontFamily: FontFamily? = PlusJakartaSans,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState())
            .padding(vertical = verticalPadding),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        labels.forEach { label ->
            val on = label == selected
            Box(
                Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (on) chrome.accent else UnifiedObsidian.Control)
                    .clickable { onSelect(label) }
                    .padding(horizontal = 12.dp, vertical = 8.dp)
                    .semantics { contentDescription = label },
            ) {
                Text(
                    label,
                    color = if (on) chrome.chipOnAccent else MomentraTokens.Text,
                    fontFamily = labelFontFamily,
                    fontSize = 12.sp,
                )
            }
        }
    }
}

@Composable
fun MomentraContextEmptyState(
    chrome: MomentraContextChrome,
    title: String,
    body: String,
    action: String,
    onAction: () -> Unit,
    bodyContent: @Composable () -> Unit,
) {
    MomentraContextCard(chrome) {
        Text(
            title,
            color = MomentraTokens.Text,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 18.sp,
        )
        bodyContent()
        Spacer(Modifier.height(12.dp))
        MomentraPrimaryButton(label = action, onClick = onAction)
    }
}

@Composable
fun MomentraContextProgressBar(
    progress: Float,
    fill: Color,
    modifier: Modifier = Modifier,
    label: String = "contextProgress",
) {
    val reduce = rememberReduceMotion()
    val shown by animateFloatAsState(
        targetValue = progress.coerceIn(0f, 1f),
        animationSpec = if (reduce) snap() else tween(400),
        label = label,
    )
    Box(
        modifier
            .fillMaxWidth()
            .height(6.dp)
            .clip(RoundedCornerShape(99.dp))
            .background(Color(0xFF285853)),
    ) {
        Box(
            Modifier
                .fillMaxWidth(shown)
                .height(6.dp)
                .clip(RoundedCornerShape(99.dp))
                .background(fill),
        )
    }
}

@Composable
fun MomentraContextSheet(
    chrome: MomentraContextChrome,
    title: String,
    onClose: () -> Unit,
    scene: String? = null,
    footer: (@Composable () -> Unit)? = null,
    rise: Boolean = false,
    imePad: Boolean = false,
    illustration: (@Composable () -> Unit)? = null,
    headerExtra: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    Dialog(
        onDismissRequest = onClose,
        properties = DialogProperties(
            usePlatformDefaultWidth = false,
            decorFitsSystemWindows = false,
        ),
    ) {
        MomentraNextTheme(chrome.themeId) {
            val reduce = rememberReduceMotion()
            var risen by remember { mutableStateOf(!rise) }
            LaunchedEffect(rise) { if (rise) risen = true }
            val riseOffset by animateFloatAsState(
                targetValue = if (!rise || risen) 0f else 48f,
                animationSpec = if (!rise || reduce) snap() else tween(200),
                label = "contextSheetRise",
            )
            Box(
                Modifier
                    .fillMaxSize()
                    .background(MomentraContextSheetScrim)
                    .clickable(onClick = onClose),
            ) {
                val reportedNav = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
                val navBottom = max(reportedNav, 48.dp)
                Column(
                    Modifier
                        .align(Alignment.BottomCenter)
                        .fillMaxWidth()
                        .fillMaxHeight(0.88f)
                        .offset(y = riseOffset.dp)
                        .clip(RoundedCornerShape(topStart = 26.dp, topEnd = 26.dp))
                        .background(MomentraContextSheetFill)
                        .clickable(enabled = false, onClick = {})
                        .padding(bottom = navBottom)
                        // Keep Save/footer above the IME — do not pad only the scroll body
                        // (that left the primary action under the keyboard on New goal / amounts).
                        .then(if (imePad) Modifier.imePadding() else Modifier),
                ) {
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .background(MomentraContextSheetFill)
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                    ) {
                        Box(
                            Modifier
                                .align(Alignment.CenterHorizontally)
                                .width(38.dp)
                                .height(4.dp)
                                .clip(RoundedCornerShape(9.dp))
                                .background(UnifiedObsidian.TextSecondary.copy(alpha = 0.45f)),
                        )
                        Spacer(Modifier.height(8.dp))
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(Modifier.weight(1f)) {
                                Text(
                                    chrome.eyebrow,
                                    color = MomentraTokens.Muted,
                                    fontFamily = PlusJakartaSans,
                                    fontSize = 11.sp,
                                )
                                Text(
                                    title,
                                    color = MomentraTokens.Text,
                                    fontFamily = PlusJakartaSans,
                                    fontWeight = FontWeight.SemiBold,
                                    fontSize = 20.sp,
                                )
                            }
                            if (illustration != null) {
                                illustration()
                            } else if (scene != null) {
                                MomentraIllustration(
                                    scene,
                                    title,
                                    Modifier
                                        .width(105.dp)
                                        .height(65.dp),
                                )
                            }
                            Box(
                                Modifier
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .border(1.dp, UnifiedObsidian.Border, CircleShape)
                                    .background(UnifiedObsidian.Control)
                                    .clickable(onClick = onClose)
                                    .semantics { contentDescription = "Close" },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text("✕", color = MomentraTokens.Text, fontSize = 16.sp, fontFamily = PlusJakartaSans)
                            }
                        }
                        if (headerExtra != null) {
                            Spacer(Modifier.height(8.dp))
                            headerExtra()
                        }
                    }
                    Column(
                        Modifier
                            .weight(1f)
                            .fillMaxWidth()
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 18.dp, vertical = 8.dp),
                        content = content,
                    )
                    if (footer != null) {
                        Box(
                            Modifier
                                .fillMaxWidth()
                                .background(MomentraContextSheetFill)
                                .padding(horizontal = 18.dp, vertical = 12.dp),
                        ) {
                            footer()
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun MomentraContextField(
    label: String,
    value: String,
    onChange: (String) -> Unit,
    placeholder: String = "",
    labelColor: Color = MomentraTokens.Muted,
    useMomentraFieldLabel: Boolean = true,
) {
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        if (useMomentraFieldLabel) {
            MomentraFieldLabel(label)
        } else {
            Text(
                label,
                color = labelColor,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = 12.sp,
            )
        }
        MomentraTextInput(value = value, onValueChange = onChange, placeholder = placeholder)
    }
}

@Composable
fun MomentraContextSelector(
    chrome: MomentraContextChrome,
    label: String,
    value: String,
    iconId: String,
    onClick: () -> Unit,
    labelColor: Color = MomentraTokens.Muted,
    valueColor: Color = MomentraTokens.Text,
    chevronColor: Color = MomentraTokens.Muted,
    useMomentraFieldLabel: Boolean = true,
) {
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        if (useMomentraFieldLabel) {
            MomentraFieldLabel(label)
        } else {
            Text(
                label,
                color = labelColor,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = 12.sp,
            )
        }
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                .background(UnifiedObsidian.Control)
                .clickable(onClick = onClick)
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            MomentraCatalogueIcon(iconId, label, chrome.accent, size = 22.dp)
            Text(
                value.ifBlank { "Choose" },
                color = valueColor,
                fontFamily = PlusJakartaSans,
                modifier = Modifier.weight(1f),
            )
            Text("›", color = chevronColor, fontSize = 18.sp)
        }
    }
}

@Composable
fun MomentraContextStatusBanner(
    text: String,
    tone: Color,
    fontSize: TextUnit = 12.sp,
) {
    Text(
        text,
        color = tone,
        fontFamily = PlusJakartaSans,
        fontSize = fontSize,
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp),
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MomentraContextDateRow(
    chrome: MomentraContextChrome,
    label: String,
    value: String,
    onChange: (String) -> Unit,
    display: String,
) {
    val selected = runCatching { LocalDate.parse(value.trim().take(10)) }.getOrNull() ?: LocalDate.now()
    var open by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
        MomentraFieldLabel(label)
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
                .background(UnifiedObsidian.Control)
                .clickable(onClick = { open = true })
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            MomentraCatalogueIcon("semantic-calendar", label, chrome.accent, size = 22.dp)
            Text(
                display,
                color = MomentraTokens.Text,
                fontFamily = PlusJakartaSans,
                modifier = Modifier.weight(1f),
            )
            Text("›", color = MomentraTokens.Muted, fontSize = 18.sp)
        }
    }
    if (open) {
        MomentraContextThemedDatePicker(
            chrome = chrome,
            selected = selected,
            confirmLabel = "OK",
            onSelect = { onChange(it.toString()); open = false },
            onDismiss = { open = false },
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MomentraContextThemedDatePicker(
    chrome: MomentraContextChrome,
    selected: LocalDate,
    onSelect: (LocalDate) -> Unit,
    onDismiss: () -> Unit,
    confirmLabel: String = "OK",
    dismissOnConfirm: Boolean = false,
) {
    val accent = chrome.accent
    val pickerColors = DatePickerDefaults.colors(
        containerColor = UnifiedObsidian.Raised,
        titleContentColor = UnifiedObsidian.TextPrimary,
        headlineContentColor = UnifiedObsidian.TextPrimary,
        weekdayContentColor = UnifiedObsidian.TextSecondary,
        subheadContentColor = UnifiedObsidian.TextSecondary,
        navigationContentColor = UnifiedObsidian.TextPrimary,
        yearContentColor = UnifiedObsidian.TextPrimary,
        currentYearContentColor = accent,
        selectedYearContainerColor = accent,
        selectedYearContentColor = chrome.selectedOnAccent,
        dayContentColor = UnifiedObsidian.TextPrimary,
        selectedDayContainerColor = accent,
        selectedDayContentColor = chrome.selectedOnAccent,
        todayContentColor = accent,
        todayDateBorderColor = accent,
        dividerColor = UnifiedObsidian.Border,
    )
    MomentraNextTheme(chrome.themeId) {
        val state = rememberDatePickerState(
            initialSelectedDateMillis = selected.atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli(),
        )
        DatePickerDialog(
            onDismissRequest = onDismiss,
            confirmButton = {
                TextButton(onClick = {
                    state.selectedDateMillis?.let { millis ->
                        onSelect(Instant.ofEpochMilli(millis).atZone(ZoneOffset.UTC).toLocalDate())
                    } ?: if (!dismissOnConfirm) onDismiss() else Unit
                    if (dismissOnConfirm) onDismiss()
                }) {
                    Text(
                        confirmLabel,
                        color = accent,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.SemiBold,
                    )
                }
            },
            dismissButton = {
                TextButton(onClick = onDismiss) {
                    Text("Cancel", color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans)
                }
            },
            colors = pickerColors,
        ) {
            DatePicker(state = state, colors = pickerColors, showModeToggle = false)
        }
    }
}

@Composable
fun MomentraContextModeTile(
    chrome: MomentraContextChrome,
    label: String,
    selected: Boolean,
    iconId: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    bordered: Boolean = true,
    minHeight: Dp = 58.dp,
) {
    Column(
        modifier
            .heightIn(min = minHeight)
            .clip(RoundedCornerShape(14.dp))
            .then(
                if (bordered) {
                    Modifier.border(
                        if (selected) 2.dp else 1.dp,
                        if (selected) chrome.accent else UnifiedObsidian.Border,
                        RoundedCornerShape(14.dp),
                    )
                } else {
                    Modifier
                },
            )
            .background(if (selected) chrome.accent.copy(alpha = 0.18f) else UnifiedObsidian.Control)
            .clickable(onClick = onClick)
            .padding(vertical = if (bordered) 8.dp else 10.dp, horizontal = if (bordered) 4.dp else 10.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        MomentraCatalogueIcon(
            iconId,
            label,
            if (selected) chrome.accent else MomentraTokens.Text,
            size = 22.dp,
        )
        if (!bordered) Spacer(Modifier.height(6.dp))
        Text(
            label,
            color = if (selected) chrome.accent else MomentraTokens.Text,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
        )
    }
}
