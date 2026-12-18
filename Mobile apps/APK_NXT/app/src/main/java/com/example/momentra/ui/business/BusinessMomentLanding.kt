package com.example.momentra.ui.business

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.UnifiedObsidian

/**
 * Minimum industry landing after activation — approved empty Pulse composition only.
 * Operational widgets are not represented as working (NXT-B02 §12).
 */
@Composable
fun BusinessMomentLanding(
    companyName: String?,
    moment: BizMomentDto,
    moments: List<BizMomentDto>,
    destination: ShellDestination,
    onSwitchMoment: (String) -> Unit,
    onCreateAnother: () -> Unit,
    onQuickAdd: () -> Unit = {},
    onMasterData: () -> Unit = {},
    onBackToCompany: () -> Unit,
    modifier: Modifier = Modifier,
) {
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
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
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

        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(UnifiedObsidian.Raised)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text("Your journey starts here", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
            Text(
                "Shared master data and eligible Quick Adds are available for this Moment. " +
                    "Architecture-only sale/expense commands stay hidden until backend-executable.",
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

        Spacer(Modifier.height(8.dp))
        MomentraPrimaryButton(label = "Create another Moment", onClick = onCreateAnother)
        MomentraSecondaryButton(label = "Company overview", onClick = onBackToCompany)
    }
}
