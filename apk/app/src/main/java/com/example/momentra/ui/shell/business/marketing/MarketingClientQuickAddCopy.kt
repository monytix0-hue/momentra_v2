package com.example.momentra.ui.shell.business.marketing

/**
 * Mirrored Figma MKT-QA-01…10 (+08 Approval, HOLD/TRANSFER/REPRINT) copy catalog
 * (SoT with iOS `MarketingClientQuickAddCopy.swift`).
 *
 * Context lines are `{brand} · Client Campaign · {suffix}` where blank brand falls
 * back to `"Campaign"`. Catalog keys use semantic QA modes (ACTIVITY, SPEND, …),
 * not raw capture `mode` strings (e.g. Invoice posts as SALE).
 */
object MarketingClientQuickAddCopy {

    const val MORE_DETAILS_LABEL = "More details"
    const val MORE_DETAILS_HINT = "Notes · Attachment · Tags"
    const val STICKY_META = "Draft preserved if you close or open a picker"
    /** Rose chip label on Invoice / Collection (Figma `#F43F5E`). */
    const val CLIENT_ONLY_CHIP = "Client only"
    const val CLIENT_ONLY_GATE = "Client only · Hidden & server-rejected in Own Business mode"

    /** Resolve Figma catalog key from capture eventType + mode. */
    fun catalogMode(eventType: String, mode: String): String {
        val et = eventType.uppercase()
        val m = mode.uppercase()
        return when {
            et == "ACTIVITY" || m == "ACTIVITY" -> "ACTIVITY"
            et == "PROGRESS" -> "PROGRESS"
            et == "INVOICE" || (m == "SALE" && et == "INVOICE") -> "INVOICE"
            et == "REVISION" || m == "BUDGET" || m == "TARGET" || m == "REVISION" -> "BUDGET"
            et == "APPROVAL" || m == "APPROVAL" -> "APPROVAL"
            et == "UPDATE" || m == "UPDATE" -> "UPDATE"
            et == "ISSUE" || m == "ISSUE" -> "UPDATE"
            et == "RESULT" -> "RESULT"
            et == "SPEND" || m == "SPEND" -> "SPEND"
            et == "PAYMENT" || m == "PAYMENT" -> "PAYMENT"
            et == "COLLECTION" || m == "COLLECTION" -> "COLLECTION"
            m == "HOLD" || et == "HOLD" -> "HOLD"
            m == "TRANSFER" || et == "TRANSFER" -> "TRANSFER"
            m == "REPRINT" || et == "REPRINT" -> "REPRINT"
            else -> m.ifBlank { et }
        }
    }

    fun context(mode: String, brand: String?, period: String? = null): String {
        val prefix = brand.orEmpty().ifBlank { "Campaign" }
        val key = mode.uppercase()
        val suffix = contextSuffix(key)
        val periodBit = period?.takeIf { it.isNotBlank() }
        return when {
            suffix != null && periodBit != null -> "$prefix · Client Campaign · $periodBit · $suffix"
            suffix != null -> "$prefix · Client Campaign · $suffix"
            periodBit != null -> "$prefix · Client Campaign · $periodBit"
            else -> "$prefix · Client Campaign"
        }
    }

    fun contextSuffix(mode: String): String? = when (mode.uppercase()) {
        "ACTIVITY" -> "Plan item · no money"
        "PROGRESS" -> "Pick an open activity"
        "SPEND" -> "Spend ≠ payment · creates payable"
        "PAYMENT" -> "Settle open payable · AP"
        "INVOICE" -> "Client Campaign · raises AR"
        "COLLECTION" -> "Against open invoice · AR"
        "BUDGET", "TARGET", "REVISION" -> "Versioned plan · effective-dated"
        "APPROVAL" -> "Decision only · no disbursement"
        "UPDATE", "ISSUE" -> "Visible to team"
        "RESULT" -> "Record a measured outcome"
        "HOLD" -> "Pause campaign · no spend / billing / GST"
        "TRANSFER" -> "Move planned budget between channels"
        "REPRINT" -> "Same invoice no. · no new sale / AR"
        else -> null
    }

