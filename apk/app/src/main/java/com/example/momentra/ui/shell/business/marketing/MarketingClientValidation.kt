package com.example.momentra.ui.shell.business.marketing

import com.example.momentra.data.api.ApiResultException
import com.example.momentra.ui.shell.business.shared.OperatingQaState
import com.example.momentra.ui.shell.business.shared.OperatingQaStates
import java.math.BigDecimal

/**
 * MKT Client Quick Add validation (QA-01…QA-10). Field keys match the backend's
 * `details.fieldErrors` (`marketingFieldErrors` in `operating-marketing.ts`) so a server
 * rejection lands on the same red inline row as the client-side check.
 */
object MarketingClientValidation {

    /** Date-conflict card (`Review payment date` / `Review collection date` / `Review effective date`). */
    data class DateConflict(val title: String, val body: String)

    /** How a failed save presents: which overlay, which red rows, and the raw message. */
    data class Failure(
        val state: OperatingQaState,
        val fieldErrors: Map<String, String>,
        val message: String?,
    )

    /** Mirror of the server `MARKETING_FIELD_FOR_MESSAGE` table for servers that omit `fieldErrors`. */
    private val FIELD_FOR_MESSAGE: List<Pair<Regex, String>> = listOf(
        Regex("^Add proof before marking this done\\.") to "evidenceUrl",
        Regex("^Choose a severity") to "severity",
        Regex("^Add a reason for (this decision|the hold)\\.") to "reason",
        Regex("^Choose who decides instead\\.") to "delegateTo",
        Regex("^Choose the channels for this allocation\\.") to "channel",
        Regex("^A channel transfer must net to zero\\.") to "channelMoves",
        Regex("^Invoice date must be on or before the due date\\.") to "invoiceDate",
        Regex("^That invoice number is already used") to "invoiceNumber",
        Regex("^Invoice amount is required\\.") to "amount",
        Regex("^Invoice the campaign client\\.") to "counterparty",
        Regex("^Revision amount is required\\.") to "amount",
        Regex("^Choose what this revision changes\\.") to "revisionKind",
        Regex("^That is more than the amount still open\\.") to "amount",
        Regex("^TDS ") to "tdsAmount",
        Regex("^(Metric unit must be|Each metric)") to "metricRows",
        Regex("^Percent complete") to "percentComplete",
        Regex("^Progress needs a status") to "activityStatus",
        Regex("^Progress belongs to an open activity\\.") to "parentEventId",
        Regex("^Choose the open record this settles\\.") to "parentEventId",
        Regex("^Choose an open spend or invoice on this campaign\\.") to "parentEventId",
        Regex("^Use the party already on that record\\.") to "counterparty",
        Regex("^This campaign is (on hold|already on hold|not on hold)") to "holdStatus",
        Regex("^Activity is on hold — no spend while held") to "holdStatus",
    )

    fun fieldForMessage(message: String?): String? {
        val m = message?.trim().orEmpty()
        if (m.isEmpty()) return null
        return FIELD_FOR_MESSAGE.firstOrNull { it.first.containsMatchIn(m) }?.second
    }

    /** Map a repo failure to the overlay + inline errors. Failed saves never show Saved. */
    fun failure(error: Throwable?): Failure {
        val message = error?.message
        // v5.1 AT-11: a client-only action on Own is a 403 CLIENT_ONLY — show it inline on the
        // sheet (Validation card + banner), not as a role/permission problem.
        if (error is ApiResultException.Forbidden && error.reason.equals(MarketingVariantRules.CLIENT_ONLY_REASON, true)) {
            val text = message?.takeIf { it.isNotBlank() && it != "FORBIDDEN" } ?: MarketingVariantRules.OWN_CLIENT_ONLY_MESSAGE
            return Failure(OperatingQaState.Validation, error.fieldErrors.ifEmpty { mapOf("server" to text) }, text)
        }
        if (error is ApiResultException.Forbidden || error is ApiResultException.Unauthenticated) {
            return Failure(OperatingQaState.Permission, emptyMap(), message)
        }
        val server = (error as? ApiResultException.Validation)?.fieldErrors.orEmpty()
        val fields = server.ifEmpty {
            fieldForMessage(message)?.let { mapOf(it to message.orEmpty()) }.orEmpty()
        }
        return Failure(OperatingQaStates.stateForFailure(message), fields, message)
    }

    private fun bd(raw: String?): BigDecimal? = MarketingClientDrafts.cleanAmount(raw)?.toBigDecimalOrNull()
    private fun positive(raw: String?): Boolean = (bd(raw)?.signum() ?: 0) > 0
    private fun blank(raw: String?): Boolean = raw.isNullOrBlank()

