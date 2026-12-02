package com.example.momentra.ui.shell.business.shared

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.example.momentra.R
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.ui.shell.business.marketing.ClientMarketingSaveFlow
import com.example.momentra.ui.shell.business.marketing.MarketingClientCaptureSheet
import com.example.momentra.ui.shell.business.marketing.MarketingClientDrafts
import com.example.momentra.ui.shell.business.marketing.MarketingClientModes
import com.example.momentra.ui.shell.business.marketing.MarketingClientValidation
import com.example.momentra.ui.shell.business.marketing.MarketingVariant
import com.example.momentra.ui.shell.business.marketing.recordMarketingClientDraft
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlinx.coroutines.launch

/**
 * Shared chrome host for Trading / Distribution Active kits — masters + Memory story +
 * Activity row Edit/Delete (revise / reverse).
 */
@Composable
fun OperatingChromeSheets(
    model: OperatingProjectionDto,
    companyId: String? = null,
) {
    val theme = remember(
        OperatingChromeState.distributionChrome,
        OperatingChromeState.retailChrome,
        OperatingChromeState.restaurantChrome,
        OperatingChromeState.consumerChrome,
        OperatingChromeState.storyAccent,
        OperatingChromeState.marketingChrome,
        OperatingChromeState.ownMarketingChrome,
        OperatingChromeState.manufacturingStandardChrome,
        OperatingChromeState.manufacturingMtoChrome,
    ) {
        when {
            OperatingChromeState.ownMarketingChrome ->
                com.example.momentra.ui.shell.business.marketing.OwnMarketingSheetTheme.sheet()
            OperatingChromeState.marketingChrome ->
                com.example.momentra.ui.shell.business.marketing.ClientMarketingSheetTheme.sheet()
            OperatingChromeState.consumerChrome -> OperatingSheetTheme(
                accent = Color(0xFF0D9488),
                accentSoft = Color(0xFF84CC16),
                canvas = Color(0xFF042F2E),
                surface = Color(0xFF134E4A),
                inset = Color(0xFF042F2E),
                border = Color(0xFF1E293B),
                ink = Color(0xFFF1F5F9),
                body = Color(0xFF94A3B8),
                warning = Color(0xFFF59E0B),
                negative = Color(0xFFF87171),
            )
            OperatingChromeState.restaurantChrome -> OperatingSheetTheme(
                accent = Color(0xFFEA580C),
                accentSoft = Color(0xFFFCD34D),
                canvas = Color(0xFF1C1917),
                surface = Color(0xFF1C1917),
                inset = Color(0xFF44403C),
                border = Color.White.copy(alpha = 0.08f),
                ink = Color(0xFFFAFAF9),
                body = Color(0xFFA8A29E),
                warning = Color(0xFFF59E0B),
                negative = Color(0xFFF87171),
            )
            OperatingChromeState.retailChrome -> OperatingSheetTheme(
                accent = Color(0xFFF43F5E),
                accentSoft = Color(0xFFFFE4E6),
                canvas = Color(0xFF0B0A1F),
                surface = Color(0xFF1E293B),
                inset = Color(0xFF170D11),
                border = Color(0xFFF43F5E).copy(alpha = 0.40f),
                ink = Color(0xFFF8FAFC),
                body = Color(0xFF94A3B8),
                warning = Color(0xFFF59E0B),
                negative = Color(0xFFEF4444),
            )
            OperatingChromeState.distributionChrome -> {
                // DST-QA / DST-STORY sheet — Dist orange on `#13203A` (parity with DistSheetTheme).
                OperatingSheetTheme(
                    accent = Color(0xFFEA580C),
                    accentSoft = Color(0xFFFFB598),
                    canvas = Color(0xFF13203A),
                    surface = Color(0xFF13203A),
                    inset = Color(0xFF24365A),
                    border = Color(0xFF2A3D63),
                    ink = Color.White,
                    body = Color(0xFF94A4B8),
                    warning = Color(0xFFF59E0B),
                    negative = Color(0xFFF87171),
                )
            }
            else -> OperatingChromeState.storyTheme()
        }
    }
    val scope = rememberCoroutineScope()
    val repo = remember { BusinessSliceRepository() }
    var actionError by remember { mutableStateOf<String?>(null) }

    val mastersTab = OperatingChromeState.mastersOpen
    if (!mastersTab.isNullOrBlank()) {
        val tab = masterTabForLabel(mastersTab)
        val editId = OperatingChromeState.mastersEditId
        OperatingSheetScrim(
            onDismiss = {
                OperatingChromeState.mastersOpen = null
                OperatingChromeState.mastersEditId = null
            },
            accent = theme.accent,
            surface = theme.surface,
            border = theme.border,
        ) {
            OperatingMastersSheet(
                tab = tab,
                model = model,
                context = OperatingMasterContext(
                    // Prefer the moment's projection company — shell `companyId` can be the
                    // viewer's home company when invited into another firm's moment.
                    companyId = model.companyId?.takeIf { it.isNotBlank() } ?: companyId,
                    momentId = OperatingChromeState.momentId,
                    onChanged = {
                        // Drop stale projection peek so Sale/Purchase LOV sees updated SKU prices.
                        OperatingChromeState.momentId?.let { OperatingProjectionCache.invalidate(it) }
                        OperatingChromeState.refresh += 1
                    },
                ),
                theme = theme,
                onClose = {
                    OperatingChromeState.mastersOpen = null
                    OperatingChromeState.mastersEditId = null
                },
                initialForm = if (mastersTab.contains("SKU", ignoreCase = true) ||
                    mastersTab.contains("Create", ignoreCase = true)
                ) {
                    OperatingMasterTab.Catalogue
                } else {
                    null
                },
                initialEditingId = editId,
                marketingTabLabel = mastersTab.takeIf {
                    OperatingChromeState.marketingChrome || OperatingChromeState.ownMarketingChrome
                },
            )
        }
    }

    if (OperatingChromeState.storyConfigOpen) {
        val momentId = OperatingChromeState.momentId
        if (!momentId.isNullOrBlank()) {
            val own = OperatingChromeState.ownMarketingChrome
            val plant = OperatingChromeState.manufacturingStandardChrome
            val job = OperatingChromeState.manufacturingMtoChrome
            val storyTheme = when {
                own -> com.example.momentra.ui.shell.business.marketing.OwnMarketingStoryTheme.sheet()
                plant || job -> OperatingSheetTheme(
                    accent = if (job) Color(0xFFFBBF24) else Color(0xFFF59E0B),
                    accentSoft = Color(0xFFF59E0B),
                    canvas = Color(0xFF090D16),
                    surface = Color(0xFF090D16),
                    inset = Color.Black.copy(alpha = 0.25f),
                    border = Color.White.copy(alpha = 0.08f),
                    ink = Color.White,
                    body = Color(0xFF94A3B8),
                    warning = Color(0xFFF59E0B),
                    negative = Color(0xFFF87171),
                )
                else -> theme
            }
            OperatingSheetScrim(
                onDismiss = { OperatingChromeState.storyConfigOpen = false },
                accent = storyTheme.accent,
                surface = storyTheme.surface,
                border = storyTheme.border,
            ) {
                OperatingStoryConfigSheet(
                    model = model,
                    momentId = momentId,
                    theme = storyTheme,
                    flavor = when {
                        own -> StoryFlavor.MARKETING_OWN
                        plant -> StoryFlavor.MANUFACTURING_STANDARD
                        job -> StoryFlavor.MANUFACTURING_MTO
                        OperatingChromeState.consumerChrome -> StoryFlavor.CONSUMER
                        OperatingChromeState.restaurantChrome -> StoryFlavor.RESTAURANT
                        OperatingChromeState.retailChrome -> StoryFlavor.RETAIL
                        else -> StoryFlavor.DEFAULT
                    },
                    noun = when {
                        own -> "campaign"
                        OperatingChromeState.marketingChrome -> "campaign"
                        plant -> "plant"
                        job -> "job"
                        OperatingChromeState.consumerChrome -> "service"
                        OperatingChromeState.restaurantChrome -> "restaurant"
                        OperatingChromeState.retailChrome -> "retail"
                        OperatingChromeState.distributionChrome -> "distribution"
                        else -> "trading"
                    },
                    chapters = when {
                        own || OperatingChromeState.marketingChrome -> MARKETING_STORY_PAGES
                        plant -> MANUFACTURING_STORY_PAGES
                        job -> MTO_STORY_PAGES
                        OperatingChromeState.consumerChrome -> CONSUMER_STORY_PAGES
                        OperatingChromeState.restaurantChrome -> RESTAURANT_STORY_PAGES
                        OperatingChromeState.retailChrome -> RETAIL_STORY_PAGES
                        OperatingChromeState.distributionChrome -> DISTRIBUTION_STORY_PAGES
                        else -> TRADING_STORY_PAGES
                    },
                    onDismiss = { OperatingChromeState.storyConfigOpen = false },
                )
            }
        } else {
            OperatingChromeState.storyConfigOpen = false
        }
    }

    OperatingChromeState.partsBrowserOpen?.let { kindName ->
        val kind = when (kindName.lowercase()) {
            "materials" -> OperatingBrowserKind.Materials
            "services" -> OperatingBrowserKind.Services
            "batch", "fefo" -> OperatingBrowserKind.Batch
            "orders", "open_orders", "open-orders" -> OperatingBrowserKind.OpenOrders
            else -> OperatingBrowserKind.Parts
        }
        OperatingSheetScrim(
            onDismiss = { OperatingChromeState.partsBrowserOpen = null },
            accent = theme.accent,
            surface = theme.surface,
            border = theme.border,
        ) {
            OperatingPartsBrowserSheet(
                model = model,
                kind = kind,
                theme = theme,
                onAdd = { item ->
                    OperatingChromeState.browserSelection = item.toSelection(kind, model.subtype)
                    OperatingChromeState.partsBrowserOpen = null
                    if (!OperatingChromeState.captureOpen) {
                        OperatingChromeState.quickAddHint =
                            OperatingChromeState.browserSelection?.captureHint
                    }
                },
                onCreateNew = {
                    OperatingChromeState.partsBrowserOpen = null
                    OperatingChromeState.mastersOpen = "Catalogue"
                },
                onDismiss = { OperatingChromeState.partsBrowserOpen = null },
            )
        }
    }

    val editingRow = OperatingChromeState.editing
    if (editingRow != null &&
        OperatingChromeState.reviseCapture == null &&
        OperatingChromeState.reverseConfirm == null
    ) {
        AlertDialog(
            onDismissRequest = { OperatingChromeState.editing = null },
            title = {
                Text(
                    editingRow.title.ifBlank { editingRow.eventType },
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.SemiBold,
                )
            },
            text = {
                Text(
                    listOfNotNull(
                        editingRow.eventType.takeIf { it.isNotBlank() },
                        editingRow.amount?.takeIf { it.isNotBlank() }?.let { "₹$it" },
                        editingRow.counterpartyName?.takeIf { it.isNotBlank() },
                    ).joinToString(" · ").ifBlank { "Edit or reverse this activity row." },
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        val row = OperatingChromeState.editing ?: return@TextButton
                        OperatingChromeState.editing = null
                        when {
                            isMasterLinkedActivity(row, model) -> openMasterEdit(row, model)
                            isRevisableActivity(row) -> OperatingChromeState.reviseCapture = row
                            else -> actionError = "This row cannot be edited here."
                        }
                    },
                ) {
                    Text("Edit", color = theme.accent, fontFamily = PlusJakartaSans)
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        val row = OperatingChromeState.editing ?: return@TextButton
                        OperatingChromeState.editing = null
                        when {
                            isMasterLinkedActivity(row, model) -> openMasterEdit(row, model)
                            isRevisableActivity(row) -> OperatingChromeState.reverseConfirm = row
                            else -> actionError = "This row cannot be reversed."
                        }
                    },
                ) {
                    Text("Delete", color = theme.negative, fontFamily = PlusJakartaSans)
                }
            },
        )
    }

    val reverseRow = OperatingChromeState.reverseConfirm
    if (reverseRow != null) {
        AlertDialog(
            onDismissRequest = { OperatingChromeState.reverseConfirm = null },
            title = {
                Text("Reverse this record?", fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
            },
            text = {
                Text(
                    "“${reverseRow.title}” stays in the timeline as reversed. Money and stock effects are undone — this cannot hard-delete the original.",
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                )
            },
            confirmButton = {
                TextButton(
                    onClick = {
                        val row = OperatingChromeState.reverseConfirm ?: return@TextButton
                        val momentId = OperatingChromeState.momentId
                        if (momentId.isNullOrBlank()) {
                            actionError = "Moment missing."
                            return@TextButton
                        }
                        OperatingChromeState.reverseConfirm = null
                        val manufacturing = com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture
                            .isManufacturing(model.subtype)
                        val consumer = com.example.momentra.ui.shell.business.service.ConsumerCapture
                            .isConsumer(model.subtype)
                        scope.launch {
                            val orderLike = row.eventType.equals("ORDER", ignoreCase = true) ||
                                row.eventType.equals("CUSTOMER_ORDER", ignoreCase = true)
                            val shipment = row.eventType.equals("SHIPMENT", ignoreCase = true)
                            val delivery = row.eventType.equals("DELIVERY", ignoreCase = true)
                            val voidContract = when {
                                orderLike -> com.example.momentra.data.api.OperatingContractBody(orderStatus = "CANCELLED")
                                shipment -> com.example.momentra.data.api.OperatingContractBody(shipmentStatus = "CANCELLED")
                                delivery -> com.example.momentra.data.api.OperatingContractBody(deliveryStatus = "CANCELLED")
                                else -> null
                            }
                            repo.recordOperatingEvent(
                                momentId = momentId,
                                eventType = row.eventType.ifBlank { "SALE" },
                                title = row.title.ifBlank { "Reversed" },
                                amount = "0",
                                note = "Reversed from activity",
                                channelName = row.channelName,
                                counterpartyName = row.counterpartyName,
                                quantity = "0",
                                unit = row.unit,
                                parentEventId = row.parentEventId?.takeIf { it.isNotBlank() },
                                revisesEventId = row.id,
                                activityStatus = "CANCELLED",
                                contract = voidContract,
                                // Optimistic lock when the projection carried a version.
                                expectedVersion = row.version,
                            ).fold(
                                onSuccess = {
                                    OperatingProjectionCache.invalidate(momentId)
                                    OperatingChromeState.refresh += 1
                                },
                                onFailure = {
                                    actionError = if (manufacturing) {
                                        com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture.saveFailureMessage(it)
                                    } else {
                                        it.message ?: "Could not reverse"
                                    }
                                },
                            )
                        }
                    },
                ) {
                    Text("Reverse", color = theme.negative, fontFamily = PlusJakartaSans)
                }
            },
            dismissButton = {
                TextButton(onClick = { OperatingChromeState.reverseConfirm = null }) {
                    Text("Cancel", color = theme.body, fontFamily = PlusJakartaSans)
                }
            },
        )
    }

    val reviseRow = OperatingChromeState.reviseCapture
    if (reviseRow != null) {
        val mode = captureModeForActivity(reviseRow)
        val marketingRevise = OperatingChromeState.marketingChrome || OperatingChromeState.ownMarketingChrome
        if (marketingRevise) {
            val marketingMode = MarketingClientModes.forCode(mode) ?: MarketingClientModes.ACTIVITY
            val mktVariant = if (OperatingChromeState.ownMarketingChrome) MarketingVariant.OWN else MarketingVariant.CLIENT
            val mktTheme = com.example.momentra.ui.shell.business.marketing.MarketingVariantRules.sheetTheme(mktVariant)
            val flow = remember { ClientMarketingSaveFlow() }
            var serverErrors by remember(reviseRow.id) { mutableStateOf<Map<String, String>>(emptyMap()) }
            OperatingSheetScrim(
                onDismiss = { OperatingChromeState.reviseCapture = null },
                accent = mktTheme.accent,
                surface = mktTheme.canvas,
                border = mktTheme.border,
                expandFully = true,
            ) {
                MarketingClientCaptureSheet(
                    mode = marketingMode,
                    model = model,
                    theme = mktTheme,
                    serverErrors = serverErrors,
                    onDirtyChange = {},
                    onValidationFailed = { serverErrors = it },
                    onSave = { values ->
                        val momentId = OperatingChromeState.momentId ?: return@MarketingClientCaptureSheet
                        val key = flow.keyFor(ClientMarketingSaveFlow.scope(marketingMode, momentId))
                        val submission = MarketingClientDrafts.build(values, key)
                        scope.launch {
                            flow.submit(
                                submission,
                                record = { draft -> recordMarketingClientDraft(repo, momentId, draft) },
                                decide = { repo.decideOperatingEvent(momentId, it.eventId, it.decision, it.reason, it.idempotencyKey) },
                            ).fold(
                                onSuccess = {
                                    flow.onSaved(ClientMarketingSaveFlow.scope(marketingMode, momentId))
                                    OperatingProjectionCache.invalidate(momentId)
                                    OperatingChromeState.refresh += 1
                                    OperatingChromeState.reviseCapture = null
                                },
                                onFailure = { e ->
                                    val failure = MarketingClientValidation.failure(e)
                                    serverErrors = failure.fieldErrors.ifEmpty {
                                        failure.message?.let { mapOf("server" to it) }.orEmpty()
                                    }
                                },
                            )
                        }
                    },
                    onClose = { OperatingChromeState.reviseCapture = null },
                    onOpenMasters = { tab -> OperatingChromeState.mastersOpen = tab },
                    onBrowseServices = {},
                    seedActivity = reviseRow,
                    variant = mktVariant,
                )
            }
        } else {
        val variant = when {
            OperatingChromeState.consumerChrome -> "service"
            OperatingChromeState.restaurantChrome -> "restaurant"
            OperatingChromeState.retailChrome -> "" // subtype drives roseSheet / lovTrade
            OperatingChromeState.distributionChrome -> "distribution"
            else -> "trading"
        }
        OperatingSheetScrim(
            onDismiss = { OperatingChromeState.reviseCapture = null },
            accent = theme.accent,
            surface = theme.surface,
            border = theme.border,
            expandFully = true,
        ) {
            OperatingCaptureSheet(
                title = "Edit ${reviseRow.eventType.lowercase().replaceFirstChar { it.titlecase() }}",
                icon = R.drawable.qa_receipt,
                eventType = reviseRow.eventType.ifBlank { mode },
                mode = mode,
                model = model,
                variant = variant,
                seed = reviseRow,
                onDismiss = { OperatingChromeState.reviseCapture = null },
                onSubmit = { draft ->
                    val momentId = OperatingChromeState.momentId
                        ?: throw IllegalStateException("Moment missing")
                    val manufacturing = com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture
                        .isManufacturing(model.subtype)
                    val target = draft.revisesEventId ?: reviseRow.id
                    val consumer = com.example.momentra.ui.shell.business.service.ConsumerCapture
                        .isConsumer(model.subtype)
                    val result = repo.recordOperatingEvent(
                        momentId = momentId,
                        eventType = draft.eventType,
                        title = draft.title,
                        amount = draft.amount,
                        note = draft.note,
                        channelName = draft.channelName,
                        counterpartyName = draft.counterpartyName,
                        paymentStatus = draft.paymentStatus,
                        occurredAt = draft.occurredAt,
                        quantity = draft.quantity,
                        unit = draft.unit,
                        // Manufacturing: a revision never re-parents onto itself.
                        parentEventId = if (manufacturing) draft.parentEventId?.takeUnless { it == target } else draft.parentEventId,
                        revisesEventId = target,
                        dueAt = draft.dueAt,
                        contract = draft.contract,
                        lines = draft.lines,
                        activityStatus = draft.activityStatus,
                        rejectedQuantity = if (manufacturing) draft.rejectedQuantity else null,
                        expectedVersion = draft.expectedVersion
                            ?: if ((manufacturing || consumer) && target == reviseRow.id) reviseRow.version else null,
                    )
                    result.exceptionOrNull()?.let { failure ->
                        // 409 (version conflict / void child block): clean copy; other failures keep field errors.
                        if (manufacturing && failure is com.example.momentra.data.api.ApiResultException.Conflict) {
                            throw IllegalStateException(
                                com.example.momentra.ui.shell.business.manufacturing.ManufacturingCapture.saveFailureMessage(failure),
                                failure,
                            )
                        }
                    }
                    result.getOrThrow()
                    OperatingProjectionCache.invalidate(momentId)
                    OperatingChromeState.refresh += 1
                    OperatingChromeState.reviseCapture = null
                },
            )
        }
        }
    }

    actionError?.let { msg ->
        AlertDialog(
            onDismissRequest = { actionError = null },
            title = { Text("Couldn’t update", fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold) },
            text = { Text(msg, fontFamily = PlusJakartaSans, fontSize = 13.sp) },
            confirmButton = {
                TextButton(onClick = { actionError = null }) {
                    Text("OK", color = theme.accent, fontFamily = PlusJakartaSans)
                }
            },
        )
    }
}

