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

private val RetailAccent = Color(0xFF76D9FA)

/**
 * Retail Store operating surfaces (V2.3 / V6.0) — counter-first, not a Trading dashboard.
 * Obsolete order / fulfilment / commitments navigation is intentionally absent.
 */
@Composable
fun RetailSurfaceHost(
    companyId: String,
    companyName: String?,
    currencyCode: String,
    moment: BizMomentDto,
    moments: List<BizMomentDto>,
    destination: ShellDestination,
    repo: BusinessRepository,
    onSwitchMoment: (String) -> Unit,
    onCreateAnother: () -> Unit,
    onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Unit,
    onFastSell: () -> Unit,
    onStock: () -> Unit = {},
    onMasterData: () -> Unit,
    onBackToCompany: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var pulseLoading by remember(moment.momentId) { mutableStateOf(true) }
    var salesLabel by remember { mutableStateOf("Not recorded") }
    var cashLabel by remember { mutableStateOf("Not recorded") }
    var collectionsLabel by remember { mutableStateOf("Not recorded") }
    var expensesLabel by remember { mutableStateOf("Not recorded") }
    var receivablesLabel by remember { mutableStateOf("Not recorded") }
    var payablesLabel by remember { mutableStateOf("Not recorded") }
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
                collectionsLabel = moneyLabel(loaded.collections?.amount, loaded.collections?.availability, currencyCode)
                expensesLabel = moneyLabel(loaded.expenses?.amount, loaded.expenses?.availability, currencyCode)
                receivablesLabel = loaded.receivables?.outstandingAmount?.takeIf { it.isNotBlank() }?.let { "$currencyCode $it" }
                    ?: when (loaded.receivables?.availability) {
                        "zero" -> "$currencyCode 0.00"
                        "unavailable", "forbidden" -> "Unavailable"
                        else -> "Not recorded"
                    }
                payablesLabel = loaded.payables?.outstandingAmount?.takeIf { it.isNotBlank() }?.let { "$currencyCode $it" }
                    ?: when (loaded.payables?.availability) {
                        "zero" -> "$currencyCode 0.00"
                        "unavailable", "forbidden" -> "Unavailable"
                        else -> "Not recorded"
                    }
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
                // Soft-fail: counter CTAs remain available.
            }
        pulseLoading = false
    }

    val momentName = moment.displayName?.ifBlank { "Retail Store" } ?: "Retail Store"
    val retailStoryBlocked = BusinessStoryCatalog.isRestaurantOrServices(moment.operatingModel)
    if (showStory && !retailStoryBlocked) {
        BackHandler { showStory = false }
        BusinessStoryHost(
            kind = BusinessStoryKind.RETAIL,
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
                    (companyName?.ifBlank { null } ?: "Company") + " · Retail Store",
                    color = UnifiedObsidian.TextSecondary,
                    fontSize = 11.sp,
                    fontFamily = PlusJakartaSans,
                )
                Text(
                    moment.displayName?.ifBlank { "Retail Store" } ?: "Retail Store",
                    color = UnifiedObsidian.TextPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                    fontFamily = PlusJakartaSans,
                )
            }
            if (pulseLoading) {
                CircularProgressIndicator(color = RetailAccent, strokeWidth = 2.dp, modifier = Modifier.height(16.dp))
            }
        }

        when (destination) {
            ShellDestination.Pulse -> RetailPulseSurface(
                salesLabel = salesLabel,
                cashLabel = cashLabel,
                collectionsLabel = collectionsLabel,
                expensesLabel = expensesLabel,
                receivablesLabel = receivablesLabel,
                payablesLabel = payablesLabel,
                stockLabel = stockLabel,
                loadError = loadError,
                onFastSell = onFastSell,
                onQuickSale = { onQuickAdd(BizQuickAddAction.RECORD_SALE, BizSalePurchaseMode.QUICK_AMOUNT) },
                onItemizedSale = { onQuickAdd(BizQuickAddAction.RECORD_SALE, BizSalePurchaseMode.ITEMIZED) },
                onQuickAdd = onQuickAdd,
                onStock = onStock,
                onMasterData = onMasterData,
            )
            ShellDestination.Moments -> RetailMomentsSurface(
                onQuickAdd = onQuickAdd,
                onMasterData = onMasterData,
                onFastSell = onFastSell,
                onStock = onStock,
            )
            ShellDestination.Life -> RetailLifeSurface(onMasterData = onMasterData, onQuickAdd = onQuickAdd)
            ShellDestination.Memory -> RetailMemorySurface(
                storyBlocked = retailStoryBlocked,
                onOpenStory = { showStory = true },
            )
            ShellDestination.Add -> RetailAddSurface(
                momentName = moment.displayName ?: "Retail",
                onFastSell = onFastSell,
                onQuickAdd = onQuickAdd,
                onStock = onStock,
                onMasterData = onMasterData,
            )
        }

        RetailWorkspaceFooter(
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
private fun RetailPulseSurface(
    salesLabel: String,
    cashLabel: String,
    collectionsLabel: String,
    expensesLabel: String,
    receivablesLabel: String,
    payablesLabel: String,
    stockLabel: String,
    loadError: String?,
    onFastSell: () -> Unit,
    onQuickSale: () -> Unit,
    onItemizedSale: () -> Unit,
    onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Unit,
    onStock: () -> Unit,
    onMasterData: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text("Store Pulse", color = UnifiedObsidian.TextPrimary, fontSize = 27.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text("Stock → sell at counter → collect → replenish.", color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        }

        // Hero Fast Sell — primary counter interaction
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(
                    brush = androidx.compose.ui.graphics.Brush.linearGradient(
                        listOf(Color(0xFF123043), Color(0xFF0A1A22)),
                    ),
                )
                .border(1.dp, RetailAccent.copy(alpha = 0.45f), RoundedCornerShape(20.dp))
                .clickable(onClick = onFastSell)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text("FAST SELL", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text("Serve the next customer.", color = UnifiedObsidian.TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text(
                "Browse categories, build a basket, take payment — ready for the next sale.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 13.sp,
                fontFamily = PlusJakartaSans,
            )
        }

        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            RetailActionTile("Quick Sale", "Amount only", Modifier.weight(1f), onQuickSale)
            RetailActionTile("Itemized sale", "Detailed lines", Modifier.weight(1f), onItemizedSale)
        }

        RetailCard {
            Text("TODAY", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Spacer(Modifier.height(2.dp))
            Text("Sales", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            Text(salesLabel, color = UnifiedObsidian.TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Spacer(Modifier.height(2.dp))
            Text("Cash position", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            Text(cashLabel, color = UnifiedObsidian.TextPrimary, fontSize = 18.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
            Spacer(Modifier.height(2.dp))
            Text("Collections", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            Text(collectionsLabel, color = UnifiedObsidian.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
            Spacer(Modifier.height(2.dp))
            Text("Expenses", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            Text(expensesLabel, color = UnifiedObsidian.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
            loadError?.let {
                Spacer(Modifier.height(2.dp))
                Text(it, color = Color(0xFFFFB4A8), fontSize = 12.sp, fontFamily = PlusJakartaSans)
            }
        }

        RetailCard {
            Text("BALANCES & STOCK", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Spacer(Modifier.height(2.dp))
            Text("Receivables", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            Text(receivablesLabel, color = UnifiedObsidian.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
            Spacer(Modifier.height(2.dp))
            Text("Payables", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            Text(payablesLabel, color = UnifiedObsidian.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
            Spacer(Modifier.height(2.dp))
            Text("On-hand stock", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            Text(stockLabel, color = UnifiedObsidian.TextPrimary, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans)
            Text(
                "Zero / unavailable / not recorded are distinct. No invented margins.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 11.sp,
                fontFamily = PlusJakartaSans,
            )
        }

        RetailCard {
            Text("KEEP MOVING", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    RetailActionTile("Collect", "CollectMoney", Modifier.weight(1f)) { onQuickAdd(BizQuickAddAction.COLLECT_MONEY, null) }
                    RetailActionTile("Buy stock", "RecordPurchase", Modifier.weight(1f)) { onQuickAdd(BizQuickAddAction.RECORD_PURCHASE, null) }
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    RetailActionTile("Expense", "RecordExpense", Modifier.weight(1f)) { onQuickAdd(BizQuickAddAction.RECORD_EXPENSE, null) }
                    RetailActionTile("Return", "ReturnGoods", Modifier.weight(1f)) { onQuickAdd(BizQuickAddAction.RETURN_GOODS, null) }
                }
                RetailActionTile("Unified stock", "Receive · Adjust · Move · Request", Modifier.fillMaxWidth(), onStock)
            }
            Text(
                "Business essentials",
                color = RetailAccent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clickable(onClick = onMasterData).padding(vertical = 4.dp),
            )
        }

        RetailCard {
            Text("NOT IN RETAIL NAV", color = UnifiedObsidian.TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text(
                "Customer orders, purchase orders, fulfilment and commitments are blocked for Retail Store. Historic records stay readable under approved permissions.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
        }
    }
}

@Composable
private fun RetailMomentsSurface(
    onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Unit,
    onMasterData: () -> Unit,
    onFastSell: () -> Unit,
    onStock: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text("Moments", color = UnifiedObsidian.TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text("Operating lists — no obsolete order boards.", color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        }
        RetailActionTile("Fast Sell", "Counter basket", Modifier.fillMaxWidth(), onFastSell)
        RetailActionTile("Unified stock", "Receive · Adjust · Move · Request", Modifier.fillMaxWidth(), onStock)
        RetailActionTile("Money", "Collect / pay", Modifier.fillMaxWidth()) { onQuickAdd(BizQuickAddAction.COLLECT_MONEY, null) }
        RetailActionTile("Returns", "Source-linked ReturnGoods", Modifier.fillMaxWidth()) { onQuickAdd(BizQuickAddAction.RETURN_GOODS, null) }
        RetailActionTile("Catalogue", "Business essentials", Modifier.fillMaxWidth(), onMasterData)
        RetailCard {
            Text("PLANS & TARGETS", color = UnifiedObsidian.TextSecondary, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text(
                "Change-a-plan / Share-update remain gated (B04.3 approval package). No simulated success.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
        }
    }
}

@Composable
private fun RetailLifeSurface(
    onMasterData: () -> Unit,
    onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text("Life", color = UnifiedObsidian.TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text("People, places, and products for this store.", color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        }
        RetailActionTile("Products & categories", "Master data", Modifier.fillMaxWidth(), onMasterData)
        RetailActionTile("Customers & suppliers", "Parties", Modifier.fillMaxWidth(), onMasterData)
        RetailActionTile("Locations", "Floor & warehouse", Modifier.fillMaxWidth(), onMasterData)
        RetailActionTile("Pay someone", "Supplier settlement", Modifier.fillMaxWidth()) { onQuickAdd(BizQuickAddAction.PAY_SOMEONE, null) }
    }
}

@Composable
private fun RetailMemorySurface(
    storyBlocked: Boolean,
    onOpenStory: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Memory", color = UnifiedObsidian.TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
        if (storyBlocked) {
            RetailCard {
                Text("STORY", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
                Text(
                    "Restaurant and Services are outside Retail Story scope.",
                    color = UnifiedObsidian.TextPrimary,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp,
                )
            }
        } else {
            Column(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(UnifiedObsidian.Raised)
                    .border(1.dp, RetailAccent.copy(alpha = 0.45f), RoundedCornerShape(18.dp))
                    .clickable(onClick = onOpenStory)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("STORY", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
                    Text("LIVE", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
                }
                Text(
                    "Generate Business Story →",
                    color = UnifiedObsidian.TextPrimary,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp,
                    fontFamily = PlusJakartaSans,
                )
                Text(
                    "Eight pages · live preview · Retail Store",
                    color = UnifiedObsidian.TextSecondary,
                    fontFamily = PlusJakartaSans,
                    fontSize = 12.sp,
                )
            }
        }
        RetailCard {
            Text(
                "Historical sales, purchases, expenses, returns and stock movements come from server projections. " +
                    "Product performance excludes amount-only Quick Sales. Margin is not shown when cost coverage is insufficient.",
                color = UnifiedObsidian.TextSecondary,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        }
        RetailCard {
            Text("ITEMIZATION COVERAGE", color = RetailAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text(
                "Quick Sale (amount-only) must not invent product quantities or product-level performance. " +
                    "Itemized and Fast Sell lines remain the only product-performance sources.",
                color = UnifiedObsidian.TextSecondary,
                fontSize = 12.sp,
                fontFamily = PlusJakartaSans,
            )
        }
    }
}

@Composable
private fun RetailAddSurface(
    momentName: String,
    onFastSell: () -> Unit,
    onQuickAdd: (BizQuickAddAction?, BizSalePurchaseMode?) -> Unit,
    onStock: () -> Unit,
    onMasterData: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text("Make a move.", color = UnifiedObsidian.TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.Bold, fontFamily = PlusJakartaSans)
            Text("Counter-first actions for $momentName.", color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        }
        RetailActionTile("Fast Sell", "Primary counter path", Modifier.fillMaxWidth(), onFastSell)
        RetailActionTile("Quick Sale", "Value only · RecordSale", Modifier.fillMaxWidth()) {
            onQuickAdd(BizQuickAddAction.RECORD_SALE, BizSalePurchaseMode.QUICK_AMOUNT)
        }
        RetailActionTile("Itemized sale", "Lines · RecordSale", Modifier.fillMaxWidth()) {
            onQuickAdd(BizQuickAddAction.RECORD_SALE, BizSalePurchaseMode.ITEMIZED)
        }
        RetailActionTile("Buy stock", "RecordPurchase", Modifier.fillMaxWidth()) { onQuickAdd(BizQuickAddAction.RECORD_PURCHASE, null) }
        RetailActionTile("Unified stock", "Receive · Adjust · Move", Modifier.fillMaxWidth(), onStock)
        RetailActionTile("All Quick Adds", "Eligible retail commands", Modifier.fillMaxWidth()) { onQuickAdd(null, null) }
        RetailActionTile("Business essentials", "Catalogue & parties", Modifier.fillMaxWidth(), onMasterData)
    }
}

@Composable
private fun RetailWorkspaceFooter(
    moment: BizMomentDto,
    moments: List<BizMomentDto>,
    onSwitchMoment: (String) -> Unit,
    onMasterData: () -> Unit,
    onCreateAnother: () -> Unit,
    onBackToCompany: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (moments.size > 1) {
            Text("Switch Moment", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp, fontFamily = PlusJakartaSans)
            moments.filter {
                it.lifecycleStatus.equals("ACTIVE", ignoreCase = true) || it.momentId == moment.momentId
            }.forEach { m ->
                val selected = m.momentId == moment.momentId
                Text(
                    m.displayName ?: m.momentId,
                    color = if (selected) RetailAccent else UnifiedObsidian.TextPrimary,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (selected) RetailAccent.copy(alpha = 0.12f) else UnifiedObsidian.Raised)
                        .clickable { onSwitchMoment(m.momentId) }
                        .padding(12.dp),
                    fontFamily = PlusJakartaSans,
                )
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Essentials", color = RetailAccent, modifier = Modifier.clickable(onClick = onMasterData).padding(8.dp), fontFamily = PlusJakartaSans)
            Text("New Moment", color = RetailAccent, modifier = Modifier.clickable(onClick = onCreateAnother).padding(8.dp), fontFamily = PlusJakartaSans)
            Text("Company", color = RetailAccent, modifier = Modifier.clickable(onClick = onBackToCompany).padding(8.dp), fontFamily = PlusJakartaSans)
        }
    }
}

@Composable
private fun RetailCard(content: @Composable () -> Unit) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(UnifiedObsidian.Raised)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(18.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
        content = { content() },
    )
}

@Composable
private fun RetailActionTile(title: String, subtitle: String, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(
        modifier
            .clip(RoundedCornerShape(14.dp))
            .background(UnifiedObsidian.Raised)
            .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Text(title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontFamily = PlusJakartaSans, fontSize = 14.sp)
        Text(subtitle, color = UnifiedObsidian.TextSecondary, fontFamily = PlusJakartaSans, fontSize = 11.sp)
    }
}
