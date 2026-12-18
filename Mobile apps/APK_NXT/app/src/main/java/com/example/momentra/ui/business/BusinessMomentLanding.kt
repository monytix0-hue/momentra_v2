package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.UnifiedObsidian

/**
 * Industry Moment landing.
 * - TRADING_DISTRIBUTION renders the V5 Trading Pulse / Moments / Life / Memory compositions (NXT-B04).
 * - RETAIL_STORE renders counter-first Retail Pulse / Fast Sell entry (NXT-B05).
 * - Other industry types retain the approved empty landing until their respective NXT packages ship.
 */
@Composable
fun BusinessMomentLanding(
    companyId: String = "",
    companyName: String?,
    currencyCode: String = "INR",
    moment: BizMomentDto,
    moments: List<BizMomentDto>,
    destination: ShellDestination,
    repo: BusinessRepository = remember { BusinessRepository() },
    onSwitchMoment: (String) -> Unit,
    onCreateAnother: () -> Unit,
    onQuickAdd: () -> Unit = {},
    onQuickAddAction: (BizQuickAddAction?) -> Unit = { onQuickAdd() },
    onRetailQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Unit = { action, _ -> onQuickAddAction(action) },
    onFastSell: () -> Unit = {},
    onStock: () -> Unit = {},
    onMasterData: () -> Unit = {},
    onBackToCompany: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val resolvedCompanyId = companyId.ifBlank { moment.companyId.orEmpty() }
    if (moment.momentType.equals("TRADING_DISTRIBUTION", ignoreCase = true) && resolvedCompanyId.isNotBlank()) {
        TradingSurfaceHost(
            companyId = resolvedCompanyId,
            companyName = companyName,
            currencyCode = currencyCode,
            moment = moment,
            moments = moments,
            destination = destination,
            repo = repo,
            onSwitchMoment = onSwitchMoment,
            onCreateAnother = onCreateAnother,
            onQuickAdd = onQuickAddAction,
            onMasterData = onMasterData,
            onBackToCompany = onBackToCompany,
            modifier = modifier,
        )
        return
    }
    if (moment.momentType.equals("RETAIL_STORE", ignoreCase = true) && resolvedCompanyId.isNotBlank()) {
        RetailSurfaceHost(
            companyId = resolvedCompanyId,
            companyName = companyName,
            currencyCode = currencyCode,
            moment = moment,
            moments = moments,
            destination = destination,
            repo = repo,
            onSwitchMoment = onSwitchMoment,
            onCreateAnother = onCreateAnother,
            onQuickAdd = onRetailQuickAdd,
            onFastSell = onFastSell,
            onStock = onStock,
            onMasterData = onMasterData,
            onBackToCompany = onBackToCompany,
            modifier = modifier,
        )
        return
    }
    if (moment.momentType.equals("MANUFACTURING", ignoreCase = true) && resolvedCompanyId.isNotBlank()) {
        ManufacturingSurfaceHost(
            companyId = resolvedCompanyId,
            companyName = companyName,
            currencyCode = currencyCode,
            moment = moment,
            moments = moments,
            destination = destination,
            repo = repo,
            onSwitchMoment = onSwitchMoment,
            onCreateAnother = onCreateAnother,
            onQuickAdd = onQuickAddAction,
            onMasterData = onMasterData,
            onBackToCompany = onBackToCompany,
            modifier = modifier,
        )
        return
    }
    if (
        (
            moment.momentType.equals("CLIENT_CAMPAIGN", ignoreCase = true) ||
                moment.momentType.equals("OWN_BUSINESS_CAMPAIGN", ignoreCase = true)
            ) &&
        resolvedCompanyId.isNotBlank()
    ) {
        MarketingSurfaceHost(
            companyId = resolvedCompanyId,
            companyName = companyName,
            currencyCode = currencyCode,
            moment = moment,
            moments = moments,
            destination = destination,
            repo = repo,
            onSwitchMoment = onSwitchMoment,
            onCreateAnother = onCreateAnother,
            onQuickAdd = onQuickAddAction,
            onMasterData = onMasterData,
            onBackToCompany = onBackToCompany,
            modifier = modifier,
        )
        return
    }

    val spec = BusinessMomentCatalog.byApiCode(moment.momentType.orEmpty())
    val surfaceLabel = when (destination) {
        ShellDestination.Pulse -> "Pulse"
        ShellDestination.Moments -> "Moments"
        ShellDestination.Life -> "Life"
        ShellDestination.Memory -> "Memory"
        else -> "Pulse"
    }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                companyName ?: "Company",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
            )
            Text(
                moment.displayName ?: "Business Moment",
                color = UnifiedObsidian.TextPrimary,
                fontWeight = FontWeight.Bold,
                fontSize = 24.sp,
            )
            Text(
                listOfNotNull(spec?.category, moment.lifecycleStatus, surfaceLabel).joinToString(" · "),
                color = UnifiedObsidian.TextSecondary,
                fontSize = 13.sp,
            )
        }

        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(UnifiedObsidian.Raised)
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text("Your journey starts here", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
            Text(
                "Shared master data and Quick Adds post through authoritative /v1/biz commands. " +
                    "Pulse widgets use server projections only.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 13.sp,
            )
            Text(
                "${spec?.headline ?: "You're ready to go."}",
                color = spec?.accent ?: MomentraTokens.Business,
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
            )
        }

        MomentraPrimaryButton(label = "Quick Add", onClick = onQuickAdd)
        MomentraSecondaryButton(label = "Business essentials", onClick = onMasterData)

        if (moments.size > 1) {
            Text("Switch Moment", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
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
                            .padding(14.dp),
                    ) {
                        Column {
                            Text(m.displayName ?: "Moment", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Medium)
                            Text(
                                listOfNotNull(m.momentType, m.lifecycleStatus).joinToString(" · "),
                                color = UnifiedObsidian.TextSecondary,
                                fontSize = 12.sp,
                            )
                        }
                    }
                }
        }

        MomentraPrimaryButton(label = "Create another Moment", onClick = onCreateAnother)
        MomentraSecondaryButton(label = "Company overview", onClick = onBackToCompany)
    }
}
