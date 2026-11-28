package com.example.momentra.ui.shell.business.service

import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.OperatingContractBody
import com.example.momentra.data.api.OperatingDocumentDto
import com.example.momentra.data.api.OperatingLineBody
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.example.momentra.ui.shell.business.trading.TradingEventDraft
import java.time.LocalDate
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * BrightCare (`CONSUMER_SERVICE`) capture helpers — Finalize Charge, Booking,
 * Status, Appointment hold, Staff/Room transfer, Invoice reprint, and the 18
 * View-all titles (Figma `5:72028`–`5:73586`).
 *
 * Other verticals must not call this object.
 */
object ConsumerCapture {
    const val SUBTYPE = "CONSUMER_SERVICE"
    const val WATERMARK_PREFIX = "svc-v3"
    const val REPRINT_KIND = "INVOICE"
    const val STORY_MODE = "consumer"
    const val SHARE_LABEL = "Net sales"
    const val BOOKING_ESTIMATE_LABEL = "Estimate only · not revenue"
    const val STATUS_NO_CHARGE = "does not post charge"
    const val NAMED_CLIENT_REQUIRED = "A named client is required for a booking."
    const val WALK_IN_RECEIVED_ONLY = "A walk-in charge may stay anonymous only when payment is received."
    const val CREDIT_NEEDS_CLIENT = "A named client is required when a balance remains."
    const val STAFF_OVERLAP = "This staff member already has an overlapping appointment."
    const val HELD_NO_DEPOSIT = "A held slot cannot take a deposit."
    const val SLOT_TIME_REQUIRED = "Choose the appointment date and time."
    const val END_AFTER_START = "End time must be after the start time."
    const val BOOKING_CLOSED = "This booking is already closed."
    const val CHOOSE_BOOKING = "Choose the booking to update."
    const val CHOOSE_ACTION = "Choose what changed on this booking."

    /** Server default when a booking has no explicit end (`DEFAULT_APPOINTMENT_MS`). */
    const val DEFAULT_DURATION_MINUTES = 60
    val DURATION_CHOICES: List<Int> = listOf(15, 30, 45, 60, 90, 120, 180)

    /** Walk-in charges with no named studio channel post as this channel. */
    const val DEFAULT_CHANNEL = "Walk-in"

    const val FIELD_COUNTERPARTY = "counterpartyName"
    const val FIELD_STAFF_NAME = "staffName"
    const val FIELD_STAFF_MASTER = "staffMasterId"
    const val FIELD_ROOM_NAME = "roomName"
    const val FIELD_ROOM_MASTER = "roomMasterId"
    const val FIELD_HOLD_STATUS = "holdStatus"
    const val FIELD_PAYMENT_STATE = "paymentState"
    const val FIELD_CHANNEL = "channelName"
    const val FIELD_PARENT = "parentEventId"
    const val FIELD_AMOUNT = "amount"
    const val FIELD_LINES = "lines"
    const val FIELD_APPOINTMENT_ACTION = "appointmentAction"
    const val FIELD_OCCURRED_AT = "occurredAt"
    const val FIELD_ENDS_AT = "endsAt"
    const val FIELD_RECEIVED = "receivedAmount"

    private val ISO_OFFSET: DateTimeFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssXXX")
    private val TIME_LABEL: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm")

    /** Booking / hold start: always a full ISO instant with offset — never null, never date-only. */
    fun slotStart(date: LocalDate, time: LocalTime, zone: ZoneId = ZoneId.systemDefault()): String =
        ISO_OFFSET.format(date.atTime(time.withSecond(0).withNano(0)).atZone(zone))

    /** `endsAt` = start + duration; null when the start cannot be read or the duration is not positive. */
    fun slotEnd(startIso: String?, minutes: Int): String? {
        val start = parseInstant(startIso) ?: return null
        if (minutes <= 0) return null
        return ISO_OFFSET.format(start.plusMinutes(minutes.toLong()))
    }

    fun parseInstant(raw: String?): OffsetDateTime? {
        val text = raw?.trim().orEmpty()
        if (text.isEmpty()) return null
        return runCatching { OffsetDateTime.parse(text) }.getOrNull()
            ?: runCatching { java.time.Instant.parse(text).atOffset(java.time.ZoneOffset.UTC) }.getOrNull()
    }

    fun nowIso(zone: ZoneId = ZoneId.systemDefault()): String =
        ISO_OFFSET.format(java.time.ZonedDateTime.now(zone).withNano(0))

    /** Next quarter hour from [now]; the default start for a new booking or hold. */
    fun defaultSlotTime(now: LocalTime = LocalTime.now()): LocalTime {
        val minutes = now.hour * 60 + now.minute
        val next = ((minutes / 15) + 1) * 15
        return if (next >= 24 * 60) LocalTime.of(23, 45) else LocalTime.of(next / 60, next % 60)
    }

    fun timeLabel(time: LocalTime): String = time.format(TIME_LABEL)

