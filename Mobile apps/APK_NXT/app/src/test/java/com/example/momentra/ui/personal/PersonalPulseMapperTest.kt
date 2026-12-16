package com.example.momentra.ui.personal

import com.example.momentra.data.repository.PersonalPulseMapper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test
import java.time.LocalDate

class PersonalPulseMapperTest {
    private val today = LocalDate.of(2026, 12, 16)

    private fun row(
        id: String,
        code: String,
        title: String,
        day: String,
        type: String,
        duration: String? = null,
    ) = PersonalActivityRow(
        id = id,
        activityCode = code,
        title = title,
        occurredAt = "${day}T10:00:00Z",
        typeLabel = type,
        payload = buildMap {
            if (duration != null) put("durationMinutes", duration)
        },
    )

    @Test
    fun workoutMinutesComeFromTodaysWorkoutRowsNotHardcodedZero() {
        val rows = listOf(
            row("w1", "WORKOUT", "Run", "2026-12-16", "Workout", "45"),
            row("w2", "WORKOUT", "Walk", "2026-12-15", "Workout", "20"),
        )
        assertEquals(45, PersonalPulseMapper.workoutMinutesToday(rows, today))
    }

    @Test
    fun sleepMinutesComeFromSleepDurationNotRecoveryScore() {
        val rows = listOf(
            row("s1", "SLEEP", "Night", "2026-12-16", "Sleep", "444"),
            row("r1", "RECOVERY", "Score", "2026-12-16", "Recovery", "70"),
        )
        assertEquals(444, PersonalPulseMapper.sleepMinutesToday(rows, today))
    }

    @Test
    fun sleepIsNullWhenNoSleepDurationExists() {
        val rows = listOf(row("r1", "RECOVERY", "Score", "2026-12-16", "Recovery", "70"))
        assertNull(PersonalPulseMapper.sleepMinutesToday(rows, today))
    }

    @Test
    fun comingUpUsesNextPlanOrImportantDate() {
        val rows = listOf(
            row("p1", "PLAN", "Dinner with friends", "2026-12-18", "Plan"),
            row("d1", "IMPORTANT_DATE", "Birthday", "2026-12-20", "Important date"),
            row("e1", "EXPENSE", "Coffee", "2026-12-16", "Expense"),
        )
        val next = PersonalPulseMapper.comingUp(rows, today)
        assertEquals("Dinner with friends", next.first)
        assertEquals("2026-12-18", next.second)
    }

    @Test
    fun comingUpEmptyCopyWhenNothingScheduled() {
        val next = PersonalPulseMapper.comingUp(emptyList(), today)
        assertEquals("Make a little plan", next.first)
        assertEquals("Nothing scheduled", next.second)
    }

    @Test
    fun todayActivityIsTodaysRowsOnly() {
        val rows = listOf(
            row("e1", "EXPENSE", "Coffee", "2026-12-16", "Expense"),
            row("e2", "EXPENSE", "Lunch", "2026-12-15", "Expense"),
        )
        assertEquals(listOf("Expense · Coffee"), PersonalPulseMapper.todayActivity(rows, today))
    }
}
