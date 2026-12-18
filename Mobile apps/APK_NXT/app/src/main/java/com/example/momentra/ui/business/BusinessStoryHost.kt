package com.example.momentra.ui.business

import android.content.Intent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.TradingPulseProjectionDto
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

private const val PersistenceBlockedMessage =
    "Snapshot persistence requires approved schema — not saved"

/**
 * Configure a period, generate an eight-page live preview, and reopen it in-session.
 * Save never reports success unless [onSaveAttempt] returns a confirmed id.
 */
@Composable
fun BusinessStoryHost(
    kind: BusinessStoryKind,
    companyId: String,
    momentId: String,
    momentName: String,
    currencyCode: String,
    livePreviews: List<BusinessStoryDocument>,
    onLivePreviewsChange: (List<BusinessStoryDocument>) -> Unit,
    onClose: () -> Unit,
    onReturnToMemory: () -> Unit,
    modifier: Modifier = Modifier,
    operatingModel: String? = null,
    userId: String? = null,
    tradingSnapshot: TradingProjectionSnapshot? = null,
    pulse: TradingPulseProjectionDto? = null,
    onSaveAttempt: (BusinessStoryDocument) -> BusinessStorySaveOutcome = {
        BusinessStorySaveOutcome.BlockedPendingSchema
    },
) {
    var period by remember(momentId) { mutableStateOf(TradingReportingPeriod.THIS_MONTH) }
    var detail by remember(momentId) { mutableStateOf(BusinessStoryDetail.SUMMARY) }
    var active by remember(momentId) { mutableStateOf<BusinessStoryDocument?>(null) }
    var banner by remember(momentId) { mutableStateOf<String?>(null) }
    var savedHistorical by remember(momentId) { mutableStateOf<List<BusinessStoryDocument>>(emptyList()) }
    val context = LocalContext.current

    fun share(document: BusinessStoryDocument) {
        val send = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, document.momentName)
            putExtra(Intent.EXTRA_TEXT, BusinessStoryComposer.shareSummary(document))
        }
        runCatching {
            context.startActivity(Intent.createChooser(send, "Share story"))
        }.onFailure {
            banner = "Share could not be opened on this device."
        }
    }

    fun save(document: BusinessStoryDocument) {
        when (val outcome = onSaveAttempt(document)) {
            BusinessStorySaveOutcome.BlockedPendingSchema -> {
                banner = PersistenceBlockedMessage
            }
            is BusinessStorySaveOutcome.Confirmed -> {
                if (outcome.persistedStoryId.isBlank()) {
                    banner = PersistenceBlockedMessage
                } else {
                    val saved = document.copy(
                        isLivePreview = false,
                        persistedStoryId = outcome.persistedStoryId,
                    )
                    savedHistorical = savedHistorical + saved
                    active = saved
                    banner = null
                }
            }
        }
    }

    val viewing = active
    if (viewing != null) {
        BusinessStoryViewer(
            document = viewing,
            banner = banner,
            onClose = { active = null },
            onSave = { save(viewing) },
            onShare = { share(viewing) },
            onReturnToMemory = onReturnToMemory,
            modifier = modifier,
        )
        return
    }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(
                "Close",
                color = UnifiedObsidian.TextSecondary,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clickable(onClick = onClose).padding(vertical = 6.dp),
            )
            Text(
                "STORY",
                color = MomentraTokens.Business,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 12.sp,
            )
        }
        Text(
            "Generate Business Story",
            color = UnifiedObsidian.TextPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 26.sp,
        )
        Text(
            "$momentName · eight pages · live preview",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
        )
        Text(
            "Reporting period",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 12.sp,
        )
        Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            TradingReportingPeriod.entries.forEach { option ->
                val selected = option == period
                Text(
                    option.label,
                    color = if (selected) MomentraTokens.InkOnAccent else UnifiedObsidian.TextPrimary,
                    fontFamily = PlusJakartaSans,
                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                    fontSize = 12.sp,
                    modifier = Modifier
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (selected) MomentraTokens.Business else UnifiedObsidian.Raised)
                        .border(
                            1.dp,
                            if (selected) MomentraTokens.Business else UnifiedObsidian.Border,
                            RoundedCornerShape(14.dp),
                        )
                        .clickable { period = option }
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                )
            }
        }
        Text(
            "${period.label} · ${period.subtitle}. Custom date ranges are not a preset — choose one of these periods. A custom note does not open a different window.",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        Text(
            "Detail",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 12.sp,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            BusinessStoryDetail.entries.forEach { option ->
                val selected = option == detail
                Text(
                    if (option == BusinessStoryDetail.SUMMARY) "Summary" else "Detailed",
                    color = if (selected) MomentraTokens.InkOnAccent else UnifiedObsidian.TextPrimary,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.SemiBold,
                    fontSize = 13.sp,
                    modifier = Modifier
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (selected) MomentraTokens.Business else UnifiedObsidian.Raised)
                        .clickable { detail = option }
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                )
            }
        }
        Text(
            "Detail changes narrative length only. It does not add figures.",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
        Text(
            "Generate",
            color = MomentraTokens.InkOnAccent,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 15.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(MomentraTokens.Business)
                .clickable {
                    val generated = generateStory(
                        kind = kind,
                        companyId = companyId,
                        momentId = momentId,
                        momentName = momentName,
                        currencyCode = currencyCode,
                        period = period,
                        detail = detail,
                        operatingModel = operatingModel,
                        userId = userId,
                        tradingSnapshot = tradingSnapshot,
                        pulse = pulse,
                    )
                    if (generated == null) {
                        banner = "Story preview needs the loaded projection for this Moment."
                    } else {
                        onLivePreviewsChange(livePreviews + generated)
                        banner = null
                        active = generated
                    }
                }
                .padding(vertical = 14.dp),
        )
        if (!banner.isNullOrBlank()) {
            Text(
                banner!!,
                color = UnifiedObsidian.TextPrimary,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(UnifiedObsidian.Raised)
                    .padding(12.dp),
            )
        }
        Text(
            "Live preview",
            color = UnifiedObsidian.TextPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 16.sp,
        )
        if (livePreviews.isEmpty()) {
            Text(
                "No live preview yet. Generate one for this session.",
                color = UnifiedObsidian.TextSecondary,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        } else {
            livePreviews.forEachIndexed { index, preview ->
                Column(
                    Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(UnifiedObsidian.Raised)
                        .clickable {
                            banner = null
                            active = preview
                        }
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text(
                        "Live preview",
                        color = MomentraTokens.Business,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                        fontSize = 11.sp,
                    )
                    Text(
                        "${preview.periodLabel} · ${preview.pages.size} pages",
                        color = UnifiedObsidian.TextPrimary,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Text(
                        "Reopen ${index + 1}",
                        color = UnifiedObsidian.TextSecondary,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                    )
                }
            }
        }
        Text(
            "Saved historical",
            color = UnifiedObsidian.TextPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 16.sp,
        )
        if (savedHistorical.isEmpty()) {
            Text(
                "None saved. Saved historical stories stay empty until an approved persistence schema confirms a write.",
                color = UnifiedObsidian.TextSecondary,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        } else {
            savedHistorical.forEach { saved ->
                Text(
                    "Saved historical · ${saved.periodLabel}",
                    color = UnifiedObsidian.TextPrimary,
                    fontFamily = PlusJakartaSans,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(UnifiedObsidian.Raised)
                        .clickable { active = saved }
                        .padding(12.dp),
                )
            }
        }
    }
}

private fun generateStory(
    kind: BusinessStoryKind,
    companyId: String,
    momentId: String,
    momentName: String,
    currencyCode: String,
    period: TradingReportingPeriod,
    detail: BusinessStoryDetail,
    operatingModel: String?,
    userId: String?,
    tradingSnapshot: TradingProjectionSnapshot?,
    pulse: TradingPulseProjectionDto?,
): BusinessStoryDocument? = when (kind) {
    BusinessStoryKind.TRADING -> tradingSnapshot?.let {
        BusinessStoryComposer.composeTrading(it, period, userId, detail)
    }
    BusinessStoryKind.RETAIL -> BusinessStoryComposer.composeRetail(
        companyId, momentId, momentName, currencyCode, period, pulse, userId, operatingModel, detail,
    )
    BusinessStoryKind.MANUFACTURING -> BusinessStoryComposer.composeManufacturing(
        companyId, momentId, momentName, currencyCode, period, pulse, userId, operatingModel, detail,
    )
    BusinessStoryKind.CLIENT_CAMPAIGN -> BusinessStoryComposer.composeClientCampaign(
        companyId, momentId, momentName, currencyCode, period, pulse, userId, detail,
    )
    BusinessStoryKind.OWN_BUSINESS_CAMPAIGN -> BusinessStoryComposer.composeOwnCampaign(
        companyId,
        momentId,
        momentName,
        currencyCode,
        period,
        pulse?.copy(sales = null, collections = null, receivables = null),
        userId,
        detail,
    )
}
