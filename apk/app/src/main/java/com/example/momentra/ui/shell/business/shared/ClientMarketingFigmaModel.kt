package com.example.momentra.ui.shell.business.shared

/**
 * Figma "Zone — client campaign" view models (MKT-PULSE/MOMENTS/LIFE/MEMORY-v12 · Brightline,
 * nodes 5:29386 / 5:29681 / 5:29935 / 5:30195).
 * Pure builders over GET /operating — every value comes from the projection; anything the
 * server did not send is left out (never a sample or zero placeholder).
 * Keep in lockstep with `ClientMarketingFigmaModel.swift` on iOS.
 */

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingBoardSectionDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.data.api.OperatingPulseMetricGroupDto
import com.example.momentra.ui.shell.business.marketing.ClientMarketingViewAll
import com.example.momentra.ui.shell.business.marketing.MarketingTaxonomy
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlin.math.abs
import kotlin.math.pow
import kotlin.math.roundToInt

enum class ClientMktTone { TEXT, MUTED, ACCENT, VIOLET, GREEN, AMBER, RED, ROSE }

data class ClientMktStat(
    val label: String,
    val value: String,
    val tone: ClientMktTone = ClientMktTone.TEXT,
    val labelTone: ClientMktTone = ClientMktTone.MUTED,
)

data class ClientMktRow(
    val title: String,
    val subtitle: String? = null,
    val trailing: String? = null,
    val trailingTone: ClientMktTone = ClientMktTone.TEXT,
    val chip: String? = null,
    val tone: ClientMktTone = ClientMktTone.ACCENT,
    /** Operating event id for Pulse Activity Edit (MKT-08). */
    val activityId: String? = null,
)

data class ClientMktRing(
    val fraction: Double,
    val percent: String,
    val line: String,
    val pace: String? = null,
    val paceTone: ClientMktTone = ClientMktTone.AMBER,
)

enum class ClientMktCardStyle { PULSE, BOARD }

data class ClientMktCard(
    val id: String,
    val code: String?,
    val title: String,
    val badge: String? = null,
    val stats: List<ClientMktStat> = emptyList(),
    val ring: ClientMktRing? = null,
    val rows: List<ClientMktRow> = emptyList(),
    /** Target & Budget uses hairline list rows instead of accent-bar rows. */
    val flatRows: Boolean = false,
    val why: String? = null,
    val viewAllWidget: String? = null,
    val style: ClientMktCardStyle = ClientMktCardStyle.PULSE,
) {
    val isEmpty: Boolean get() = stats.isEmpty() && ring == null && rows.isEmpty()
}

data class ClientMktChip(val label: String, val selected: Boolean = false, val dot: Boolean = false)

data class ClientMktSummary(
    val label: String,
    val title: String,
    val chips: List<ClientMktChip> = emptyList(),
    val kpis: List<ClientMktStat> = emptyList(),
)

object ClientMarketingFigmaModel {
    const val ROW_LIMIT = 3

    // region Formatting

    fun isoDay(date: LocalDate = LocalDate.now()): String = date.toString()

    private fun parseDay(raw: String?): LocalDate? =
        raw?.takeIf { it.length >= 10 }?.let { runCatching { LocalDate.parse(it.take(10)) }.getOrNull() }

    private fun format(raw: String?, pattern: String): String? =
        parseDay(raw)?.format(DateTimeFormatter.ofPattern(pattern, Locale.ENGLISH))

    fun dayMonth(raw: String?): String? = format(raw, "d MMM")
    fun monthYear(raw: String?): String? = format(raw, "MMM yyyy")
    fun longDay(raw: String?): String? = format(raw, "d MMM yyyy")

    fun clean(raw: String?): String? {
        val v = raw?.trim().orEmpty()
        if (v.isEmpty()) return null
        return when (v.lowercase()) {
            "not recorded", "hidden", "—", "n/a" -> null
            else -> v
        }
    }

    fun number(raw: String?): Double? = clean(raw)?.let { OperatingV12Money.parse(it) }

    /** `₹1.8L` style (Figma stat chips). Null when the server sent nothing. */
    fun money(raw: String?, currency: String?): String? =
        number(raw)?.let { OperatingV12Money.compact(it, currency) }

