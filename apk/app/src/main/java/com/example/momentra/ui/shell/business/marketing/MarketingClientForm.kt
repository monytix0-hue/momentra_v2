package com.example.momentra.ui.shell.business.marketing

import com.example.momentra.data.api.OperatingChannelMoveBody
import com.example.momentra.data.api.OperatingContractBody
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.data.api.OperatingMetricRowBody
import java.math.BigDecimal
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * MKT Client (CLIENT_CAMPAIGN) Quick Add form state + draft builder for QA-01…QA-10
 * (Figma `rknfN9EikSCdqmqXogR29o` `5:30680`…`5:31387`). Pure — no Compose, unit-tested.
 * Own Business keeps its own capture path; nothing here is read for OWN_BUSINESS_CAMPAIGN.
 */
object MarketingClientModes {
    const val ACTIVITY = "ACTIVITY"
    const val PROGRESS = "PROGRESS"
    const val SPEND = "SPEND"
    const val PAYMENT = "PAYMENT"
    const val INVOICE = "INVOICE"
    const val COLLECTION = "COLLECTION"
    const val REVISION = "REVISION"
    const val APPROVAL = "APPROVAL"
    const val UPDATE = "UPDATE"
    const val RESULT = "RESULT"

    val ALL: List<String> = listOf(ACTIVITY, PROGRESS, SPEND, PAYMENT, INVOICE, COLLECTION, REVISION, APPROVAL, UPDATE, RESULT)

    /** Hub tile / pending code → client capture mode (null = not a capture). */
    fun forCode(code: String?): String? = when (code?.trim()?.uppercase()) {
        "ACTIVITY", "TASK" -> ACTIVITY
        "PROGRESS" -> PROGRESS
        "SPEND", "VENDOR_COST", "EXPENSE" -> SPEND
        "PAYMENT", "PAY", "SETTLE" -> PAYMENT
        "INVOICE", "SALE", "CLIENT_INVOICE" -> INVOICE
        "COLLECTION", "COLLECT" -> COLLECTION
        "REVISION", "BUDGET", "TARGET", "BUDGET_REVISION" -> REVISION
        "APPROVAL", "DECISION" -> APPROVAL
        "UPDATE", "ISSUE", "RISK", "NOTE" -> UPDATE
        "RESULT", "RESULTS" -> RESULT
        else -> null
    }
}

data class MarketingMetricRow(
    val metricCode: String = "LEADS",
    /** Blank = not measured (never coerced to 0). */
    val value: String = "",
) {
    val unit: String get() = MarketingClientQuickAddCopy.metricUnit(metricCode)
}

data class MarketingInvoiceLine(
    val name: String,
    val amount: String,
    val quantity: String = "1",
    val masterId: String? = null,
    val sac: String? = null,
    val gstRate: String? = null,
)

/** A channel row on a budget transfer / channel-allocation revision. Signed amount. */
data class MarketingChannelMove(val channelName: String, val amount: String)

