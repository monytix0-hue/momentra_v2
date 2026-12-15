package com.example.momentra.ui.auth

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.momentra.data.api.ApiClient
import com.example.momentra.data.api.BootstrapIdentity
import com.example.momentra.data.auth.FirebaseAuthRepository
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
    Authenticated,
    BootstrapFailed,
}

data class AuthUiState(
    val phase: AuthPhase = AuthPhase.CheckingSession,
    val identity: BootstrapIdentity? = null,
    val error: String? = null,
    val emailInput: String = "",
    val passwordInput: String = "",
)

class AuthViewModel(
    application: Application,
) : AndroidViewModel(application) {
    private val authRepository = FirebaseAuthRepository()
    private val meRepository = MeRepository()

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
                    _state.value.phase != AuthPhase.Authenticating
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
                    _state.update {
                        AuthUiState(
                            phase = AuthPhase.Authenticated,
                            identity = identity,
                            error = null,
                            emailInput = it.emailInput,
                            passwordInput = "",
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