    fun plain(raw: String?): String? {
        val amount = number(raw) ?: return null
        val text = OperatingV12Money.indianGroupedNumber(abs(amount))
        return if (amount < 0) "−$text" else text
    }

    fun titled(raw: String?): String? {
        val v = clean(raw) ?: return null
        val words = v.replace('_', ' ').lowercase().split(' ').filter { it.isNotEmpty() }
        if (words.isEmpty()) return null
        return (listOf(words.first().replaceFirstChar { it.uppercase() }) + words.drop(1)).joinToString(" ")
    }

    fun percent(fraction: Double, decimals: Int = 0): String {
        val value = fraction * 100
        if (decimals == 0) return "${value.roundToInt()}%"
        val scale = 10.0.pow(decimals)
        val rounded = (value * scale).roundToInt() / scale
        val text = String.format(Locale.US, "%.${decimals}f", rounded)
        return (if (text.endsWith(".0")) text.dropLast(2) else text) + "%"
    }

    fun join(parts: List<String?>): String? =
        parts.mapNotNull { clean(it) }.joinToString(" · ").takeIf { it.isNotEmpty() }

    // endregion

    // region Header pieces

    fun momentName(p: OperatingProjectionDto?, momentTitle: String?): String =
        clean(momentTitle) ?: clean(p?.title) ?: clean(p?.partyName) ?: "Client Campaign"

    fun campaignName(p: OperatingProjectionDto?, momentTitle: String?): String? {
        val campaign = clean(p?.title) ?: return null
        return if (campaign == clean(momentTitle)) null else campaign
    }

    fun periodChip(p: OperatingProjectionDto?): String? {
        val start = monthYear(p?.startDate)
        val end = monthYear(p?.endDate)
        val period = when {
            start == null -> end
            end == null || end == start -> start
            else -> "$start – $end"
        }
        return join(listOf(period, p?.currency))
    }

    fun contextChips(p: OperatingProjectionDto?, momentTitle: String?): List<ClientMktChip> = buildList {
        add(ClientMktChip("Client Campaign", selected = true))
        campaignName(p, momentTitle)?.let { add(ClientMktChip(it)) }
        periodChip(p)?.let { add(ClientMktChip(it)) }
    }

    fun targetMetricLabel(p: OperatingProjectionDto?): String = titled(p?.target?.metric) ?: "Target"

    /** Target fraction only when a positive target is configured. */
    fun targetFraction(p: OperatingProjectionDto?): Double? {
        val t = p?.target?.takeIf { it.configured } ?: return null
        val value = number(t.value)?.takeIf { it > 0 } ?: return null
        val progress = number(t.progress) ?: return null
        return progress / value
    }

    fun budgetUse(p: OperatingProjectionDto?): Double? {
        val b = p?.budget?.takeIf { it.configured } ?: return null
        val amount = number(b.amount)?.takeIf { it > 0 } ?: return null
        val spent = number(b.spent) ?: return null
        return spent / amount
    }

    fun targetPair(p: OperatingProjectionDto?, separator: String = "/"): String? {
        val t = p?.target?.takeIf { it.configured } ?: return null
        val value = plain(t.value) ?: return null
        val progress = plain(t.progress) ?: return null
        return "$progress$separator$value"
    }

    fun heroStats(p: OperatingProjectionDto?): String? {
        p ?: return null
        val parts = mutableListOf<String>()
        targetPair(p, " / ")?.let { parts += "${targetMetricLabel(p)} $it" }
        budgetUse(p)?.let { parts += "Budget use ${percent(it, 1)}" }
        if (p.financeVisible) {
            number(p.finance?.outstanding)?.takeIf { it > 0 }?.let {
                parts += "AR ${OperatingV12Money.compact(it, p.currency)} open"
            }
        }
        return parts.takeIf { it.isNotEmpty() }?.joinToString(" · ")
    }

    fun heroLabel(p: OperatingProjectionDto?, momentTitle: String?): String {
        val name = clean(p?.title) ?: momentName(p, momentTitle)
        return "${name.uppercase()} · CLIENT CAMPAIGN"
    }

    // endregion

    // region Quick Adds hub (MKT-HUB-v5 · 5:31464)

