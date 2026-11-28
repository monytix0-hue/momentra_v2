package com.example.momentra.ui.shell.business.service

import com.example.momentra.data.api.ApiService
import com.example.momentra.data.api.OperatingActivityDto
import com.example.momentra.data.api.RecordOperatingEventBody
import com.example.momentra.data.repository.BusinessSliceRepository
import com.example.momentra.ui.shell.business.shared.OperatingCaptureDraft
import com.google.gson.Gson
import com.google.gson.JsonObject
import com.google.gson.JsonParser
import java.lang.reflect.Proxy
import java.time.LocalDate
import java.time.LocalTime
import java.time.OffsetDateTime
import java.time.ZoneId
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Consumer Services P0 send-payload tests: each draft goes through `toService()` and the real
 * [BusinessSliceRepository.recordOperatingEvent] into a recording [ApiService], and the body is
 * checked as the JSON Gson actually puts on the wire.
 */
class ConsumerServicePayloadTest {

    private data class Sent(val method: String, val eventId: String?, val body: JsonObject)

    private val ist: ZoneId = ZoneId.of("Asia/Kolkata")
    private val isoWithOffset = Regex("""^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$""")

    private fun recordingApi(sent: MutableList<Sent>): ApiService =
        Proxy.newProxyInstance(ApiService::class.java.classLoader, arrayOf(ApiService::class.java)) { _, method, args ->
            when (method.name) {
                "recordOperatingEvent" -> {
                    val body = args!!.first { it is RecordOperatingEventBody } as RecordOperatingEventBody
                    sent += Sent("POST", null, JsonParser.parseString(Gson().toJson(body)).asJsonObject)
                    null
                }
                "reviseOperatingEvent" -> {
                    val body = args!!.first { it is RecordOperatingEventBody } as RecordOperatingEventBody
                    sent += Sent("PATCH", args[1] as String, JsonParser.parseString(Gson().toJson(body)).asJsonObject)
                    null
                }
                "toString" -> "RecordingApi"
                "hashCode" -> 0
                "equals" -> false
                else -> throw UnsupportedOperationException(method.name)
            }
        } as ApiService

    /** Same field mapping as the Consumer hub's `recordTradingDraft` (OperatingMomentScreens). */
    private fun send(draft: OperatingCaptureDraft): Sent {
        val sent = mutableListOf<Sent>()
        val repo = BusinessSliceRepository(recordingApi(sent))
        val posted = draft.toService()
        val result = runBlocking {
            repo.recordOperatingEvent(
                momentId = "m-1",
                eventType = posted.eventType,
                title = posted.title,
                amount = posted.amount,
                note = posted.note,
                channelName = posted.channelName,
                counterpartyName = posted.counterpartyName,
                paymentStatus = posted.paymentStatus,
                occurredAt = posted.occurredAt,
                quantity = posted.quantity,
                unit = posted.unit,
                parentEventId = posted.parentEventId,
                revisesEventId = posted.revisesEventId,
                dueAt = posted.dueAt,
                contract = posted.contract,
                lines = posted.lines,
                rejectedQuantity = posted.rejectedQuantity,
                idempotencyKey = posted.idempotencyKey,
                expectedVersion = posted.expectedVersion,
            )
        }
        assertTrue(result.exceptionOrNull()?.toString() ?: "", result.isSuccess)
        assertEquals(1, sent.size)
        return sent.single()
    }

    private fun JsonObject.str(key: String): String? = get(key)?.takeUnless { it.isJsonNull }?.asString
    private fun JsonObject.contract(): JsonObject = getAsJsonObject("contract")

    @Test
    fun slotHelpersAlwaysProduceFullIsoWithOffset() {
        val start = ConsumerCapture.slotStart(LocalDate.of(2026, 11, 28), LocalTime.of(10, 30), ist)
        assertEquals("2026-11-28T10:30:00+05:30", start)
        assertEquals("2026-11-28T11:30:00+05:30", ConsumerCapture.slotEnd(start, ConsumerCapture.DEFAULT_DURATION_MINUTES))
        assertEquals("2026-11-28T11:15:00+05:30", ConsumerCapture.slotEnd(start, 45))
        assertNull(ConsumerCapture.slotEnd(start, 0))
        assertNull(ConsumerCapture.slotEnd(null, 60))
        assertEquals(LocalTime.of(10, 45), ConsumerCapture.defaultSlotTime(LocalTime.of(10, 31)))
        assertEquals(LocalTime.of(11, 0), ConsumerCapture.defaultSlotTime(LocalTime.of(10, 45)))
        val (day, time) = ConsumerCapture.rowSlot(OperatingActivityDto(occurredAt = "2026-11-28T05:00:00.000Z"), ist)!!
        assertEquals(LocalDate.of(2026, 11, 28), day)
        assertEquals(LocalTime.of(10, 30), time)
        assertEquals(60, ConsumerCapture.durationFromLabel(ConsumerCapture.durationLabel(60)))
        assertEquals("1 h 30 min", ConsumerCapture.durationLabel(90))
    }