private fun isRevisableActivity(row: OperatingActivityDto): Boolean {
    val type = row.eventType.uppercase()
    if (type == "REVERSAL" || type == "CORRECTION") return false
    val marketing = OperatingChromeState.marketingChrome || OperatingChromeState.ownMarketingChrome
  if (marketing) {
        return type in setOf(
            "ACTIVITY", "PROGRESS", "SPEND", "VENDOR_COST", "PAYMENT", "RESULT",
            "INVOICE", "SALE", "COLLECTION", "REVISION", "BUDGET", "TARGET",
            "UPDATE", "ISSUE", "APPROVAL",
        )
    }
    return type in setOf(
        "SALE", "PURCHASE", "SPEND", "PAYMENT", "COLLECTION", "STOCK",
        "ORDER", "CUSTOMER_ORDER", "SHIPMENT", "DELIVERY", "RETURN", "UPDATE", "ISSUE",
        "SERVICE", "APPOINTMENT", "BUDGET", "TARGET",
        "PRODUCTION",
    )
}

private fun isMasterLinkedActivity(row: OperatingActivityDto, model: OperatingProjectionDto): Boolean {
    val type = row.eventType.uppercase()
    if (type !in setOf("UPDATE", "SKU", "PRODUCT", "MASTERS")) return false
    val name = row.title.trim().lowercase()
    if (name.isEmpty()) return false
    return model.masters.orEmpty().any {
        it.name.trim().equals(row.title.trim(), ignoreCase = true) &&
            it.kind.uppercase() in setOf("PRODUCT", "SKU", "PART", "MATERIAL", "SERVICE")
    }
}

