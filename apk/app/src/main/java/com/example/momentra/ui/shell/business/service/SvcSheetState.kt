package com.example.momentra.ui.shell.business.service

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingPaymentDto
import com.example.momentra.ui.shell.business.shared.OperatingBoardSectionBody
import com.example.momentra.ui.shell.business.shared.OperatingBoardRowRow
import com.example.momentra.ui.shell.business.shared.OperatingPulseSurface
import com.example.momentra.ui.shell.business.shared.OperatingPulseTiles
import com.example.momentra.ui.shell.business.shared.OperatingSheetChrome
import com.example.momentra.ui.shell.business.shared.OperatingSheetFrame
import com.example.momentra.ui.shell.business.shared.OperatingSheetSpec
import com.example.momentra.ui.shell.business.shared.OperatingSheetTheme
import com.example.momentra.ui.shell.business.shared.OperatingWhyFootnote
import com.example.momentra.data.api.OperatingProjectionDto
import com.example.momentra.ui.theme.PlusJakartaSans
import com.example.momentra.ui.theme.ServicesTeal

/**
 * Consumer Service (BrightCare) View-all surfaces — one per Figma frame.
 * Reuses the same board/pulse rendering as Trading; only the teal [SvcSheetTheme] differs.
 */
sealed interface SvcSheetState {
    val spec: OperatingSheetSpec

    data object TargetBudget : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "TARGET_BUDGET",
            title = "Target & Budget",
            eyebrow = "What this period is aiming at",
            emptyTitle = "No target set",
            emptyBody = "Set a service target and a period budget to measure the trade against them.",
            pulseSurface = true,
        )
    }

    data object Finance : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "FINANCE",
            title = "Finance",
            eyebrow = "Recorded charges, money in, money still out",
            emptyTitle = "No finance recorded",
            emptyBody = "Charges, collections, and payables appear once recorded.",
            pulseSurface = true,
        )
    }

    data object PaymentReadiness : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "PAYMENT_READINESS",
            title = "Payment Readiness",
            eyebrow = "What can be collected and what must be paid",
            emptyTitle = "Nothing awaiting settlement",
            emptyBody = "Open receivables and payables appear here as they are recorded.",
            pulseSurface = true,
        )
    }

    data object NeedsAttention : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "ATTENTION",
            title = "Needs Attention",
            eyebrow = "Overdue bookings, blocked slots, and waiting on a decision",
            emptyTitle = "Nothing is waiting",
            emptyBody = "Approvals, overdue items, and blockers will show here.",
            pulseSurface = true,
        )
    }

    data object Activity : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "ACTIVITY",
            title = "Activity",
            eyebrow = "Everything recorded in this moment",
            emptyTitle = "Nothing recorded yet",
            emptyBody = "Bookings, charges, purchases, and money collection will show here.",
            pulseSurface = true,
        )
    }

    data object Gst : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "GST",
            title = "GST Position",
            eyebrow = "Indicative tax on recorded records",
            emptyTitle = "No GST recorded",
            emptyBody = "GST appears on records once tracking is on and a rate is supplied.",
            pulseSurface = true,
        )
    }

    data object MyServicesBusiness : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "M1",
            title = "My Services Business",
            eyebrow = "Studio identity, plan, and services",
            emptyTitle = "No studio profile yet",
            emptyBody = "Identity, plan, and the services catalogue appear here.",
        )
    }

    data object People : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "M2",
            title = "People",
            eyebrow = "Owner, staff, and roles",
            emptyTitle = "No people yet",
            emptyBody = "Staff and roles appear as you invite or record them.",
        )
    }

    data object PeopleNetwork : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "M3",
            title = "Business Network",
            eyebrow = "Who runs the service centre",
            emptyTitle = "No people yet",
            emptyBody = "Named clients, staff, and channels appear as you record them.",
        )
    }

    data object OpenCommitments : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "M4",
            title = "Open Commitments",
            eyebrow = "What is still owed in either direction",
            emptyTitle = "No open commitments",
            emptyBody = "Open orders, unsettled money, and dispatches in transit appear here.",
        )
    }

    data object LifeCurrentBusiness : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "L1",
            title = "Current Studio",
            eyebrow = "The service today",
            emptyTitle = "Nothing recorded yet",
            emptyBody = "Board updates and the live position will show here.",
        )
    }

    data object LifeDealersChannels : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "L2",
            title = "Bookings & Charges",
            eyebrow = "Attributed bookings by channel",
            emptyTitle = "No channels recorded",
            emptyBody = "Channel-attributed bookings appear once a channel is chosen.",
        )
    }

    data object LifeMoneyMoving : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "L3",
            title = "Money Moving",
            eyebrow = "Collected, paid, and the pay lag between",
            emptyTitle = "No settlement yet",
            emptyBody = "Collections and payments will show here.",
        )
    }

    data object LifePeopleActivity : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "L4",
            title = "Operations",
            eyebrow = "Who recorded what",
            emptyTitle = "No activity yet",
            emptyBody = "Stock moves, issues, and updates will show here.",
        )
    }

    data object MonthlyMemory : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "ME1",
            title = "Monthly Memory",
            eyebrow = "Each month this service has recorded",
            emptyTitle = "No month recorded",
            emptyBody = "Months appear once records exist in them.",
        )
    }

    data object MoneyMemory : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "ME2",
            title = "Money Memory",
            eyebrow = "Collected, paid, and returned",
            emptyTitle = "No money memory",
            emptyBody = "Settlements and returns will show here.",
        )
    }

    data object FulfilmentMemory : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "ME3",
            title = "People & Activity",
            eyebrow = "Delivered, received, and how late",
            emptyTitle = "No fulfilment recorded",
            emptyBody = "Dispatch and receipt status build this picture.",
        )
    }

    data object PeoplePatterns : SvcSheetState {
        override val spec = OperatingSheetSpec(
            code = "ME4",
            title = "Patterns & Decisions",
            eyebrow = "What repeats and what is waiting on approval",
            emptyTitle = "No pattern yet",
            emptyBody = "Repeated issues and pending approvals will show here.",
        )
    }
}