data class MarketingClientFormValues(
    val mode: String,
    val title: String = "",
    val amount: String = "",
    val note: String = "",
    // QA-01 Activity (v6 lifecycle)
    val lifecycleStage: String = MarketingTaxonomy.LIFECYCLE_STAGES.first(),
    val activityScope: String = MarketingTaxonomy.ACTIVITY_SCOPES.first(),
    val channelFamily: String = "",
    val suggestionName: String = "",
    val activityType: String = MarketingTaxonomy.OPERATIONAL_ACTIONS.first(),
    val milestone: String = "",
    val dueDate: String = "",
    val ownerName: String = "",
    val channel: String = "",
    val plannedStart: String = "",
    /** Dependency / blocked-by label (O) — kept in the note, never a parent link. */
    val dependsOn: String = "",
    val creativeVersion: String = "",
    // QA-02 Progress / QA-03 Spend / QA-09 Update parent activity; QA-04/06 open record
    val parentEventId: String? = null,
    val parentLabel: String = "",
    val parentOpenAmount: String? = null,
    val parentCounterparty: String? = null,
    val reportingMode: String = "INCREMENTAL",
    val activityStatus: String = "In progress",
    val percentComplete: String = "",
    val priorPercent: String? = null,
    val proofRequired: Boolean = false,
    val evidenceUrl: String = "",
    val occurredOn: String = "",
    // QA-03 Spend
    val spendStatus: String = "Unpaid",
    val paidAmount: String = "",
    val spendCategory: String = MarketingClientQuickAddCopy.SPEND_CATEGORIES.first(),
    val vendor: String = "",
    // QA-04 / QA-06
    val settleMode: String = "Partial",
    val method: String = MarketingClientQuickAddCopy.PAYMENT_METHODS.first(),
    val reference: String = "",
    val tdsAmount: String = "",
    // QA-05 Invoice
    val client: String = "",
    val invoiceKind: String = MarketingClientQuickAddCopy.INVOICE_KINDS.first(),
    val invoiceLines: List<MarketingInvoiceLine> = emptyList(),
    /** Blank = server auto-numbers (`Auto · INV-xxxx`). */
    val invoiceNumber: String = "",
    val invoiceDate: String = "",
    val taxMode: String = "EXCLUSIVE",
    val gstRate: String = "18",
    val parentInvoiceTotal: String? = null,
    // QA-07 Revision
    val revisionKind: String = "BUDGET",
    val reason: String = "",
    val approver: String = "",
    val effectiveFrom: String = "",
    val currentValue: String? = null,
    val currentVersion: Int = 1,
    val channelMoves: List<MarketingChannelMove> = emptyList(),
    // QA-08 Approval
    val decisionAction: String = "APPROVE",
    val delegateTo: String = "",
    val decideBy: String = "",
    // QA-09 Update
    val updateLabel: String = "Update",
    val severity: String = "",
    val assignee: String = "",
    // QA-10 Result
    val metricRows: List<MarketingMetricRow> = listOf(MarketingMetricRow()),
    val resultSource: String = "",
    val periodStart: String = "",
    val periodEnd: String = "",
    val asOf: String = "",
    val attributionWindow: String = "",
    val attributionModel: String = "",
    /** Date-conflict card: another supplied date the operator must confirm against. */
    val conflictingDate: String? = null,
    val conflictConfirmed: Boolean = false,
    val revisesEventId: String? = null,
    val expectedVersion: Int? = null,
)

/** What a Save does: post one or more events, or decide an existing approval. */
sealed class MarketingClientSubmission {
    data class Record(val drafts: List<MarketingEventDraft>) : MarketingClientSubmission()
    data class Decide(
        val eventId: String,
        /** APPROVED · REJECTED · CHANGES_REQUESTED */
        val decision: String,
        val reason: String?,
        val idempotencyKey: String,
    ) : MarketingClientSubmission()
}

object MarketingClientDrafts {
    private val isoDate = Regex("""\d{4}-\d{2}-\d{2}""")

    fun cleanAmount(raw: String?): String? {
        val t = raw?.trim()?.removePrefix("₹")?.replace(",", "")?.trim().orEmpty()
        if (t.isEmpty()) return null
        return t.toBigDecimalOrNull()?.stripTrailingZeros()?.toPlainString()
    }

    private fun bd(raw: String?): BigDecimal? = cleanAmount(raw)?.toBigDecimalOrNull()

    /** `yyyy-MM-dd` → `yyyy-MM-ddT00:00:00+05:30` (zone of the device). Null for blank/garbage. */
    fun occurredAt(day: String?, zone: ZoneId = ZoneId.systemDefault()): String? {
        val d = day?.trim()?.takeIf { isoDate.matches(it) } ?: return null
        return runCatching {
            DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX").format(LocalDate.parse(d).atStartOfDay(zone))
        }.getOrNull()
    }

    private fun day(raw: String?): String? = raw?.trim()?.takeIf { isoDate.matches(it) }