    fun why(mode: String): String = when (mode.uppercase()) {
        "ACTIVITY" ->
            "An activity is a plan item — it carries no money. Spend and results are recorded against it later."
        "PROGRESS" ->
            "Incremental vs cumulative is explicit so updates are never double-counted."
        "SPEND" ->
            "Spend ≠ payment. Recording spend creates a payable; cash leaves only when you record a Payment."
        "PAYMENT" ->
            "A payment only settles an open payable — it never creates new spend or changes budget use."
        "INVOICE" ->
            "Invoice ≠ collection. Raising an invoice never implies cash received."
        "COLLECTION" ->
            "Collection reduces AR on an existing invoice — it never creates duplicate revenue."
        "BUDGET", "TARGET", "REVISION" ->
            "Revisions are versioned and effective-dated. Past achievement keeps its original denominator."
        "APPROVAL" ->
            "Approval ≠ disbursement — paying is a separate Payment. You cannot approve your own controlled action."
        "UPDATE", "ISSUE" ->
            "Issues and risks raise alerts on Pulse; plain updates do not."
        "RESULT" ->
            "Empty ≠ zero: leave blank when not measured. ROAS is not profit; attributed sales ≠ booked revenue."
        "HOLD" ->
            "Hold pauses a campaign. No spend, no billing and no GST; resume continues the same campaign."
        "TRANSFER" ->
            "Transfer moves planned budget between channels: − from, + to on confirm. No revenue, no AP and no GST — spend posts only on vendor bill."
        "REPRINT" ->
            "Reprint re-renders the posted invoice with the same number and GST split (IGST for out-of-state clients). No new sale, no AR change."
        else -> "One capture posts one event. Nothing here rewrites an approved record."
    }

    fun cta(mode: String, budgetVersion: Int? = null): String = when (mode.uppercase()) {
        "ACTIVITY" -> "Save activity"
        "PROGRESS" -> "Save progress"
        "SPEND" -> "Save spend"
        "PAYMENT" -> "Save payment"
        "INVOICE" -> "Save invoice"
        "COLLECTION" -> "Save collection"
        "BUDGET", "TARGET", "REVISION" ->
            "Save revision${budgetVersion?.let { " v$it" } ?: ""}"
        "APPROVAL" -> "Save decision"
        "UPDATE", "ISSUE" -> "Post update"
        "RESULT" -> "Save result"
        "HOLD" -> "Hold campaign"
        "TRANSFER" -> "Confirm transfer"
        "REPRINT" -> "Reprint · duplicate copy"
        else -> "Save"
    }

    fun title(mode: String): String = when (mode.uppercase()) {
        "ACTIVITY" -> "Add Activity"
        "PROGRESS" -> "Update Progress"
        "SPEND" -> "Record Spend"
        "PAYMENT" -> "Record Payment"
        "INVOICE" -> "Record Invoice"
        "COLLECTION" -> "Record Collection"
        "BUDGET", "TARGET", "REVISION" -> "Budget / Target Revision"
        "APPROVAL" -> "Approval / Decision"
        "UPDATE", "ISSUE" -> "Team Update / Issue"
        "RESULT" -> "Campaign Result"
        "HOLD" -> "Campaign hold"
        "TRANSFER" -> "Budget transfer"
        "REPRINT" -> "Reprint invoice"
        else -> "Quick Add"
    }

    /** Compact hub tile labels for CREATE (Figma `64:16631`). */
    fun hubTileLabel(code: String): String = when (code.uppercase()) {
        "ACTIVITY" -> "Activity"
        "PROGRESS" -> "Progress"
        "SPEND" -> "Spend"
        "PAYMENT" -> "Payment"
        "INVOICE" -> "Invoice"
        "COLLECTION" -> "Collection"
        "REVISION" -> "Revision"
        "APPROVAL" -> "Approval"
        "UPDATE" -> "Update"
        "RESULT" -> "Result"
        else -> title(code)
    }

    // region QA-01…QA-10 field specs (Figma `5:30680`…`5:31387`)

