package com.example.momentra.ui.business

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.launch

/**
 * Detail payload shown when the user taps a Trading widget card or Story entry.
 */
data class TradingWidgetDetail(
    val title: String,
    val badge: String,
    val summary: String,
    val lines: List<Pair<String, String>> = emptyList(),
    val primaryActionLabel: String? = null,
    val primaryQuickAdd: BizQuickAddAction? = null,
    val openMasterData: Boolean = false,
)

/**
 * Trading & Distribution V5 surface host for APK_NXT.
 * Renders Pulse, Moments, Life, or Memory based on [destination] on Unified Obsidian (#101012)
 * with Business accent (#00DCA0). Never invents financial or inventory numbers client-side.
 */
@Composable
fun TradingSurfaceHost(
    companyId: String,
    companyName: String?,
    currencyCode: String,
    moment: BizMomentDto,
    moments: List<BizMomentDto>,
    destination: ShellDestination,
    repo: BusinessRepository,
    onSwitchMoment: (String) -> Unit,
    onCreateAnother: () -> Unit,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
    onMasterData: () -> Unit,
    onBackToCompany: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    var snapshot by remember(moment.momentId) {
        mutableStateOf(
            TradingProjectionSnapshot(
                companyId = companyId,
                momentId = moment.momentId,
                momentName = moment.displayName?.ifBlank { "Trading & Distribution" } ?: "Trading & Distribution",
                lifecycleStatus = moment.lifecycleStatus ?: "ACTIVE",
                operatingModel = moment.operatingModel,
                currencyCode = currencyCode.ifBlank { "INR" },
                enabledCapabilities = TradingCapabilityResolver.collectCapabilities(emptyList(), moment.setupConfig),
                hasDistributionCapability = TradingCapabilityResolver.resolveDistributionCapability(
                    emptyList(),
                    moment.setupConfig,
                    moment.operatingModel,
                ),
                hasTaxCapability = TradingCapabilityResolver.resolveTaxCapability(emptyList(), moment.setupConfig),
                loading = true,
            ),
        )
    }
    var period by rememberSaveable(moment.momentId) { mutableStateOf(TradingReportingPeriod.THIS_MONTH) }
    var detail by remember { mutableStateOf<TradingWidgetDetail?>(null) }
    var showStory by remember(moment.momentId) { mutableStateOf(false) }
    var storyPreviews by remember(moment.momentId) { mutableStateOf<List<BusinessStoryDocument>>(emptyList()) }

    fun reload() {
        scope.launch {
            snapshot = snapshot.copy(loading = true, loadError = null)
            snapshot = TradingProjectionLoader.load(
                repo = repo,
                companyId = companyId,
                moment = moment,
                currencyCode = currencyCode,
            )
        }
    }

    LaunchedEffect(companyId, moment.momentId, moment.version) {
        reload()
    }

    if (showStory) {
        BackHandler { showStory = false }
        BusinessStoryHost(
            kind = BusinessStoryKind.TRADING,
            companyId = companyId,
            momentId = moment.momentId,
            momentName = snapshot.momentName,
            currencyCode = snapshot.currencyCode,
            livePreviews = storyPreviews,
            onLivePreviewsChange = { storyPreviews = it },
            operatingModel = snapshot.operatingModel,
            tradingSnapshot = snapshot,
            onClose = { showStory = false },
            onReturnToMemory = { showStory = false },
            modifier = modifier,
        )
        return
    }

    if (detail != null) {
        TradingWidgetDetailPanel(
            detail = detail!!,
            onDismiss = { detail = null },
            onQuickAdd = { action ->
                detail = null
                onQuickAdd(action)
            },
            onMasterData = {
                detail = null
                onMasterData()
            },
            modifier = modifier,
        )
        return
    }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        // Compact context bar: company + moment + refresh + Quick Add
        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    (companyName?.ifBlank { null } ?: "Company") + " · Trading & Distribution",
                    color = UnifiedObsidian.TextSecondary,
                    fontSize = 11.sp,
                    fontFamily = PlusJakartaSans,
                )
                Text(
                    snapshot.momentName,
                    color = UnifiedObsidian.TextPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                    fontFamily = PlusJakartaSans,
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                if (snapshot.loading) {
                    CircularProgressIndicator(
                        color = MomentraTokens.Business,
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(16.dp),
                    )
                }
                TradingPillAction(
                    label = "+ Quick Add",
                    accent = MomentraTokens.Business,
                    filled = true,
                    onClick = { onQuickAdd(null) },
                )
            }
        }

        when (destination) {
            ShellDestination.Pulse -> TradingPulseSurface(
                snapshot = snapshot,
                onOpenDetail = { detail = it },
                onQuickAdd = onQuickAdd,
                onMasterData = onMasterData,
            )
            ShellDestination.Moments -> TradingMomentsSurface(
                snapshot = snapshot,
                onOpenDetail = { detail = it },
                onQuickAdd = onQuickAdd,
                onMasterData = onMasterData,
            )
            ShellDestination.Life -> TradingLifeSurface(
                snapshot = snapshot,
                onOpenDetail = { detail = it },
                onQuickAdd = onQuickAdd,
                onMasterData = onMasterData,
            )
            ShellDestination.Memory -> TradingMemorySurface(
                snapshot = snapshot,
                period = period,
                onSelectPeriod = { period = it },
                onOpenDetail = { detail = it },
                onQuickAdd = onQuickAdd,
                onOpenStory = { showStory = true },
            )
            ShellDestination.Add -> TradingQuickAddLaunchCard(
                momentName = snapshot.momentName,
                onQuickAdd = onQuickAdd,
                onMasterData = onMasterData,
            )
        }

        // Moment switcher & workspace controls footer
        TradingWorkspaceFooter(
            moment = moment,
            moments = moments,
            onSwitchMoment = onSwitchMoment,
            onMasterData = onMasterData,
            onCreateAnother = onCreateAnother,
            onBackToCompany = onBackToCompany,
        )
    }
}