    /** Server tile label is the Figma copy ("Clients & vendors", "Issue"); fall back to the shared short title. */
    fun hubTileTitle(code: String, label: String): String =
        clean(label) ?: MarketingHubTiles.title(code, label)

    /** "Brightline · Skyline II · Client · Nov 2026 · INR" */
    fun quickAddMeta(p: OperatingProjectionDto?, momentTitle: String?): String? {
        if (p == null && clean(momentTitle) == null) return null
        return join(listOf(momentName(p, momentTitle), campaignName(p, momentTitle), "Client", periodChip(p)))
    }

    val QUICK_ADD_WHY: List<String> = listOf(
        "• Spend ≠ payment · Invoice ≠ collection",
        "• Attributed sales ≠ ledger revenue",
        "• Empty ≠ zero · Approval ≠ disbursement",
        "• Client Invoice / Collection hidden in Own Business",
        "• Results are measured, never booked as income",
    )

    // endregion

    /** Server `marketing.pacing`: "… · X% of time · Y% of target". */
    fun pace(raw: String?): Pair<String, ClientMktTone>? {
        val text = clean(raw) ?: return null
        val match = Regex("""(\d+)% of time · (\d+)% of target""").find(text) ?: return null
        val time = match.groupValues[1].toIntOrNull() ?: return null
        val result = match.groupValues[2].toIntOrNull() ?: return null
        return if (result >= time) "● On pace" to ClientMktTone.GREEN else "● Behind pace" to ClientMktTone.AMBER
    }

    // region Pulse cards (AN-P01…AN-P05)

    private val PULSE_ORDER = listOf("ATTENTION", "TARGET_BUDGET", "PAYMENT_READINESS", "FINANCE", "ACTIVITY")

    val PULSE_WHY: Map<String, String> = mapOf(
        "ATTENTION" to "Each alert links to the Quick Add that resolves it. Unmapped results stay unavailable — not counted as zero.",
        "TARGET_BUDGET" to "Achievement = eligible actual ÷ effective target. Missing denominators stay \"Unavailable\", never 0% — empty ≠ zero.",
        "PAYMENT_READINESS" to "Spend ≠ payment. Spend is recorded when incurred; a payment only settles an open payable and never creates new spend.",
        "FINANCE" to "Invoice ≠ collection; attributed sales are never ROAS revenue. Finance needs owner, finance or approver role.",
        "ACTIVITY" to "Progress is incremental or cumulative per activity — never double-counted across updates.",
    )

    fun pulseCards(p: OperatingProjectionDto?, today: String = isoDay()): List<ClientMktCard> {
        p ?: return emptyList()
        val groups = p.pulseMetrics.orEmpty()
        return PULSE_ORDER.mapNotNull { code ->
            val group = groups.firstOrNull { it.code.uppercase() == code } ?: return@mapNotNull null
            val card = when (code) {
                "ATTENTION" -> attentionCard(p, group, today)
                "TARGET_BUDGET" -> targetCard(p, group)
                "PAYMENT_READINESS" -> paymentCard(p, group, today)
                "FINANCE" -> financeCard(p, group)
                else -> activityCard(p, group, today)
            }
            // Keep empty shells so Figma AN-P0x cards stay visible.
            card
        }
    }

    private fun metric(group: OperatingPulseMetricGroupDto, key: String): String? =
        clean(group.metrics.firstOrNull { it.key == key }?.value)

    private fun pulseShell(group: OperatingPulseMetricGroupDto, title: String): ClientMktCard {
        val code = group.code.uppercase()
        return ClientMktCard(
            id = "pulse-$code",
            code = ClientMarketingHub.pulseGroupDisplayCode(code, group.displayCode),
            title = title,
            why = clean(group.why) ?: PULSE_WHY[code],
            viewAllWidget = ClientMarketingViewAll.widgetForPulseGroup(code),
            style = ClientMktCardStyle.PULSE,
        )
    }

    private fun isOverdue(dueAt: String?, today: String): Boolean {
        val due = dueAt?.takeIf { it.length >= 10 } ?: return false
        return due.take(10) < today
    }