    /** QA-01 lifecycle stages (v6). Legacy Creative/Publish chips removed. */
    val ACTIVITY_TYPES: List<String> = MarketingTaxonomy.LIFECYCLE_STAGES
    val ACTIVITY_SCOPES: List<String> = MarketingTaxonomy.ACTIVITY_SCOPES
    val CHANNEL_FAMILIES: List<String> = MarketingTaxonomy.CHANNEL_FAMILIES
    val OPERATIONAL_ACTIONS: List<String> = MarketingTaxonomy.OPERATIONAL_ACTIONS
    const val ACTIVITY_DETAILS_HEADER = "Activity details"
    const val ACTIVITY_OWNERSHIP_HEADER = "Ownership & timing"
    const val ACTIVITY_STAGE_HEADER = "Lifecycle stage"
    const val ACTIVITY_SCOPE_HEADER = "Scope"
    const val ACTIVITY_FAMILY_HEADER = "Channel family"

    /** QA-02 reporting mode chips. */
    val PROGRESS_MODES: List<String> = listOf("Incremental", "Cumulative")
    val PROGRESS_STATUSES: List<String> = listOf("Not started", "In progress", "Blocked", "Done")
    const val PROGRESS_PROOF_HINT = "Attach evidence or paste publishing URL"

    val SPEND_CATEGORIES: List<String> = listOf(
        "Paid advertising", "Production", "Influencer", "Print", "Events", "Tools", "Other",
    )
    val SPEND_STATUSES: List<String> = listOf("Unpaid", "Part paid", "Paid")
    const val VENDOR_SAVED_ONLY = "Select from saved vendors only."
    const val VENDOR_CREATE = "Vendor not listed? Create vendor"
    const val CLIENT_SAVED_ONLY = "Select from saved clients only."
    const val CLIENT_CREATE = "Client not listed? Create client"

    val SETTLE_MODES: List<String> = listOf("Partial", "Full")
    val GST_RATES: List<String> = listOf("18%", "12%", "5%", "0%")
    val PAYMENT_METHODS: List<String> = listOf("Bank transfer", "UPI", "Cheque", "Card", "Cash")
    const val PAYMENT_EMPTY = "Nothing to settle · no open AP"
    const val COLLECTION_EMPTY = "Nothing to collect · no open AR"
    const val NOTHING_TO_ALLOCATE = "Nothing to allocate"

    /** QA-05 invoice kind chips. */
    val INVOICE_KINDS: List<String> = listOf("Retainer", "Deliverable", "Pass-through", "Reprint")
    const val SERVICE_SEARCH_HINT = "Search name, category or SAC"
    const val SERVICE_FIND = "Find a service or rate card"
    const val ADD_ANOTHER_SERVICE = "+ Add another service"

    /** QA-07 revision kinds → backend `revisionKind`. */
    val REVISION_KINDS: List<Pair<String, String>> = listOf(
        "Budget" to "BUDGET",
        "Target" to "TARGET",
        "Monthly plan" to "MONTHLY_PLAN",
        "Channel allocation" to "CHANNEL_ALLOCATION",
    )
    val REVISION_REASONS: List<String> = listOf(
        "Scope change", "Client request", "Performance", "Seasonality", "Correction",
    )

    /** QA-08 decision chips → backend `decisionAction`. */
    val DECISION_ACTIONS: List<Pair<String, String>> = listOf(
        "Approve" to "APPROVE",
        "Reject" to "REJECT",
        "Changes" to "CHANGES",
        "Request" to "REQUEST",
        "Delegate" to "DELEGATE",
    )

    /** QA-09 update kinds → backend `updateType` (Escalation/Resolution ride as ISSUE/NOTE). */
    val UPDATE_TYPES: List<Pair<String, String>> = listOf(
        "Update" to "NOTE",
        "Issue" to "ISSUE",
        "Risk" to "RISK",
        "Escalation" to "ISSUE",
        "Resolution" to "NOTE",
    )
    val SEVERITIES: List<Pair<String, String>> = listOf(
        "Low" to "LOW",
        "Medium" to "MEDIUM",
        "High" to "HIGH",
        "Critical" to "CRITICAL",
    )

