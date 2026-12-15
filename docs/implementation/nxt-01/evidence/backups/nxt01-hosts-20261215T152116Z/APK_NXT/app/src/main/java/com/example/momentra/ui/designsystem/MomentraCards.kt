package com.example.momentra.ui.designsystem

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.momentra.ui.theme.MasterTokens
import com.example.momentra.ui.theme.PlusJakartaSans

@Composable
fun MomentraIllustratedHeroCard(
    title: String,
    subtitle: String,
    illustrationId: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Panel)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .shadow(MasterTokens.ElevationCard, shape, clip = false)
            .clip(shape)
            .background(colors.surface)
            .border(BorderStroke(1.dp, colors.border), shape)
            .padding(MasterTokens.Space.S4)
            .semantics { contentDescription = title },
    ) {
        MomentraIllustration(id = illustrationId, contentDescription = null, modifier = Modifier.fillMaxWidth().height(120.dp))
        Spacer(Modifier.height(12.dp))
        Text(title, color = colors.textPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = MasterTokens.Type.Title)
        Text(subtitle, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)
    }
}

@Composable
fun MomentraTwoColumnWidgets(
    left: @Composable () -> Unit,
    right: @Composable () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(modifier = modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.weight(1f)) { left() }
        Box(Modifier.weight(1f)) { right() }
    }
}

@Composable
fun MomentraJourneyCard(
    title: String,
    progressLabel: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    val shape = RoundedCornerShape(MasterTokens.Radius.Card)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.panel)
            .border(BorderStroke(1.dp, colors.border), shape)
            .padding(MasterTokens.Space.S4),
    ) {
        Text(title, color = colors.textPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = MasterTokens.Type.BodyLarge)
        Spacer(Modifier.height(6.dp))
        Text(progressLabel, color = colors.accent, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
    }
}

@Composable
fun MomentraManagementRow(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(MasterTokens.Radius.Control))
            .background(colors.panel)
            .border(BorderStroke(1.dp, colors.border), RoundedCornerShape(MasterTokens.Radius.Control))
            .padding(MasterTokens.Space.S3),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, color = colors.textPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = MasterTokens.Type.Body, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(subtitle, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        Text("›", color = colors.textSecondary, fontSize = MasterTokens.Type.Title)
    }
}

@Composable
fun MomentraAttentionBanner(
    message: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(MasterTokens.Radius.Control))
            .background(colors.warning.copy(alpha = 0.16f))
            .border(BorderStroke(1.dp, colors.warning), RoundedCornerShape(MasterTokens.Radius.Control))
            .padding(MasterTokens.Space.S3)
            .semantics { contentDescription = "Attention: $message" },
    ) {
        Text(message, color = colors.warning, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)
    }
}

@Composable
fun MomentraAnnouncementBanner(
    message: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(MasterTokens.Radius.Control))
            .background(colors.info.copy(alpha = 0.14f))
            .border(BorderStroke(1.dp, colors.info), RoundedCornerShape(MasterTokens.Radius.Control))
            .padding(MasterTokens.Space.S3)
            .semantics { contentDescription = "Announcement: $message" },
    ) {
        Text(message, color = colors.textPrimary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)
    }
}

@Composable
fun MomentraMemoryTile(
    title: String,
    caption: String,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(MasterTokens.Radius.Card))
            .background(colors.surface)
            .border(BorderStroke(1.dp, colors.border), RoundedCornerShape(MasterTokens.Radius.Card))
            .padding(MasterTokens.Space.S3),
    ) {
        MomentraIllustration(id = "heart", contentDescription = null, modifier = Modifier.fillMaxWidth().height(72.dp))
        Spacer(Modifier.height(8.dp))
        Text(title, color = colors.textPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = MasterTokens.Type.Body, maxLines = 2, overflow = TextOverflow.Ellipsis)
        Text(caption, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
    }
}

@Composable
fun MomentraFinancialSummary(
    label: String,
    amount: String?,
    state: ChartDataState,
    modifier: Modifier = Modifier,
) {
    val colors = LocalDesignSystemColors.current
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(MasterTokens.Radius.Card))
            .background(colors.surface)
            .border(BorderStroke(1.dp, colors.border), RoundedCornerShape(MasterTokens.Radius.Card))
            .padding(MasterTokens.Space.S4),
    ) {
        Text(label, color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Label)
        Spacer(Modifier.height(6.dp))
        when (state) {
            ChartDataState.Populated -> Text(amount.orEmpty(), color = colors.textPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = MasterTokens.Type.Display)
            ChartDataState.Empty -> Text("No amounts yet", color = colors.textSecondary, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)
            ChartDataState.Unavailable -> Text("Unavailable", color = colors.warning, fontFamily = PlusJakartaSans, fontSize = MasterTokens.Type.Body)
            ChartDataState.Partial -> Text(amount ?: "Partial data", color = colors.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = MasterTokens.Type.Title)
        }
    }
}
