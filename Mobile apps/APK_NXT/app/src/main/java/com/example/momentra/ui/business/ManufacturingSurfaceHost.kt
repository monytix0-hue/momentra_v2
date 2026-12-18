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

/** Manufacturing V8.1 accent — business mint (Obsidian #00DCA0). */
private val MfgAccent = Color(0xFF00DCA0)

/**
 * Unified Manufacturing Moment surfaces (V8.1) — stock / MTO / job-work capabilities
 * share one Moment; production Quick Adds post authoritative inventory commands.
 */
@Composable
fun ManufacturingSurfaceHost(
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
    var pulseLoading by remember(moment.momentId) { mutableStateOf(true) }
    var salesLabel by remember { mutableStateOf("Not recorded") }
    var cashLabel by remember { mutableStateOf("Not recorded") }
    var expensesLabel by remember { mutableStateOf("Not recorded") }
    var stockLabel by remember { mutableStateOf("Not recorded") }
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
                salesLabel = moneyLabel(loaded.sales?.amount, loaded.sales?.availability, currencyCode)
                cashLabel = moneyLabel(loaded.cashPosition?.amount, loaded.cashPosition?.availability, currencyCode)
                expensesLabel = moneyLabel(loaded.expenses?.amount, loaded.expenses?.availability, currencyCode)
                stockLabel = loaded.stock?.onHandQty?.takeIf { it.isNotBlank() }?.let { "$it units" }
                    ?: when (loaded.stock?.availability) {
                        "zero" -> "0 units"
                        "unavailable", "forbidden" -> "Unavailable"
                        else -> "Not recorded"
                    }
            }
            .onFailure {
                pulse = null
                loadError = it.message
            }
        pulseLoading = false
    }

    val momentName = moment.displayName?.ifBlank { "Manufacturing" } ?: "Manufacturing"
    if (showStory) {
        BackHandler { showStory = false }
        BusinessStoryHost(
            kind = BusinessStoryKind.MANUFACTURING,
            companyId = companyId,
            momentId = moment.momentId,
            momentName = momentName,
            currencyCode = currencyCode.ifBlank { "INR" },
            livePreviews = storyPreviews,
            onLivePreviewsChange = { storyPreviews = it },
            operatingModel = moment.operatingModel,
            pulse = pulse,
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
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(
            Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    (companyName?.ifBlank { null } ?: "Company") + " · Manufacturing",
                    color = UnifiedObsidian.TextSecondary,
                    fontSize = 11.sp,
                    fontFamily = PlusJakartaSans,
                )
                Text(
                    moment.displayName?.ifBlank { "Manufacturing" } ?: "Manufacturing",
                    color = UnifiedObsidian.TextPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                    fontFamily = PlusJakartaSans,
                )
            }
            if (pulseLoading) {
                CircularProgressIndicator(color = MfgAccent, strokeWidth = 2.dp, modifier = Modifier.height(16.dp))
            }
        }

        when (destination) {
            ShellDestination.Pulse -> MfgPulseSurface(
                salesLabel = salesLabel,
                cashLabel = cashLabel,
                expensesLabel = expensesLabel,
                stockLabel = stockLabel,
                loadError = loadError,
                onQuickAdd = onQuickAdd,
                onMasterData = onMasterData,
            )
            ShellDestination.Moments -> MfgMomentsSurface(onQuickAdd = onQuickAdd)
            ShellDestination.Life -> MfgLifeSurface(onMasterData = onMasterData, onQuickAdd = onQuickAdd)
            ShellDestination.Memory -> MfgMemorySurface(onOpenStory = { showStory = true })
            ShellDestination.Add -> MfgAddSurface(onQuickAdd = onQuickAdd, onMasterData = onMasterData)
        }

        MfgWorkspaceFooter(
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
private fun MfgPulseSurface(
    salesLabel: String,
    cashLabel: String,
    expensesLabel: String,
    stockLabel: String,
    loadError: String?,
    onQuickAdd: (BizQuickAddAction?) -> Unit,
    onMasterData: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Production Pulse", color = UnifiedObsidian.TextPrimary, fontSize = 27.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        Text(
            "Plan → consume materials → accept output → fulfil. No invented efficiency.",
            color = UnifiedObsidian.TextSecondary,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
        )

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MfgHeroTile(
                title = "Materials used",
                subtitle = "Actual consumption",
                modifier = Modifier.weight(1f),
                brush = listOf(Color(0xFF123528), Color(0xFF0A1A14)),
            ) { onQuickAdd(BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION) }
            MfgHeroTile(
                title = "Record output",
                subtitle = "Accepted finished goods",
                modifier = Modifier.weight(1f),
                brush = listOf(Color(0xFF1A2830), Color(0xFF0E161C)),
            ) { onQuickAdd(BizQuickAddAction.RECORD_PRODUCTION_OUTPUT) }
        }

        MfgCard {
            Text("TODAY", color = MfgAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            MfgMetric("Sales", salesLabel)
            MfgMetric("Cash", cashLabel)
            MfgMetric("Expenses", expensesLabel)
            MfgMetric("On-hand stock", stockLabel)
            Text(
                "Zero / unavailable / not recorded are distinct. No invented margins or utilization.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 11.sp,
                fontFamily = PlusJakartaSans,
            )
            loadError?.let {
                Text(it, color = Color(0xFFFFB4A8), fontSize = 12.sp, fontFamily = PlusJakartaSans)
            }
        }

        MfgCard {
            Text("JOB WORK", color = MfgAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MfgActionTile("Send materials", "DispatchCustody", Modifier.weight(1f)) {
                    onQuickAdd(BizQuickAddAction.DISPATCH_CUSTODY)
                }
                MfgActionTile("Receive materials", "ReceiveCustody", Modifier.weight(1f)) {
                    onQuickAdd(BizQuickAddAction.RECEIVE_CUSTODY)
                }
            }
            Spacer(Modifier.height(8.dp))
            MfgActionTile("Production cost", "AllocateProductionCost", Modifier.fillMaxWidth()) {
                onQuickAdd(BizQuickAddAction.ALLOCATE_PRODUCTION_COST)
            }
        }

        MfgCard {
            Text("KEEP MOVING", color = MfgAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MfgActionTile("Customer order", "MTO", Modifier.weight(1f)) { onQuickAdd(BizQuickAddAction.CUSTOMER_ORDER) }
                MfgActionTile("Sale", "RecordSale", Modifier.weight(1f)) { onQuickAdd(BizQuickAddAction.RECORD_SALE) }
            }
            Spacer(Modifier.height(8.dp))
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MfgActionTile("Purchase", "RecordPurchase", Modifier.weight(1f)) { onQuickAdd(BizQuickAddAction.RECORD_PURCHASE) }
                MfgActionTile("Expense", "RecordExpense", Modifier.weight(1f)) { onQuickAdd(BizQuickAddAction.RECORD_EXPENSE) }
            }
            Text(
                "Business essentials",
                color = MfgAccent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clickable(onClick = onMasterData).padding(vertical = 4.dp),
            )
        }
    }
}

