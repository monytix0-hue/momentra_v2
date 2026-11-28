package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.R
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingAttentionDto
import com.example.momentra.data.api.OperatingBoardMetricDto
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlin.math.roundToInt

/**
 * TRD/DST v12 tab bodies — Pulse, Moments, Life, Memory.
 *
 * Shared across Trading and Distribution; only [OperatingV12Theme] changes.
 */

@Composable
fun OperatingV12PulseScreen(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    onCapture: (String) -> Unit,
    onViewAll: (String) -> Unit,
    onOpenRow: ((OperatingActivityDto) -> Unit)? = null,
) {
    val title = model.title.orEmpty().ifBlank { theme.label }
    val currency = model.currency
    val period = OperatingV12Date.monthYear(model.startDate) ?: "This month"
    val gstOn = model.gstTracking.equals("YES", ignoreCase = true)

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        OperatingV12PulseHero(
            theme = theme,
            chips = pulseHeroChips(model, theme),
            title = title,
            subtitle = "${OperatingV12Date.fiscalYear(model.startDate)} · ${currency ?: "INR"}",
            badge = if (model.retired) "Books closed" else "Books open · live",
        )
        OperatingV12QuickActions(theme = theme, tinted = true, radius = 16.dp, onOpen = onCapture)

        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            attentionCard(model, theme, onViewAll)
            targetCard(model, theme, period, currency, onViewAll)
            paymentCard(model, theme, currency, onViewAll)
            if (model.financeVisible) financeCard(model, theme, currency, onViewAll)
            activityCard(model, theme, currency, onViewAll, onOpenRow)
            // Contract §9.P06 — show only when GST enabled and projection carries gstPosition (never invent zeros).
            if (gstOn && model.gstPosition != null) gstCard(model, theme, currency, onViewAll)
        }
    }
}

private fun pulseHeroChips(model: OperatingProjectionDto, theme: OperatingV12Theme): List<String> {
    val chips = mutableListOf(model.title.orEmpty().ifBlank { theme.label })
    val state = model.gstState.orEmpty()
    val gstin = model.gstRegistration.orEmpty()
    if (state.isNotEmpty() || gstin.isNotEmpty()) {
        chips += "Channel / Route · ${state.ifBlank { "State" }} · GSTIN ${gstin.ifBlank { "Not recorded" }}"
    } else {
        chips += "${theme.label} · ${model.currency ?: "INR"}"
    }
    return chips
}

@Composable
private fun attentionCard(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    onViewAll: (String) -> Unit,
) {
    val group = model.pulseGroup("ATTENTION")
    val items = model.attention.take(5)
    OperatingV12Card(theme = theme, fill = theme.surface) {
        OperatingV12WidgetHeader(
            title = "Needs Attention",
            subtitle = "Severity then due · goods and money are separate axes",
            onViewAll = { onViewAll("ATTENTION") },
        )
        if (items.isEmpty()) {
            OperatingV12QuietRow("Nothing is waiting.")
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                items.forEach { item ->
                    val chip = attentionChip(item)
                    OperatingV12Row(
                        title = item.title,
                        subtitle = attentionSubtitle(item, model),
                        chip = chip,
                        bar = OperatingV12.bar(chip),
                        accent = theme.accent,
                        onClick = {
                            openOperatingAttention(item, model)
                        },
                    )
                }
            }
        }
        OperatingV12Why(
            text = group?.why
                ?: if (theme.verticalKey == "distribution") {
                    "unexecuted PO/SO, inbound receipts, outward deliveries, AR/AP — never conflate goods move with settlement."
                } else {
                    "open orders, deliveries/receipts due, collections/payments due, issues — never conflate delivery with settlement."
                },
            tone = Color.White,
        )
    }
}

private fun attentionSubtitle(item: OperatingAttentionDto, model: OperatingProjectionDto): String? {
    val parts = buildList {
        item.counterpartyName?.takeIf { it.isNotBlank() }?.let(::add)
        OperatingV12Date.short(item.dueAt)?.let { add("due $it") }
        if (model.financeVisible && !item.amount.isNullOrBlank()) {
            add(OperatingV12Money.amount(item.amount, model.currency))
        }
    }
    return parts.takeIf { it.isNotEmpty() }?.joinToString(" · ")
}

private fun attentionChip(item: OperatingAttentionDto): String? = when (item.severity?.uppercase()) {
    "CRITICAL" -> "Overdue"
    "HIGH" -> "Alert"
    "MEDIUM" -> "Unavailable"
    else -> null
}