    fun parseTimeLabel(label: String): LocalTime? = runCatching { LocalTime.parse(label.trim(), TIME_LABEL) }.getOrNull()

    /** Quarter-hour slots, 06:00 → 22:45. */
    fun slotTimeChoices(): List<String> = (6 * 4 until 23 * 4).map { q -> timeLabel(LocalTime.of(q / 4, (q % 4) * 15)) }

    fun durationLabel(minutes: Int): String = when {
        minutes < 60 -> "$minutes min"
        minutes % 60 == 0 -> "${minutes / 60} h"
        else -> "${minutes / 60} h ${minutes % 60} min"
    }

    fun durationFromLabel(label: String): Int? = DURATION_CHOICES.firstOrNull { durationLabel(it) == label }

    /** A row's start as local date + time (for prefilling Reschedule / Confirm). */
    fun rowSlot(row: OperatingActivityDto?, zone: ZoneId = ZoneId.systemDefault()): Pair<LocalDate, LocalTime>? {
        val start = parseInstant(row?.occurredAt) ?: return null
        val local = start.atZoneSameInstant(zone)
        return local.toLocalDate() to local.toLocalTime().withSecond(0).withNano(0)
    }

    val STORY_PAGES: List<String> = listOf(
        "The Business Moment",
        "A Business in Motion",
        "What the Business Earned",
        "Money Moving",
        "The Work Behind It",
        "The People Behind It",
        "What Carries Forward",
        "The Story So Far",
    )

    val WIDGET_TITLES: Map<String, String> = linkedMapOf(
        "P01" to "Target & Budget",
        "P02" to "Finance",
        "P03" to "Payment Readiness",
        "P04" to "Needs Attention",
        "P05" to "Activity",
        "P06" to "GST Position",
        "M01" to "My Services Business",
        "M02" to "People",
        "M03" to "Business Network",
        "M04" to "Open Commitments",
        "L01" to "Current Studio",
        "L02" to "Bookings & Charges",
        "L03" to "Money Moving",
        "L04" to "Operations",
        "ME01" to "Monthly Memory",
        "ME02" to "Money Memory",
        "ME03" to "People & Activity",
        "ME04" to "Patterns & Decisions",
    )

    val ALL_WIDGET_IDS: List<String> = WIDGET_TITLES.keys.toList()

    fun isConsumer(subtype: String?): Boolean = subtype.equals(SUBTYPE, ignoreCase = true)

    fun gstEnabled(gstTracking: String?): Boolean = gstTracking.equals("YES", ignoreCase = true)

    fun canonicalId(code: String): String {
        val upper = code.trim().uppercase().replace(' ', '_')
        return when (upper) {
            "P01", "TARGET_BUDGET", "TARGETBUDGET", "TARGET" -> "P01"
            "P02", "FINANCE" -> "P02"
            "P03", "PAYMENT_READINESS", "PAYMENTREADINESS" -> "P03"
            "P04", "ATTENTION", "NEEDS_ATTENTION", "NEEDSATTENTION" -> "P04"
            "P05", "ACTIVITY" -> "P05"
            "P06", "GST", "GST_POSITION", "GSTPOSITION" -> "P06"
            "M01", "M1" -> "M01"
            "M02", "M2" -> "M02"
            "M03", "M3", "NETWORK" -> "M03"
            "M04", "M4" -> "M04"
            "L01", "L1" -> "L01"
            "L02", "L2", "SERVICEFLOW", "SERVICE_FLOW" -> "L02"
            "L03", "L3" -> "L03"
            "L04", "L4" -> "L04"
            "ME01", "ME1" -> "ME01"
            "ME02", "ME2" -> "ME02"
            "ME03", "ME3", "FULFILMENT", "FULFILLMENT" -> "ME03"
            "ME04", "ME4" -> "ME04"
            else -> upper
        }
    }

    fun title(code: String): String {
        val id = canonicalId(code)
        return WIDGET_TITLES[id] ?: id
    }

    fun isHiddenGst(code: String, gstTracking: String?): Boolean =
        canonicalId(code) == "P06" && !gstEnabled(gstTracking)

    fun visibleWidgetIds(gstTracking: String?): List<String> =
        if (gstEnabled(gstTracking)) ALL_WIDGET_IDS else ALL_WIDGET_IDS.filterNot { it == "P06" }

    fun paymentState(label: String?): String {
        val raw = label?.trim().orEmpty()
        return when {
            raw.equals("RECEIVED", true) ||
                raw.equals("Received", true) ||
                raw.equals("Collect now", true) ||
                raw.equals("Paid", true) ||
                raw.equals("Fully Paid", true) -> "RECEIVED"
            raw.equals("PART_PAID", true) ||
                raw.equals("Part paid", true) ||
                raw.equals("Part collect", true) ||
                raw.equals("Partially Paid", true) -> "PART_PAID"
            raw.equals("PAY_LATER", true) ||
                raw.equals("Pay later", true) ||
                raw.equals("Named credit", true) ||
                raw.equals("Credit", true) -> "PAY_LATER"
            else -> raw.ifBlank { "" }
        }
    }