/** All eighteen BrightCare surfaces in Figma order, used by tests and the sheet router. */
val SVC_SHEET_STATES: List<SvcSheetState> = listOf(
    SvcSheetState.TargetBudget,
    SvcSheetState.Finance,
    SvcSheetState.PaymentReadiness,
    SvcSheetState.NeedsAttention,
    SvcSheetState.Activity,
    SvcSheetState.Gst,
    SvcSheetState.MyServicesBusiness,
    SvcSheetState.People,
    SvcSheetState.PeopleNetwork,
    SvcSheetState.OpenCommitments,
    SvcSheetState.LifeCurrentBusiness,
    SvcSheetState.LifeDealersChannels,
    SvcSheetState.LifeMoneyMoving,
    SvcSheetState.LifePeopleActivity,
    SvcSheetState.MonthlyMemory,
    SvcSheetState.MoneyMemory,
    SvcSheetState.FulfilmentMemory,
    SvcSheetState.PeoplePatterns,
)

/** Teal-on-slate sheet theme for Consumer Service (SVC-SHEET). */
val SvcSheetTheme = OperatingSheetTheme(
    accent = ServicesTeal.teal,
    accentSoft = ServicesTeal.lime,
    canvas = ServicesTeal.sheet,
    surface = ServicesTeal.card,
    inset = ServicesTeal.surfaceWell,
    border = ServicesTeal.slateBorder,
    ink = ServicesTeal.slateInk,
    body = ServicesTeal.slateBody,
    warning = ServicesTeal.warning,
    negative = ServicesTeal.errorSoft,
)

/**
 * Consumer Service view-all bottom sheet — renders SvcSheetState with service-specific teal theme.
 * Adapted from TradingBoardSheet pattern but accepts SvcSheetState for type safety and
 * service-specific titles/specs.
 */
@Composable
fun SvcBoardSheet(
    state: SvcSheetState,
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme = SvcSheetTheme,
    onDismiss: () -> Unit,
    onFooterAction: ((String) -> Unit)? = null,
) {
    val spec = state.spec
    val section = model.sectionByCode(spec.code)
    val total = when (spec.code) {
        "ATTENTION" -> model.attention.size
        "PAYMENT_READINESS" -> model.paymentReadiness.size
        "ACTIVITY" -> model.activity.size
        else -> section?.rows?.size
            ?: model.pulseMetrics?.firstOrNull { it.code == spec.code }?.metrics?.size
            ?: 0
    }
    OperatingSheetFrame(
        title = spec.title,
        eyebrow = spec.eyebrow,
        model = model,
        theme = theme,
        onDismiss = onDismiss,
        sheetCode = spec.code,
        totalCount = total,
        visibleCount = { status ->
            when (spec.code) {
                "ATTENTION" -> model.attention.count {
                    val chip = when (it.severity?.uppercase()) {
                        "CRITICAL" -> "Overdue"
                        "HIGH" -> "Alert"
                        "MEDIUM" -> "Unavailable"
                        else -> "Open"
                    }
                    OperatingSheetChrome.matchesStatus(status, chip)
                }
                "PAYMENT_READINESS" -> model.paymentReadiness.count {
                    OperatingSheetChrome.matchesStatus(status, it.dueBucket)
                }
                "ACTIVITY" -> model.activity.count {
                    OperatingSheetChrome.matchesStatus(status, it.badge)
                }
                else -> section?.rows?.count {
                    OperatingSheetChrome.matchesStatus(status, it.badge)
                } ?: total
            }
        },
        onFooterAction = onFooterAction,
    ) { status ->
        if (spec.pulseSurface) {
            val surface = runCatching { OperatingPulseSurface.valueOf(spec.code) }.getOrNull()
            OperatingPulseTiles(surface ?: OperatingPulseSurface.ACTIVITY, model, theme)
            val group = model.pulseMetrics?.firstOrNull { it.code == spec.code }
            OperatingWhyFootnote(group?.why, theme)
            when (spec.code) {
                "ATTENTION" -> model.attention
                    .filter {
                        val chip = when (it.severity?.uppercase()) {
                            "CRITICAL" -> "Overdue"
                            "HIGH" -> "Alert"
                            "MEDIUM" -> "Unavailable"
                            else -> "Open"
                        }
                        OperatingSheetChrome.matchesStatus(status, chip)
                    }
                    .forEach { item ->
                        OperatingBoardRowRow(
                            row = OperatingActivityDto(
                                id = item.id,
                                eventType = item.kind,
                                title = item.title,
                                subtitle = item.counterpartyName,
                                amount = item.amount,
                                badge = when (item.severity?.uppercase()) {
                                    "CRITICAL" -> "Overdue"
                                    "HIGH" -> "Alert"
                                    "MEDIUM" -> "Unavailable"
                                    else -> "Open"
                                },
                            ),
                            model = model,
                            theme = theme,
                        )
                    }
                "PAYMENT_READINESS" -> OperatingPaymentRows(
                    rows = model.paymentReadiness.filter {
                        OperatingSheetChrome.matchesStatus(status, it.dueBucket)
                    },
                    model = model,
                    theme = theme,
                )
                "ACTIVITY" -> model.activity
                    .filter {
                        OperatingSheetChrome.matchesStatus(status, it.badge)
                    }
                    .forEach { row ->
                        OperatingBoardRowRow(row, model, theme)
                    }
                else -> Unit
            }
        } else {
            OperatingBoardSectionBody(
                section = section?.copy(
                    rows = section.rows.filter {
                        OperatingSheetChrome.matchesStatus(status, it.badge)
                    },
                ),
                spec = spec,
                model = model,
                theme = theme,
            )
        }
    }
}

