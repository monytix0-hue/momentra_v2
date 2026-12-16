package com.example.momentra.ui.shell

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.momentra.data.preferences.LocalSecurityPreferences
import com.example.momentra.data.preferences.OnboardingPreferences
import com.example.momentra.ui.auth.AuthPhase
import com.example.momentra.ui.auth.AuthViewModel
import com.example.momentra.ui.global.GlobalPostAuthSetupHost
import com.example.momentra.ui.global.GlobalSignedOutHost
import com.example.momentra.ui.global.GlobalV11Host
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
            GlobalV11Host(
                initialId = "state-splash",
                preview = false,
                modifier = modifier,
            )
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
                GlobalV11Host(
                    initialId = "state-deviceLock",
                    preview = false,
                    productionError = pinError,
                    productionPin = pinInput,
                    biometricAvailable = false,
                    onUnlockPin = { entered ->
                        pinInput = entered
                        if (entered == security.localPin) {
                            locked = false
                            pinError = null
                            pinInput = ""
                        } else {
                            pinError = "Incorrect PIN"
                        }
                    },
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