    fun balanceRemains(paymentState: String?): Boolean {
        val pay = paymentState(paymentState)
        return pay == "PART_PAID" || pay == "PAY_LATER" || pay.isBlank()
    }

    fun isWalkIn(entryMode: String?): Boolean =
        entryMode.orEmpty().contains("Walk", ignoreCase = true)

    fun isItemized(entryMode: String?): Boolean {
        val mode = entryMode.orEmpty()
        return mode.contains("Itemised", ignoreCase = true) || mode.contains("Itemized", ignoreCase = true)
    }

    fun isHeldSlot(row: OperatingActivityDto?): Boolean =
        row != null &&
            row.eventType.equals("APPOINTMENT", true) &&
            row.holdStatus.equals("HELD", true)

    fun isOpenAppointment(row: OperatingActivityDto?): Boolean {
        if (row == null || !row.eventType.equals("APPOINTMENT", true)) return false
        if (isHeldSlot(row)) return false
        val status = row.status?.uppercase() ?: row.badge?.uppercase()
        return status == null || status in setOf("BOOKED", "IN_PROGRESS", "CONFIRMED", "OPEN", "")
    }

    fun isPostedService(row: OperatingActivityDto?): Boolean =
        row != null && row.eventType.equals("SERVICE", true)

    fun canTakeDeposit(row: OperatingActivityDto?): Boolean {
        if (row == null) return false
        if (isHeldSlot(row)) return false
        if (isPostedService(row)) return true
        if (!row.eventType.equals("APPOINTMENT", true)) return false
        val status = row.status?.uppercase() ?: row.badge?.uppercase()
        return status in setOf("BOOKED", "IN_PROGRESS", "COMPLETED", "CONFIRMED", null, "")
    }

    private val CLOSED_STATUSES = setOf("CANCELLED", "CANCELED", "NO_SHOW", "VOIDED", "VOID", "REVERSED", "SUPERSEDED")

    private fun closedRow(row: OperatingActivityDto): Boolean {
        val status = row.status?.uppercase()?.replace('-', '_')?.replace(' ', '_')
        val badge = row.badge?.uppercase()?.replace('-', '_')?.replace(' ', '_')
        return status in CLOSED_STATUSES || badge in CLOSED_STATUSES || row.approvalStatus.equals("REJECTED", true)
    }

    /** Finalize Charge parent picker: real bookings only — never held, cancelled, no-show or voided. */
    fun isChargeableBooking(row: OperatingActivityDto?): Boolean =
        row != null && row.eventType.equals("APPOINTMENT", true) && !isHeldSlot(row) && !closedRow(row)

    /** Status picker: open (booked / in progress) bookings only. */
    fun isStatusTarget(row: OperatingActivityDto?): Boolean =
        row != null && isOpenAppointment(row) && !closedRow(row)

    /** True when a live deposit (COLLECTION) sits on [bookingId] — the only time `advanceApplied` is sent. */
    fun hasDeposit(activity: List<OperatingActivityDto>, bookingId: String?): Boolean {
        val id = bookingId?.trim().orEmpty()
        if (id.isEmpty()) return false
        return activity.any {
            it.eventType.equals("COLLECTION", true) && it.parentEventId == id && !closedRow(it)
        }
    }

    data class ChargeInput(
        val entryMode: String,
        val amount: String?,
        val lines: List<OperatingLineBody> = emptyList(),
        val paymentState: String?,
        val counterpartyName: String?,
        val parentEventId: String? = null,
        val advanceApplied: Boolean = false,
        val idempotencyKey: String? = null,
        val title: String? = null,
        val channelName: String? = null,
        val receivedAmount: String? = null,
        val occurredAt: String? = null,
        val note: String? = null,
        val itemName: String? = null,
        val quantity: String? = null,
        val unit: String? = null,
        val unitPrice: String? = null,
        val staffName: String? = null,
        val staffMasterId: String? = null,
        val roomName: String? = null,
        val roomMasterId: String? = null,
        val locationName: String? = null,
        val dueAt: String? = null,
        val masterId: String? = null,
        /** Charge being edited (PATCH) and the version it must still match. */
        val revisesEventId: String? = null,
        val expectedVersion: Int? = null,
        /** P1: tip, bill discount, split tender, customer credit, package sale / redemption. */
        val p1: ConsumerP1.ChargeExtras? = null,
        val serviceMasterId: String? = null,
        val sacCode: String? = null,
        val creditBalance: java.math.BigDecimal? = null,
    )