    @Test
    fun bookingPostsIsoStartAndEndAndNeverNullTime() {
        val missing = ConsumerCapture.validateBooking(ConsumerCapture.BookingInput(counterpartyName = "Maya"))
        assertEquals(ConsumerCapture.SLOT_TIME_REQUIRED, missing[ConsumerCapture.FIELD_OCCURRED_AT])
        val badEnd = ConsumerCapture.validateBooking(
            ConsumerCapture.BookingInput(
                counterpartyName = "Maya",
                occurredAt = "2026-11-28T10:00:00+05:30",
                endsAt = "2026-11-28T09:00:00+05:30",
            ),
        )
        assertEquals(ConsumerCapture.END_AFTER_START, badEnd[ConsumerCapture.FIELD_ENDS_AT])

        val start = ConsumerCapture.slotStart(LocalDate.of(2026, 11, 28), LocalTime.of(10, 0), ist)
        val draft = ConsumerCapture.bookingDraft(
            ConsumerCapture.BookingInput(
                counterpartyName = "Maya",
                staffName = "Priya",
                roomName = "Room 2",
                estimatedAmount = "2000",
                occurredAt = start,
                endsAt = ConsumerCapture.slotEnd(start, 90),
                title = "Haircut",
                idempotencyKey = "book-1",
            ),
        )!!
        val sent = send(draft)
        assertEquals("POST", sent.method)
        assertEquals("APPOINTMENT", sent.body.str("eventType"))
        assertEquals("Haircut", sent.body.str("title"))
        assertTrue(isoWithOffset.matches(sent.body.str("occurredAt")!!))
        assertEquals("2026-11-28T10:00:00+05:30", sent.body.str("occurredAt"))
        assertEquals("2026-11-28T11:30:00+05:30", sent.body.contract().str("endsAt"))
        assertEquals("2000", sent.body.contract().str("estimatedAmount"))
        assertNull(sent.body.contract().str("appointmentAction"))
        assertNull(sent.body.get("expectedVersion"))
    }

    @Test
    fun bookingWithoutExplicitEndDefaultsToSixtyMinutes() {
        val draft = ConsumerCapture.bookingDraft(
            ConsumerCapture.BookingInput(counterpartyName = "Maya", occurredAt = "2026-11-28T10:00:00+05:30"),
        )!!
        assertEquals("2026-11-28T11:00:00+05:30", send(draft).body.contract().str("endsAt"))
    }

    @Test
    fun editingABookingIsAReschedulePatchWithExpectedVersion() {
        val draft = ConsumerCapture.bookingDraft(
            ConsumerCapture.BookingInput(
                counterpartyName = "Maya",
                occurredAt = "2026-11-29T15:00:00+05:30",
                endsAt = "2026-11-29T16:00:00+05:30",
                revisesEventId = "appt-1",
                expectedVersion = 3,
            ),
        )!!
        val sent = send(draft)
        assertEquals("PATCH", sent.method)
        assertEquals("appt-1", sent.eventId)
        assertEquals("RESCHEDULE", sent.body.contract().str("appointmentAction"))
        assertEquals(3, sent.body.get("expectedVersion").asInt)
    }

    @Test
    fun holdPostsIsoStartAndEnd() {
        val start = ConsumerCapture.slotStart(LocalDate.of(2026, 11, 28), LocalTime.of(14, 0), ist)
        val draft = ConsumerCapture.holdDraft(
            ConsumerCapture.HoldInput(
                action = "Hold",
                staffName = "Priya",
                occurredAt = start,
                endsAt = ConsumerCapture.slotEnd(start, 30),
            ),
        )!!
        val sent = send(draft)
        assertEquals("POST", sent.method)
        assertEquals("HOLD", sent.body.str("eventType"))
        assertEquals("2026-11-28T14:00:00+05:30", sent.body.str("occurredAt"))
        assertEquals("2026-11-28T14:30:00+05:30", sent.body.contract().str("endsAt"))
        assertEquals("HELD", sent.body.contract().str("holdStatus"))
        assertFalse(sent.body.has("expectedVersion"))
    }