    /** Client-side required/format checks. Empty map = OK to post. */
    fun validate(v: MarketingClientFormValues, variant: MarketingVariant = MarketingVariant.CLIENT): Map<String, String> {
        val e = linkedMapOf<String, String>()
        if (variant.isOwn && MarketingVariantRules.isClientOnly(v.mode)) {
            e["server"] = MarketingVariantRules.OWN_CLIENT_ONLY_MESSAGE
            return e
        }
        when (v.mode) {
            MarketingClientModes.ACTIVITY -> {
                if (blank(v.lifecycleStage)) e["lifecycleStage"] = "Choose a lifecycle stage."
                if (blank(v.activityScope)) e["activityScope"] = "Choose campaign or channel scope."
                if (MarketingTaxonomy.scopeCode(v.activityScope) == "CHANNEL") {
                    if (blank(v.channelFamily)) e["channelFamily"] = "Choose a channel family."
                    if (blank(v.channel)) e["channel"] = "Pick a configured channel for channel-scoped work."
                }
                if (blank(v.activityType)) e["activityType"] = "Choose an operational action."
                if (blank(v.dueDate)) e["dueDate"] = "Due date is required."
            }
            MarketingClientModes.PROGRESS -> {
                if (blank(v.parentEventId)) e["parentEventId"] = "Progress belongs to an open activity."
                val pct = bd(v.percentComplete)
                if (!blank(v.percentComplete) && (pct == null || pct < BigDecimal.ZERO || pct > BigDecimal(100))) {
                    e["percentComplete"] = "Percent complete must be between 0 and 100."
                }
                val done = MarketingClientDrafts.activityStatusCode(v.activityStatus) == "COMPLETED"
                if (done && v.proofRequired && blank(v.evidenceUrl)) {
                    e["evidenceUrl"] = "Add proof before marking this done."
                }
                if (blank(v.occurredOn)) e["occurredOn"] = "Updated on is required."
            }
            MarketingClientModes.SPEND -> {
                if (MarketingVariantRules.spendNeedsActivity(variant) && blank(v.parentEventId)) {
                    e["parentEventId"] = "Choose the activity this spend belongs to."
                }
                if (!positive(v.amount)) e["amount"] = "Spend amount must be more than 0."
                if (blank(v.spendCategory)) e["budgetCategory"] = "Choose a spend category."
                if (MarketingVariantRules.spendNeedsVendor(variant, v.spendCategory) && blank(v.vendor)) {
                    e["counterparty"] = "Choose a saved vendor."
                }
                if (blank(v.occurredOn)) e["occurredOn"] = "Spend date is required."
                if (v.spendStatus == "Part paid") {
                    val total = bd(v.amount)
                    val paid = bd(v.paidAmount)
                    if (paid == null || total == null || paid.signum() <= 0 || paid >= total) {
                        e["receivedAmount"] = "Part paid must be more than zero and less than the total."
                    }
                }
                if (v.spendStatus == "Unpaid" && blank(v.dueDate)) e["dueDate"] = "Pay by is required when unpaid."
            }
            MarketingClientModes.PAYMENT, MarketingClientModes.COLLECTION -> {
                if (blank(v.parentEventId)) e["parentEventId"] = "Choose the open record this settles."
                if (!positive(v.amount)) {
                    e["amount"] = if (v.mode == MarketingClientModes.PAYMENT) "Payment amount must be more than 0." else "Collected amount must be more than 0."
                }
                val tds = bd(v.tdsAmount)
                if (!blank(v.tdsAmount) && (tds == null || tds.signum() < 0)) e["tdsAmount"] = "TDS cannot be negative."
                val remaining = MarketingClientDrafts.remainingAfter(v.parentOpenAmount, v.amount, v.tdsAmount)
                if (remaining != null && remaining.signum() < 0 && "amount" !in e) {
                    e["amount"] = "That is more than the amount still open."
                }
                if (blank(v.occurredOn)) e["occurredOn"] = if (v.mode == MarketingClientModes.PAYMENT) "Paid on is required." else "Received on is required."
            }
            MarketingClientModes.INVOICE -> {
                if (blank(v.client)) e["counterparty"] = "Choose a saved client."
                val total = MarketingClientDrafts.invoiceTotal(v.invoiceLines)
                if (!positive(v.amount) && (total == null || total.signum() <= 0)) e["amount"] = "Invoice amount is required."
                if (blank(v.invoiceDate)) e["invoiceDate"] = "Invoice date is required."
                if (blank(v.dueDate)) e["dueDate"] = "Due date is required."
                if (!blank(v.invoiceDate) && !blank(v.dueDate) && v.invoiceDate > v.dueDate) {
                    e["invoiceDate"] = "Invoice date must be on or before the due date."
                }
            }
            MarketingClientModes.REVISION -> {
                val kind = v.revisionKind.uppercase()
                if (blank(kind)) e["revisionKind"] = "Choose what this revision changes."
                if (kind == "CHANNEL_ALLOCATION") {
                    val moves = v.channelMoves.filter { !blank(it.channelName) && bd(it.amount) != null }
                    if (moves.size < 2) {
                        e["channel"] = "Choose the channels for this allocation."
                    } else if (MarketingClientDrafts.channelMovesNet(moves).signum() != 0) {
                        e["channelMoves"] = "A channel transfer must net to zero."
                    }
                } else if (!positive(v.amount)) {
                    e["amount"] = "Revision amount is required."
                }
                if (blank(v.reason)) e["reason"] = "Choose a reason for this revision."
                if (blank(v.effectiveFrom)) e["effectiveFrom"] = "Effective from is required."
            }
            MarketingClientModes.APPROVAL -> {
                val action = v.decisionAction.uppercase()
                if (blank(v.parentEventId) && action != "REQUEST") e["parentEventId"] = "Choose the item to decide."
                if ((action == "REJECT" || action == "CHANGES") && blank(v.reason)) e["reason"] = "Add a reason for this decision."
                if (action == "DELEGATE" && blank(v.delegateTo)) e["delegateTo"] = "Choose who decides instead."
            }
            MarketingClientModes.UPDATE -> {
                if (blank(v.title)) e["title"] = "Write the update."
                val type = MarketingClientDrafts.updateTypeCode(v.updateLabel)
                if ((type == "ISSUE" || type == "RISK") && blank(v.severity)) {
                    e["severity"] = "Choose a severity for this issue or risk."
                }
            }
            MarketingClientModes.RESULT -> {
                val measured = v.metricRows.filter { !blank(it.value) }
                if (measured.isEmpty()) {
                    e["metricRows"] = "Each metric row needs a metric and a value. Blank = not measured (≠ 0)."
                } else if (measured.any { bd(it.value) == null || bd(it.value)!!.signum() < 0 }) {
                    e["metricRows"] = "Each metric row needs a metric and a value."
                } else if (measured.map { it.metricCode.uppercase() }.toSet().size != measured.size) {
                    e["metricRows"] = "Each metric appears once per result."
                }
                if (blank(v.channel)) e["channel"] = "Choose a channel."
                if (blank(v.periodStart) || blank(v.periodEnd)) e["period"] = "Choose the result period."
                else if (v.periodStart > v.periodEnd) e["period"] = "Period start must be on or before the end."
                if (blank(v.asOf)) e["asOf"] = "As-of date is required."
                if (measured.any { MarketingClientQuickAddCopy.needsAttribution(it.metricCode) } && blank(v.attributionModel)) {
                    e["attributionModel"] = "Select attribution model for sales / ROAS."
                }
            }
        }
        if (dateConflict(v) != null) e["dateConflict"] = dateConflict(v)!!.body
        return e
    }

