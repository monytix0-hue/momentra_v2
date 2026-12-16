package com.example.momentra.ui.auth

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.momentra.data.api.ApiClient
import com.example.momentra.data.api.BootstrapIdentity
import com.example.momentra.data.auth.FirebaseAuthRepository
import com.example.momentra.data.preferences.OnboardingPreferences
import com.example.momentra.data.repository.MeRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class AuthPhase {
    CheckingSession,
    SignedOut,
    Authenticating,
    AuthenticatedBootstrapping,
    AuthenticatedNeedsSetup,
    Authenticated,
    BootstrapFailed,
}

data class AuthUiState(
    val phase: AuthPhase = AuthPhase.CheckingSession,
    val identity: BootstrapIdentity? = null,
    val error: String? = null,
    val emailInput: String = "",
    val passwordInput: String = "",
    val needsFirstUseSetup: Boolean = false,
)

class AuthViewModel(
    application: Application,
) : AndroidViewModel(application) {
    private val authRepository = FirebaseAuthRepository()
    private val meRepository = MeRepository()
    private val onboardingPreferences = OnboardingPreferences(application)

    private val _state = MutableStateFlow(AuthUiState())
    val state: StateFlow<AuthUiState> = _state.asStateFlow()

    init {
        viewModelScope.launch {
            authRepository.authState().collect { user ->
                if (user == null) {
                    ApiClient.clearAuthToken()
                    _state.update {
                        AuthUiState(phase = AuthPhase.SignedOut, error = it.error)
                    }
                } else if (_state.value.identity == null &&
                    _state.value.phase != AuthPhase.AuthenticatedBootstrapping &&
                    _state.value.phase != AuthPhase.Authenticating &&
                    _state.value.phase != AuthPhase.AuthenticatedNeedsSetup
                ) {
                    bootstrapAfterAuth(restore = true)
                }
            }
        }
    }

    fun onEmailChange(value: String) {
        _state.update { it.copy(emailInput = value, error = null) }
    }

    fun onPasswordChange(value: String) {
        _state.update { it.copy(passwordInput = value, error = null) }
    }

    fun signInEmail() {
        val email = _state.value.emailInput
        val password = _state.value.passwordInput
        viewModelScope.launch {
            _state.update { it.copy(phase = AuthPhase.Authenticating, error = null) }
            authRepository.signIn(email, password).fold(
                onSuccess = { bootstrapAfterAuth(restore = false) },
                onFailure = { e ->
                    _state.update {
                        it.copy(phase = AuthPhase.SignedOut, error = e.message ?: "Sign-in failed")
                    }
                },
            )
        }
    }

    fun signInGoogle(context: Context) {
        viewModelScope.launch {
            _state.update { it.copy(phase = AuthPhase.Authenticating, error = null) }
            authRepository.signInWithGoogle(context).fold(
                onSuccess = { bootstrapAfterAuth(restore = false) },
                onFailure = { e ->
                    _state.update {
                        it.copy(phase = AuthPhase.SignedOut, error = e.message ?: "Google sign-in failed")
                    }
                },
            )
        }
    }

    fun signUp(fullName: String, email: String, password: String) {
        viewModelScope.launch {
            _state.update { it.copy(phase = AuthPhase.Authenticating, error = null, emailInput = email) }
            authRepository.createAccount(email, password).fold(
                onSuccess = {
                    authRepository.sendEmailVerification()
                    // Stay signed-out visually until verified path; Firebase session may exist.
                    _state.update {
                        it.copy(
                            phase = AuthPhase.SignedOut,
                            error = null,
                            emailInput = email,
                            passwordInput = "",
                        )
                    }
                },
                onFailure = { e ->
                    _state.update {
                        it.copy(phase = AuthPhase.SignedOut, error = e.message ?: "Could not create account")
                    }
                },
            )
        }
    }

    fun sendPasswordReset(email: String) {
        viewModelScope.launch {
            authRepository.sendPasswordReset(email).fold(
                onSuccess = {
                    // Generic confirmation — do not reveal account existence in UI copy.
                    _state.update { it.copy(error = null) }
                },
                onFailure = {
                    // Still show generic success path from navigator; keep error null for enumeration safety.
                    _state.update { it.copy(error = null) }
                },
            )
        }
    }

    fun confirmNewPassword(_password: String) {
        // Production reset completes via email deep link / oobCode. Local preview returns to sign-in.
        _state.update { it.copy(error = null, passwordInput = "") }
    }

    fun signOut() {
        authRepository.signOut()
        ApiClient.clearAuthToken()
        _state.value = AuthUiState(phase = AuthPhase.SignedOut)
    }

    fun retryBootstrap() {
        if (authRepository.currentUser != null) {
            bootstrapAfterAuth(restore = true)
        }
    }

    fun completeFirstUseSetup() {
        onboardingPreferences.firstUseCompleted = true
        _state.update {
            it.copy(phase = AuthPhase.Authenticated, needsFirstUseSetup = false)
        }
    }

    private fun bootstrapAfterAuth(restore: Boolean) {
        viewModelScope.launch {
            _state.update {
                it.copy(
                    phase = AuthPhase.AuthenticatedBootstrapping,
                    error = null,
                )
            }
            ApiClient.warmAuthToken()
            meRepository.getBootstrap().fold(
                onSuccess = { identity ->
                    val needsSetup = !onboardingPreferences.firstUseCompleted && !restore
                    _state.update {
                        AuthUiState(
                            phase = if (needsSetup) {
                                AuthPhase.AuthenticatedNeedsSetup
                            } else {
                                AuthPhase.Authenticated
                            },
                            identity = identity,
                            error = null,
                            emailInput = it.emailInput,
                            passwordInput = "",
                            needsFirstUseSetup = needsSetup,
                        )
                    }
                },
                onFailure = { e ->
                    // Honest failure — keep Firebase session; do not invent identity.
                    _state.update {
                        it.copy(
                            phase = AuthPhase.BootstrapFailed,
                            identity = null,
                            error = e.message ?: "Bootstrap failed",
                        )
                    }
                },
            )
        }
    }
}