    @Test
    fun confirmAndReleaseArePatchesOnTheHeldSlotWithVersion() {
        val held = OperatingActivityDto(
            id = "hold-1",
            title = "Facial",
            eventType = "APPOINTMENT",
            holdStatus = "HELD",
            occurredAt = "2026-11-28T08:30:00.000Z",
            version = 4,
        )
        val confirm = send(
            ConsumerCapture.holdDraft(
                ConsumerCapture.HoldInput(
                    action = "Confirm",
                    counterpartyName = "Maya",
                    revisesEventId = held.id,
                    parent = held,
                    occurredAt = "2026-11-28T14:00:00+05:30",
                    endsAt = "2026-11-28T15:00:00+05:30",
                ),
            )!!,
        )
        assertEquals("PATCH", confirm.method)
        assertEquals("hold-1", confirm.eventId)
        assertEquals("APPOINTMENT", confirm.body.str("eventType"))
        assertEquals("CONFIRM", confirm.body.contract().str("appointmentAction"))
        assertEquals("2026-11-28T14:00:00+05:30", confirm.body.str("occurredAt"))
        assertEquals("2026-11-28T15:00:00+05:30", confirm.body.contract().str("endsAt"))
        assertEquals(4, confirm.body.get("expectedVersion").asInt)

        val release = send(
            ConsumerCapture.holdDraft(
                ConsumerCapture.HoldInput(action = "Release", revisesEventId = held.id, parent = held),
            )!!,
        )
        assertEquals("PATCH", release.method)
        assertEquals("RELEASE", release.body.contract().str("appointmentAction"))
        assertEquals(held.occurredAt, release.body.str("occurredAt"))
        assertEquals(4, release.body.get("expectedVersion").asInt)
    }

    @Test
    fun statusIsAPatchOfTheBookingWithAppointmentAction() {
        val booking = OperatingActivityDto(
            id = "appt-7",
            title = "Haircut",
            eventType = "APPOINTMENT",
            status = "BOOKED",
            counterpartyName = "Maya",
            occurredAt = "2026-11-28T04:30:00.000Z",
            version = 5,
        )
        val expected = mapOf(
            "Start" to "START",
            "Complete" to "COMPLETE",
            "No-show" to "NO_SHOW",
            "Cancel" to "CANCEL",
        )
        expected.forEach { (label, action) ->
            val sent = send(
                ConsumerCapture.statusDraft(
                    ConsumerCapture.StatusInput(
                        action = label,
                        bookingId = booking.id,
                        booking = booking,
                        now = "2026-11-28T10:05:00+05:30",
                    ),
                )!!,
            )
            assertEquals("PATCH", sent.method)
            assertEquals("appt-7", sent.eventId)
            assertEquals("APPOINTMENT", sent.body.str("eventType"))
            assertEquals("Haircut", sent.body.str("title"))
            assertEquals(action, sent.body.contract().str("appointmentAction"))
            assertEquals(5, sent.body.get("expectedVersion").asInt)
            assertEquals("2026-11-28T10:05:00+05:30", sent.body.str("occurredAt"))
            assertNull(sent.body.str("activityStatus"))
            assertNull(sent.body.contract().str("updateType"))
            assertNull(sent.body.str("parentEventId"))
        }

        val reschedule = send(
            ConsumerCapture.statusDraft(
                ConsumerCapture.StatusInput(
                    action = "Reschedule",
                    bookingId = booking.id,
                    booking = booking,
                    occurredAt = "2026-11-30T12:00:00+05:30",
                    endsAt = "2026-11-30T13:30:00+05:30",
                ),
            )!!,
        )
        assertEquals("RESCHEDULE", reschedule.body.contract().str("appointmentAction"))
        assertEquals("2026-11-30T12:00:00+05:30", reschedule.body.str("occurredAt"))
        assertEquals("2026-11-30T13:30:00+05:30", reschedule.body.contract().str("endsAt"))
    }

    @Test
    fun statusValidationRefusesClosedHeldAndMissingTargets() {
        val noBooking = ConsumerCapture.validateStatus(ConsumerCapture.StatusInput(action = "Start", bookingId = null))
        assertEquals(ConsumerCapture.CHOOSE_BOOKING, noBooking[ConsumerCapture.FIELD_PARENT])
        val cancelled = OperatingActivityDto(id = "a", eventType = "APPOINTMENT", status = "CANCELLED")
        assertEquals(
            ConsumerCapture.BOOKING_CLOSED,
            ConsumerCapture.validateStatus(ConsumerCapture.StatusInput("Start", "a", cancelled))[ConsumerCapture.FIELD_PARENT],
        )
        val noAction = ConsumerCapture.validateStatus(ConsumerCapture.StatusInput(action = "Confirm", bookingId = "a"))
        assertEquals(ConsumerCapture.CHOOSE_ACTION, noAction[ConsumerCapture.FIELD_APPOINTMENT_ACTION])
        val noTime = ConsumerCapture.validateStatus(ConsumerCapture.StatusInput(action = "Reschedule", bookingId = "a"))
        assertTrue(noTime.containsKey(ConsumerCapture.FIELD_OCCURRED_AT))
        assertNull(ConsumerCapture.statusDraft(ConsumerCapture.StatusInput(action = "Reschedule", bookingId = "a")))
    }

