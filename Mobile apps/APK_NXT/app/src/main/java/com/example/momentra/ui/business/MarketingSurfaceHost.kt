package com.example.momentra.ui.business

import androidx.activity.compose.BackHandler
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
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.BizMomentDto
import com.example.momentra.data.api.TradingPulseProjectionDto
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.shell.ShellDestination
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.UnifiedObsidian

private val MktAccent = Color(0xFFBCA8FA)
private val MktOwnAccent = Color(0xFFE8A0F0)
private val BizMint = Color(0xFF00DCA0)

/**
 * Distinct Marketing Moment surfaces — Client Campaign vs Own Business Campaign.
 * Not a cosmetic toggle: eligibility, commercial widgets, and Quick Adds differ.
 */
@Composable
fun MarketingSurfaceHost(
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
    val isClient = moment.momentType.equals("CLIENT_CAMPAIGN", ignoreCase = true)
    val accent = if (isClient) MktAccent else MktOwnAccent
    val typeLabel = if (isClient) "Client Campaign" else "Own Business Campaign"

    var pulseLoading by remember(moment.momentId) { mutableStateOf(true) }
    var salesLabel by remember { mutableStateOf("Not recorded") }
    var cashLabel by remember { mutableStateOf("Not recorded") }
    var expensesLabel by remember { mutableStateOf("Not recorded") }
    var arLabel by remember { mutableStateOf("Not recorded") }
    var loadError by remember { mutableStateOf<String?>(null) }
    var pulse by remember(moment.momentId) { mutableStateOf<TradingPulseProjectionDto?>(null) }
    var showStory by remember(moment.momentId) { mutableStateOf(false) }
    var storyPreviews by remember(moment.momentId) { mutableStateOf<List<BusinessStoryDocument>>(emptyList()) }

    fun moneyLabel(amount: String?, availability: String?, currency: String): String {
        amount?.takeIf { it.isNotBlank() }?.let { return "$currency $it" }
        return when (availability) {
            "zero" -> "$currency 0.00"
            "unavailable", "forbidden" -> "Unavailable"
            "loading" -> "Loading…"
            else -> "Not recorded"
        }
    }

    LaunchedEffect(companyId, moment.momentId) {
        pulseLoading = true
        loadError = null
        repo.getTradingPulse(companyId, moment.momentId)
            .onSuccess { loaded ->
                pulse = loaded
                salesLabel = moneyLabel(
                    loaded.sales?.amount,
                    loaded.sales?.availability,
                    currencyCode,
                )
                cashLabel = moneyLabel(
                    loaded.cashPosition?.amount,
                    loaded.cashPosition?.availability,
                    currencyCode,
                )
                expensesLabel = moneyLabel(
                    loaded.expenses?.amount,
                    loaded.expenses?.availability,
                    currencyCode,
                )
                arLabel = moneyLabel(
                    loaded.receivables?.outstandingAmount,
                    loaded.receivables?.availability,
                    currencyCode,
                )
            }
            .onFailure {
                pulse = null
                loadError = it.message
            }
        pulseLoading = false
    }

    val momentName = moment.displayName ?: typeLabel
    if (showStory) {
        BackHandler { showStory = false }
        BusinessStoryHost(
            kind = if (isClient) BusinessStoryKind.CLIENT_CAMPAIGN else BusinessStoryKind.OWN_BUSINESS_CAMPAIGN,
            companyId = companyId,
            momentId = moment.momentId,
            momentName = momentName,
            currencyCode = currencyCode.ifBlank { "INR" },
            livePreviews = storyPreviews,
            onLivePreviewsChange = { storyPreviews = it },
            operatingModel = moment.operatingModel,
            pulse = if (isClient) {
                pulse
            } else {
                pulse?.copy(sales = null, collections = null, receivables = null)
            },
            onClose = { showStory = false },
            onReturnToMemory = { showStory = false },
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
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    "${companyName ?: "Company"} · $typeLabel",
                    color = UnifiedObsidian.TextSecondary,
                    fontFamily = PlusJakartaSans,
                    fontSize = 11.sp,
                )
                Text(
                    moment.displayName ?: typeLabel,
                    color = UnifiedObsidian.TextPrimary,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                )
            }
            if (pulseLoading) {
                CircularProgressIndicator(color = accent, strokeWidth = 2.dp, modifier = Modifier.height(18.dp))
            }
        }

        when (destination) {
            ShellDestination.Pulse -> MktPulse(
                isClient = isClient,
                accent = accent,
                salesLabel = salesLabel,
                cashLabel = cashLabel,
                expensesLabel = expensesLabel,
                arLabel = arLabel,
                loadError = loadError,
                onQuickAdd = onQuickAdd,
            )
            ShellDestination.Moments -> MktMoments(isClient, accent, onQuickAdd)
            ShellDestination.Life -> MktLife(isClient, accent, onMasterData, onQuickAdd)
            ShellDestination.Memory -> MktMemory(
                isClient = isClient,
                accent = accent,
                onOpenStory = { showStory = true },
            )
            ShellDestination.Add -> MktAdd(
                companyId = companyId,
                momentId = moment.momentId,
                isClient = isClient,
                accent = accent,
                repo = repo,
                onQuickAdd = onQuickAdd,
            )
        }

        MktFooter(moments, moment.momentId, onSwitchMoment, onCreateAnother, onBackToCompany)
    }
}