    fun activityStatusCode(label: String): String = when (label.trim().lowercase()) {
        "not started", "open" -> "OPEN"
        "blocked" -> "BLOCKED"
        "done", "completed", "complete" -> "COMPLETED"
        "cancelled", "canceled" -> "CANCELLED"
        else -> "IN_PROGRESS"
    }

    fun updateTypeCode(label: String): String =
        MarketingClientQuickAddCopy.UPDATE_TYPES.firstOrNull { it.first.equals(label.trim(), true) }?.second ?: "NOTE"

    fun spendPaymentState(label: String): String? = when (label.trim().lowercase()) {
        "paid" -> "PAID"
        "part paid" -> "PART_PAID"
        "unpaid" -> "PAY_LATER"
        else -> null
    }

    fun invoiceGstSummary(taxable: BigDecimal, ratePercent: BigDecimal, exclusive: Boolean): Triple<BigDecimal, BigDecimal, BigDecimal> {
        if (ratePercent.signum() <= 0) return Triple(taxable, BigDecimal.ZERO, taxable)
        return if (exclusive) {
            val gst = taxable.multiply(ratePercent).divide(BigDecimal(100), 2, java.math.RoundingMode.HALF_UP)
            Triple(taxable, gst, taxable + gst)
        } else {
            val divisor = BigDecimal.ONE.add(ratePercent.divide(BigDecimal(100), 6, java.math.RoundingMode.HALF_UP))
            val taxablePart = taxable.divide(divisor, 2, java.math.RoundingMode.HALF_UP)
            val gst = taxable - taxablePart
            Triple(taxablePart, gst, taxable)
        }
    }

    /** QA-02: incremental adds to prior %, capped at 100; cumulative is the new total. */
    fun progressAfter(mode: String, prior: String?, entered: String?): BigDecimal? {
        val e = bd(entered) ?: return null
        val p = bd(prior) ?: BigDecimal.ZERO
        val next = if (mode.equals("CUMULATIVE", true)) e else p + e
        return next.min(BigDecimal(100)).max(BigDecimal.ZERO)
    }

    fun invoiceTotal(lines: List<MarketingInvoiceLine>): BigDecimal? {
        if (lines.isEmpty()) return null
        return lines.fold(BigDecimal.ZERO) { acc, l ->
            acc + (bd(l.amount) ?: BigDecimal.ZERO) * (bd(l.quantity) ?: BigDecimal.ONE)
        }
    }

    /** QA-04 / QA-06 "₹x remaining" — open − (amount + TDS); null without an open record. */
    fun remainingAfter(open: String?, amount: String?, tds: String? = null): BigDecimal? {
        val o = bd(open) ?: return null
        val a = bd(amount) ?: BigDecimal.ZERO
        val t = bd(tds) ?: BigDecimal.ZERO
        return o - a - t
    }

    /** QA-07 v1 → v2 diff: (delta, percent) or null when either side is missing. */
    fun revisionDiff(current: String?, next: String?): Pair<BigDecimal, BigDecimal?>? {
        val c = bd(current) ?: return null
        val n = bd(next) ?: return null
        val delta = n - c
        val pct = if (c.signum() == 0) null else delta.multiply(BigDecimal(100)).divide(c, 1, java.math.RoundingMode.HALF_UP)
        return delta to pct
    }

    fun transferTotal(moves: List<MarketingChannelMove>): BigDecimal =
        moves.mapNotNull { bd(it.amount) }.filter { it.signum() > 0 }.fold(BigDecimal.ZERO, BigDecimal::add)

    fun channelMovesNet(moves: List<MarketingChannelMove>): BigDecimal =
        moves.mapNotNull { bd(it.amount) }.fold(BigDecimal.ZERO, BigDecimal::add)

