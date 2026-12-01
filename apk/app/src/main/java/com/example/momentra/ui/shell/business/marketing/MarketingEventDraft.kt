package com.example.momentra.ui.shell.business.marketing

import androidx.compose.runtime.Composable
import com.example.momentra.data.api.OperatingContractBody
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.data.api.OperatingProjectionDto


data class MarketingEventDraft(
    val eventType: String,
    val title: String,
    val amount: String?,
    val note: String?,
    val channelName: String?,
    val counterpartyName: String?,
    val paymentStatus: String?,
    val paymentState: String? = null,
    val occurredAt: String? = null,
    val quantity: String? = null,
    val unit: String? = null,
    val unitPrice: String? = null,
    val itemName: String? = null,
    val parentEventId: String? = null,
    val revisesEventId: String? = null,
    val expectedVersion: Int? = null,
    val masterKind: String? = null,
    val dueAt: String? = null,
    val contract: OperatingContractBody? = null,
    val reportingMode: String? = null,
    val metricCode: String? = null,
    val budgetCategory: String? = null,
    val activityStatus: String? = null,
    val attributedSales: String? = null,
    val revisionKind: String? = null,
    val costBasis: String? = null,
    val overlapDeduped: Boolean? = null,
    val creativeVersion: String? = null,
    val resultSource: String? = null,
    val idempotencyKey: String? = null,
    val effectiveFrom: String? = null,
    val periodStart: String? = null,
    val periodEnd: String? = null,
    val supersedesEventId: String? = null,
    val lines: List<OperatingLineBody>? = null,
    /** QA-02 proof / publishing link. */
    val evidenceUrl: String? = null,
    val masterSellPrice: String? = null,
    val masterPurchasePrice: String? = null,
    val masterGstRate: String? = null,
    val masterHsn: String? = null,
    val masterGstApplicable: String? = null,
    val masterGstClassification: String? = null,
)

/**
 * Legacy stub — Client Campaign Quick Adds live in
 * [com.example.momentra.ui.shell.business.shared.ClientMarketingQuickAddHub]
 * (Figma MKT-HUB-v5), wired from [OperatingMomentPage].
 */
@Deprecated(
    message = "Use ClientMarketingQuickAddHub for CLIENT_CAMPAIGN",
    replaceWith = ReplaceWith(
        "ClientMarketingQuickAddHub",
        "com.example.momentra.ui.shell.business.shared.ClientMarketingQuickAddHub",
    ),
)
@Composable
fun MarketingQuickAddHub(
    model: OperatingProjectionDto,
    momentId: String?,
    onRecord: (MarketingEventDraft) -> Unit,
    onDecide: (eventId: String, decision: String) -> Unit,
) {
    @Suppress("UNUSED_PARAMETER")
    fun keep(a: Any?, b: Any?, c: Any?) = Unit
    keep(model, momentId, onRecord)
    keep(onDecide, null, null)
}