    fun attentionCard(p: OperatingProjectionDto, group: OperatingPulseMetricGroupDto, today: String): ClientMktCard {
        val stats = buildList {
            metric(group, "open")?.let { add(ClientMktStat("Alerts", it, ClientMktTone.ROSE)) }
            metric(group, "overdue")?.let { add(ClientMktStat("Overdue", it, ClientMktTone.AMBER, ClientMktTone.RED)) }
        }
        val rows = p.attention.take(ROW_LIMIT).map { item ->
            val overdue = isOverdue(item.dueAt, today)
            val high = item.severity.orEmpty().uppercase() == "HIGH"
            ClientMktRow(
                title = item.title,
                subtitle = join(listOf(item.counterpartyName, dayMonth(item.dueAt)?.let { "due $it" })),
                trailing = if (overdue) money(item.amount, p.currency) else null,
                trailingTone = ClientMktTone.RED,
                chip = if (overdue) "Overdue" else if (high) "Alert" else null,
                tone = if (overdue) ClientMktTone.RED else ClientMktTone.ACCENT,
            )
        }
        val badge = if (p.attention.any { it.severity.orEmpty().uppercase() == "HIGH" }) "Alert" else null
        return pulseShell(group, "Needs Attention").copy(badge = badge, stats = stats, rows = rows)
    }

    fun targetCard(p: OperatingProjectionDto, group: OperatingPulseMetricGroupDto): ClientMktCard {
        val label = targetMetricLabel(p)
        val fraction = targetFraction(p)
        val ofPair = targetPair(p, " of ")
        val ring = if (fraction != null && ofPair != null) {
            val pace = pace(p.marketing?.pacing)
            ClientMktRing(fraction, percent(fraction), "$label $ofPair", pace?.first, pace?.second ?: ClientMktTone.AMBER)
        } else {
            null
        }
        val stats = buildList {
            budgetUse(p)?.let { add(ClientMktStat("Budget use", percent(it, 1))) }
            targetPair(p)?.let { add(ClientMktStat(label, it)) }
        }
        val rows = buildList {
            val t = p.target
            if (t != null && t.configured) {
                val progress = plain(t.progress)
                val value = plain(t.value)
                if (progress != null && value != null) add(ClientMktRow(label, "Target $value", progress))
            }
            val b = p.budget
            if (b != null && b.configured) {
                money(b.amount, p.currency)?.let { amount ->
                    add(ClientMktRow("Budget", money(b.spent, p.currency)?.let { "Spent $it" }, amount))
                }
            }
            if (p.financeVisible) {
                money(p.finance?.eligibleCost, p.currency)?.let { add(ClientMktRow("Eligible spend", "Incurred, not paid", it)) }
            }
        }
        return pulseShell(group, "Target & Budget").copy(ring = ring, stats = stats, rows = rows, flatRows = true)
    }

    fun paymentCard(p: OperatingProjectionDto, group: OperatingPulseMetricGroupDto, today: String): ClientMktCard {
        val stats = mutableListOf<ClientMktStat>()
        if (p.financeVisible) {
            money(p.finance?.payable, p.currency)?.let { stats += ClientMktStat("Vendor dues (AP)", it, ClientMktTone.RED) }
            money(p.finance?.outstanding, p.currency)?.let { stats += ClientMktStat("Client AR due", it, ClientMktTone.AMBER) }
        }
        if (stats.isEmpty()) {
            metric(group, "open")?.let { stats += ClientMktStat("Open", it) }
            metric(group, "overdue")?.let { stats += ClientMktStat("Overdue", it, ClientMktTone.RED) }
        }
        val rows = p.paymentReadiness.take(ROW_LIMIT).map { row ->
            val bucket = row.dueBucket.orEmpty().uppercase()
            val chip = when {
                bucket == "OVERDUE" || isOverdue(row.dueAt, today) -> "Overdue"
                bucket == "DUE_SOON" -> "Due"
                else -> "Open"
            }
            val tone = when (chip) {
                "Overdue" -> ClientMktTone.RED
                "Due" -> ClientMktTone.AMBER
                else -> ClientMktTone.ACCENT
            }
            val verb = if (row.relevance.uppercase() == "RECEIVABLE") "To collect" else "To pay"
            val party = clean(row.counterpartyName)
            ClientMktRow(
                title = party ?: row.title,
                subtitle = join(listOf(if (party == null) verb else row.title, dayMonth(row.dueAt)?.let { "due $it" })),
                trailing = money(row.amount, p.currency),
                trailingTone = if (chip == "Overdue") ClientMktTone.RED else ClientMktTone.TEXT,
                chip = chip,
                tone = tone,
            )
        }
        return pulseShell(group, "Payment Readiness").copy(stats = stats, rows = rows)
    }