    /** Builds the save. [idempotencyKey] is the draft-scoped key reused on every retry. */
    fun build(v: MarketingClientFormValues, idempotencyKey: String, zone: ZoneId = ZoneId.systemDefault()): MarketingClientSubmission {
        val note = v.note.trim().ifBlank { null }
        val base = MarketingEventDraft(
            eventType = v.mode,
            title = v.title.trim(),
            amount = null,
            note = note,
            channelName = v.channel.trim().ifBlank { null },
            counterpartyName = null,
            paymentStatus = null,
            idempotencyKey = idempotencyKey,
            revisesEventId = v.revisesEventId,
            expectedVersion = v.expectedVersion,
        )
        return when (v.mode) {
            MarketingClientModes.ACTIVITY -> {
                val scope = MarketingTaxonomy.scopeCode(v.activityScope)
                val channelName = if (scope == "CHANNEL") v.channel.trim().ifBlank { null } else null
                MarketingClientSubmission.Record(
                    listOf(
                        base.copy(
                            title = v.title.trim().ifBlank {
                                v.suggestionName.trim().ifBlank { "${v.lifecycleStage} activity" }
                            },
                            channelName = channelName,
                            occurredAt = occurredAt(v.plannedStart, zone),
                            dueAt = day(v.dueDate),
                            activityStatus = "OPEN",
                            creativeVersion = v.creativeVersion.trim().ifBlank { null },
                            parentEventId = v.parentEventId,
                            note = listOfNotNull(
                                if (v.parentEventId.isNullOrBlank()) {
                                    v.dependsOn.trim().ifBlank { null }?.let { "Blocked by $it" }
                                } else {
                                    null
                                },
                                note,
                            ).joinToString(" · ").ifBlank { null },
                            contract = OperatingContractBody(
                                lifecycleStage = MarketingTaxonomy.stageCode(v.lifecycleStage),
                                activityScope = scope,
                                channelFamily = if (scope == "CHANNEL") {
                                    MarketingTaxonomy.familyCode(v.channelFamily)
                                } else {
                                    null
                                },
                                activityType = v.activityType.uppercase(),
                                milestone = v.milestone.trim().ifBlank { null },
                                ownerName = v.ownerName.trim().ifBlank { null },
                                assigneeName = v.ownerName.trim().ifBlank { null },
                                proofRequired = v.proofRequired.takeIf { it },
                            ),
                        ),
                    ),
                )
            }
            MarketingClientModes.PROGRESS -> {
                val pct = cleanAmount(v.percentComplete)
                val after = progressAfter(v.reportingMode, v.priorPercent, v.percentComplete)
                MarketingClientSubmission.Record(
                    listOf(
                        base.copy(
                            title = v.parentLabel.trim().ifBlank { v.title.trim().ifBlank { "Progress update" } },
                            parentEventId = v.parentEventId,
                            reportingMode = v.reportingMode.uppercase(),
                            activityStatus = activityStatusCode(v.activityStatus),
                            quantity = pct,
                            unit = pct?.let { "%" },
                            occurredAt = occurredAt(v.occurredOn, zone),
                            evidenceUrl = v.evidenceUrl.trim().ifBlank { null },
                            contract = OperatingContractBody(
                                percentComplete = after?.toDouble(),
                                proofRequired = v.proofRequired.takeIf { it },
                            ),
                        ),
                    ),
                )
            }
            MarketingClientModes.SPEND -> {
                val payState = spendPaymentState(v.spendStatus)
                val received = when (payState) {
                    "PAID" -> cleanAmount(v.amount)
                    "PART_PAID" -> cleanAmount(v.paidAmount)
                    else -> "0"
                }
                MarketingClientSubmission.Record(
                    listOf(
                        base.copy(
                            title = v.title.trim().ifBlank { v.parentLabel.trim().ifBlank { "${v.spendCategory} spend" } },
                            amount = cleanAmount(v.amount),
                            counterpartyName = v.vendor.trim().ifBlank { null },
                            budgetCategory = v.spendCategory.trim().uppercase().replace(' ', '_').ifBlank { null },
                            paymentState = payState,
                            parentEventId = v.parentEventId,
                            occurredAt = occurredAt(v.occurredOn, zone),
                            dueAt = if (payState == "PAID") null else day(v.dueDate),
                            contract = OperatingContractBody(receivedAmount = received),
                        ),
                    ),
                )
            }
            MarketingClientModes.PAYMENT -> MarketingClientSubmission.Record(
                listOf(
                    base.copy(
                        title = v.parentLabel.trim().ifBlank { "Payment" },
                        amount = cleanAmount(v.amount),
                        parentEventId = v.parentEventId,
                        counterpartyName = v.parentCounterparty?.trim()?.ifBlank { null },
                        paymentStatus = "PAID",
                        occurredAt = occurredAt(v.occurredOn, zone),
                        note = listOfNotNull(
                            v.method.trim().ifBlank { null },
                            v.reference.trim().ifBlank { null }?.let { "Ref $it" },
                            note,
                        ).joinToString(" · ").ifBlank { null },
                    ),
                ),
            )
            MarketingClientModes.INVOICE -> {
                val total = invoiceTotal(v.invoiceLines)?.takeIf { it.signum() > 0 }
                MarketingClientSubmission.Record(
                    listOf(
                        base.copy(
                            title = v.title.trim().ifBlank { "${v.invoiceKind} invoice · ${v.client.trim()}".trim().trimEnd('·', ' ') },
                            amount = cleanAmount(v.amount) ?: total?.stripTrailingZeros()?.toPlainString(),
                            counterpartyName = v.client.trim().ifBlank { null },
                            paymentStatus = "PENDING",
                            occurredAt = occurredAt(v.invoiceDate, zone),
                            dueAt = day(v.dueDate),
                            costBasis = if (v.invoiceKind.equals("Pass-through", true)) "REIMBURSABLE" else null,
                            lines = v.invoiceLines.takeIf { it.isNotEmpty() }?.map { l ->
                                OperatingLineBody(
                                    itemName = l.name,
                                    quantity = cleanAmount(l.quantity) ?: "1",
                                    unit = "service",
                                    unitPrice = cleanAmount(l.amount),
                                    masterId = l.masterId,
                                    gstRate = cleanAmount(l.gstRate),
                                )
                            },
                            contract = OperatingContractBody(
                                invoiceNumber = v.invoiceNumber.trim().ifBlank { null },
                                invoiceDate = day(v.invoiceDate),
                                taxMode = v.taxMode.trim().uppercase().ifBlank { null },
                                gstRate = cleanAmount(v.gstRate),
                                taxJurisdiction = "INTRA",
                            ),
                        ),
                    ),
                )
            }
            MarketingClientModes.COLLECTION -> MarketingClientSubmission.Record(
                listOf(
                    base.copy(
                        title = v.parentLabel.trim().ifBlank { "Collection" },
                        amount = cleanAmount(v.amount),
                        parentEventId = v.parentEventId,
                        counterpartyName = v.parentCounterparty?.trim()?.ifBlank { null },
                        paymentStatus = "COLLECTED",
                        occurredAt = occurredAt(v.occurredOn, zone),
                        note = listOfNotNull(
                            v.method.trim().ifBlank { null },
                            v.reference.trim().ifBlank { null }?.let { "Ref $it" },
                            note,
                        ).joinToString(" · ").ifBlank { null },
                        contract = cleanAmount(v.tdsAmount)?.let { OperatingContractBody(tdsAmount = it) },
                    ),
                ),
            )
            MarketingClientModes.REVISION -> {
                val kind = v.revisionKind.uppercase()
                val moves = v.channelMoves.filter { it.channelName.isNotBlank() && cleanAmount(it.amount) != null }
                val allocation = kind == "CHANNEL_ALLOCATION"
                MarketingClientSubmission.Record(
                    listOf(
                        base.copy(
                            title = v.title.trim().ifBlank {
                                val label = MarketingClientQuickAddCopy.REVISION_KINDS.firstOrNull { it.second == kind }?.first ?: "Budget"
                                "$label v${v.currentVersion + 1}"
                            },
                            eventType = MarketingClientModes.REVISION,
                            amount = if (allocation) transferTotal(moves).takeIf { it.signum() > 0 }?.toPlainString() else cleanAmount(v.amount),
                            revisionKind = kind,
                            effectiveFrom = day(v.effectiveFrom),
                            note = listOfNotNull(
                                v.reason.trim().ifBlank { null },
                                v.approver.trim().ifBlank { null }?.let { "Approver $it" },
                                note,
                            ).joinToString(" · ").ifBlank { null },
                            contract = if (allocation) {
                                OperatingContractBody(
                                    channelMoves = moves.map {
                                        OperatingChannelMoveBody(it.channelName.trim(), cleanAmount(it.amount)!!)
                                    },
                                )
                            } else {
                                null
                            },
                        ),
                    ),
                )
            }
            MarketingClientModes.APPROVAL -> {
                val action = v.decisionAction.uppercase()
                val decision = when (action) {
                    "APPROVE" -> "APPROVED"
                    "REJECT" -> "REJECTED"
                    "CHANGES" -> "CHANGES_REQUESTED"
                    else -> null
                }
                val target = v.parentEventId?.takeIf { it.isNotBlank() }
                if (decision != null && target != null) {
                    MarketingClientSubmission.Decide(
                        eventId = target,
                        decision = decision,
                        reason = v.reason.trim().ifBlank { null },
                        idempotencyKey = idempotencyKey,
                    )
                } else {
                    MarketingClientSubmission.Record(
                        listOf(
                            base.copy(
                                title = v.parentLabel.trim().ifBlank { v.title.trim().ifBlank { "Approval request" } },
                                parentEventId = target,
                                dueAt = day(v.decideBy),
                                note = v.reason.trim().ifBlank { null } ?: note,
                                contract = OperatingContractBody(
                                    decisionAction = action,
                                    delegateTo = v.delegateTo.trim().ifBlank { null },
                                    decideBy = v.decideBy.trim().ifBlank { null },
                                ),
                            ),
                        ),
                    )
                }
            }
            MarketingClientModes.UPDATE -> {
                val type = updateTypeCode(v.updateLabel)
                val needsSeverity = type == "ISSUE" || type == "RISK"
                MarketingClientSubmission.Record(
                    listOf(
                        base.copy(
                            title = v.title.trim().ifBlank { v.updateLabel },
                            parentEventId = v.parentEventId,
                            dueAt = day(v.dueDate),
                            contract = OperatingContractBody(
                                updateType = type,
                                severity = v.severity.trim().uppercase().ifBlank { null }?.takeIf { needsSeverity },
                                assigneeName = v.assignee.trim().ifBlank { null },
                            ),
                        ),
                    ),
                )
            }
            MarketingClientModes.RESULT -> {
                // One RESULT per measured row, all under the same draft-scoped idempotency group.
                val rows = v.metricRows.filter { cleanAmount(it.value) != null }
                MarketingClientSubmission.Record(
                    rows.mapIndexed { i, row ->
                        val value = cleanAmount(row.value)!!
                        val code = row.metricCode.uppercase()
                        val label = MarketingClientQuickAddCopy.RESULT_METRICS.firstOrNull { it.second == code }?.first ?: code
                        base.copy(
                            title = v.title.trim().ifBlank { label },
                            parentEventId = v.parentEventId,
                            metricCode = code,
                            quantity = value,
                            unit = row.unit,
                            attributedSales = value.takeIf { code == "ATTRIBUTED_SALES" },
                            reportingMode = v.reportingMode.uppercase(),
                            resultSource = v.resultSource.trim().ifBlank { null },
                            periodStart = day(v.periodStart),
                            periodEnd = day(v.periodEnd),
                            occurredAt = occurredAt(v.asOf, zone),
                            idempotencyKey = rowKey(idempotencyKey, i),
                            contract = OperatingContractBody(
                                asOf = day(v.asOf),
                                attributionWindow = v.attributionWindow.trim().ifBlank { null }
                                    ?.takeIf { MarketingClientQuickAddCopy.needsAttribution(code) },
                                attributionModel = v.attributionModel.trim().ifBlank { null }
                                    ?.takeIf { MarketingClientQuickAddCopy.needsAttribution(code) },
                                metricRows = listOf(OperatingMetricRowBody(code, value, row.unit)),
                            ),
                        )
                    },
                )
            }
            else -> MarketingClientSubmission.Record(listOf(base.copy(amount = cleanAmount(v.amount))))
        }
    }