@Composable
private fun MfgMomentsSurface(onQuickAdd: (BizQuickAddAction?) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Moments", color = UnifiedObsidian.TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        Text("Production work and job-work commitments.", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp, fontFamily = PlusJakartaSans)
        MfgCard {
            Text("ACTIVE WORK", color = MfgAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            MfgActionTile("Materials used", "RecordMaterialConsumption", Modifier.fillMaxWidth()) {
                onQuickAdd(BizQuickAddAction.RECORD_MATERIAL_CONSUMPTION)
            }
            Spacer(Modifier.height(8.dp))
            MfgActionTile("Record output", "RecordProductionOutput", Modifier.fillMaxWidth()) {
                onQuickAdd(BizQuickAddAction.RECORD_PRODUCTION_OUTPUT)
            }
            Spacer(Modifier.height(8.dp))
            MfgActionTile("Customer order", "CreateCustomerOrder", Modifier.fillMaxWidth()) {
                onQuickAdd(BizQuickAddAction.CUSTOMER_ORDER)
            }
        }
        MfgCard {
            Text("JOB WORK", color = MfgAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            MfgActionTile("Send job materials", "DispatchCustody", Modifier.fillMaxWidth()) {
                onQuickAdd(BizQuickAddAction.DISPATCH_CUSTODY)
            }
            Spacer(Modifier.height(8.dp))
            MfgActionTile("Receive job materials", "ReceiveCustody", Modifier.fillMaxWidth()) {
                onQuickAdd(BizQuickAddAction.RECEIVE_CUSTODY)
            }
        }
        Text(
            "Plans do not auto-consume materials or invent finished stock. Post actual movements only.",
            color = UnifiedObsidian.TextSecondary,
            fontSize = 12.sp,
            fontFamily = PlusJakartaSans,
        )
    }
}

@Composable
private fun MfgLifeSurface(onMasterData: () -> Unit, onQuickAdd: (BizQuickAddAction?) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Life", color = UnifiedObsidian.TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        Text("Materials, finished goods, parties and locations.", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp, fontFamily = PlusJakartaSans)
        MfgCard {
            MfgActionTile("Catalogue & essentials", "Products · materials · parties", Modifier.fillMaxWidth(), onMasterData)
            Spacer(Modifier.height(8.dp))
            MfgActionTile("Receive goods", "Inbound stock", Modifier.fillMaxWidth()) {
                onQuickAdd(BizQuickAddAction.RECEIVE_GOODS)
            }
            Spacer(Modifier.height(8.dp))
            MfgActionTile("Update stock", "Adjust / scrap", Modifier.fillMaxWidth()) {
                onQuickAdd(BizQuickAddAction.ADJUST_STOCK)
            }
        }
    }
}