    private val FINANCE_TYPES = setOf("INVOICE", "SALE", "COLLECTION", "SPEND", "PAYMENT", "VENDOR_COST")

    fun financeCard(p: OperatingProjectionDto, group: OperatingPulseMetricGroupDto): ClientMktCard {
        val shell = pulseShell(group, "Finance")
        if (!p.financeVisible) return shell
        val stats = buildList {
            money(p.finance?.sales, p.currency)?.let { add(ClientMktStat("Invoiced", it)) }
            money(p.finance?.received, p.currency)?.let { add(ClientMktStat("Collected", it, ClientMktTone.GREEN)) }
            money(p.finance?.outstanding, p.currency)?.let { add(ClientMktStat("AR", it, ClientMktTone.AMBER)) }
        }
        val rows = p.activity.filter { it.eventType.uppercase() in FINANCE_TYPES }.take(ROW_LIMIT).map { row ->
            val type = row.eventType.uppercase()
            ClientMktRow(
                title = row.title,
                subtitle = clean(row.subtitle) ?: join(listOf(titled(type), row.counterpartyName, dayMonth(row.occurredAt))),
                trailing = money(row.amount, p.currency),
                trailingTone = if (type == "COLLECTION") ClientMktTone.GREEN else ClientMktTone.TEXT,
                chip = clean(row.badge),
                tone = when (type) {
                    "COLLECTION" -> ClientMktTone.GREEN
                    "SPEND", "PAYMENT", "VENDOR_COST" -> ClientMktTone.AMBER
                    else -> ClientMktTone.ACCENT
                },
            )
        }
        return shell.copy(stats = stats, rows = rows)
    }

    fun activityCard(p: OperatingProjectionDto, group: OperatingPulseMetricGroupDto, today: String): ClientMktCard {
        val rows = p.activity
        val stats = buildList {
            metric(group, "records")?.let { add(ClientMktStat("Records", it)) }
            if (rows.isNotEmpty()) add(ClientMktStat("Events today", rows.count { it.occurredAt.take(10) == today }.toString()))
            p.marketing?.stageReadiness.orEmpty().take(4).forEach { stage ->
                val label = stage.label ?: stage.stage ?: "Stage"
                val status = (stage.status ?: "NOT_PLANNED").replace('_', ' ').lowercase()
                if (status != "not planned") {
                    add(ClientMktStat(label, "${stage.done ?: 0}/${stage.eligible ?: 0} · $status"))
                }
            }
        }
        val list = rows.take(ROW_LIMIT).map { row ->
            val chip = clean(row.badge) ?: titled(row.status)
            val stage = row.lifecycleStage?.let { MarketingTaxonomy.stageLabel(it) }
            val family = row.channelFamily?.let { MarketingTaxonomy.familyLabel(it) }
            ClientMktRow(
                title = row.title,
                subtitle = clean(row.subtitle) ?: join(
                    listOf(stage, family, row.channelName ?: row.counterpartyName, dayMonth(row.occurredAt)),
                ),
                chip = chip,
                tone = barTone(chip),
                activityId = row.id.takeIf { row.eventType.equals("ACTIVITY", true) },
            )
        } + p.marketing?.familyRollups.orEmpty().take(3).map { fam ->
            ClientMktRow(
                title = fam.label ?: fam.family ?: "Family",
                subtitle = "${fam.activities ?: 0} activities",
                trailing = fam.spend,
                tone = ClientMktTone.ACCENT,
            )
        }
        return pulseShell(group, "Activity").copy(stats = stats, rows = list)
    }

    // endregion

    // region Board cards (Moments / Life / Memory)

    fun barTone(chip: String?): ClientMktTone = when (chip.orEmpty().lowercase()) {
        "overdue", "cancelled", "rejected", "at risk", "risk", "late" -> ClientMktTone.RED
        "unavailable", "part", "partial", "due", "on hold", "pending", "open" -> ClientMktTone.AMBER
        "settled", "done", "delivered", "approved", "on track", "complete", "completed" -> ClientMktTone.GREEN
        else -> ClientMktTone.ACCENT
    }