    /** `₹2,50,000` — Indian grouping, up to 2 decimals; signed values keep their sign. */
    fun formatInr(value: BigDecimal?): String {
        if (value == null) return "—"
        val sign = if (value.signum() < 0) "−" else ""
        // Manual lakh/crore grouping: java.text on the JVM ignores the secondary group size.
        val plain = value.abs().setScale(2, java.math.RoundingMode.HALF_UP).stripTrailingZeros().toPlainString()
        val intPart = plain.substringBefore('.')
        val frac = plain.substringAfter('.', "")
        val grouped = if (intPart.length <= 3) intPart else {
            val head = intPart.dropLast(3)
            head.reversed().chunked(2).joinToString(",").reversed() + "," + intPart.takeLast(3)
        }
        return "$sign₹$grouped${if (frac.isNotEmpty()) ".$frac" else ""}"
    }

    fun formatInr(raw: String?): String = formatInr(bd(raw))

    /** Row 0 keeps the group key; later rows get `<group>-r<i>` so retries never duplicate a row. */
    fun rowKey(group: String, index: Int): String = if (index == 0) group else "$group-r$index"

    // region Utilities (Hold `5:32661` · Transfer `5:32839`)

    /** Campaign hold / resume → UPDATE{updateType HOLD, holdStatus HELD|RELEASED}. */
    fun hold(
        resume: Boolean,
        reason: String,
        heldBy: String?,
        linkedActivityId: String?,
        slip: String?,
        idempotencyKey: String,
    ): MarketingEventDraft = MarketingEventDraft(
        eventType = "UPDATE",
        title = if (resume) "Campaign resumed${slip?.let { " · $it" }.orEmpty()}" else "Campaign hold${slip?.let { " · $it" }.orEmpty()}",
        amount = null,
        note = reason.trim().ifBlank { null },
        channelName = null,
        counterpartyName = null,
        paymentStatus = null,
        parentEventId = linkedActivityId,
        idempotencyKey = idempotencyKey,
        contract = OperatingContractBody(
            updateType = "HOLD",
            holdStatus = if (resume) "RELEASED" else "HELD",
            holdReason = reason.trim().ifBlank { null },
            assigneeName = heldBy?.trim()?.ifBlank { null },
        ),
    )

    /** Budget transfer → REVISION{CHANNEL_ALLOCATION} with signed moves (− from, + to). Zero spend. */
    fun transfer(
        from: String,
        to: String,
        amount: String,
        note: String?,
        slip: String?,
        idempotencyKey: String,
    ): MarketingEventDraft {
        val a = cleanAmount(amount) ?: "0"
        return MarketingEventDraft(
            eventType = "REVISION",
            title = "Budget transfer${slip?.let { " · $it" }.orEmpty()} · ${from.trim()} → ${to.trim()}",
            amount = a,
            note = note?.trim()?.ifBlank { null },
            channelName = to.trim().ifBlank { null },
            counterpartyName = null,
            paymentStatus = null,
            revisionKind = "CHANNEL_ALLOCATION",
            idempotencyKey = idempotencyKey,
            contract = OperatingContractBody(
                transferFromName = from.trim(),
                transferToName = to.trim(),
                channelMoves = listOf(
                    OperatingChannelMoveBody(from.trim(), "-$a"),
                    OperatingChannelMoveBody(to.trim(), a),
                ),
            ),
        )
    }

    // endregion
}