@Composable
private fun TradingQuickAddLaunchCard(
    momentName: String,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
    onMasterData: () -> Unit,
) {
    TradingCard(accent = MomentraTokens.Business) {
        TradingEyebrow("QUICK ADDS", MomentraTokens.Business)
        TradingHeading("Make a move.", size = 24)
        TradingMuted("Record commercial or physical events for $momentName through authoritative /v1/biz commands.")
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            TradingActionChipTile(
                title = "Sell something",
                subtitle = "RecordSale",
                accent = MomentraTokens.Business,
                modifier = Modifier.weight(1f),
                onClick = { onQuickAdd(BizQuickAddAction.RECORD_SALE) },
            )
            TradingActionChipTile(
                title = "Buy something",
                subtitle = "RecordPurchase",
                accent = MomentraTokens.Signal.Warning,
                modifier = Modifier.weight(1f),
                onClick = { onQuickAdd(BizQuickAddAction.RECORD_PURCHASE) },
            )
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            TradingActionChipTile(
                title = "Add expense",
                subtitle = "RecordExpense",
                accent = MomentraTokens.Signal.Info,
                modifier = Modifier.weight(1f),
                onClick = { onQuickAdd(BizQuickAddAction.RECORD_EXPENSE) },
            )
            TradingActionChipTile(
                title = "All Quick Adds",
                subtitle = "Full V5 hub",
                accent = MomentraTokens.Context.Group,
                modifier = Modifier.weight(1f),
                onClick = { onQuickAdd(null) },
            )
        }
        MomentraSecondaryButton(label = "Business essentials", onClick = onMasterData)
    }
}

