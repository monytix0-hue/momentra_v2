package com.example.momentra.ui.personal

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.example.momentra.BuildConfig
import com.example.momentra.data.repository.PersonalMomentCard
import com.example.momentra.data.repository.PersonalPulseSnapshot

enum class PersonalPulseFixture(val id: String) {
    Live("live"),
    Empty("empty"),
    Populated("populated"),
    Partial("partial"),
    ;

    companion object {
        fun fromId(raw: String?): PersonalPulseFixture =
            entries.firstOrNull { it.id.equals(raw, ignoreCase = true) } ?: Live
    }
}

object PersonalPulseFixturePreview {
    var mode by mutableStateOf(PersonalPulseFixture.Live)
        private set

    fun applyDebugId(raw: String?) {
        if (!BuildConfig.DEBUG) {
            mode = PersonalPulseFixture.Live
            return
        }
        if (raw.isNullOrBlank()) return
        mode = PersonalPulseFixture.fromId(raw)
    }

    fun resolved(): PersonalPulseFixture =
        if (BuildConfig.DEBUG) mode else PersonalPulseFixture.Live
}

fun personalPulseFixtureSnapshot(mode: PersonalPulseFixture): PersonalPulseSnapshot? = when (mode) {
    PersonalPulseFixture.Live -> null
    PersonalPulseFixture.Empty -> PersonalPulseSnapshot(
        attentionCount = 0,
        activeMomentCount = 0,
        recoveryScore = null,
        moodState = null,
        projectionVersion = 0,
        spendLabel = "—",
        remainingLabel = "—",
        moneyHint = "Room in your spending plan — no recorded spend yet",
        workoutMinutes = 0,
        sleepMinutes = null,
        comingUpTitle = "Make a little plan",
        comingUpDate = "Nothing scheduled",
        journeys = emptyList(),
        todayActivity = emptyList(),
        cold = true,
        loadError = null,
    )
    PersonalPulseFixture.Populated -> PersonalPulseSnapshot(
        attentionCount = 0,
        activeMomentCount = 1,
        recoveryScore = null,
        moodState = null,
        projectionVersion = 1,
        spendLabel = "1,240",
        remainingLabel = "₹8,450",
        moneyHint = "Room in your spending plan · ₹8,450 remaining",
        workoutMinutes = 42,
        sleepMinutes = 440,
        comingUpTitle = "Dinner with friends",
        comingUpDate = java.time.LocalDate.now().plusDays(2).toString(),
        journeys = listOf(
            PersonalMomentCard("fx-life", "My life operations rhythm", "ACTIVE", "LIFE_OPERATIONS"),
        ),
        todayActivity = listOf("Coffee · ₹180", "Walk · 42 min", "Sleep · 7h 20m"),
        cold = false,
        loadError = null,
    )
    PersonalPulseFixture.Partial -> PersonalPulseSnapshot(
        attentionCount = 0,
        activeMomentCount = 1,
        recoveryScore = null,
        moodState = null,
        projectionVersion = 1,
        spendLabel = "0",
        remainingLabel = "—",
        moneyHint = "Room in your spending plan",
        workoutMinutes = 0,
        sleepMinutes = null,
        comingUpTitle = "Make a little plan",
        comingUpDate = "Nothing scheduled",
        journeys = listOf(
            PersonalMomentCard("fx-life", "My life operations rhythm", "ACTIVE", "LIFE_OPERATIONS"),
        ),
        todayActivity = emptyList(),
        cold = false,
        loadError = "Bills could not load.",
    )
}