    @Test
    fun chargeSendsValidPaymentStatusStateChannelAndPartPaidReceived() {
        val partMissing = ConsumerCapture.validateCharge(
            ConsumerCapture.ChargeInput(entryMode = "From booking", amount = "1500", paymentState = "Part collect", counterpartyName = "Maya"),
        )
        assertTrue(partMissing.containsKey(ConsumerCapture.FIELD_RECEIVED))

        val part = send(
            ConsumerCapture.chargeDraft(
                ConsumerCapture.ChargeInput(
                    entryMode = "From booking",
                    amount = "1500",
                    paymentState = "Part collect",
                    counterpartyName = "Maya",
                    parentEventId = "appt-1",
                    receivedAmount = "500",
                    channelName = "Studio A",
                    occurredAt = "2026-11-28T12:00:00+05:30",
                    idempotencyKey = "chg-2",
                ),
            )!!,
        )
        assertEquals("POST", part.method)
        assertEquals("SERVICE", part.body.str("eventType"))
        assertEquals("PENDING", part.body.str("paymentStatus"))
        assertEquals("PART_PAID", part.body.contract().str("paymentState"))
        assertEquals("500", part.body.contract().str("receivedAmount"))
        assertEquals("Studio A", part.body.str("channelName"))
        assertEquals("appt-1", part.body.str("parentEventId"))
        // No deposit claimed unless the caller found one on the booking.
        assertNull(part.body.contract().get("advanceApplied"))

        val walkIn = send(
            ConsumerCapture.chargeDraft(
                ConsumerCapture.ChargeInput(entryMode = "Walk-in charge", amount = "800", paymentState = "Collect now", counterpartyName = null),
            )!!,
        )
        assertEquals("COLLECTED", walkIn.body.str("paymentStatus"))
        assertEquals("RECEIVED", walkIn.body.contract().str("paymentState"))
        assertEquals("800", walkIn.body.contract().str("receivedAmount"))
        assertEquals(ConsumerCapture.DEFAULT_CHANNEL, walkIn.body.str("channelName"))
        assertFalse(walkIn.body.str("paymentStatus") == "RECEIVED")

        val noParentAdvance = ConsumerCapture.chargeDraft(
            ConsumerCapture.ChargeInput(entryMode = "Walk-in charge", amount = "800", paymentState = "Collect now", counterpartyName = null, advanceApplied = true),
        )!!
        assertNull(noParentAdvance.contract?.advanceApplied)
    }

    @Test
    fun chargeEditIsAPatchWithExpectedVersion() {
        val sent = send(
            ConsumerCapture.chargeDraft(
                ConsumerCapture.ChargeInput(
                    entryMode = "From booking",
                    amount = "1600",
                    paymentState = "Pay later",
                    counterpartyName = "Maya",
                    revisesEventId = "svc-1",
                    expectedVersion = 2,
                ),
            )!!,
        )
        assertEquals("PATCH", sent.method)
        assertEquals("svc-1", sent.eventId)
        assertEquals(2, sent.body.get("expectedVersion").asInt)
        assertEquals("PAY_LATER", sent.body.contract().str("paymentState"))
    }

    @Test
    fun pickersFilterClosedBookingsAndDepositGatesAdvance() {
        val rows = listOf(
            OperatingActivityDto(id = "booked", eventType = "APPOINTMENT", status = "BOOKED"),
            OperatingActivityDto(id = "done", eventType = "APPOINTMENT", status = "COMPLETED"),
            OperatingActivityDto(id = "cancel", eventType = "APPOINTMENT", status = "CANCELLED"),
            OperatingActivityDto(id = "noshow", eventType = "APPOINTMENT", status = "NO_SHOW"),
            OperatingActivityDto(id = "void", eventType = "APPOINTMENT", status = "VOIDED"),
            OperatingActivityDto(id = "held", eventType = "APPOINTMENT", holdStatus = "HELD"),
            OperatingActivityDto(id = "dep", eventType = "COLLECTION", parentEventId = "booked"),
        )
        assertEquals(listOf("booked", "done"), rows.filter { ConsumerCapture.isChargeableBooking(it) }.map { it.id })
        assertEquals(listOf("booked"), rows.filter { ConsumerCapture.isStatusTarget(it) }.map { it.id })
        assertTrue(ConsumerCapture.hasDeposit(rows, "booked"))
        assertFalse(ConsumerCapture.hasDeposit(rows, "done"))
        assertFalse(ConsumerCapture.hasDeposit(rows, null))
    }

    @Test
    fun nowIsoIsFullOffsetTimestamp() {
        val now = ConsumerCapture.nowIso(ist)
        assertTrue(now, isoWithOffset.matches(now))
        assertNotNull(OffsetDateTime.parse(now))
    }
}