    fun validateCharge(input: ChargeInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val itemized = isItemized(input.entryMode)
        if (itemized && input.lines.isEmpty()) {
            errors[FIELD_LINES] = "Add at least one item, or switch to a quick amount."
        }
        input.p1?.let { extras ->
            errors.putAll(
                ConsumerP1.validateChargeExtras(
                    extras,
                    ConsumerP1.grossOf(input.amount, input.lines),
                    input.paymentState,
                    input.counterpartyName,
                    input.creditBalance,
                    input.lines,
                    itemized,
                ),
            )
        }
        if (!itemized && input.amount.isNullOrBlank() && input.p1?.redeeming != true) {
            errors[FIELD_AMOUNT] = "Enter a quick amount. A charge never infers stock."
        }
        val pay = paymentState(input.paymentState)
        if (pay.isBlank()) {
            errors[FIELD_PAYMENT_STATE] = "Choose received, part paid, or pay later."
        }
        val named = !input.counterpartyName.isNullOrBlank()
        if (isWalkIn(input.entryMode) && !named && pay != "RECEIVED") {
            errors[FIELD_COUNTERPARTY] = WALK_IN_RECEIVED_ONLY
            errors[FIELD_PAYMENT_STATE] = WALK_IN_RECEIVED_ONLY
        }
        if (balanceRemains(pay) && !named) {
            errors[FIELD_COUNTERPARTY] = CREDIT_NEEDS_CLIENT
        }
        if (pay == "PART_PAID") {
            val received = input.receivedAmount?.trim()?.replace(",", "")?.removePrefix("₹")?.toBigDecimalOrNull()
            val total = input.amount?.trim()?.replace(",", "")?.removePrefix("₹")?.toBigDecimalOrNull()
            when {
                received == null || received.signum() <= 0 ->
                    errors[FIELD_RECEIVED] = "Enter the amount received now."
                total != null && received >= total ->
                    errors[FIELD_RECEIVED] = "Part paid must be less than the charge; choose received instead."
            }
        }
        return errors
    }

    /**
     * SVC-QA-01 Finalize Charge — the payload the quick sheet actually sends.
     * `paymentStatus` is the wire status (COLLECTED / PENDING), the payment state rides in
     * `contract.paymentState`, the channel is always named, and part-paid carries `receivedAmount`.
     */
    fun chargeDraft(input: ChargeInput): OperatingCaptureDraft? {
        if (validateCharge(input).isNotEmpty()) return null
        val pay = paymentState(input.paymentState)
        val itemized = isItemized(input.entryMode)
        // A package redemption may post a zero-amount session.
        val amount = input.amount?.trim()?.ifBlank { null } ?: if (input.p1?.redeeming == true && !itemized) "0" else null
        val received = when (pay) {
            "PART_PAID" -> input.receivedAmount?.trim()?.ifBlank { null }
            "RECEIVED" -> amount
            else -> null
        }
        val parent = input.parentEventId?.trim()?.ifBlank { null }
        val channel = input.channelName?.trim()?.ifBlank { null }
            ?: input.locationName?.trim()?.ifBlank { null }
            ?: DEFAULT_CHANNEL
        return OperatingCaptureDraft(
            eventType = "SERVICE",
            title = input.title?.trim()?.ifBlank { null } ?: input.itemName?.trim()?.ifBlank { null } ?: "Finalize Charge",
            amount = amount,
            note = input.note?.trim()?.ifBlank { null },
            channelName = channel,
            counterpartyName = input.counterpartyName?.trim()?.ifBlank { null },
            paymentStatus = if (pay == "RECEIVED") "COLLECTED" else "PENDING",
            occurredAt = input.occurredAt?.trim()?.ifBlank { null },
            quantity = input.quantity?.trim()?.ifBlank { null },
            unit = input.unit?.trim()?.ifBlank { null },
            unitPrice = input.unitPrice?.trim()?.ifBlank { null },
            itemName = input.itemName?.trim()?.ifBlank { null },
            parentEventId = parent,
            revisesEventId = input.revisesEventId?.trim()?.ifBlank { null },
            expectedVersion = input.revisesEventId?.trim()?.ifBlank { null }?.let { input.expectedVersion },
            dueAt = if (pay == "RECEIVED") null else input.dueAt?.trim()?.ifBlank { null },
            lines = input.lines.takeIf { it.isNotEmpty() },
            masterId = input.masterId?.trim()?.ifBlank { null },
            contract = ConsumerP1.applyChargeExtras(
                OperatingContractBody(
                    entryMode = if (itemized) "ITEMIZED" else "QUICK",
                    paymentState = pay.ifBlank { null },
                    receivedAmount = received,
                    staffName = input.staffName?.trim()?.ifBlank { null },
                    staffMasterId = input.staffMasterId?.trim()?.ifBlank { null },
                    roomName = input.roomName?.trim()?.ifBlank { null },
                    roomMasterId = input.roomMasterId?.trim()?.ifBlank { null },
                    locationName = input.locationName?.trim()?.ifBlank { null },
                    // Only claim the deposit when a booking is linked; the server nulls it without one.
                    advanceApplied = if (input.advanceApplied && parent != null) true else null,
                ),
                input.p1,
                serviceMasterId = input.serviceMasterId?.trim()?.ifBlank { null },
                sacCode = input.sacCode?.trim()?.ifBlank { null },
            ),
            idempotencyKey = input.idempotencyKey,
        )
    }