@Composable
private fun MktPulse(
    isClient: Boolean,
    accent: Color,
    salesLabel: String,
    cashLabel: String,
    expensesLabel: String,
    arLabel: String,
    loadError: String?,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
) {
    Text(
        if (isClient) "Client Campaign Pulse" else "Own Brand Pulse",
        color = UnifiedObsidian.TextPrimary,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 27.sp,
    )
    Text(
        if (isClient) {
            "Spend, deliverables, client billing & collections. No invented performance."
        } else {
            "Spend and campaign work for your brand. No client receivables."
        },
        color = UnifiedObsidian.TextSecondary,
        fontFamily = PlusJakartaSans,
        fontSize = 13.sp,
    )

    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        MktHero(
            Modifier.weight(1f),
            "Record spend",
            "Campaign expense",
            accent,
        ) { onQuickAdd(BizQuickAddAction.RECORD_EXPENSE) }
        if (isClient) {
            MktHero(
                Modifier.weight(1f),
                "Create invoice",
                "Client commercial",
                accent,
            ) { onQuickAdd(BizQuickAddAction.RECORD_SALE) }
        } else {
            MktHero(
                Modifier.weight(1f),
                "Pay someone",
                "Vendor settlement",
                accent,
            ) { onQuickAdd(BizQuickAddAction.PAY_SOMEONE) }
        }
    }

    MktCard(accent) {
        Text("TODAY", color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 11.sp)
        MktMetric(if (isClient) "Invoiced fees" else "Attributed sales (not accounting)", if (isClient) salesLabel else "Not an accounting sale")
        MktMetric("Cash", cashLabel)
        MktMetric("Campaign spend", expensesLabel)
        if (isClient) {
            MktMetric("Client receivable", arLabel)
        } else {
            Text(
                "Client receivable widgets are hidden for Own Business Campaign.",
                color = UnifiedObsidian.TextSecondary,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
            )
        }
        Text(
            "Zero / unavailable / not recorded are distinct. No invented ROAS.",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
        )
        loadError?.let {
            Text(it, color = Color(0xFFFFB4A8), fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
    }

    if (isClient) {
        MktCard(accent) {
            Text("CLIENT COMMERCIAL", color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 11.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MktTile(Modifier.weight(1f), "Collect money", "CollectMoney") {
                    onQuickAdd(BizQuickAddAction.COLLECT_MONEY)
                }
                MktTile(Modifier.weight(1f), "Pay vendor", "PaySomeone") {
                    onQuickAdd(BizQuickAddAction.PAY_SOMEONE)
                }
            }
        }
    }
}

@Composable
private fun MktMoments(isClient: Boolean, accent: Color, onQuickAdd: (BizQuickAddAction?) -> Unit) {
    Text("Campaign plan", color = UnifiedObsidian.TextPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 22.sp)
    Text(
        "Manual recording only — no social publishing integrations.",
        color = UnifiedObsidian.TextSecondary,
        fontFamily = PlusJakartaSans,
        fontSize = 13.sp,
    )
    MktCard(accent) {
        Text("OPERATING", color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 11.sp)
        MktTile(Modifier.fillMaxWidth(), "Record spend", "RecordExpense") {
            onQuickAdd(BizQuickAddAction.RECORD_EXPENSE)
        }
        if (isClient) {
            MktTile(Modifier.fillMaxWidth(), "Create invoice", "RecordSale") {
                onQuickAdd(BizQuickAddAction.RECORD_SALE)
            }
            MktTile(Modifier.fillMaxWidth(), "Collect money", "CollectMoney") {
                onQuickAdd(BizQuickAddAction.COLLECT_MONEY)
            }
        }
        MktTile(Modifier.fillMaxWidth(), "Pay someone", "PaySomeone") {
            onQuickAdd(BizQuickAddAction.PAY_SOMEONE)
        }
        Text(
            "Record results / creative / calendar entry points remain gated until approved campaign-result commands ship.",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
        )
    }
}

@Composable
private fun MktLife(
    isClient: Boolean,
    accent: Color,
    onMasterData: () -> Unit,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
) {
    Text("Campaign Life", color = UnifiedObsidian.TextPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 22.sp)
    MktCard(accent) {
        if (isClient) {
            Text("Clients · Vendors · Channels · Documents", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
        } else {
            Text("Vendors · Channels · Brand offer · Documents", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
            Text(
                "No external-client commercial profiles on Own Business Campaign.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 11.sp,
            )
        }
        Spacer(Modifier.height(8.dp))
        MktTile(Modifier.fillMaxWidth(), "Master data", "Catalogue") { onMasterData() }
        MktTile(Modifier.fillMaxWidth(), "Record spend", "Expense") {
            onQuickAdd(BizQuickAddAction.RECORD_EXPENSE)
        }
    }
}

@Composable
private fun MktMemory(
    isClient: Boolean,
    accent: Color,
    onOpenStory: () -> Unit,
) {
    Text("Campaign Memory", color = UnifiedObsidian.TextPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 22.sp)
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Raised)
            .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
            .clickable(onClick = onOpenStory)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("STORY", color = accent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text("LIVE", color = accent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        }
        Text(
            if (isClient) "Generate Client Campaign Story →" else "Generate Own Business Story →",
            color = UnifiedObsidian.TextPrimary,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 18.sp,
        )
        Text(
            if (isClient) {
                "Eight pages · live preview · authorized receivables stay labeled"
            } else {
                "Eight pages · live preview · no client billing"
            },
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
    }
    MktCard(accent) {
        Text(
            if (isClient) {
                "History of spend, invoices, collections, and journal."
            } else {
                "History of spend and campaign work. No client billing summaries."
            },
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
        )
        Text(
            "No invented profitability or attribution causality.",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
        )
    }
}

@Composable
private fun MktAdd(
    companyId: String,
    momentId: String,
    isClient: Boolean,
    accent: Color,
    repo: BusinessRepository,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
) {
    Text(
        "YOUR CAMPAIGN QUICK ADDS",
        color = accent,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 11.sp,
    )
    Text(
        "Make some noise.",
        color = UnifiedObsidian.TextPrimary,
        fontFamily = PlusJakartaSans,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
    )
    val actions = BusinessCommandEligibility.quickAddsFor(
        if (isClient) "CLIENT_CAMPAIGN" else "OWN_BUSINESS_CAMPAIGN",
    )
    actions.chunked(2).forEach { row ->
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            row.forEach { action ->
                MktTile(Modifier.weight(1f), action.title, action.commandType) { onQuickAdd(action) }
            }
            if (row.size == 1) Spacer(Modifier.weight(1f))
        }
    }
    MarketingExecutionSheets(
        companyId = companyId,
        momentId = momentId,
        isClient = isClient,
        accent = accent,
        repo = repo,
    )
}

@Composable
private fun MktFooter(
    moments: List<BizMomentDto>,
    currentId: String,
    onSwitchMoment: (String) -> Unit,
    onCreateAnother: () -> Unit,
    onBackToCompany: () -> Unit,
) {
    MktCard(BizMint) {
        Text("WORKSPACE", color = BizMint, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 11.sp)
        moments.take(6).forEach { m ->
            val selected = m.momentId == currentId
            Text(
                (m.displayName ?: m.momentType ?: "Moment") + if (selected) " · current" else "",
                color = if (selected) UnifiedObsidian.TextPrimary else UnifiedObsidian.TextSecondary,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSwitchMoment(m.momentId) }
                    .padding(vertical = 4.dp),
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            MktTile(Modifier.weight(1f), "Another Moment", "Create") { onCreateAnother() }
            MktTile(Modifier.weight(1f), "Company", "Overview") { onBackToCompany() }
        }
    }
}

@Composable
private fun MktCard(accent: Color, content: @Composable () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(
                Brush.verticalGradient(
                    listOf(accent.copy(alpha = 0.14f), UnifiedObsidian.Elevated),
                ),
            )
            .border(1.dp, accent.copy(alpha = 0.28f), RoundedCornerShape(16.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        content = { content() },
    )
}

@Composable
private fun MktMetric(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        Text(value, color = UnifiedObsidian.TextPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
    }
}

@Composable
private fun MktHero(
    modifier: Modifier,
    title: String,
    subtitle: String,
    accent: Color,
    onClick: () -> Unit,
) {
    Column(
        modifier
            .clip(RoundedCornerShape(16.dp))
            .background(Brush.verticalGradient(listOf(accent.copy(alpha = 0.22f), UnifiedObsidian.Elevated)))
            .border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 15.sp)
        Text(subtitle, color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 11.sp)
    }
}

@Composable
private fun MktTile(modifier: Modifier, title: String, subtitle: String, onClick: () -> Unit) {
    Column(
        modifier
            .clip(RoundedCornerShape(14.dp))
            .background(UnifiedObsidian.Control)
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
        Text(subtitle, color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 11.sp)
    }
}
