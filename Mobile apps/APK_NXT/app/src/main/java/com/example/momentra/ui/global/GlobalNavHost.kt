package com.example.momentra.ui.global

import android.app.Activity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import com.example.momentra.data.preferences.OnboardingPreferences
import com.example.momentra.ui.auth.AuthUiState
import com.example.momentra.ui.shell.AppContext

/**
 * Production Global navigation for signed-out and first-use setup.
 * DEBUG reference catalogue remains reachable from SignIn only.
 */
@Composable
fun GlobalSignedOutHost(
    authState: AuthUiState,
    onEmailChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onEmailSignIn: () -> Unit,
    onGoogleSignIn: (Activity) -> Unit,
    onSignUp: (fullName: String, email: String, password: String) -> Unit,
    onSendPasswordReset: (email: String) -> Unit,
    onConfirmNewPassword: (password: String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val prefs = remember { OnboardingPreferences(context) }
    GlobalV11Host(
        initialId = if (prefs.tourVersionCompleted > 0) "welcome" else "state-splash",
        preview = false,
        modifier = modifier,
        productionEmail = authState.emailInput,
        productionPassword = authState.passwordInput,
        productionError = authState.error,
        onEmail = onEmailChange,
        onPassword = onPasswordChange,
        onEmailSignIn = onEmailSignIn,
        onGoogle = { (context as? Activity)?.let(onGoogleSignIn) },
        onSignUp = onSignUp,
        onSendReset = onSendPasswordReset,
        onConfirmPassword = onConfirmNewPassword,
    )
}

@Composable
fun GlobalPostAuthSetupHost(
    displayNameSeed: String,
    email: String,
    onFinished: (starting: AppContext) -> Unit,
    onSetupAppLockPin: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(
        initialId = "authSuccess",
        preview = false,
        modifier = modifier,
        productionName = displayNameSeed,
        settingsName = displayNameSeed,
        settingsEmail = email,
        onUnlockPin = onSetupAppLockPin,
        onFinishedSetup = { ctx ->
            onFinished(
                when (ctx) {
                    "Group" -> AppContext.Group
                    "Business" -> AppContext.Business
                    else -> AppContext.Personal
                },
            )
        },
    )
}