    data class BookingInput(
        val counterpartyName: String?,
        val staffName: String? = null,
        val staffMasterId: String? = null,
        val roomName: String? = null,
        val roomMasterId: String? = null,
        val locationName: String? = null,
        val estimatedAmount: String? = null,
        val idempotencyKey: String? = null,
        /** Full ISO start (date + time + offset). Required. */
        val occurredAt: String? = null,
        /** Full ISO end; must be after [occurredAt]. */
        val endsAt: String? = null,
        val title: String? = null,
        val note: String? = null,
        /** Booking being edited: an edit is a RESCHEDULE PATCH, never a second booking. */
        val revisesEventId: String? = null,
        val expectedVersion: Int? = null,
    )

    /** Shared window check for Booking / Hold / Reschedule. */
    fun windowErrors(occurredAt: String?, endsAt: String?): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val start = parseInstant(occurredAt)
        if (start == null) {
            errors[FIELD_OCCURRED_AT] = SLOT_TIME_REQUIRED
            return errors
        }
        if (!endsAt.isNullOrBlank()) {
            val end = parseInstant(endsAt)
            if (end == null || !end.isAfter(start)) errors[FIELD_ENDS_AT] = END_AFTER_START
        }
        return errors
    }

    fun validateBooking(input: BookingInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        if (input.counterpartyName.isNullOrBlank()) {
            errors[FIELD_COUNTERPARTY] = NAMED_CLIENT_REQUIRED
        }
        errors.putAll(windowErrors(input.occurredAt, input.endsAt))
        return errors
    }

    fun bookingDraft(input: BookingInput): OperatingCaptureDraft? {
        if (validateBooking(input).isNotEmpty()) return null
        val revising = input.revisesEventId?.trim()?.ifBlank { null }
        return OperatingCaptureDraft(
            eventType = "APPOINTMENT",
            title = input.title?.trim()?.ifBlank { null } ?: "Booking",
            amount = null,
            note = input.note?.trim()?.ifBlank { null } ?: BOOKING_ESTIMATE_LABEL,
            channelName = input.locationName?.trim()?.ifBlank { null },
            counterpartyName = input.counterpartyName?.trim(),
            paymentStatus = "NONE",
            occurredAt = input.occurredAt?.trim(),
            revisesEventId = revising,
            contract = OperatingContractBody(
                staffName = input.staffName?.trim()?.ifBlank { null },
                staffMasterId = input.staffMasterId?.trim()?.ifBlank { null },
                roomName = input.roomName?.trim()?.ifBlank { null },
                roomMasterId = input.roomMasterId?.trim()?.ifBlank { null },
                locationName = input.locationName?.trim()?.ifBlank { null },
                estimatedAmount = input.estimatedAmount?.trim()?.ifBlank { null },
                endsAt = input.endsAt?.trim()?.ifBlank { null } ?: slotEnd(input.occurredAt, DEFAULT_DURATION_MINUTES),
                appointmentAction = if (revising != null) "RESCHEDULE" else null,
                holdStatus = null,
            ),
            expectedVersion = if (revising != null) input.expectedVersion else null,
            idempotencyKey = input.idempotencyKey,
        )
    }

    fun appointmentAction(label: String?): String? = when (label?.trim()?.lowercase()) {
        "start", "in progress" -> "START"
        "complete", "completed" -> "COMPLETE"
        "reschedule", "rescheduled" -> "RESCHEDULE"
        "cancel", "cancelled", "canceled" -> "CANCEL"
        "no-show", "no show" -> "NO_SHOW"
        "confirm", "confirmed" -> "CONFIRM"
        "release", "released" -> "RELEASE"
        else -> null
    }

    data class HoldInput(
        val action: String,
        val counterpartyName: String? = null,
        val parentEventId: String? = null,
        val revisesEventId: String? = null,
        val staffName: String? = null,
        val staffMasterId: String? = null,
        val roomName: String? = null,
        val roomMasterId: String? = null,
        val locationName: String? = null,
        val idempotencyKey: String? = null,
        /** Full ISO start of the held slot (Hold) or the confirmed time (Confirm). */
        val occurredAt: String? = null,
        val endsAt: String? = null,
        /** The held slot being confirmed / released (its time and version ride along). */
        val parent: OperatingActivityDto? = null,
        val title: String? = null,
    )

    fun holdAction(label: String?): String = when (label?.trim()?.lowercase()) {
        "confirm", "confirmed", "book" -> "CONFIRM"
        "release", "released", "drop" -> "RELEASE"
        else -> "HOLD"
    }

    fun validateHold(input: HoldInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        val action = holdAction(input.action)
        if (action == "CONFIRM") {
            if (input.revisesEventId.isNullOrBlank() && input.parentEventId.isNullOrBlank()) {
                errors[FIELD_PARENT] = "Choose the held slot to confirm."
            }
            if (input.counterpartyName.isNullOrBlank()) {
                errors[FIELD_COUNTERPARTY] = NAMED_CLIENT_REQUIRED
            }
        }
        if (action == "RELEASE" && input.revisesEventId.isNullOrBlank() && input.parentEventId.isNullOrBlank()) {
            errors[FIELD_PARENT] = "Choose the held slot to release."
        }
        if (action == "HOLD") errors.putAll(windowErrors(input.occurredAt, input.endsAt))
        if (action == "CONFIRM") errors.putAll(windowErrors(input.occurredAt ?: input.parent?.occurredAt, input.endsAt))
        return errors
    }

    fun holdDraft(input: HoldInput): OperatingCaptureDraft? {
        if (validateHold(input).isNotEmpty()) return null
        val action = holdAction(input.action)
        val target = input.revisesEventId?.trim()?.ifBlank { null }
            ?: input.parentEventId?.trim()?.ifBlank { null }
        val version = input.parent?.takeIf { it.id == target }?.version
        val heldStart = input.parent?.occurredAt?.trim()?.ifBlank { null }
        return when (action) {
            "CONFIRM" -> OperatingCaptureDraft(
                eventType = "APPOINTMENT",
                title = input.parent?.title?.trim()?.ifBlank { null } ?: input.title?.trim()?.ifBlank { null } ?: "Confirm hold",
                amount = null,
                note = null,
                channelName = input.locationName?.trim()?.ifBlank { null },
                counterpartyName = input.counterpartyName?.trim(),
                paymentStatus = "NONE",
                occurredAt = input.occurredAt?.trim()?.ifBlank { null } ?: heldStart,
                revisesEventId = target,
                expectedVersion = version,
                contract = OperatingContractBody(
                    appointmentAction = "CONFIRM",
                    endsAt = input.endsAt?.trim()?.ifBlank { null },
                    holdStatus = "RELEASED",
                    staffName = input.staffName?.trim()?.ifBlank { null },
                    staffMasterId = input.staffMasterId?.trim()?.ifBlank { null },
                    roomName = input.roomName?.trim()?.ifBlank { null },
                    roomMasterId = input.roomMasterId?.trim()?.ifBlank { null },
                    locationName = input.locationName?.trim()?.ifBlank { null },
                ),
                idempotencyKey = input.idempotencyKey,
            )
            "RELEASE" -> OperatingCaptureDraft(
                eventType = "APPOINTMENT",
                title = input.parent?.title?.trim()?.ifBlank { null } ?: "Release hold",
                amount = null,
                note = null,
                channelName = null,
                counterpartyName = input.counterpartyName?.trim()?.ifBlank { null },
                paymentStatus = "NONE",
                occurredAt = heldStart ?: input.occurredAt?.trim()?.ifBlank { null },
                revisesEventId = target,
                expectedVersion = version,
                contract = OperatingContractBody(
                    appointmentAction = "RELEASE",
                    holdStatus = "RELEASED",
                ),
                idempotencyKey = input.idempotencyKey,
            )
            else -> OperatingCaptureDraft(
                eventType = "HOLD",
                title = input.title?.trim()?.ifBlank { null } ?: "Appointment hold",
                amount = null,
                note = null,
                channelName = input.locationName?.trim()?.ifBlank { null },
                counterpartyName = input.counterpartyName?.trim()?.ifBlank { null },
                paymentStatus = "NONE",
                occurredAt = input.occurredAt?.trim(),
                contract = OperatingContractBody(
                    holdStatus = "HELD",
                    endsAt = input.endsAt?.trim()?.ifBlank { null } ?: slotEnd(input.occurredAt, DEFAULT_DURATION_MINUTES),
                    staffName = input.staffName?.trim()?.ifBlank { null },
                    staffMasterId = input.staffMasterId?.trim()?.ifBlank { null },
                    roomName = input.roomName?.trim()?.ifBlank { null },
                    roomMasterId = input.roomMasterId?.trim()?.ifBlank { null },
                    locationName = input.locationName?.trim()?.ifBlank { null },
                ),
                idempotencyKey = input.idempotencyKey,
            )
        }
    }

    /** SVC-QA-08 Status: one action PATCHed onto the booking — never a new UPDATE row. */
    data class StatusInput(
        val action: String?,
        val bookingId: String?,
        val booking: OperatingActivityDto? = null,
        /** New start for RESCHEDULE (full ISO). */
        val occurredAt: String? = null,
        /** New end for RESCHEDULE; null keeps the booked duration. */
        val endsAt: String? = null,
        val note: String? = null,
        val idempotencyKey: String? = null,
        /** When the action happened (START / COMPLETE / CANCEL / NO_SHOW). */
        val now: String = nowIso(),
        /** P1 cancel / no-show fee and deposit disposition. */
        val cancel: ConsumerP1.CancelExtras? = null,
        val hasDeposit: Boolean = false,
    )

    fun statusAction(label: String?): String? = appointmentAction(label)?.takeIf { it !in setOf("CONFIRM", "RELEASE") }

    fun validateStatus(input: StatusInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        if (input.bookingId.isNullOrBlank()) {
            errors[FIELD_PARENT] = CHOOSE_BOOKING
        } else if (input.booking != null && !isStatusTarget(input.booking)) {
            errors[FIELD_PARENT] = if (isHeldSlot(input.booking)) "Confirm or release this held slot first." else BOOKING_CLOSED
        }
        val action = statusAction(input.action)
        if (action == null) {
            errors[FIELD_APPOINTMENT_ACTION] = CHOOSE_ACTION
        } else if (action == "RESCHEDULE") {
            val window = windowErrors(input.occurredAt, input.endsAt)
            if (window.containsKey(FIELD_OCCURRED_AT)) errors[FIELD_OCCURRED_AT] = "A new appointment time is required."
            window[FIELD_ENDS_AT]?.let { errors[FIELD_ENDS_AT] = it }
        }
        input.cancel?.let { errors.putAll(ConsumerP1.validateCancel(input.action, it, input.hasDeposit)) }
        return errors
    }

    fun statusDraft(input: StatusInput): OperatingCaptureDraft? {
        if (validateStatus(input).isNotEmpty()) return null
        val action = statusAction(input.action) ?: return null
        val id = input.bookingId!!.trim()
        val booking = input.booking?.takeIf { it.id == id }
        val reschedule = action == "RESCHEDULE"
        return OperatingCaptureDraft(
            eventType = "APPOINTMENT",
            title = booking?.title?.trim()?.ifBlank { null } ?: "Booking",
            amount = null,
            note = input.note?.trim()?.ifBlank { null },
            channelName = booking?.channelName?.trim()?.ifBlank { null },
            counterpartyName = booking?.counterpartyName?.trim()?.ifBlank { null },
            paymentStatus = "NONE",
            occurredAt = if (reschedule) input.occurredAt?.trim() else input.now,
            revisesEventId = id,
            expectedVersion = booking?.version,
            contract = ConsumerP1.applyCancel(
                OperatingContractBody(
                    appointmentAction = action,
                    endsAt = if (reschedule) input.endsAt?.trim()?.ifBlank { null } else null,
                ),
                input.action,
                input.cancel,
            ),
            idempotencyKey = input.idempotencyKey,
        )
    }

    data class TransferInput(
        val parentEventId: String?,
        val parent: OperatingActivityDto? = null,
        val staffName: String? = null,
        val staffMasterId: String? = null,
        val roomName: String? = null,
        val roomMasterId: String? = null,
        val idempotencyKey: String? = null,
    )

    fun validateTransfer(input: TransferInput): Map<String, String> {
        val errors = linkedMapOf<String, String>()
        if (input.parentEventId.isNullOrBlank()) {
            errors[FIELD_PARENT] = "Choose the booking to reassign."
        } else if (input.parent != null) {
            when {
                isHeldSlot(input.parent) ->
                    errors[FIELD_HOLD_STATUS] = "Confirm this held slot before reassigning staff or room."
                !isOpenAppointment(input.parent) && input.parent.eventType.equals("APPOINTMENT", true) ->
                    errors[FIELD_PARENT] = "Only an open booking can be reassigned."
                !input.parent.eventType.equals("APPOINTMENT", true) ->
                    errors[FIELD_PARENT] = "Choose the booking to reassign."
            }
        }
        val hasStaff = !input.staffName.isNullOrBlank() || !input.staffMasterId.isNullOrBlank()
        val hasRoom = !input.roomName.isNullOrBlank() || !input.roomMasterId.isNullOrBlank()
        if (!hasStaff && !hasRoom) {
            errors[FIELD_STAFF_NAME] = "Choose a staff member or a room to reassign."
            errors[FIELD_ROOM_NAME] = "Choose a staff member or a room to reassign."
        }
        return errors
    }

    fun transferDraft(input: TransferInput): OperatingCaptureDraft? {
        if (validateTransfer(input).isNotEmpty()) return null
        return OperatingCaptureDraft(
            eventType = "TRANSFER",
            title = "Staff / room transfer",
            amount = null,
            note = null,
            channelName = null,
            counterpartyName = null,
            paymentStatus = "NONE",
            occurredAt = nowIso(),
            parentEventId = input.parentEventId?.trim(),
            contract = OperatingContractBody(
                updateType = "STAFF_ROOM",
                staffName = input.staffName?.trim()?.ifBlank { null },
                staffMasterId = input.staffMasterId?.trim()?.ifBlank { null },
                roomName = input.roomName?.trim()?.ifBlank { null },
                roomMasterId = input.roomMasterId?.trim()?.ifBlank { null },
            ),
            idempotencyKey = input.idempotencyKey,
        )
    }

    fun reprintKind(): String = REPRINT_KIND

    fun isValidInvoiceReprint(document: OperatingDocumentDto): Boolean =
        document.reprint && document.documentNumber.isNotBlank()

    fun overlapFieldErrors(message: String = STAFF_OVERLAP): Map<String, String> =
        mapOf(FIELD_STAFF_NAME to message, FIELD_STAFF_MASTER to message)

    fun fieldForServerMessage(message: String): String? {
        val text = message.lowercase()
        return when {
            text.contains("named client") || text.contains("counterparty") ||
                text.contains("client is required") || text.contains("customer is required") -> FIELD_COUNTERPARTY
            text.contains("overlapping appointment") || text.contains("staff member already") -> FIELD_STAFF_NAME
            text.contains("staff master") -> FIELD_STAFF_MASTER
            text.contains("held slot") || text.contains("hold status") || text.contains("held") && text.contains("deposit") -> FIELD_HOLD_STATUS
            text.contains("received") && (text.contains("anonymous") || text.contains("walk-in") || text.contains("walk in")) -> FIELD_PAYMENT_STATE
            text.contains("payment") && (text.contains("received") || text.contains("pay later") || text.contains("part")) -> FIELD_PAYMENT_STATE
            text.contains("channel") -> FIELD_CHANNEL
            text.contains("staff member or a room") || text.contains("choose a staff") -> FIELD_STAFF_NAME
            text.contains("booking to reassign") || text.contains("open booking") -> FIELD_PARENT
            else -> null
        }
    }

    fun canSave(mode: String, form: SaveForm): Boolean = when (mode.uppercase()) {
        "SERVICE" -> validateCharge(
            ChargeInput(
                entryMode = form.entryMode,
                amount = form.amount,
                lines = form.lines,
                paymentState = form.paymentState,
                counterpartyName = form.counterpartyName,
                parentEventId = form.parentEventId,
                advanceApplied = form.advanceApplied,
                idempotencyKey = form.idempotencyKey,
                receivedAmount = form.receivedAmount,
                p1 = form.p1Charge,
                creditBalance = form.creditBalance,
            ),
        ).isEmpty()
        "APPOINTMENT" -> validateBooking(
            BookingInput(
                counterpartyName = form.counterpartyName,
                staffName = form.staffName,
                staffMasterId = form.staffMasterId,
                roomName = form.roomName,
                roomMasterId = form.roomMasterId,
                locationName = form.locationName,
                estimatedAmount = form.estimatedAmount,
                idempotencyKey = form.idempotencyKey,
                occurredAt = form.occurredAt,
                endsAt = form.endsAt,
            ),
        ).isEmpty()
        "HOLD" -> validateHold(
            HoldInput(
                action = form.action,
                counterpartyName = form.counterpartyName,
                parentEventId = form.parentEventId,
                revisesEventId = form.revisesEventId,
                staffName = form.staffName,
                staffMasterId = form.staffMasterId,
                roomName = form.roomName,
                roomMasterId = form.roomMasterId,
                locationName = form.locationName,
                idempotencyKey = form.idempotencyKey,
                occurredAt = form.occurredAt,
                endsAt = form.endsAt,
                parent = form.parent,
            ),
        ).isEmpty()
        "STATUS" -> validateStatus(
            StatusInput(
                action = form.action,
                bookingId = form.parentEventId,
                booking = form.parent,
                occurredAt = form.occurredAt,
                endsAt = form.endsAt,
                cancel = form.p1Cancel,
                hasDeposit = form.hasDeposit,
            ),
        ).isEmpty()
        "RETURN" -> form.refund?.let { ConsumerP1.validateRefund(it).isEmpty() } ?: false
        "TRANSFER" -> validateTransfer(TransferInput(form.parentEventId, form.parent, form.staffName, form.staffMasterId, form.roomName, form.roomMasterId, form.idempotencyKey)).isEmpty()
        "REPRINT" -> !form.reprintSourceId.isNullOrBlank()
        "COLLECTION", "PAYMENT", "SPEND", "PURCHASE", "STOCK", "BUDGET", "ISSUE", "UPDATE" -> true
        else -> true
    }

    data class SaveForm(
        val entryMode: String = "",
        val amount: String? = null,
        val lines: List<OperatingLineBody> = emptyList(),
        val paymentState: String? = null,
        val counterpartyName: String? = null,
        val parentEventId: String? = null,
        val revisesEventId: String? = null,
        val staffName: String? = null,
        val staffMasterId: String? = null,
        val roomName: String? = null,
        val roomMasterId: String? = null,
        val locationName: String? = null,
        val estimatedAmount: String? = null,
        val advanceApplied: Boolean = false,
        val action: String = "",
        val parent: OperatingActivityDto? = null,
        val reprintSourceId: String? = null,
        val idempotencyKey: String? = null,
        val occurredAt: String? = null,
        val endsAt: String? = null,
        val receivedAmount: String? = null,
        /** P1 extras (Finalize Charge / Status cancel / Refund). */
        val p1Charge: ConsumerP1.ChargeExtras? = null,
        val creditBalance: java.math.BigDecimal? = null,
        val p1Cancel: ConsumerP1.CancelExtras? = null,
        val hasDeposit: Boolean = false,
        val refund: ConsumerP1.RefundInput? = null,
    )
}

/** Keep the draft-scoped idempotency key so a retry cannot double-post. */
fun OperatingCaptureDraft.toService() = TradingEventDraft(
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
    expectedVersion = expectedVersion,
)