/** Payment rows for the Consumer Service view-all sheet. */
@Composable
private fun OperatingPaymentRows(
    rows: List<OperatingPaymentDto>,
    model: OperatingProjectionDto,
    theme: OperatingSheetTheme,
) {
    if (rows.isEmpty()) {
        BusinessEmptyState(
            title = "Nothing awaiting settlement",
            body = "Open balances appear here as they are recorded.",
            accent = theme.accent,
            glyph = "💸",
            compact = true,
        )
        return
    }
    rows.forEach { item ->
        val row = OperatingActivityDto(
            id = item.id,
            eventType = if (item.relevance.equals("PAYABLE", ignoreCase = true)) "PURCHASE" else "SALE",
            title = item.title.ifBlank { item.counterpartyName ?: "Open balance" },
            subtitle = listOfNotNull(item.counterpartyName, item.dueAt?.take(10)?.let { "Due $it" })
                .filter { it.isNotBlank() }.joinToString(" · "),
            amount = item.amount,
            badge = when (item.dueBucket?.uppercase()) {
                "OVERDUE" -> "Overdue"
                "DUE_SOON" -> "Due soon"
                "OPEN" -> "Open"
                else -> null
            },
        )
        OperatingBoardRowRow(row, model, theme)
    }
}

/** Helper function to get section by code from OperatingProjectionDto. */
private fun OperatingProjectionDto.sectionByCode(code: String) =
    (boards?.moments.orEmpty() + boards?.life.orEmpty() + boards?.memory.orEmpty())
        .firstOrNull { it.code == code }

/** Render empty state for Consumer Service sheets. */
@Composable
private fun BusinessEmptyState(
    title: String,
    body: String,
    accent: Color,
    glyph: String,
    compact: Boolean = false,
) {
    Column(
        Modifier
            .fillMaxWidth()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            title,
            color = ServicesTeal.onDark,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.SemiBold,
            fontSize = 16.sp,
        )
        Text(
            body,
            color = ServicesTeal.slateBody,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
        )
    }
}

/** Route a Pulse/view-all code to its corresponding Consumer Service sheet state. */
fun svcSheetForPulseOrBoard(code: String): SvcSheetState? = when (com.example.momentra.ui.shell.business.service.ConsumerCapture.canonicalId(code)) {
    "P04" -> SvcSheetState.NeedsAttention
    "P01" -> SvcSheetState.TargetBudget
    "P03" -> SvcSheetState.PaymentReadiness
    "P02" -> SvcSheetState.Finance
    "P05" -> SvcSheetState.Activity
    "P06" -> SvcSheetState.Gst
    "M01" -> SvcSheetState.MyServicesBusiness
    "M02" -> SvcSheetState.People
    "M03" -> SvcSheetState.PeopleNetwork
    "M04" -> SvcSheetState.OpenCommitments
    "L01" -> SvcSheetState.LifeCurrentBusiness
    "L02" -> SvcSheetState.LifeDealersChannels
    "L03" -> SvcSheetState.LifeMoneyMoving
    "L04" -> SvcSheetState.LifePeopleActivity
    "ME01" -> SvcSheetState.MonthlyMemory
    "ME02" -> SvcSheetState.MoneyMemory
    "ME03" -> SvcSheetState.FulfilmentMemory
    "ME04" -> SvcSheetState.PeoplePatterns
    else -> null
}
