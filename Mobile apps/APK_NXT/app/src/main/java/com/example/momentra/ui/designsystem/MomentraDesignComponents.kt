package com.example.momentra.ui.designsystem

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.theme.MasterTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import java.text.NumberFormat
import java.util.Currency
import java.util.Locale

@Composable
fun MomentraPrimaryButton(
    label: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    loading: Boolean = false,
    onClick: () -> Unit,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Control)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(48.dp)
            .clip(shape)
            .background(if (enabled && !loading) colors.accent else colors.accent.copy(alpha = 0.35f))
            .clickable(enabled = enabled && !loading, onClick = onClick)
            .semantics {
                contentDescription = label
                if (!enabled || loading) disabled()
            }
            .padding(horizontal = MasterTokens.Space.S4),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        if (loading) {
            CircularProgressIndicator(
                modifier = Modifier.size(18.dp),
                color = colors.onAccent,
                strokeWidth = 2.dp,
            )
            Spacer(Modifier.width(8.dp))
        }
        Text(
            text = label,
            color = colors.onAccent,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = MasterTokens.Type.BodyLarge,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun MomentraSecondaryButton(
    label: String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    onClick: () -> Unit,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Control)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(48.dp)
            .clip(shape)
            .border(BorderStroke(1.dp, colors.accent), shape)
            .background(UnifiedObsidian.Control)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = MasterTokens.Space.S4),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        Text(
            text = label,
            color = if (enabled) colors.accent else colors.textSecondary.copy(alpha = 0.5f),
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Medium,
            fontSize = MasterTokens.Type.BodyLarge,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun MomentraFieldLabel(
    text: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Text(
        text = text,
        modifier = modifier,
        color = colors.textSecondary,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Medium,
        fontSize = MasterTokens.Type.Label,
    )
}

@Composable
fun MomentraValidationMessage(
    text: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Text(
        text = text,
        modifier = modifier.semantics { contentDescription = "Validation: $text" },
        color = colors.error,
        fontFamily = PlusJakartaSans,
        fontSize = MasterTokens.Type.Label,
        maxLines = 3,
        overflow = TextOverflow.Ellipsis,
    )
}

@Composable
fun MomentraTextInput(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    placeholder: String = "",
    enabled: Boolean = true,
    isError: Boolean = false,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Control)
    BasicTextField(
        value = value,
        onValueChange = onValueChange,
        enabled = enabled,
        textStyle = TextStyle(
            color = colors.textPrimary,
            fontFamily = PlusJakartaSans,
            fontSize = MasterTokens.Type.BodyLarge,
        ),
        cursorBrush = SolidColor(colors.accent),
        decorationBox = { inner ->
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(shape)
                    .background(UnifiedObsidian.Control)
                    .border(
                        BorderStroke(1.dp, if (isError) colors.error else UnifiedObsidian.Border),
                        shape,
                    )
                    .padding(horizontal = MasterTokens.Space.S3, vertical = MasterTokens.Space.S3),
            ) {
                if (value.isEmpty()) {
                    Text(
                        text = placeholder,
                        color = colors.textSecondary.copy(alpha = 0.7f),
                        fontFamily = PlusJakartaSans,
                        fontSize = MasterTokens.Type.BodyLarge,
                    )
                }
                inner()
            }
        },
        modifier = modifier.fillMaxWidth(),
    )
}