    data class BoardSlot(val section: String, val display: String, val title: String)

    /** Figma card order per tab → server section code. Life AN-L04 is "People Today" (`L5`). */
    fun boardSlots(tab: OperatingTab): List<BoardSlot> = when (tab) {
        OperatingTab.MOMENTS -> listOf(
            BoardSlot("M4", "AN-M04", "Open Commitments"),
            BoardSlot("M1", "AN-M01", "Campaign / Business Moment"),
            BoardSlot("M2", "AN-M02", "People"),
            BoardSlot("M3", "AN-M03", "Channels & Network"),
        )
        OperatingTab.LIFE -> listOf(
            BoardSlot("L1", "AN-L01", "Current Campaign"),
            BoardSlot("L2", "AN-L02", "Channel Activity"),
            BoardSlot("L3", "AN-L03", "Money Moving"),
            BoardSlot("L5", "AN-L04", "People Today"),
        )
        OperatingTab.MEMORY -> listOf(
            BoardSlot("ME1", "AN-ME01", "Monthly Memory"),
            BoardSlot("ME2", "AN-ME02", "Money Memory"),
            BoardSlot("ME3", "AN-ME03", "People & Activity"),
            BoardSlot("ME4", "AN-ME04", "Patterns & Decisions"),
        )
        else -> emptyList()
    }

    val BOARD_WHY: Map<String, String> = mapOf(
        "M4" to "Open payables and receivables are tracked separately — spend ≠ payment, invoice ≠ collection.",
        "M1" to "One Marketing Business Moment holds setup, Quick Adds and analytics — mode is explicit and drives which tiles show.",
        "M2" to "Approver cannot approve their own controlled action — roles gate every Quick Add.",
        "M3" to "Channel metrics require declared unit, scope and attribution. Missing coverage = unavailable, not zero.",
        "L1" to "Today shows live activity progress only — no forecasts mixed into actuals.",
        "L2" to "Zero or missing denominator → unavailable, never 0%. ROAS is not profit.",
        "L3" to "A payment links to an existing payable; it never creates new spend.",
        "L5" to "Updates, issues and risks are distinct chips so risk never hides in notes.",
        "ME1" to "Months with missing coverage stay unavailable — never averaged as zero.",
        "ME2" to "Revisions are versioned with effective dates; memory never overwrites the prior plan.",
        "ME3" to "Activity is attributed to the person who recorded it.",
        "ME4" to "Approval ≠ disbursement. Attributed sales are observational and never booked as revenue.",
    )

    fun sections(p: OperatingProjectionDto?, tab: OperatingTab): List<OperatingBoardSectionDto> = when (tab) {
        OperatingTab.MOMENTS -> p?.boards?.moments
        OperatingTab.LIFE -> p?.boards?.life
        OperatingTab.MEMORY -> p?.boards?.memory
        else -> null
    }.orEmpty()

    fun boardCards(p: OperatingProjectionDto?, tab: OperatingTab, today: String = isoDay()): List<ClientMktCard> {
        p ?: return emptyList()
        val all = sections(p, tab)
        return boardSlots(tab).mapNotNull { slot ->
            val section = all.firstOrNull { it.code.uppercase() == slot.section } ?: return@mapNotNull null
            ClientMktCard(
                id = "board-${slot.section}",
                code = slot.display,
                title = slot.title,
                stats = boardStats(p, section, today),
                rows = section.rows.take(ROW_LIMIT).map { boardRow(it, p.currency) },
                why = clean(section.why) ?: BOARD_WHY[slot.section],
                viewAllWidget = ClientMarketingViewAll.widgetForSection(slot.section),
                style = ClientMktCardStyle.BOARD,
            ) // Keep empty shells so Figma board cards stay visible.
        }
    }