    /** QA-10 metric chips with locked units (server `MARKETING_METRIC_UNITS`). */
    val RESULT_METRICS: List<Pair<String, String>> = listOf(
        "Leads" to "LEADS",
        "Reach" to "REACH",
        "Impressions" to "IMPRESSIONS",
        "Clicks" to "CLICKS",
        "CTR" to "CTR",
        "Orders" to "ORDERS",
        "Conversion rate" to "CONVERSION_RATE",
        "CPL" to "CPL",
        "CPA" to "CPA",
        "CPC" to "CPC",
        "CPM" to "CPM",
        "ROAS" to "ROAS",
        "Attributed sales" to "ATTRIBUTED_SALES",
    )
    const val ADD_METRIC = "+ Add metric"
    const val COVERAGE_BLANK = "Blank = not measured (≠ 0)"
    val RESULT_SOURCES: List<String> = listOf("CRM", "Ads manager", "Analytics", "Manual")
    val ATTRIBUTION_MODELS: List<String> = listOf("Last click", "First click", "Linear", "Data-driven")

    fun metricUnit(metricCode: String): String = when (metricCode.uppercase()) {
        "CTR", "CONVERSION_RATE" -> "%"
        "ROAS" -> "x"
        "CPL", "CPA", "CPC", "CPM", "REVENUE", "SALES", "ATTRIBUTED_SALES" -> "INR"
        else -> "count"
    }

    /** Sales / ROAS metrics need an attribution window + model (C · sales / ROAS). */
    fun needsAttribution(metricCode: String): Boolean =
        metricCode.uppercase() in setOf("ROAS", "ATTRIBUTED_SALES", "REVENUE", "SALES")

    /** QA-09 dynamic CTA — "Post risk", "Post issue", … */
    fun updateCta(label: String): String = when (label.trim().lowercase()) {
        "", "update" -> "Post update"
        else -> "Post ${label.trim().lowercase()}"
    }

    /** QA-08 CTA follows the chosen decision. */
    fun decisionCta(label: String): String = when (label.trim().lowercase()) {
        "approve" -> "Save decision"
        "delegate" -> "Delegate decision"
        "request" -> "Request decision"
        else -> "Save decision"
    }

    fun holdCta(slip: String?): String = slip?.takeIf { it.isNotBlank() }?.let { "Hold campaign · $it" } ?: "Hold campaign"
    fun resumeCta(slip: String?): String = slip?.takeIf { it.isNotBlank() }?.let { "Resume campaign · $it" } ?: "Resume campaign"
    const val HOLD_STICKY = "No spend or billing while held"
    const val HOLD_SUBTITLE = "Paused campaign · no spend, no billing"
    fun transferCta(amountLabel: String?): String =
        amountLabel?.takeIf { it.isNotBlank() }?.let { "Confirm transfer · $it" } ?: "Confirm transfer"
    const val TRANSFER_STICKY = "Transfer never posts spend"
    const val TRANSFER_SUBTITLE = "Move budget between channels · no revenue, no spend"
    const val TRANSFER_SPEND_IMPACT = "None"
    const val REPRINT_STICKY = "Same invoice no. — never duplicates revenue"
    const val REPRINT_SUBTITLE = "Re-print posted client invoice · same number"
    val REPRINT_REASONS: List<String> = listOf("Buyer asked for duplicate", "Lost in transit", "Correction note", "Audit copy")

    /** Figma date-conflict cards (`Review payment date` / `Review collection date` / `Review effective date`). */
    fun dateConflictTitle(mode: String): String = when (mode.uppercase()) {
        "PAYMENT" -> "Review payment date"
        "COLLECTION" -> "Review collection date"
        else -> "Review effective date"
    }

    fun dateConflictBody(mode: String, chosen: String, other: String, version: Int? = null): String = when (mode.uppercase()) {
        "PAYMENT" -> "Paid on is $chosen, but another supplied paid-on date is $other. Confirm one before saving."
        "COLLECTION" -> "Received on is $chosen, but another supplied received-on date is $other. Confirm one before saving."
        else -> "Effective from is $chosen, but another supplied effective date is $other. " +
            "Confirm one${version?.let { " for version $it" } ?: " before saving"}."
    }

    /** `Auto · INV-xxxx` invoice-number preview. */
    fun autoInvoiceLabel(next: String?): String = next?.takeIf { it.isNotBlank() }?.let { "Auto · $it" } ?: "Auto · INV-xxxx"

    // endregion
}
