package com.example.momentra.ui.shell

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.momentra.data.preferences.LocalSecurityPreferences
import com.example.momentra.data.preferences.OnboardingPreferences
import com.example.momentra.ui.auth.AuthPhase
import com.example.momentra.ui.auth.AuthViewModel
import com.example.momentra.ui.global.GlobalDeviceLockScreen
import com.example.momentra.ui.global.GlobalPostAuthSetupHost
import com.example.momentra.ui.global.GlobalSignedOutHost
import com.example.momentra.ui.theme.MomentraTokens

@Composable
fun MomentraRoot(
    modifier: Modifier = Modifier,
    authViewModel: AuthViewModel = viewModel(),
) {
    val authState by authViewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val security = remember { LocalSecurityPreferences(context) }
    val onboarding = remember { OnboardingPreferences(context) }
    var locked by remember {
        mutableStateOf(security.appLockEnabled && !security.localPin.isNullOrBlank())
    }
    var pinInput by remember { mutableStateOf("") }
    var pinError by remember { mutableStateOf<String?>(null) }
    var startingContext by remember { mutableStateOf(AppContext.Personal) }

    when (authState.phase) {
        AuthPhase.CheckingSession,
        AuthPhase.Authenticating,
        AuthPhase.AuthenticatedBootstrapping,
        -> {
            Box(
                modifier = modifier
                    .fillMaxSize()
                    .background(MomentraTokens.Canvas),
                contentAlignment = Alignment.Center,
            ) {
                CircularProgressIndicator(color = MomentraTokens.GlobalPrimary)
            }
        }

        AuthPhase.SignedOut -> {
            locked = false
            GlobalSignedOutHost(
                authState = authState,
                onEmailChange = authViewModel::onEmailChange,
                onPasswordChange = authViewModel::onPasswordChange,
                onEmailSignIn = authViewModel::signInEmail,
                onGoogleSignIn = authViewModel::signInGoogle,
                onSignUp = authViewModel::signUp,
                onSendPasswordReset = authViewModel::sendPasswordReset,
                onConfirmNewPassword = authViewModel::confirmNewPassword,
                modifier = modifier,
            )
        }

        AuthPhase.BootstrapFailed -> {
            BootstrapFailedPanel(
                message = authState.error ?: "Bootstrap unavailable",
                onRetry = authViewModel::retryBootstrap,
                onSignOut = authViewModel::signOut,
                modifier = modifier,
            )
        }

        AuthPhase.AuthenticatedNeedsSetup -> {
            GlobalPostAuthSetupHost(
                displayNameSeed = authState.identity?.displayName.orEmpty(),
                email = authState.emailInput,
                onFinished = { ctx ->
                    startingContext = ctx
                    onboarding.firstUseCompleted = true
                    authViewModel.completeFirstUseSetup()
                    locked = security.appLockEnabled && !security.localPin.isNullOrBlank()
                },
                onSetupAppLockPin = { pin ->
                    security.localPin = pin
                    security.appLockEnabled = true
                },
                modifier = modifier,
            )
        }

        AuthPhase.Authenticated -> {
            if (locked) {
                GlobalDeviceLockScreen(
                    pin = pinInput,
                    onPin = { pinInput = it },
                    onUnlock = {
                        if (pinInput == security.localPin) {
                            locked = false
                            pinError = null
                            pinInput = ""
                        } else {
                            pinError = "Incorrect PIN"
                        }
                    },
                    onUseBiometric = {
                        // OS biometric prompt ships with platform BiometricPrompt; unlock only when OS confirms.
                        // Until wired, keep PIN path authoritative — do not fake success.
                        pinError = "Use PIN unlock on this build."
                    },
                    biometricAvailable = false,
                    error = pinError,
                    modifier = modifier,
                )
            } else {
                RootShell(
                    identity = authState.identity,
                    onSignOut = authViewModel::signOut,
                    initialContext = startingContext,
                    modifier = modifier,
                )
            }
        }
    }
}