private fun openMasterEdit(row: OperatingActivityDto, model: OperatingProjectionDto) {
    val master = model.masters.orEmpty().firstOrNull {
        it.name.trim().equals(row.title.trim(), ignoreCase = true) &&
            it.kind.uppercase() in setOf("PRODUCT", "SKU", "PART", "MATERIAL", "SERVICE")
    }
    OperatingChromeState.mastersEditId = master?.id
    OperatingChromeState.mastersOpen = "Catalogue"
}

private fun captureModeForActivity(row: OperatingActivityDto): String {
    val type = row.eventType.uppercase()
    val marketing = OperatingChromeState.marketingChrome || OperatingChromeState.ownMarketingChrome
    if (marketing) {
        return MarketingClientModes.forCode(type) ?: when (type) {
            "VENDOR_COST" -> MarketingClientModes.SPEND
            else -> type
        }
    }
    return when (type) {
        "SPEND" -> "SPEND"
        "PAYMENT" -> "PAYMENT"
        "COLLECTION" -> "COLLECTION"
        "PURCHASE", "VENDOR" -> "PURCHASE"
        "STOCK", "TRANSFER" -> "STOCK"
        "ORDER", "CUSTOMER_ORDER", "PURCHASE_ORDER" -> "ORDER"
        "SHIPMENT", "DELIVERY" -> "SHIPMENT"
        "RETURN" -> "RETURN"
        "ISSUE" -> "ISSUE"
        "SERVICE" -> "SERVICE"
        "APPOINTMENT" -> "APPOINTMENT"
        "BUDGET" -> "BUDGET"
        "TARGET" -> "TARGET"
        else -> "SALE"
    }
}

private fun masterTabForLabel(label: String): OperatingMasterTab {
    val key = label.trim().lowercase()
    return when {
        key.contains("invite") || key.contains("qr") -> OperatingMasterTab.Invite
        key.contains("price") -> OperatingMasterTab.PriceLists
        key.contains("warehouse") || key.contains("location") || key.contains("route") ->
            OperatingMasterTab.Locations
        key.contains("catalogue") || key.contains("sku") || key.contains("product") ->
            OperatingMasterTab.Catalogue
        else -> OperatingMasterTab.Principals
    }
}