@Composable
private fun TradingWorkspaceFooter(
    moment: BizMomentDto,
    moments: List<BizMomentDto>,
    onSwitchMoment: (String) -> Unit,
    onMasterData: () -> Unit,
    onCreateAnother: () -> Unit,
    onBackToCompany: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        if (moments.size > 1) {
            TradingSectionTitle("Switch Moment")
            moments.filter { it.lifecycleStatus.equals("ACTIVE", ignoreCase = true) || it.momentId == moment.momentId }
                .forEach { m ->
                    val selected = m.momentId == moment.momentId
                    Row(
                        Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (selected) MomentraTokens.Business.copy(alpha = 0.14f) else UnifiedObsidian.Raised)
                            .border(
                                1.dp,
                                if (selected) MomentraTokens.Business else UnifiedObsidian.Border,
                                RoundedCornerShape(14.dp),
                            )
                            .clickable { onSwitchMoment(m.momentId) }
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text(
                                m.displayName ?: "Moment",
                                color = UnifiedObsidian.TextPrimary,
                                fontWeight = FontWeight.Medium,
                                fontSize = 14.sp,
                                fontFamily = PlusJakartaSans,
                            )
                            Text(
                                listOfNotNull(m.momentType, m.lifecycleStatus).joinToString(" · "),
                                color = UnifiedObsidian.TextSecondary,
                                fontSize = 11.sp,
                                fontFamily = PlusJakartaSans,
                            )
                        }
                        if (selected) {
                            TradingStatusPill("Active", MomentraTokens.Business)
                        }
                    }
                }
        }

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Box(Modifier.weight(1f)) {
                MomentraSecondaryButton(label = "Essentials", onClick = onMasterData)
            }
            Box(Modifier.weight(1f)) {
                MomentraSecondaryButton(label = "Company", onClick = onBackToCompany)
            }
        }
        MomentraSecondaryButton(label = "Create another Moment", onClick = onCreateAnother)
    }
}

@Composable
private fun TradingWidgetDetailPanel(
    detail: TradingWidgetDetail,
    onDismiss: () -> Unit,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
    onMasterData: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TradingStatusPill(detail.badge, MomentraTokens.Business)
            Text(
                "Done",
                color = MomentraTokens.Business,
                fontWeight = FontWeight.SemiBold,
                fontSize = 14.sp,
                fontFamily = PlusJakartaSans,
                modifier = Modifier
                    .clip(RoundedCornerShape(10.dp))
                    .background(UnifiedObsidian.Control)
                    .clickable(onClick = onDismiss)
                    .padding(horizontal = 14.dp, vertical = 8.dp),
            )
        }
        TradingHeading(detail.title, size = 22)
        TradingMuted(detail.summary)
        if (detail.lines.isNotEmpty()) {
            TradingCard {
                detail.lines.forEach { (k, v) ->
                    TradingMetricRow(k, v)
                }
            }
        }
        if (detail.primaryActionLabel != null) {
            MomentraPrimaryButton(
                label = detail.primaryActionLabel,
                onClick = {
                    if (detail.openMasterData) onMasterData() else onQuickAdd(detail.primaryQuickAdd)
                },
            )
        }
        MomentraSecondaryButton(label = "Back to surface", onClick = onDismiss)
    }
}

// ─── Shared Obsidian Trading primitives ────────────────────────────────────────

@Composable
internal fun TradingCard(
    modifier: Modifier = Modifier,
    accent: Color? = null,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val shape = RoundedCornerShape(18.dp)
    val borderColor = accent?.copy(alpha = 0.35f) ?: UnifiedObsidian.Border
    val bgColor = if (accent != null) UnifiedObsidian.Raised else UnifiedObsidian.Elevated
    val clickMod = if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(bgColor)
            .border(1.dp, borderColor, shape)
            .then(clickMod)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        content = content,
    )
}

@Composable
internal fun TradingEyebrow(text: String, color: Color = UnifiedObsidian.TextSecondary) {
    Text(
        text.uppercase(),
        color = color,
        fontSize = 11.sp,
        fontWeight = FontWeight.SemiBold,
        letterSpacing = 0.6.sp,
        fontFamily = PlusJakartaSans,
    )
}

@Composable
internal fun TradingHeading(text: String, size: Int = 26, color: Color = UnifiedObsidian.TextPrimary) {
    Text(
        text,
        color = color,
        fontSize = size.sp,
        fontWeight = FontWeight.Bold,
        fontFamily = PlusJakartaSans,
    )
}