@Composable
private fun targetCard(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    period: String,
    currency: String?,
    onViewAll: (String) -> Unit,
) {
    val target = model.target
    val budget = model.budget
    val configured = target?.configured == true
    val targetValue = OperatingV12Money.amount(target?.value, currency)
    val achieved = OperatingV12Money.amount(target?.progress, currency)
    val targetNumber = OperatingV12Money.number(target?.value) ?: 0.0
    val progressNumber = OperatingV12Money.number(target?.progress) ?: 0.0
    val fraction = if (targetNumber > 0) progressNumber / targetNumber else 0.0
    val onTrack = targetNumber > 0 && progressNumber >= targetNumber * 0.7
    val spentNumber = OperatingV12Money.number(budget?.spent) ?: 0.0
    val amountNumber = OperatingV12Money.number(budget?.amount) ?: 0.0
    val usedPct = if (amountNumber > 0) ((spentNumber / amountNumber) * 100).roundToInt() else null

    OperatingV12Card(theme = theme, fill = theme.surface) {
        OperatingV12WidgetHeader(
            title = "Target & Budget",
            subtitle = "Period · $period · as-of effective plan",
            onViewAll = { onViewAll("TARGET_BUDGET") },
        )
        Row(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(theme.canvas)
                .border(1.dp, theme.accent.copy(alpha = 0.22f), RoundedCornerShape(16.dp))
                .padding(14.dp),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
        ) {
            OperatingV12Ring(
                fraction = fraction,
                caption = if (targetNumber > 0) "${(fraction * 100).roundToInt()}%" else "—",
                note = "of target",
                accent = theme.accent,
            )
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    "ACHIEVEMENT VS TARGET",
                    color = theme.accent,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 10.sp,
                    letterSpacing = 0.6.sp,
                )
                Text(
                    if (configured && targetNumber > 0) "Sales $achieved of $targetValue" else "No target set",
                    color = Color.White,
                    fontFamily = PlusJakartaSans,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    maxLines = 2,
                )
                if (configured && targetNumber > 0) {
                    val tone = if (onTrack) OperatingV12.green else OperatingV12.amber
                    Text(
                        if (onTrack) "● On track" else "● Behind plan",
                        color = tone,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                        fontSize = 10.sp,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(tone.copy(alpha = 0.16f))
                            .padding(horizontal = 8.dp, vertical = 3.dp),
                    )
                }
            }
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OperatingV12Tile("Sales", achieved, modifier = Modifier.weight(1f))
            OperatingV12Tile("Target", targetValue, modifier = Modifier.weight(1f))
        }
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OperatingV12Tile("Budget used", usedPct?.let { "$it%" } ?: "—", tone = OperatingV12.cyan, modifier = Modifier.weight(1f))
            OperatingV12Tile("Spend", OperatingV12Money.amount(budget?.spent, currency), modifier = Modifier.weight(1f))
            OperatingV12Tile("Budget", OperatingV12Money.amount(budget?.amount, currency), modifier = Modifier.weight(1f))
        }
        OperatingV12Why(
            text = model.pulseGroup("TARGET_BUDGET")?.why
                ?: "sales ÷ effective target; spend ÷ effective budget. Empty ≠ zero — coverage noted when attribution is partial.",
            tone = Color.White,
        )
    }
}