@Composable
fun MomentraAmountInput(
    value: String,
    onValueChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    currencyCode: String = "INR",
    enabled: Boolean = true,
    isError: Boolean = false,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Control)
    val symbol = runCatching { Currency.getInstance(currencyCode).getSymbol(Locale("en", "IN")) }.getOrDefault("₹")
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(UnifiedObsidian.Control)
            .border(BorderStroke(1.dp, if (isError) colors.error else UnifiedObsidian.Border), shape)
            .padding(horizontal = MasterTokens.Space.S3, vertical = MasterTokens.Space.S3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = symbol,
            color = colors.accent,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = MasterTokens.Type.Title,
        )
        Spacer(Modifier.width(8.dp))
        BasicTextField(
            value = value,
            onValueChange = { raw ->
                if (raw.isEmpty() || raw.matches(Regex("^\\d{0,12}(\\.\\d{0,2})?$"))) onValueChange(raw)
            },
            enabled = enabled,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            textStyle = TextStyle(
                color = colors.textPrimary,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = MasterTokens.Type.Title,
            ),
            cursorBrush = SolidColor(colors.accent),
            modifier = Modifier.weight(1f),
            decorationBox = { inner ->
                if (value.isEmpty()) {
                    Text(
                        text = "0.00",
                        color = colors.textSecondary.copy(alpha = 0.5f),
                        fontFamily = PlusJakartaSans,
                        fontSize = MasterTokens.Type.Title,
                    )
                }
                inner()
            },
        )
    }
}

@Composable
fun MomentraCategoryChip(
    label: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Chip)
    Text(
        text = label,
        color = if (selected) colors.onAccent else colors.textSecondary,
        fontFamily = PlusJakartaSans,
        fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
        fontSize = MasterTokens.Type.Label,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        modifier = modifier
            .clip(shape)
            .background(if (selected) colors.accent else UnifiedObsidian.Control)
            .border(BorderStroke(1.dp, if (selected) colors.accent else UnifiedObsidian.Border), shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp),
    )
}

@Composable
fun MomentraSelectionRow(
    label: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Control)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(if (selected) colors.accent.copy(alpha = 0.18f) else UnifiedObsidian.Control)
            .border(BorderStroke(1.5.dp, if (selected) colors.accent else UnifiedObsidian.Border), shape)
            .clickable(onClick = onClick)
            .padding(MasterTokens.Space.S3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .size(18.dp)
                .clip(RoundedCornerShape(999.dp))
                .border(BorderStroke(2.dp, colors.accent), RoundedCornerShape(999.dp))
                .background(if (selected) colors.accent else ColorTransparent),
        )
        Spacer(Modifier.width(10.dp))
        Text(
            text = label,
            color = colors.textPrimary,
            fontFamily = PlusJakartaSans,
            fontSize = MasterTokens.Type.Body,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
fun MomentraMetricCard(
    title: String,
    value: String,
    modifier: Modifier = Modifier,
    caption: String? = null,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Card)
    Column(
        modifier = modifier
            .shadow(MasterTokens.ElevationCard, shape, clip = false)
            .clip(shape)
            .background(colors.surface)
            .border(BorderStroke(1.dp, colors.border), shape)
            .padding(MasterTokens.Space.S4),
    ) {
        Text(title, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
        Spacer(Modifier.height(6.dp))
        Text(
            value,
            color = colors.textPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = MasterTokens.Type.Display,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (caption != null) {
            Spacer(Modifier.height(4.dp))
            Text(caption, color = colors.accent, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
        }
    }
}

@Composable
fun MomentraRecordRow(
    title: String,
    subtitle: String,
    amount: String,
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Control)
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.panel)
            .border(BorderStroke(1.dp, colors.border), shape)
            .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier)
            .padding(MasterTokens.Space.S3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(
                title,
                color = colors.textPrimary,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                fontSize = MasterTokens.Type.Body,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                subtitle,
                color = colors.textSecondary,
                fontFamily = PlusJakartaSans,
                fontSize = MasterTokens.Type.Label,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Text(
            amount,
            color = colors.accent,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = MasterTokens.Type.BodyLarge,
        )
    }
}

fun formatCurrencyPreview(amount: Double, currencyCode: String = "INR"): String {
    val fmt = NumberFormat.getCurrencyInstance(Locale("en", "IN"))
    runCatching { fmt.currency = Currency.getInstance(currencyCode) }
    return fmt.format(amount)
}

private val ColorTransparent = androidx.compose.ui.graphics.Color.Transparent