    /** The date a mode's conflict card compares against [MarketingClientFormValues.conflictingDate]. */
    fun chosenDate(v: MarketingClientFormValues): String? = when (v.mode) {
        MarketingClientModes.PAYMENT, MarketingClientModes.COLLECTION -> v.occurredOn
        MarketingClientModes.REVISION -> v.effectiveFrom
        else -> null
    }?.takeIf { it.isNotBlank() }

    fun dateConflict(v: MarketingClientFormValues, format: (String) -> String = { it }): DateConflict? {
        if (v.conflictConfirmed) return null
        val chosen = chosenDate(v) ?: return null
        val other = v.conflictingDate?.takeIf { it.isNotBlank() } ?: return null
        if (other == chosen) return null
        return DateConflict(
            title = MarketingClientQuickAddCopy.dateConflictTitle(v.mode),
            body = MarketingClientQuickAddCopy.dateConflictBody(
                v.mode,
                format(chosen),
                format(other),
                version = if (v.mode == MarketingClientModes.REVISION) v.currentVersion + 1 else null,
            ),
        )
    }

    /** UI row a server field key paints red in a given mode (vendor vs client share `counterparty`). */
    fun rowFor(mode: String, key: String): String = when (key) {
        "counterparty" -> if (mode == MarketingClientModes.SPEND) "vendor" else "client"
        "channelMoves", "channel" -> if (mode == MarketingClientModes.REVISION) "channelMoves" else "channel"
        else -> key
    }
}