@Composable
private fun paymentCard(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    currency: String?,
    onViewAll: (String) -> Unit,
) {
    val due = model.paymentReadiness
    val receivable = due.filter { it.relevance.equals("RECEIVABLE", ignoreCase = true) }
    val payable = due.filter { it.relevance.equals("PAYABLE", ignoreCase = true) }
    val receivableTotal = receivable.mapNotNull { OperatingV12Money.number(it.amount) }.sum()
    val payableTotal = payable.mapNotNull { OperatingV12Money.number(it.amount) }.sum()
    val overdueAr = receivable.filter { it.dueBucket.equals("OVERDUE", ignoreCase = true) }
        .mapNotNull { OperatingV12Money.number(it.amount) }.sum()
    val overdueAp = payable.filter { it.dueBucket.equals("OVERDUE", ignoreCase = true) }
        .mapNotNull { OperatingV12Money.number(it.amount) }.sum()

    OperatingV12Card(theme = theme, fill = theme.surface) {
        OperatingV12WidgetHeader(
            title = "Payment Readiness",
            subtitle = "Invoice totals include GST · dues with due dates",
            onViewAll = { onViewAll("PAYMENT_READINESS") },
        )
        if (due.isNotEmpty()) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OperatingV12Tile("Collections due", OperatingV12Money.compact(receivableTotal, currency), tone = OperatingV12.red, modifier = Modifier.weight(1f))
                OperatingV12Tile("Overdue AR", OperatingV12Money.compact(overdueAr, currency), tone = OperatingV12.red, modifier = Modifier.weight(1f))
            }
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OperatingV12Tile("Supplier dues", OperatingV12Money.compact(payableTotal, currency), modifier = Modifier.weight(1f))
                OperatingV12Tile("Overdue AP", OperatingV12Money.compact(overdueAp, currency), tone = OperatingV12.red, modifier = Modifier.weight(1f))
            }
        } else {
            OperatingV12TileGrid(
                theme = theme,
                metrics = model.pulseGroup("PAYMENT_READINESS")?.metrics.orEmpty(),
                columns = 2,
                currency = currency,
            )
        }
        OperatingV12Why(
            text = model.pulseGroup("PAYMENT_READINESS")?.why
                ?: "open payable/receivable = charge − allocations/credits. No overdue alert without a due date.",
            tone = Color.White,
        )
    }
}

@Composable
private fun financeCard(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    currency: String?,
    onViewAll: (String) -> Unit,
) {
    val metrics = model.pulseGroup("FINANCE")?.metrics.orEmpty()
    OperatingV12Card(theme = theme, fill = theme.surface) {
        OperatingV12WidgetHeader(
            title = "Finance",
            subtitle = "Flows by event date · balances as-of end",
            onViewAll = { onViewAll("FINANCE") },
        )
        OperatingV12TileGrid(
            theme = theme,
            metrics = metrics,
            columns = if (metrics.size >= 5) 3 else 2,
            currency = currency,
        )
        OperatingV12Why(
            text = model.pulseGroup("FINANCE")?.why
                ?: "revenue/purchase tax-exclusive; AR/AP GST-inclusive. Sale ≠ receipt — cash only from receipts/payments.",
            tone = Color.White,
        )
    }
}

@Composable
private fun activityCard(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    currency: String?,
    onViewAll: (String) -> Unit,
    onOpenRow: ((OperatingActivityDto) -> Unit)?,
) {
    val group = model.pulseGroup("ACTIVITY")
    val rows = model.activity.take(4)
    OperatingV12Card(theme = theme, fill = theme.surface) {
        OperatingV12WidgetHeader(
            title = "Activity",
            subtitle = "Today · posted events only",
            onViewAll = { onViewAll("ACTIVITY") },
        )
        OperatingV12TileGrid(
            theme = theme,
            metrics = group?.metrics.orEmpty(),
            columns = 3,
            currency = currency,
        )
        if (rows.isEmpty()) {
            Text("Nothing recorded yet.", color = OperatingV12.subtitle, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                rows.forEach { row ->
                    Text(
                        activityLine(row, model),
                        color = OperatingV12.title,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Medium,
                        fontSize = 12.sp,
                        modifier = Modifier
                            .fillMaxWidth()
                            .then(
                                if (onOpenRow != null) Modifier.clickable { onOpenRow(row) } else Modifier,
                            ),
                    )
                }
            }
        }
        OperatingV12Why(
            text = group?.why
                ?: "chronological posted timeline; drafts/reversed distinguished; money vs operational events labeled.",
            tone = Color.White,
        )
    }
}

private fun activityLine(row: OperatingActivityDto, model: OperatingProjectionDto): String {
    val parts = mutableListOf("· ${row.title.ifBlank { row.eventType.replaceFirstChar { it.uppercase() } }}")
    if (model.financeVisible && !row.amount.isNullOrBlank()) {
        parts += OperatingV12Money.amount(row.amount, model.currency)
    }
    row.counterpartyName?.takeIf { it.isNotBlank() }?.let { parts += it }
    return parts.joinToString(" · ")
}

