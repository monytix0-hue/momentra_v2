package com.example.momentra.data.preferences

import android.content.Context

/** Versioned onboarding completion / skip / resume index. */
class OnboardingPreferences(context: Context) {
    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    var tourVersionCompleted: Int
        get() = prefs.getInt(KEY_VERSION, 0)
        set(value) = prefs.edit().putInt(KEY_VERSION, value).apply()

    var skipped: Boolean
        get() = prefs.getBoolean(KEY_SKIPPED, false)
        set(value) = prefs.edit().putBoolean(KEY_SKIPPED, value).apply()

    var resumePage: Int
        get() = prefs.getInt(KEY_RESUME, 0)
        set(value) = prefs.edit().putInt(KEY_RESUME, value.coerceAtLeast(0)).apply()

    var firstUseCompleted: Boolean
        get() = prefs.getBoolean(KEY_FIRST_USE, false)
        set(value) = prefs.edit().putBoolean(KEY_FIRST_USE, value).apply()

    fun needsTour(): Boolean = tourVersionCompleted < TOUR_VERSION && !skipped

    fun markCompleted() {
        tourVersionCompleted = TOUR_VERSION
        skipped = false
        resumePage = 0
    }

    fun markSkipped() {
        skipped = true
        tourVersionCompleted = TOUR_VERSION
        resumePage = 0
    }

    companion object {
        const val TOUR_VERSION = 1
        private const val PREFS = "nr03_onboarding"
        private const val KEY_VERSION = "tour_version_completed"
        private const val KEY_SKIPPED = "tour_skipped"
        private const val KEY_RESUME = "tour_resume_page"
        private const val KEY_FIRST_USE = "first_use_completed"
    }
}

/** Local-only app lock / hide balances — never replaces server authz. */
class LocalSecurityPreferences(context: Context) {
    private val prefs = context.getSharedPreferences("nr03_local_security", Context.MODE_PRIVATE)

    var appLockEnabled: Boolean
        get() = prefs.getBoolean("app_lock", false)
        set(v) = prefs.edit().putBoolean("app_lock", v).apply()

    var hideBalances: Boolean
        get() = prefs.getBoolean("hide_balances", false)
        set(v) = prefs.edit().putBoolean("hide_balances", v).apply()

    var autoLockMinutes: Int
        get() = prefs.getInt("auto_lock_min", 5)
        set(v) = prefs.edit().putInt("auto_lock_min", v).apply()

    /** Local device PIN for app-lock only — never a server credential. */
    var localPin: String?
        get() = prefs.getString("local_pin", null)
        set(v) = prefs.edit().putString("local_pin", v).apply()

    fun clearOnLogout() {
        // Keep device prefs; clear nothing user-scoped that could leak across accounts beyond lock flags.
        // Session presentation caches are cleared by ApiClient / AuthViewModel.
    }
}
