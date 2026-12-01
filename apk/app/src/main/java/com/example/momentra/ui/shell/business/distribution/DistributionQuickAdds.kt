package com.example.momentra.ui.shell.business.distribution

import androidx.compose.foundation.clickable
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.font.FontWeight
import com.example.momentra.R
import com.example.momentra.data.api.OperatingMasterBody
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.shared.BusinessMomentFamilyConfig
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.shared.OperatingCaptureSheet
import com.example.momentra.ui.shell.business.shared.OperatingChromeState
import com.example.momentra.ui.shell.business.shared.OperatingSheetScrim
import com.example.momentra.ui.shell.business.shared.OperatingQaController
import com.example.momentra.ui.shell.business.shared.OperatingQaOverlay
import com.example.momentra.ui.shell.business.shared.OperatingQaState
import com.example.momentra.ui.shell.business.shared.OperatingQaStates
import kotlinx.coroutines.async
import kotlinx.coroutines.launch
import androidx.compose.runtime.rememberCoroutineScope
import com.example.momentra.ui.theme.PlusJakartaSans

data class DistributionEventDraft(
    val eventType: String,
    val title: String,
    val amount: String?,
    val note: String?,
    val channelName: String?,
    val counterpartyName: String?,
    val paymentStatus: String?,
    val occurredAt: String? = null,
    val quantity: String? = null,
    val unit: String? = null,
    val unitPrice: String? = null,
    val itemName: String? = null,
    val parentEventId: String? = null,
    val revisesEventId: String? = null,
    val masterKind: String? = null,
    val conversionToBase: String? = null,
    val dueAt: String? = null,
    val contract: com.example.momentra.data.api.OperatingContractBody? = null,
    val masterId: String? = null,
    val masterGstApplicable: String? = null,
    val masterGstClassification: String? = null,
    val masterGstRate: String? = null,
    val masterPriceIncludesGst: String? = null,
    val masterSalePriceIncludesGst: String? = null,
    val masterPurchasePriceIncludesGst: String? = null,
    val masterPurchasePrice: String? = null,
    val masterGstEffectiveFrom: String? = null,
    val masterHsn: String? = null,
    val masterGstRegistration: String? = null,
    val masterBusinessState: String? = null,
    val masterBillingState: String? = null,
    val masterDeliveryState: String? = null,
    val masterGstin: String? = null,
    val lines: List<com.example.momentra.data.api.OperatingLineBody>? = null,
    /** Draft-scoped Idempotency-Key: reused across retries so a timeout cannot double-post. */
    val idempotencyKey: String? = null,
)

private enum class DistributionSheet(
    val title: String,
    val eventType: String,
) {
    SALE("Record Sale", "SALE"),
    PURCHASE("Record Purchase", "PURCHASE"),
    SPEND("Record Expense", "SPEND"),
    PAYMENT("Record Payment", "PAYMENT"),
    COLLECTION("Money collection", "COLLECTION"),
    BUDGET("Revise Budget", "BUDGET"),
    UPDATE("Post Update", "UPDATE"),
    ISSUE("Report Issue", "ISSUE"),
    STOCK("Stock / Availability Update", "STOCK"),
    ORDER("Order / Dispatch Update", "ORDER"),
    SHIPMENT("Delivery Update", "SHIPMENT"),
    RETURN("Return / Credit Note", "RETURN"),
    REIMBURSE("Record Reimbursement", "PAYMENT"),
    PERSON("Add or invite person", "UPDATE"),
    ROLE("Add or invite person", "UPDATE"),
    INVITE("Add or invite person", "UPDATE"),
    SUPPLIER("Add Principal / Supplier", "UPDATE"),
    HOLD("Hold / release order", "ORDER"),
    TRANSFER("Transfer stock", "STOCK"),
    REPRINT("Reprint invoice / challan", "SALE"),
}