@Composable
private fun gstCard(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    currency: String?,
    onViewAll: (String) -> Unit,
) {
    val gst = model.gstPosition
    val difference = OperatingV12Money.number(gst?.difference) ?: 0.0
    val differenceText = OperatingV12Money.amount(gst?.difference, currency)
    OperatingV12Card(theme = theme, fill = theme.surface) {
        OperatingV12WidgetHeader(
            title = "GST Position",
            subtitle = "Current month · As of ${OperatingV12Date.monthDayYear(model.endDate) ?: OperatingV12Date.today()} · GST enabled",
            onViewAll = { onViewAll("GST") },
        )
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OperatingV12Tile("GST on Sales", OperatingV12Money.amount(gst?.outputGst, currency), tone = theme.accent, modifier = Modifier.weight(1f))
            OperatingV12Tile("GST on Purchases", OperatingV12Money.amount(gst?.inputGst, currency), tone = OperatingV12.cyan, modifier = Modifier.weight(1f))
            OperatingV12Tile(
                "Est. difference",
                differenceText,
                tone = if (difference == 0.0) OperatingV12.title else OperatingV12.red,
                modifier = Modifier.weight(1f),
            )
        }
        Text(
            "Estimated difference: $differenceText payable before adjustments",
            color = OperatingV12.subtitle,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Medium,
            fontSize = 12.sp,
        )
        OperatingV12Why(
            text = model.pulseGroup("GST")?.why
                ?: "Output GST − Input GST (indicative). Never label as government refund due. Hidden when GST disabled.",
            tone = Color.White,
        )
    }
}

// ─── Moments ───────────────────────────────────────────────────────────────