@Composable
private fun MfgMemorySurface(onOpenStory: () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Memory", color = UnifiedObsidian.TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(UnifiedObsidian.Raised)
                .border(1.dp, MfgAccent.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
                .clickable(onClick = onOpenStory)
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text("STORY", color = MfgAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
                Text("LIVE", color = MfgAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            }
            Text(
                "Generate Business Story →",
                color = UnifiedObsidian.TextPrimary,
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                fontFamily = PlusJakartaSans,
            )
            Text(
                "Eight pages · live preview · Manufacturing",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
        }
        MfgCard {
            Text(
                "Production history, consumption, output, job-work and financial summaries stay source-backed.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 13.sp,
                fontFamily = PlusJakartaSans,
            )
        }
    }
}

@Composable
private fun MfgAddSurface(onQuickAdd: (BizQuickAddAction?) -> Unit, onMasterData: () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Quick Adds", color = UnifiedObsidian.TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        BusinessCommandEligibility.quickAddsFor("MANUFACTURING").chunked(2).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { action ->
                    MfgActionTile(action.title, action.subtitle, Modifier.weight(1f)) { onQuickAdd(action) }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
        }
        Text(
            "Essentials",
            color = MfgAccent,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.clickable(onClick = onMasterData).padding(vertical = 4.dp),
        )
    }
}

@Composable
private fun MfgWorkspaceFooter(
    moment: BizMomentDto,
    moments: List<BizMomentDto>,
    onSwitchMoment: (String) -> Unit,
    onMasterData: () -> Unit,
    onCreateAnother: () -> Unit,
    onBackToCompany: () -> Unit,
) {
    MfgCard {
        Text("WORKSPACE", color = UnifiedObsidian.TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        moments.filter { it.momentId != moment.momentId }.take(4).forEach { m ->
            Text(
                m.displayName ?: m.momentId,
                color = UnifiedObsidian.TextPrimary,
                fontFamily = PlusJakartaSans,
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onSwitchMoment(m.momentId) }
                    .padding(vertical = 4.dp),
            )
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("Essentials", color = MfgAccent, fontFamily = PlusJakartaSans, modifier = Modifier.clickable(onClick = onMasterData))
            Text("Another Moment", color = MfgAccent, fontFamily = PlusJakartaSans, modifier = Modifier.clickable(onClick = onCreateAnother))
            Text("Company", color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, modifier = Modifier.clickable(onClick = onBackToCompany))
        }
    }
}

@Composable
private fun MfgCard(content: @Composable () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(UnifiedObsidian.Raised)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
        content = { content() },
    )
}

@Composable
private fun MfgMetric(label: String, value: String) {
    Spacer(Modifier.height(2.dp))
    Text(label, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
    Text(value, color = UnifiedObsidian.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
}

@Composable
private fun MfgHeroTile(
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    brush: List<Color>,
    onClick: () -> Unit,
) {
    Column(
        modifier
            .clip(RoundedCornerShape(18.dp))
            .background(Brush.linearGradient(brush))
            .border(1.dp, MfgAccent.copy(alpha = 0.4f), RoundedCornerShape(18.dp))
            .clickable(onClick = onClick)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp, fontFamily = PlusJakartaSans)
        Text(subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
    }
}

@Composable
private fun MfgActionTile(title: String, subtitle: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(
        modifier
            .clip(RoundedCornerShape(14.dp))
            .background(UnifiedObsidian.Control)
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 14.sp, fontFamily = PlusJakartaSans)
        Text(subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp, fontFamily = PlusJakartaSans)
    }
}