@Composable
internal fun TradingSectionTitle(text: String) {
    Text(
        text,
        color = UnifiedObsidian.TextPrimary,
        fontSize = 18.sp,
        fontWeight = FontWeight.Bold,
        fontFamily = PlusJakartaSans,
    )
}

@Composable
internal fun TradingCardTitle(text: String, accent: Color = UnifiedObsidian.TextPrimary) {
    Text(
        text,
        color = accent,
        fontSize = 16.sp,
        fontWeight = FontWeight.Bold,
        fontFamily = PlusJakartaSans,
    )
}

@Composable
internal fun TradingMuted(text: String, size: Int = 12) {
    Text(
        text,
        color = UnifiedObsidian.TextSecondary,
        fontSize = size.sp,
        fontFamily = PlusJakartaSans,
    )
}

@Composable
internal fun TradingStatusPill(label: String, accent: Color) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(accent.copy(alpha = 0.16f))
            .border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(999.dp))
            .padding(horizontal = 10.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(Modifier.size(6.dp).clip(CircleShape).background(accent))
        Text(
            label,
            color = accent,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            fontFamily = PlusJakartaSans,
        )
    }
}

@Composable
internal fun TradingPillAction(
    label: String,
    accent: Color,
    filled: Boolean = false,
    onClick: () -> Unit,
) {
    Text(
        label,
        color = if (filled) MomentraTokens.InkOnAccent else accent,
        fontSize = 12.sp,
        fontWeight = FontWeight.SemiBold,
        fontFamily = PlusJakartaSans,
        modifier = Modifier
            .clip(RoundedCornerShape(12.dp))
            .background(if (filled) accent else accent.copy(alpha = 0.14f))
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp),
    )
}

@Composable
internal fun TradingMetricRow(left: String, right: String, rightColor: Color = UnifiedObsidian.TextPrimary) {
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(left, color = UnifiedObsidian.TextSecondary, fontSize = 13.sp, fontFamily = PlusJakartaSans)
        Text(right, color = rightColor, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
    }
}

@Composable
internal fun TradingProgressBar(ratio: Float?, fill: Color = MomentraTokens.Business) {
    Box(
        Modifier
            .fillMaxWidth()
            .height(7.dp)
            .clip(RoundedCornerShape(999.dp))
            .background(UnifiedObsidian.Control),
    ) {
        if (ratio != null) {
            Box(
                Modifier
                    .fillMaxWidth(ratio.coerceIn(0f, 1f))
                    .fillMaxHeight()
                    .background(fill),
            )
        }
    }
}

@Composable
internal fun TradingRingGauge(
    ratio: Float?,
    centerLabel: String,
    subLabel: String,
    accent: Color = MomentraTokens.Business,
) {
    Box(Modifier.size(92.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val stroke = 8.dp.toPx()
            drawArc(
                color = UnifiedObsidian.Control,
                startAngle = 0f,
                sweepAngle = 360f,
                useCenter = false,
                style = Stroke(width = stroke, cap = StrokeCap.Round),
            )
            if (ratio != null) {
                drawArc(
                    color = accent,
                    startAngle = -90f,
                    sweepAngle = 360f * ratio.coerceIn(0f, 1f),
                    useCenter = false,
                    style = Stroke(width = stroke, cap = StrokeCap.Round),
                )
            }
        }
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                centerLabel,
                color = UnifiedObsidian.TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = PlusJakartaSans,
            )
            Text(
                subLabel,
                color = UnifiedObsidian.TextSecondary,
                fontSize = 10.sp,
                fontFamily = PlusJakartaSans,
            )
        }
    }
}

@Composable
internal fun TradingActionChipTile(
    title: String,
    subtitle: String,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Column(
        modifier
            .clip(RoundedCornerShape(14.dp))
            .background(accent.copy(alpha = 0.14f))
            .border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        Text(subtitle, color = accent, fontSize = 11.sp, fontWeight = FontWeight.Medium, fontFamily = PlusJakartaSans)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun TradingChipWrap(items: List<Pair<String, Color>>) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items.forEach { (label, color) ->
            TradingStatusPill(label, color)
        }
    }
}