    fun boardRow(row: OperatingActivityDto, currency: String?): ClientMktRow {
        val chip = clean(row.badge)
        val type = row.eventType.uppercase()
        val subtitle = clean(row.subtitle) ?: join(listOf(row.counterpartyName ?: row.channelName, dayMonth(row.occurredAt)))
        val tone = if (chip != null) barTone(chip) else if (type == "COLLECTION") ClientMktTone.GREEN else ClientMktTone.ACCENT
        return ClientMktRow(
            title = row.title,
            subtitle = subtitle,
            trailing = money(row.amount, currency),
            trailingTone = when {
                tone == ClientMktTone.RED -> ClientMktTone.RED
                type == "COLLECTION" -> ClientMktTone.GREEN
                else -> ClientMktTone.TEXT
            },
            chip = chip,
            tone = tone,
        )
    }

    private val VENDOR_KINDS = setOf("VENDOR", "SUPPLIER")
    private val CLIENT_KINDS = setOf("CUSTOMER", "CLIENT", "BUYER", "PARTY")

    fun boardStats(p: OperatingProjectionDto, section: OperatingBoardSectionDto, today: String): List<ClientMktStat> {
        // Server tiles win when present (V099+ boards).
        if (section.metrics.isNotEmpty()) {
            return section.metrics.mapNotNull { m ->
                clean(m.value)?.let { ClientMktStat(m.label.ifEmpty { m.key }, OperatingV12Money.tile(m, p.currency)) }
            }
        }
        val finance = p.financeVisible
        val rows = section.rows
        val out = mutableListOf<ClientMktStat>()
        when (section.code.uppercase()) {
            "M4" -> if (finance) {
                money(p.finance?.payable, p.currency)?.let { out += ClientMktStat("AP", it, ClientMktTone.AMBER) }
                money(p.finance?.outstanding, p.currency)?.let { out += ClientMktStat("AR", it, ClientMktTone.ROSE) }
            }
            "M1" -> {
                titled(p.marketing?.campaignStatus)?.let { out += ClientMktStat("Status", it, ClientMktTone.GREEN) }
                campaignDay(p, today)?.let { out += ClientMktStat("Day", it) }
                out += ClientMktStat("Mode", "Client", ClientMktTone.ACCENT)
            }
            "M2" -> p.participants.size.takeIf { it > 0 }?.let { out += ClientMktStat("Team", it.toString()) }
            "M3" -> {
                p.life?.channels?.size?.takeIf { it > 0 }?.let { out += ClientMktStat("Channels", it.toString()) }
                p.masters?.let { masters ->
                    val vendors = masters.count { it.kind.uppercase() in VENDOR_KINDS }
                    val clients = masters.count { it.kind.uppercase() in CLIENT_KINDS }
                    if (vendors > 0) out += ClientMktStat("Vendors", vendors.toString())
                    if (clients > 0) out += ClientMktStat("Client", clients.toString())
                }
            }
            "L1" -> targetFraction(p)?.let { out += ClientMktStat("Achv.", percent(it, 1), ClientMktTone.ACCENT) }
            "L2" -> {
                money(p.marketing?.cpl, p.currency)?.let { out += ClientMktStat("CPL", it) }
                clean(p.marketing?.roas)?.let { out += ClientMktStat("ROAS", if (it.endsWith("x")) it else "${it}x") }
            }
            "L5" -> if (rows.isNotEmpty()) out += ClientMktStat("Updates", rows.size.toString())
            "ME1" -> rows.count { it.eventType.uppercase() == "MONTH" }.takeIf { it > 0 }
                ?.let { out += ClientMktStat("Months", it.toString()) }
            "ME2" -> if (finance) {
                money(p.finance?.sales, p.currency)?.let { out += ClientMktStat("Invoiced", it) }
                money(p.finance?.received, p.currency)?.let { out += ClientMktStat("Collected", it, ClientMktTone.GREEN) }
                money(p.finance?.cashPaid, p.currency)?.let { out += ClientMktStat("Paid", it) }
            }
            "ME3" -> if (rows.isNotEmpty()) out += ClientMktStat("Activities", rows.size.toString())
            "ME4" -> if (rows.isNotEmpty()) {
                out += ClientMktStat("Decisions", rows.size.toString())
                val approved = rows.count { it.approvalStatus.orEmpty().uppercase() == "APPROVED" }
                out += ClientMktStat("Approved", approved.toString(), ClientMktTone.GREEN)
            }
        }
        return out
    }

