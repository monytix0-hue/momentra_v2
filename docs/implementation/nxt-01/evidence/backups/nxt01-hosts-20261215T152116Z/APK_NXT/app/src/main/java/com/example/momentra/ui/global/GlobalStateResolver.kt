package com.example.momentra.ui.global

import com.example.momentra.ui.auth.AuthPhase
import com.example.momentra.ui.designsystem.MomentraAppStateKind

/**
 * NR03 global state resolution order:
 * 1 auth/lock → 2 authorization → 3 runtime → 4 loading/connection → 5 setup → 6 empty/populated
 */
enum class GlobalResolvedState {
    CheckingSession,
    AppLocked,
    SignedOutWelcome,
    Onboarding,
    Authenticating,
    EmailVerificationPending,
    Bootstrapping,
    BootstrapFailed,
    NetworkOrOffline,
    FirstUsePreferences,
    Ready,
    Forbidden,
    SessionExpired,
}

data class GlobalResolveInput(
    val authPhase: AuthPhase,
    val emailVerified: Boolean,
    val needsOnboarding: Boolean,
    val needsFirstUse: Boolean,
    val appLocked: Boolean,
    val offline: Boolean,
    val authErrorKind: AuthErrorKind? = null,
)

enum class AuthErrorKind {
    InvalidCredentials,
    Network,
    Configuration,
    Restricted,
    ExpiredSession,
    Unknown,
}

fun resolveGlobalState(input: GlobalResolveInput): GlobalResolvedState {
    if (input.authPhase == AuthPhase.CheckingSession) return GlobalResolvedState.CheckingSession
    if (input.appLocked && input.authPhase == AuthPhase.Authenticated) return GlobalResolvedState.AppLocked
    if (input.authPhase == AuthPhase.SignedOut) {
        // Welcome vs tour is surface-driven; returning users skip auto-tour.
        return if (input.needsOnboarding) GlobalResolvedState.Onboarding else GlobalResolvedState.SignedOutWelcome
    }
    if (input.authPhase == AuthPhase.Authenticating) return GlobalResolvedState.Authenticating
    if (input.authErrorKind == AuthErrorKind.ExpiredSession) return GlobalResolvedState.SessionExpired
    if (input.authPhase == AuthPhase.AuthenticatedBootstrapping) {
        return if (input.offline) GlobalResolvedState.NetworkOrOffline else GlobalResolvedState.Bootstrapping
    }
    if (input.authPhase == AuthPhase.BootstrapFailed) {
        return if (input.offline) GlobalResolvedState.NetworkOrOffline else GlobalResolvedState.BootstrapFailed
    }
    if (input.authPhase == AuthPhase.Authenticated) {
        if (!input.emailVerified) return GlobalResolvedState.EmailVerificationPending
        if (input.needsFirstUse) return GlobalResolvedState.FirstUsePreferences
        return GlobalResolvedState.Ready
    }
    return GlobalResolvedState.SignedOutWelcome
}

fun GlobalResolvedState.toAppStateKind(): MomentraAppStateKind? = when (this) {
    GlobalResolvedState.CheckingSession, GlobalResolvedState.Bootstrapping, GlobalResolvedState.Authenticating ->
        MomentraAppStateKind.Loading
    GlobalResolvedState.NetworkOrOffline -> MomentraAppStateKind.Offline
    GlobalResolvedState.BootstrapFailed -> MomentraAppStateKind.Error
    GlobalResolvedState.Forbidden -> MomentraAppStateKind.Forbidden
    GlobalResolvedState.SessionExpired -> MomentraAppStateKind.Error
    GlobalResolvedState.EmailVerificationPending -> MomentraAppStateKind.PendingReconciliation
    else -> null
}
