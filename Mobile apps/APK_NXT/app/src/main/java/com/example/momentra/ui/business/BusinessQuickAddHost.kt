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
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.repository.BusinessRepository
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.UnifiedObsidian
import kotlinx.coroutines.launch
import java.util.UUID

/**
 * Typed Quick Add chooser + action form. Does not collapse industries into one expense form.
 * GST fields only for eligible sale/purchase/order actions (B03 §11).
 */
@Composable
fun BusinessQuickAddHost(
    companyId: String,
    momentId: String,
    momentType: String?,
    companyName: String?,
    repo: BusinessRepository = remember { BusinessRepository() },
    initialAction: BizQuickAddAction? = null,
    onBack: () -> Unit,
    onOpenMasterData: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    val actions = remember(momentType) { BusinessCommandEligibility.quickAddsFor(momentType) }
    var selected by remember(initialAction, momentType) {
        mutableStateOf(
            initialAction?.takeIf { BusinessCommandEligibility.isEligible(momentType, it) },
        )
    }
    var amount by remember { mutableStateOf("") }
    var notes by remember { mutableStateOf("") }
    var partyLabel by remember { mutableStateOf<String?>(null) }
    var partyId by remember { mutableStateOf<String?>(null) }
    var productLabel by remember { mutableStateOf<String?>(null) }
    var productId by remember { mutableStateOf<String?>(null) }
    var accountLabel by remember { mutableStateOf<String?>(null) }
    var accountId by remember { mutableStateOf<String?>(null) }
    var showPicker by remember { mutableStateOf<String?>(null) }
    var showMore by remember { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }
    var saved by remember { mutableStateOf(false) }
    var banner by remember { mutableStateOf<String?>(null) }
    var idem by remember { mutableStateOf(UUID.randomUUID().toString()) }

    Column(
        modifier
            .fillMaxSize()
            .background(UnifiedObsidian.Canvas)
            .imePadding(),
    ) {
        BizSetupTopBar(
            title = selected?.title ?: "Quick Add",
            onBack = {
                if (showPicker != null) showPicker = null
                else if (selected != null) {
                    selected = null
                    saved = false
                    banner = null
                } else onBack()
            },
            onClose = onBack,
        )

        if (showPicker != null) {
            val kind = showPicker!!
            BusinessSearchablePickerSheet(
                title = when (kind) {
                    "party" -> "Select party"
                    "product" -> "Select product"
                    else -> "Select account"
                },
                companyId = companyId,
                search = { q ->
                    when (kind) {
                        "party" -> repo.searchParties(companyId, momentId, q = q.ifBlank { null })
                            .getOrElse { emptyList() }
                            .map {
                                BizPickerItem(
                                    it.partyId,
                                    it.displayName ?: "Party",
                                    (it.roles ?: emptyList()).joinToString(),
                                    it.companyId ?: companyId,
                                )
                            }
                        "product" -> repo.searchProducts(companyId, momentId, q = q.ifBlank { null })
                            .getOrElse { emptyList() }
                            .map {
                                BizPickerItem(
                                    it.productId,
                                    it.displayName ?: "Product",
                                    it.skuCode.orEmpty(),
                                    it.companyId ?: companyId,
                                )
                            }
                        else -> repo.listAccounts(companyId).getOrElse { emptyList() }
                            .filter {
                                q.isBlank() ||
                                    it.displayName.orEmpty().contains(q, true) ||
                                    it.accountCode.orEmpty().contains(q, true)
                            }
                            .map {
                                BizPickerItem(
                                    it.companyAccountId,
                                    it.displayName ?: it.accountCode ?: "Account",
                                    it.accountClass.orEmpty(),
                                    companyId,
                                )
                            }
                    }
                },
                onSelect = { item ->
                    when (kind) {
                        "party" -> {
                            partyId = item.id
                            partyLabel = item.title
                        }
                        "product" -> {
                            productId = item.id
                            productLabel = item.title
                        }
                        else -> {
                            accountId = item.id
                            accountLabel = item.title
                        }
                    }
                    showPicker = null
                },
                onInlineAdd = onOpenMasterData,
                onBack = { showPicker = null },
                onClose = { showPicker = null },
            )
            return
        }

        Column(
            Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(companyName ?: "Company", color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
            if (selected == null) {
                Text("Make a move.", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 24.sp)
                Text("What happened in your business today?", color = UnifiedObsidian.TextSecondary, fontSize = 13.sp)
                if (actions.isEmpty()) {
                    Text(
                        "No Quick Adds for this Moment type yet, or Moment is not active.",
                        color = UnifiedObsidian.TextSecondary,
                    )
                } else if (momentType.equals("TRADING_DISTRIBUTION", ignoreCase = true)) {
                    fun pickAction(action: BizQuickAddAction) {
                        selected = action
                        saved = false
                        banner = null
                        idem = UUID.randomUUID().toString()
                    }
                    val heroActions = actions.filter {
                        it == BizQuickAddAction.RECORD_SALE || it == BizQuickAddAction.RECORD_PURCHASE
                    }
                    val moneyActions = actions.filter {
                        it == BizQuickAddAction.COLLECT_MONEY ||
                            it == BizQuickAddAction.PAY_SOMEONE ||
                            it == BizQuickAddAction.RECORD_EXPENSE
                    }
                    val opsActions = actions.filterNot { it in heroActions || it in moneyActions }

                    if (heroActions.isNotEmpty()) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            heroActions.forEach { action ->
                                val tint = if (action == BizQuickAddAction.RECORD_SALE) {
                                    MomentraTokens.Business
                                } else {
                                    MomentraTokens.Signal.Warning
                                }
                                Column(
                                    Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(tint.copy(alpha = 0.14f))
                                        .border(1.dp, tint.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
                                        .clickable { pickAction(action) }
                                        .padding(14.dp),
                                    verticalArrangement = Arrangement.spacedBy(4.dp),
                                ) {
                                    Text(action.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                                    Text(action.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 11.sp)
                                }
                            }
                        }
                    }

                    if (moneyActions.isNotEmpty()) {
                        Text("Manage your money", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        moneyActions.forEach { action ->
                            Column(
                                Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(UnifiedObsidian.Raised)
                                    .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
                                    .clickable { pickAction(action) }
                                    .padding(14.dp),
                            ) {
                                Text(action.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                                Text(action.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                            }
                        }
                    }

                    if (opsActions.isNotEmpty()) {
                        Text("Orders & products", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        opsActions.forEach { action ->
                            Column(
                                Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(16.dp))
                                    .background(UnifiedObsidian.Raised)
                                    .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
                                    .clickable { pickAction(action) }
                                    .padding(14.dp),
                            ) {
                                Text(action.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                                Text(action.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                            }
                        }
                    }
                } else {
                    actions.forEach { action ->
                        Column(
                            Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(UnifiedObsidian.Raised)
                                .border(1.dp, UnifiedObsidian.Border, RoundedCornerShape(16.dp))
                                .clickable {
                                    selected = action
                                    saved = false
                                    banner = null
                                    idem = UUID.randomUUID().toString()
                                }
                                .padding(14.dp),
                        ) {
                            Text(action.title, color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold)
                            Text(action.subtitle, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
                        }
                    }
                }
                Text("Your business essentials", color = UnifiedObsidian.TextPrimary, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                MomentraSecondaryButton(label = "Manage master data", onClick = onOpenMasterData)
            } else {
                val action = selected!!
                Text(action.subtitle, color = UnifiedObsidian.TextSecondary)
                BizSetupField(
                    label = "Amount",
                    value = amount,
                    onValueChange = { amount = it.filter { ch -> ch.isDigit() || ch == '.' } },
                    placeholder = "0.00",
                )
                pickerRow("Party", partyLabel ?: "Select party") { showPicker = "party" }
                pickerRow("Product", productLabel ?: "Select product") { showPicker = "product" }
                pickerRow("Account", accountLabel ?: "Select account") { showPicker = "account" }
                if (BusinessCommandEligibility.showGstFields(action)) {
                    Text(
                        "GST / tax fields appear here for sale, purchase, and order workflows only.",
                        color = MomentraTokens.Business,
                        fontSize = 12.sp,
                    )
                } else {
                    Text(
                        "GST rate inputs are not used for ${action.title}.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 12.sp,
                    )
                }
                if (action.isPhysicalMovement) {
                    Text(
                        "Physical movement is separate from commercial posting — stock effect only when commanded.",
                        color = UnifiedObsidian.TextSecondary,
                        fontSize = 12.sp,
                    )
                }
                if (showMore) {
                    BizSetupField(
                        label = "Notes",
                        value = notes,
                        onValueChange = { notes = it },
                        placeholder = "Description",
                        singleLine = false,
                    )
                } else {
                    MomentraSecondaryButton(label = "More details", onClick = { showMore = true })
                }
                banner?.let {
                    Text(
                        it,
                        color = if (saved) MomentraTokens.Business else MomentraTokens.Signal.Error,
                        fontSize = 13.sp,
                    )
                }
                fun submit() {
                    if (amount.isBlank()) {
                        banner = "Enter an amount"
                        return
                    }
                    if (!BusinessCommandEligibility.isEligible(momentType, action)) {
                        banner = "Action not eligible for this Moment type."
                        return
                    }
                    when (action) {
                        BizQuickAddAction.RECORD_SALE,
                        BizQuickAddAction.RECORD_PURCHASE,
                        BizQuickAddAction.CUSTOMER_ORDER,
                        BizQuickAddAction.SUPPLIER_ORDER,
                        -> if (partyId.isNullOrBlank()) {
                            banner = "Select a party"
                            return
                        }
                        BizQuickAddAction.RECORD_EXPENSE -> if (accountId.isNullOrBlank() && partyId.isNullOrBlank()) {
                            banner = "Select a financial account (or party for payable expense)"
                            return
                        }
                        else -> Unit
                    }
                    scope.launch {
                        saving = true
                        banner = null
                        val payload = buildMap<String, Any?> {
                            put("amount", amount)
                            put("currencyCode", "INR")
                            partyId?.let { put("partyId", it) }
                            productId?.let { put("productId", it) }
                            accountId?.let { put("companyAccountId", it) }
                            if (notes.isNotBlank()) {
                                put("notes", notes)
                                if (action == BizQuickAddAction.RECORD_EXPENSE) put("description", notes)
                            }
                            if (action == BizQuickAddAction.RECORD_SALE || action == BizQuickAddAction.RECORD_PURCHASE) {
                                put("taxTreatment", "NOT_RECORDED")
                            }
                        }
                        val result = repo.postCommand(
                            commandType = action.commandType,
                            companyId = companyId,
                            momentId = momentId,
                            payload = payload,
                            idempotencyKey = idem,
                            clientCommandId = idem,
                        )
                        saving = false
                        result.onSuccess {
                            saved = true
                            banner = "Saved — authoritative server confirmation."
                        }.onFailure { e ->
                            // Preserve draft + stable idempotency key for retry.
                            banner = e.message ?: "Save failed"
                        }
                    }
                }

                MomentraPrimaryButton(
                    label = when {
                        saving -> "Saving…"
                        saved -> "Saved"
                        else -> "Save"
                    },
                    enabled = !saving && !saved,
                    loading = saving,
                    onClick = { submit() },
                )
                if (!saved) {
                    MomentraSecondaryButton(
                        label = "Retry with same submission id",
                        enabled = !saving && banner != null,
                        onClick = { submit() },
                    )
                }
            }
        }
    }
}

@Composable
private fun pickerRow(label: String, value: String, onClick: () -> Unit) {
    Column(Modifier.fillMaxWidth()) {
        Text(label, color = UnifiedObsidian.TextSecondary, fontSize = 12.sp)
        Spacer(Modifier.height(6.dp))
        Text(
            value,
            color = UnifiedObsidian.TextPrimary,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(UnifiedObsidian.Control)
                .clickable(onClick = onClick)
                .padding(14.dp),
        )
    }
}