    /** "18/30" — elapsed campaign day over total, only while the campaign window contains today. */
    fun campaignDay(p: OperatingProjectionDto, today: String): String? {
        val start = parseDay(p.startDate) ?: return null
        val end = parseDay(p.endDate) ?: return null
        val now = parseDay(today) ?: return null
        if (end < start) return null
        val total = ChronoUnit.DAYS.between(start, end)
        val elapsed = ChronoUnit.DAYS.between(start, now)
        if (elapsed < 0 || elapsed > total) return null
        return "${elapsed + 1}/${total + 1}"
    }

    // endregion

    // region Summary cards (Active moment / Today / Memory · this campaign)

    fun summary(p: OperatingProjectionDto?, tab: OperatingTab, momentTitle: String?, today: String = isoDay()): ClientMktSummary? {
        p ?: return null
        val name = momentName(p, momentTitle)
        val status = titled(p.marketing?.campaignStatus)
        val finance = p.financeVisible
        return when (tab) {
            OperatingTab.MOMENTS -> ClientMktSummary(
                label = "ACTIVE MOMENT",
                title = name,
                chips = listOfNotNull(ClientMktChip("Client Campaign"), status?.let { ClientMktChip(it, dot = true) }),
                kpis = buildList {
                    p.participants.size.takeIf { it > 0 }?.let { add(ClientMktStat("People · Team", it.toString())) }
                    p.life?.channels?.size?.takeIf { it > 0 }?.let { add(ClientMktStat("Channels", it.toString())) }
                    if (finance) money(p.finance?.payable, p.currency)?.let { add(ClientMktStat("AP open", it)) }
                },
            )
            OperatingTab.LIFE -> {
                // Figma Life strip: Open · Done · Money in motion.
                val acts = p.activity
                val open = acts.count {
                    val st = (it.status ?: it.badge).orEmpty().uppercase()
                    st.isEmpty() || st == "OPEN" || st == "IN_PROGRESS" || st == "PLANNED" || st == "BLOCKED"
                }
                val done = acts.count {
                    val st = (it.status ?: it.badge).orEmpty().uppercase()
                    st == "DONE" || st == "SETTLED" || st == "COMPLETE" || st == "COMPLETED"
                }
                ClientMktSummary(
                    label = "TODAY",
                    title = "$name · today",
                    chips = listOfNotNull(
                        longDay(today)?.let { ClientMktChip("Today · $it") },
                        status?.let { ClientMktChip(it, dot = true) },
                    ),
                    kpis = buildList {
                        add(ClientMktStat("Open", open.toString()))
                        add(ClientMktStat("Done", done.toString()))
                        if (finance) {
                            money(p.finance?.eligibleCost ?: p.finance?.cashPaid, p.currency)
                                ?.let { add(ClientMktStat("Money in motion", it)) }
                        }
                    },
                )
            }
            OperatingTab.MEMORY -> ClientMktSummary(
                label = "MEMORY · THIS CAMPAIGN",
                title = "$name · memory",
                chips = listOfNotNull(join(listOf(monthYear(p.startDate), campaignName(p, momentTitle)))?.let { ClientMktChip(it) }),
                kpis = buildList {
                    targetPair(p)?.let { add(ClientMktStat(targetMetricLabel(p), it)) }
                    p.marketing?.pacing?.takeIf { it.isNotBlank() }?.let { add(ClientMktStat("vs last period", it)) }
                        ?: (p.marketing?.orderAchievement ?: p.marketing?.salesAchievement)
                            ?.takeIf { it.isNotBlank() }
                            ?.let { add(ClientMktStat("vs last period", it)) }
                    val b = p.budget
                    if (b != null && b.configured) money(b.amount, p.currency)?.let { add(ClientMktStat("Budget", it)) }
                },
            )
            else -> null
        }
    }

    fun tabTitle(tab: OperatingTab): String = when (tab) {
        OperatingTab.MOMENTS -> "Moments"
        OperatingTab.LIFE -> "Life"
        OperatingTab.MEMORY -> "Memory"
        else -> "Pulse"
    }

    fun tabSubtitle(tab: OperatingTab, today: String = isoDay()): String? = when (tab) {
        OperatingTab.MOMENTS -> "Campaign & commitments"
        OperatingTab.LIFE -> longDay(today)?.let { "Today · $it" }
        OperatingTab.MEMORY -> "Memory & patterns"
        else -> null
    }

    // endregion
}
