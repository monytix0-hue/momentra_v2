package com.example.momentra.ui.shell.business.marketing

import com.example.momentra.data.repository.BusinessSliceRepository
import java.util.UUID

/**
 * MKT Client save flow (CLIENT_CAMPAIGN only): one draft-scoped idempotency key per open
 * sheet, reused on every retry and only rotated after a successful save or a discard.
 * Multi-row results post sequentially under the same key group; a retry after a partial
 * failure re-sends the already-posted rows with their original keys (server treats them as
 * replays), so nothing is ever posted twice.
 */
class ClientMarketingSaveFlow(
    private val newKey: () -> String = { UUID.randomUUID().toString() },
) {
    private val keys = mutableMapOf<String, String>()

    /** Same scope → same key until [onSaved] / [discard]. */
    fun keyFor(scope: String): String = keys.getOrPut(scope) { newKey() }

    fun onSaved(scope: String) {
        keys.remove(scope)
    }

    fun discard(scope: String) {
        keys.remove(scope)
    }

    /**
     * Posts [submission]. Returns failure on the first rejected row — the caller keeps the
     * sheet open, shows the Validation/Permission card and never the Saved toast.
     */
    suspend fun submit(
        submission: MarketingClientSubmission,
        record: suspend (MarketingEventDraft) -> Result<Unit>,
        decide: suspend (MarketingClientSubmission.Decide) -> Result<Unit>,
    ): Result<Unit> = when (submission) {
        is MarketingClientSubmission.Decide -> decide(submission)
        is MarketingClientSubmission.Record -> {
            var out: Result<Unit> = if (submission.drafts.isEmpty()) {
                Result.failure(IllegalStateException("Nothing to save yet."))
            } else {
                Result.success(Unit)
            }
            for (draft in submission.drafts) {
                val r = record(draft)
                if (r.isFailure) {
                    out = r
                    break
                }
            }
            out
        }
    }

    companion object {
        /** Draft scope for a capture sheet: mode + parent so switching records gets a fresh key. */
        fun scope(mode: String, momentId: String?): String = "${momentId.orEmpty()}:${mode.uppercase()}"
    }
}

/** Posts one MKT Client draft through the shared operating write (same body as other verticals). */
suspend fun recordMarketingClientDraft(
    repo: BusinessSliceRepository,
    momentId: String,
    draft: MarketingEventDraft,
): Result<Unit> = repo.recordOperatingEvent(
    momentId = momentId,
    eventType = draft.eventType,
    title = draft.title,
    amount = draft.amount,
    note = draft.note,
    channelName = draft.channelName,
    counterpartyName = draft.counterpartyName,
    paymentStatus = draft.paymentStatus,
    paymentState = draft.paymentState,
    occurredAt = draft.occurredAt,
    quantity = draft.quantity,
    unit = draft.unit,
    parentEventId = draft.parentEventId,
    revisesEventId = draft.revisesEventId,
    expectedVersion = draft.expectedVersion,
    dueAt = draft.dueAt,
    contract = draft.contract,
    reportingMode = draft.reportingMode,
    metricCode = draft.metricCode,
    budgetCategory = draft.budgetCategory,
    activityStatus = draft.activityStatus,
    attributedSales = draft.attributedSales,
    revisionKind = draft.revisionKind,
    costBasis = draft.costBasis,
    overlapDeduped = draft.overlapDeduped,
    creativeVersion = draft.creativeVersion,
    resultSource = draft.resultSource,
    idempotencyKey = draft.idempotencyKey,
    effectiveFrom = draft.effectiveFrom,
    periodStart = draft.periodStart,
    periodEnd = draft.periodEnd,
    supersedesEventId = draft.supersedesEventId,
    lines = draft.lines,
    evidenceUrl = draft.evidenceUrl,
)