@Composable
fun DistributionQuickAddHub(
    model: OperatingProjectionDto,
    onRecord: suspend (DistributionEventDraft) -> Unit,
    onDecide: suspend (String, String) -> Unit,
    momentId: String? = null,
) {
    val allowed = model.quickAdds.map { it.code }.toSet()
    var sheet by remember { mutableStateOf<DistributionSheet?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var approvalOpen by remember { mutableStateOf(false) }
    val qa = remember { OperatingQaController() }
    val hubScope = rememberCoroutineScope()
    val theme = remember {
        com.example.momentra.ui.shell.business.shared.OperatingV12Theme.distributionForScreen(
            com.example.momentra.ui.shell.business.shared.OperatingTab.QUICK_ADD,
        )
    }
    fun resolveSheet(code: String): DistributionSheet? {
        val hint = code.uppercase()
        return DistributionSheet.entries.firstOrNull { it.captureMode == hint || it.name == hint }
            ?: when (hint) {
                "SHIPMENT", "DELIVERY" -> DistributionSheet.SHIPMENT
                "STOCK" -> DistributionSheet.STOCK
                "BUDGET", "TARGET" -> DistributionSheet.BUDGET
                "SALE" -> DistributionSheet.SALE
                "PURCHASE" -> DistributionSheet.PURCHASE
                "COLLECTION" -> DistributionSheet.COLLECTION
                "PAYMENT" -> DistributionSheet.PAYMENT
                "SPEND", "EXPENSE" -> DistributionSheet.SPEND
                "ORDER" -> DistributionSheet.ORDER
                "UPDATE", "ISSUE" -> DistributionSheet.UPDATE
                "RETURN" -> DistributionSheet.RETURN
                "HOLD" -> DistributionSheet.HOLD
                "TRANSFER" -> DistributionSheet.TRANSFER
                "REPRINT" -> DistributionSheet.REPRINT
                "APPROVAL", "REIMBURSE" -> null // handled via approvalOpen
                else -> null
            }
    }

    fun openFromCode(code: String) {
        if (code.equals("APPROVAL", ignoreCase = true) || code.equals("REIMBURSE", ignoreCase = true)) {
            approvalOpen = true
        } else {
            qa.reset()
            sheet = resolveSheet(code) ?: DistributionSheet.UPDATE
        }
    }

    LaunchedEffect(momentId) {
        val pending = momentId?.let { BusinessMomentFamilyConfig.consumePendingQuickAdd(it) }
        if (!pending.isNullOrBlank()) openFromCode(pending)
    }
    LaunchedEffect(OperatingChromeState.quickAddHint) {
        val hint = OperatingChromeState.quickAddHint ?: return@LaunchedEffect
        OperatingChromeState.quickAddHint = null
        // Replace open capture (Sale → Return); never assign null on a miss.
        openFromCode(hint)
    }
    Box(Modifier.fillMaxSize()) {
        Column(
            Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            com.example.momentra.ui.shell.business.shared.OperatingV12HubScreen(
                model = model,
                theme = theme,
                onCapture = { code -> openFromCode(code) },
                onOpenMasters = { tabName -> OperatingChromeState.mastersOpen = tabName },
            )
            if (error != null) {
                Text(error ?: "", color = Color(0xFFF87171), fontFamily = PlusJakartaSans, fontSize = 13.sp)
            }
            Text(
                "Review approvals",
                color = DistAccent,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.clickable { approvalOpen = true }.padding(vertical = 4.dp),
            )
        }
        val createMaster: suspend (String, String, String?, String?) -> Unit = { kind, name, unit, conversion ->
            val companyId = model.companyId?.takeIf { it.isNotBlank() }
            val tableKinds = setOf(
                "BUYER", "CUSTOMER", "SUPPLIER", "DEALER", "PRINCIPAL", "VENDOR",
                "PRODUCT", "SKU", "WAREHOUSE", "LOCATION", "UOM", "CHANNEL",
            )
            if (companyId != null && kind.uppercase() in tableKinds) {
                val result = BusinessSliceRepository().createMaster(
                    companyId,
                    OperatingMasterBody(
                        kind = kind.uppercase(),
                        name = name,
                        momentId = momentId ?: OperatingChromeState.momentId,
                        unit = unit,
                        conversionToBase = conversion,
                    ),
                )
                if (result.isFailure) throw result.exceptionOrNull() ?: IllegalStateException("Could not create master")
            } else {
                onRecord(
                    DistributionEventDraft(
                        eventType = "UPDATE",
                        title = name,
                        amount = null,
                        note = null,
                        channelName = null,
                        counterpartyName = null,
                        paymentStatus = null,
                        unit = unit,
                        itemName = name,
                        masterKind = kind,
                        conversionToBase = conversion,
                    ),
                )
            }
        }

        suspend fun submitDraft(draft: DistributionEventDraft, dismiss: () -> Unit) {
            // DST/TRD QA (`71:17930`): Saving card; "Back to hub" lets the save finish in the
            // background and the Saved toast (`34:16855`) lands on the hub.
            qa.overlay = OperatingQaState.Saving
            qa.backgrounded = false
            val job = hubScope.async { runCatching { onRecord(draft) } }
            hubScope.launch {
                val result = job.await()
                result
                    .onSuccess {
                        val stillOpen = !qa.backgrounded
                        qa.reset()
                        error = null
                        if (stillOpen) dismiss()
                        OperatingQaStates.showSaved(DistBrand)
                    }
                    .onFailure {
                        if (qa.backgrounded) {
                            qa.reset()
                            error = it.message ?: "Could not save"
                        } else {
                            qa.overlay = OperatingQaStates.stateForFailure(it.message)
                        }
                    }
            }
            job.await().getOrThrow()
        }

        val open = sheet
        if (open != null) {
            OperatingSheetScrim(onDismiss = { qa.requestDismiss { sheet = null } }, accent = DistBrand, surface = DistQaSheet, border = Color.White.copy(alpha = 0.08f), expandFully = true) {
                OperatingCaptureSheet(
                    title = open.title,
                    icon = open.hubIcon,
                    eventType = open.eventType,
                    mode = open.captureMode,
                    model = model,
                    channelLabel = when (open.captureMode) {
                        "SALE" -> "Sales channel"
                        "COLLECTION" -> "Buyer / dealer"
                        else -> "Channel"
                    },
                    variant = "distribution",
                    onDismiss = { qa.requestDismiss { sheet = null } },
                    onSubmit = { draft ->
                        submitDraft(draft.toDistribution()) { sheet = null }
                    },
                    onDecide = onDecide,
                    onCreateMaster = if ("UPDATE" in allowed) createMaster else null,
                    onDirtyChange = { qa.dirty = it },
                    onValidationFailed = { qa.overlay = OperatingQaState.Validation },
                )
            }
        }
        if (approvalOpen) {
            OperatingSheetScrim(onDismiss = { approvalOpen = false }, accent = DistBrand, surface = DistQaSheet, border = Color.White.copy(alpha = 0.08f), expandFully = true) {
                OperatingCaptureSheet(
                    title = "Review Approval",
                    icon = R.drawable.qa_shield,
                    eventType = "APPROVAL",
                    mode = "APPROVAL",
                    model = model,
                    variant = "distribution",
                    onDismiss = { approvalOpen = false },
                    onSubmit = { draft ->
                        submitDraft(draft.toDistribution()) { approvalOpen = false }
                    },
                    onDecide = onDecide,
                )
            }
        }

        qa.overlay?.let { state ->
            OperatingQaOverlay(
                state = state,
                onSecondary = { qa.onSecondary() },
                onPrimary = {
                    qa.onPrimary {
                        sheet = null
                        approvalOpen = false
                    }
                },
            )
        }
    }
}

private val DistributionSheet.hubIcon: Int
    get() = when (this) {
        DistributionSheet.SALE -> R.drawable.qa_receipt
        DistributionSheet.PURCHASE -> R.drawable.qa_wallet
        DistributionSheet.PAYMENT, DistributionSheet.REIMBURSE -> R.drawable.qa_credit_card
        DistributionSheet.COLLECTION, DistributionSheet.RETURN -> R.drawable.qa_arrow_left_right
        DistributionSheet.SPEND, DistributionSheet.BUDGET -> R.drawable.qa_budget
        DistributionSheet.UPDATE -> R.drawable.qa_message
        DistributionSheet.ISSUE -> R.drawable.qa_alert
        DistributionSheet.STOCK -> R.drawable.qa_package
        DistributionSheet.ORDER -> R.drawable.qa_clipboard
        DistributionSheet.SHIPMENT -> R.drawable.qa_shipment
        DistributionSheet.PERSON -> R.drawable.qa_user_plus
        DistributionSheet.ROLE -> R.drawable.qa_users
        DistributionSheet.INVITE -> R.drawable.qa_qr
        DistributionSheet.SUPPLIER -> R.drawable.qa_network
        DistributionSheet.HOLD -> R.drawable.qa_shield
        DistributionSheet.TRANSFER -> R.drawable.qa_shipment
        DistributionSheet.REPRINT -> R.drawable.qa_receipt
    }

private val DistributionSheet.captureMode: String
    get() = when (this) {
        DistributionSheet.SALE -> "SALE"
        DistributionSheet.PURCHASE -> "PURCHASE"
        DistributionSheet.SPEND -> "SPEND"
        DistributionSheet.PAYMENT -> "PAYMENT"
        DistributionSheet.COLLECTION -> "COLLECTION"
        DistributionSheet.BUDGET -> "BUDGET"
        DistributionSheet.UPDATE -> "UPDATE"
        DistributionSheet.ISSUE -> "ISSUE"
        DistributionSheet.STOCK -> "STOCK"
        DistributionSheet.ORDER -> "ORDER"
        DistributionSheet.SHIPMENT -> "SHIPMENT"
        DistributionSheet.RETURN -> "RETURN"
        DistributionSheet.REIMBURSE -> "REIMBURSE"
        DistributionSheet.PERSON -> "PERSON"
        DistributionSheet.ROLE -> "ROLE"
        DistributionSheet.INVITE -> "INVITE"
        DistributionSheet.SUPPLIER -> "SUPPLIER"
        DistributionSheet.HOLD -> "HOLD"
        DistributionSheet.TRANSFER -> "TRANSFER"
        DistributionSheet.REPRINT -> "REPRINT"
    }

internal fun OperatingCaptureDraft.toDistribution() = DistributionEventDraft(
    eventType = eventType,
    title = title,
    amount = amount,
    note = note,
    channelName = channelName,
    counterpartyName = counterpartyName,
    paymentStatus = paymentStatus,
    occurredAt = occurredAt,
    quantity = quantity,
    unit = unit,
    unitPrice = unitPrice,
    itemName = itemName,
    parentEventId = parentEventId,
    revisesEventId = revisesEventId,
    masterKind = masterKind,
    conversionToBase = conversionToBase,
    dueAt = dueAt,
    contract = contract,
    masterId = masterId,
    masterGstApplicable = masterGstApplicable,
    masterGstClassification = masterGstClassification,
    masterGstRate = masterGstRate,
    masterPriceIncludesGst = masterPriceIncludesGst,
    masterSalePriceIncludesGst = masterSalePriceIncludesGst,
    masterPurchasePriceIncludesGst = masterPurchasePriceIncludesGst,
    masterPurchasePrice = masterPurchasePrice,
    masterGstEffectiveFrom = masterGstEffectiveFrom,
    masterHsn = masterHsn,
    masterGstRegistration = masterGstRegistration,
    masterBusinessState = masterBusinessState,
    masterBillingState = masterBillingState,
    masterDeliveryState = masterDeliveryState,
    masterGstin = masterGstin,
    lines = lines,
    idempotencyKey = idempotencyKey,
)