@Composable
fun OperatingV12MomentsScreen(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    onCapture: (String) -> Unit,
    onViewAll: (String) -> Unit,
    onOpenRow: ((OperatingActivityDto) -> Unit)? = null,
) {
    // Manufacturing emits M3 (Business Network), not trading `network`.
    val network = if (theme.isManufacturing) {
        model.sectionByCode("M3")
    } else {
        model.sectionByCode("network")
    }
    val commitments = model.sectionByCode("M4")
    val title = model.title.orEmpty().ifBlank { theme.label }
    val peopleCount = when {
        theme.isManufacturing ->
            model.participants.size.takeIf { it > 0 }
                ?: network?.rows.orEmpty().size
        else -> null
    }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        OperatingV12Hero(
            theme = theme,
            eyebrow = "ACTIVE MOMENT",
            title = title,
            chips = listOf(
                OperatingV12ChipSpec(theme.label, theme.accent),
                OperatingV12ChipSpec(
                    if (model.retired) "Books closed" else "Books open",
                    OperatingV12.green,
                    dot = true,
                ),
            ),
            kpis = listOf(
                OperatingV12KpiSpec(
                    "People · ${theme.partyNoun}",
                    peopleCount?.toString()
                        ?: OperatingV12Metric.value(network, "buyers", model.currency)
                        ?: "—",
                ),
                OperatingV12KpiSpec(
                    "AR open",
                    OperatingV12Metric.value(commitments, "toCollect", model.currency) ?: "—",
                    theme.accent,
                ),
            ),
        )
        OperatingV12QuickActions(theme = theme, onOpen = onCapture)
        // Restaurant Food · Spice Route Moments View-all map: M1 / M2 / network / M4.
        if (theme.isRestaurantFood) {
            sectionCard(
                model, theme, "M1", "My Restaurant",
                "Outlet identity · plan · GST · hours · menu",
                listOf("identity", "plan", "gst"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "M2", "People",
                "Owner · kitchen · floor · cashier",
                listOf("owner", "staff", "roles"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "network", "Business Network",
                "In-dining · takeaway · cloud · vendors",
                listOf("buyers", "suppliers", "channels"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "M4", "Open Commitments",
                "Open tickets · AR/AP · not alarms",
                listOf("toCollect", "toPay", "openOrders"),
                mapOf("AR" to "AR", "toCollect" to "AR", "toPay" to "AP", "openOrders" to "Orders / KOT"),
                onViewAll, onOpenRow,
            )
            return@Column
        }
        // BrightCare Moments — M01–M04 exact Figma titles (never Trading People & Network).
        if (theme.isConsumerService) {
            sectionCard(
                model, theme, "M1", "My Services Business",
                "Studio identity · plan · GST · hours · services",
                listOf("identity", "plan", "gst"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "M2", "People",
                "Owner · staff · roles · invite",
                listOf("owner", "staff", "roles"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "network", "Business Network",
                "Named clients · walk-in · suppliers / channels",
                listOf("buyers", "suppliers", "channels"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "M4", "Open Commitments",
                "Open bookings · AR/AP · not alarms",
                listOf("toCollect", "toPay", "openOrders"),
                mapOf("AR" to "AR", "toCollect" to "AR", "toPay" to "AP", "openOrders" to "Bookings"),
                onViewAll, onOpenRow,
            )
            return@Column
        }
        // Harbor Mart Moments — M01–M04 exact Figma titles (never Trading Dealers / Fulfilment).
        if (theme.isRetailStore) {
            sectionCard(
                model, theme, "M1", "My Retail Business",
                "Store identity · plan · GST · hours",
                listOf("identity", "plan", "gst"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "M2", "People",
                "Owner · floor · cashier · invite",
                listOf("owner", "staff", "roles"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "network", "Business Network",
                "Walk-in · named credit · suppliers / channels",
                listOf("buyers", "suppliers", "channels"), emptyMap(), onViewAll, onOpenRow,
            )
            sectionCard(
                model, theme, "M4", "Open Commitments",
                "What is still open · not alarms",
                listOf("toCollect", "toPay", "openOrders"),
                mapOf("AR" to "AR", "toCollect" to "AR", "toPay" to "AP", "openOrders" to "Orders"),
                onViewAll, onOpenRow,
            )
            return@Column
        }
        val openTitle = when {
            theme.isRetailStore -> "Open Store Commitments"
            theme.isConsumerService -> "Open Bookings"
            theme.isMadeToOrder -> "Open Jobs"
            theme.isManufacturing -> "Open Commitments"
            else -> "Open Commitments"
        }
        val openOrdersLabel = when {
            theme.isRetailStore -> "Orders"
            theme.isConsumerService -> "Bookings"
            theme.isMadeToOrder -> "Jobs"
            else -> "Open orders"
        }
        sectionCard(model, theme, "M4", openTitle, "What is still open · not alarms",
            listOf("toCollect", "toPay", "openOrders"),
            mapOf("AR" to "AR", "toCollect" to "AR", "toPay" to "AP", "openOrders" to openOrdersLabel),
            onViewAll, onOpenRow)
        val ordersTitle = when {
            theme.isRetailStore -> "Orders & Commitments"
            theme.isConsumerService -> "Appointments / Jobs"
            theme.isMadeToOrder -> "Current Jobs"
            theme.isManufacturing -> "Work Orders & Commitments"
            else -> "Orders & Commitments"
        }
        val ordersSub = when {
            theme.isRetailStore -> "Customer / PO · commitment only · not revenue"
            theme.isConsumerService -> "Booked · in progress · completed · not revenue"
            theme.isMadeToOrder -> "Confirmed jobs · commitment only · not revenue"
            theme.isManufacturing -> "Plant work orders · commitment only"
            theme.verticalKey == "distribution" -> "Open dealer & supplier orders · commitment only"
            else -> "Open buyer & supplier orders · commitment only"
        }
        sectionCard(model, theme, "orders", ordersTitle, ordersSub,
            listOf("openOrders", "inTransit", "netSales"), emptyMap(), onViewAll, onOpenRow)
        if (theme.isConsumerService) {
            sectionCard(
                model, theme, "services", "Services",
                "Finalized charge · completed · charge pending",
                listOf("charged", "completed", "pending"), emptyMap(), onViewAll, onOpenRow,
            )
        }
        if (theme.isManufacturing) {
            // Backend familyMomentSections(MANUFACTURING_PRODUCTION): orders / production / stock.
            val productionTitle = if (theme.isMadeToOrder) "Job Output" else "Production"
            val productionSub = if (theme.isMadeToOrder) {
                "Recorded vs accepted against open jobs"
            } else {
                "Recorded vs accepted plant output"
            }
            sectionCard(
                model, theme, "production", productionTitle, productionSub,
                listOf("recorded", "accepted", "pending"), emptyMap(), onViewAll, onOpenRow,
            )
        }
        val stockTitle = when {
            theme.isRetailStore -> "Stock & Products"
            theme.isConsumerService -> "Supplies & Stock"
            theme.isMadeToOrder -> "Job Operations"
            theme.isManufacturing -> "Stock & Products"
            else -> "Stock & Products"
        }
        val stockSub = when {
            theme.isRetailStore -> "On hand · receive · damage · replenish"
            theme.isConsumerService -> "Consumables · supply count · usage"
            theme.isMadeToOrder -> "WIP against open jobs · materials & FG"
            theme.isManufacturing -> "Material · WIP · finished goods"
            theme.verticalKey == "distribution" -> "Inbound receipts · outward deliveries · routes"
            else -> "Physical movements · warehouse + routes"
        }
        sectionCard(model, theme, "stock", stockTitle, stockSub,
            listOf("onHand", "stockMoves", "low"), emptyMap(), onViewAll, onOpenRow)
        if (!theme.isManufacturing) {
            val networkTitle = when {
                theme.isRetailStore -> "Customers & Network"
                theme.isConsumerService -> "Customers & Network"
                else -> "People & Network"
            }
            val networkSub = when {
                theme.isRetailStore -> "Walk-in · named credit · suppliers / channels"
                theme.isConsumerService -> "Named clients · anonymous · suppliers / channels"
                theme.verticalKey == "distribution" -> "Bound suppliers, dealers & channels"
                else -> "Bound suppliers, buyers & routes"
            }
            sectionCard(
                model, theme, "network", networkTitle, networkSub,
                listOf("buyers", "suppliers", "channels"), emptyMap(), onViewAll, onOpenRow,
            )
        }
    }
}

// ─── Life ──────────────────────────────────────────────────────────────────

@Composable
fun OperatingV12LifeScreen(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    onCapture: (String) -> Unit,
    onViewAll: (String) -> Unit,
    onOpenRow: ((OperatingActivityDto) -> Unit)? = null,
) {
    val money = model.sectionByCode("L3")
    val title = model.title.orEmpty().ifBlank { theme.label }
    val openCount = money?.rows.orEmpty().count { row ->
        when (row.badge?.uppercase()) {
            "OPEN", "PART", "OVERDUE", "DUE", "TRANSIT" -> true
            else -> false
        }
    }
    val doneCount = money?.rows.orEmpty().count { row ->
        when (row.badge?.uppercase()) {
            "DONE", "SETTLED", "DELIVERED" -> true
            else -> false
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        OperatingV12QuickActions(theme = theme, onOpen = onCapture)
        OperatingV12Hero(
            theme = theme,
            eyebrow = "TODAY",
            title = "$title · today",
            titleSize = 22,
            chips = listOf(
                OperatingV12ChipSpec("Today · ${OperatingV12Date.today()}", theme.accent),
                OperatingV12ChipSpec(
                    if (model.retired) "Books closed" else "Books open",
                    OperatingV12.green,
                    dot = true,
                ),
            ),
            kpis = listOf(
                OperatingV12KpiSpec("Open", "$openCount", theme.accent),
                OperatingV12KpiSpec("Done", "$doneCount", OperatingV12.green),
                OperatingV12KpiSpec(
                    "Money in motion",
                    OperatingV12Metric.value(money, "net", model.currency) ?: "—",
                ),
            ),
        )
        val lifeBusiness = when {
            theme.isRestaurantFood -> "Current Service"
            theme.isRetailStore -> "Current Business"
            theme.isConsumerService -> "Current Studio"
            theme.isMadeToOrder -> "Current Jobs"
            // Projection widget label for MANUFACTURING_PRODUCTION L1.
            theme.isManufacturing -> "Current Production"
            else -> "Current Business"
        }
        sectionCard(model, theme, "L1", lifeBusiness, "As-of today · ${OperatingV12Date.today()}",
            listOf("sales", "stockMoves", "issues"), emptyMap(), onViewAll, onOpenRow)
        val lifeL2Title = when {
            theme.isRestaurantFood -> "Sales & Orders"
            theme.isRetailStore -> "Sales & Orders"
            theme.isConsumerService -> "Bookings & Charges"
            theme.isMadeToOrder -> "Jobs & Customers"
            theme.isManufacturing -> "Orders / Buyers"
            theme.isTrading -> "Buyers & Channels"
            else -> "Dealers & Channels"
        }
        val lifeL2Sub = when {
            theme.isRestaurantFood -> "In-dining · takeaway · cloud · billed revenue"
            theme.isRetailStore -> "Counter · online · named credit · posted sales"
            theme.isConsumerService -> "Appointment · walk-in · home · finalized revenue"
            theme.isMadeToOrder -> "Attributed work by customer and channel"
            theme.isManufacturing -> "Attributed plant sales by buyer and channel"
            theme.verticalKey == "distribution" -> "Dealer / channel mix · principals & routes"
            else -> "Channel / territory mix · this month"
        }
        sectionCard(
            model, theme, "L2",
            lifeL2Title,
            lifeL2Sub,
            listOf("channels", "buyers", "sales"), emptyMap(), onViewAll, onOpenRow,
        )
        sectionCard(model, theme, "L3", "Money Moving", "Cash in / out · cash basis",
            listOf("collected", "paid", "net"), emptyMap(), onViewAll, onOpenRow)
        // Projection widget label for MANUFACTURING_PRODUCTION L4 is Production Operations.
        val lifePeople = when {
            theme.isRestaurantFood -> "Operations / Stock"
            theme.isRetailStore -> "Operations / Stock"
            theme.isConsumerService -> "Operations"
            theme.isMadeToOrder -> "Job Operations"
            theme.isManufacturing -> "Production Operations"
            else -> "People & Activity"
        }
        sectionCard(model, theme, "L4", lifePeople, when {
            theme.isRetailStore || theme.isRestaurantFood -> "On hand · receive · transfer · replenish"
            theme.isConsumerService -> "Staff · rooms · issues · follow-ups"
            else -> "Assigned follow-ups"
        },
            listOf("stockMoves", "issues", "updates"), emptyMap(), onViewAll, onOpenRow)
    }
}

// ─── Memory ────────────────────────────────────────────────────────────────

@Composable
fun OperatingV12MemoryScreen(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    onCapture: (String) -> Unit,
    onStory: () -> Unit,
    onViewAll: (String) -> Unit,
    onOpenRow: ((OperatingActivityDto) -> Unit)? = null,
) {
    val monthly = model.sectionByCode("ME1")
    val money = model.sectionByCode("ME2")
    val period = OperatingV12Date.monthYear(model.startDate) ?: "This month"
    val title = model.title.orEmpty().ifBlank { theme.label }

    Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
        OperatingV12QuickActions(theme = theme, onOpen = onCapture)
        OperatingV12Hero(
            theme = theme,
            eyebrow = "MEMORY · CLOSED PERIOD",
            title = "$title · memory",
            titleSize = 22,
            chips = listOf(
                OperatingV12ChipSpec("$period · target v2", theme.accent),
                OperatingV12ChipSpec("vs last period"),
            ),
            kpis = listOf(
                OperatingV12KpiSpec("Sales", OperatingV12Metric.value(monthly, "netSales", model.currency) ?: "—", Color.White),
                OperatingV12KpiSpec("Records", OperatingV12Metric.value(monthly, "records", model.currency) ?: "—", OperatingV12.cyan),
                OperatingV12KpiSpec("Collected", OperatingV12Metric.value(money, "collected", model.currency) ?: "—", theme.accent),
            ),
        )
        storyCta(theme, period, onStory)
        val me1Sub = when {
            theme.isRestaurantFood -> "Closed periods · order · serve · collect ($period)"
            theme.isRetailStore -> "Closed periods · stock · sell · settle ($period)"
            theme.isConsumerService -> "Closed periods · bookings & charges ($period)"
            theme.isMadeToOrder -> "Closed periods · jobs & invoices ($period)"
            theme.isManufacturing -> "Closed periods · plant target v2 ($period)"
            else -> "Closed periods · target v2 ($period)"
        }
        sectionCard(model, theme, "ME1", "Monthly Memory", me1Sub,
            listOf("netSales", "months", "records"), emptyMap(), onViewAll, onOpenRow)
        sectionCard(model, theme, "ME2", "Money Memory", "Settled chains · FY 2026–27",
            listOf("collected", "paid", "credits"), emptyMap(), onViewAll, onOpenRow)
        val fulfilTitle = when {
            theme.isRestaurantFood -> "People & Activity"
            theme.isRetailStore -> "People & Activity"
            theme.isConsumerService -> "People & Activity"
            theme.isMadeToOrder -> "Job Fulfilment Memory"
            theme.isManufacturing -> "Fulfilment Memory"
            else -> "Fulfilment Memory"
        }
        val fulfilSub = when {
            theme.isRestaurantFood -> "Order → prep → ready → fulfill → bill → collect"
            theme.isRetailStore -> "Stock → sell → collect → replenish → settle"
            theme.isConsumerService -> "Book → deliver → finalize charge → collect"
            theme.isMadeToOrder -> "Job → produce → invoice → dispatch"
            theme.isManufacturing -> "Order → produce → dispatch"
            else -> "Order → dispatch → route delivery"
        }
        sectionCard(
            model, theme,
            if (theme.isRetailStore || theme.isRestaurantFood || theme.isConsumerService) "ME3" else "fulfilment",
            fulfilTitle,
            fulfilSub,
            listOf("delivered", "received", "returns"), emptyMap(), onViewAll, onOpenRow,
        )
        sectionCard(
            model, theme, "ME4",
            if (theme.isRetailStore || theme.isRestaurantFood || theme.isConsumerService) "Patterns & Decisions" else "People & Patterns",
            if (theme.isRetailStore || theme.isRestaurantFood || theme.isConsumerService) "Repeat behaviour · decisions · 6 months" else "Repeat behaviour · 6 months",
            listOf("issues", "approvals"), emptyMap(), onViewAll, onOpenRow, columns = 2,
        )
    }
}

@Composable
private fun storyCta(theme: OperatingV12Theme, period: String, onStory: () -> Unit) {
    val dist = theme.verticalKey == "distribution"
    val blurb = if (dist) {
        "Turn verified procurement, deliveries and settlement into an 8-slide Story you can relive and share."
    } else {
        "Turn this moment’s verified activity into an 8-slide Story you can relive and share."
    }
    val generateSub = if (dist) {
        "8 slides · Dealers · Routes · Settlement · $period preselected"
    } else {
        "Eight pages from recorded activity · $period preselected"
    }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // Figma TRD/DST-STORY-STATE · Memory empty stories
        Column(
            Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(Color.White.copy(alpha = 0.06f))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text("Stories", color = theme.accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text("No stories yet", color = Color.White, fontFamily = PlusJakartaSans, fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
            Text(
                blurb,
                color = Color.White.copy(alpha = 0.7f),
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = 12.sp,
            )
        }
        Column(
            Modifier
                .fillMaxWidth()
                .shadow(12.dp, RoundedCornerShape(18.dp), ambientColor = theme.accent.copy(alpha = 0.35f), spotColor = theme.accent.copy(alpha = 0.35f))
                .clip(RoundedCornerShape(18.dp))
                .background(theme.accent)
                .clickable(onClick = onStory)
                .padding(horizontal = 18.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Icon(
                painter = painterResource(R.drawable.ic_business_empty_sparkline),
                contentDescription = null,
                tint = OperatingV12.deepInk,
                modifier = Modifier.padding(bottom = 2.dp),
            )
            Text("GENERATE STORY", color = OperatingV12.deepInk, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Black, fontSize = 15.sp)
            Text(
                generateSub,
                color = OperatingV12.deepInk.copy(alpha = 0.8f),
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Medium,
                fontSize = 11.sp,
            )
        }
    }
}

@Composable
private fun sectionCard(
    model: OperatingProjectionDto,
    theme: OperatingV12Theme,
    code: String,
    title: String,
    subtitle: String,
    keys: List<String>,
    labels: Map<String, String>,
    onViewAll: (String) -> Unit,
    onOpenRow: ((OperatingActivityDto) -> Unit)?,
    columns: Int = 3,
) {
    val section = model.sectionByCode(code)
    val metrics = OperatingV12Tiles.ordered(section, keys, columns, model.currency).map { metric ->
        val label = labels[metric.key]
        if (label == null) metric else metric.copy(label = label)
    }
    val rows = section?.rows.orEmpty().take(3)
    val cardFill = if (theme.isTrading) theme.surface else OperatingV12.surface
    OperatingV12Card(theme = theme, fill = cardFill) {
        OperatingV12WidgetHeader(title = title, subtitle = subtitle, onViewAll = { onViewAll(code) })
        OperatingV12TileGrid(theme = theme, metrics = metrics, columns = if (metrics.size == 2) 2 else columns, currency = model.currency)
        if (rows.isEmpty()) {
            Text("Not recorded yet.", color = OperatingV12.subtitle, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                rows.forEach { row ->
                    OperatingV12Row(
                        title = row.title,
                        subtitle = row.subtitle,
                        trailing = rowTrailing(row, model),
                        chip = row.badge,
                        bar = OperatingV12.bar(row.badge),
                        accent = theme.accent,
                        onClick = onOpenRow?.let { { it(row) } },
                    )
                }
            }
        }
        OperatingV12Why(section?.why)
    }
}

private fun rowTrailing(row: OperatingActivityDto, model: OperatingProjectionDto): String? {
    if (model.financeVisible && !row.amount.isNullOrBlank()) {
        return OperatingV12Money.amount(row.amount, model.currency)
    }
    if (!row.quantity.isNullOrBlank()) {
        return listOfNotNull(row.quantity, row.unit).joinToString(" ")
    }
    return null
}
