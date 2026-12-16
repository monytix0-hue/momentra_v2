package com.example.momentra.ui.global

import android.app.Activity
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import com.example.momentra.data.preferences.OnboardingPreferences
import com.example.momentra.ui.auth.AuthUiState
import com.example.momentra.ui.auth.SignInScreen
import com.example.momentra.ui.shell.AppContext
import kotlinx.coroutines.delay

enum class GlobalSignedOutRoute {
    Splash,
    Welcome,
    Discover,
    SignIn,
    SignUp,
    Verify,
    Forgot,
    ResetSent,
    ResetPassword,
    AuthInvalid,
    AuthLocked,
    AuthExpired,
}

enum class GlobalPostAuthRoute {
    AuthSuccess,
    OnboardingProfile,
    OnboardingRegion,
    OnboardingContext,
    OnboardingNotice,
    OnboardingSecurity,
    OnboardingPin,
    OnboardingDone,
    Ready,
}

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
    var route by rememberSaveable {
        mutableStateOf(
            if (prefs.tourVersionCompleted > 0) GlobalSignedOutRoute.Welcome else GlobalSignedOutRoute.Splash,
        )
    }
    var fullName by rememberSaveable { mutableStateOf("") }
    var confirmPassword by rememberSaveable { mutableStateOf("") }
    var consent by rememberSaveable { mutableStateOf(false) }
    var localError by rememberSaveable { mutableStateOf<String?>(null) }

    LaunchedEffect(route) {
        if (route == GlobalSignedOutRoute.Splash) {
            delay(900)
            route = GlobalSignedOutRoute.Welcome
        }
    }

    when (route) {
        GlobalSignedOutRoute.Splash -> SplashBrandScreen(modifier = modifier)
        GlobalSignedOutRoute.Welcome -> GlobalWelcomeScreen(
            onDiscover = { route = GlobalSignedOutRoute.Discover },
            onCreateAccount = { route = GlobalSignedOutRoute.SignUp },
            onSignIn = { route = GlobalSignedOutRoute.SignIn },
            modifier = modifier,
        )
        GlobalSignedOutRoute.Discover -> OnboardingTourScreen(
            onFinished = {
                prefs.markCompleted()
                route = GlobalSignedOutRoute.Welcome
            },
            onSignIn = { route = GlobalSignedOutRoute.SignIn },
            modifier = modifier,
        )
        GlobalSignedOutRoute.SignIn -> SignInScreen(
            state = authState.copy(error = authState.error ?: localError),
            onEmailChange = {
                localError = null
                onEmailChange(it)
            },
            onPasswordChange = {
                localError = null
                onPasswordChange(it)
            },
            onEmailSignIn = onEmailSignIn,
            onGoogleSignIn = onGoogleSignIn,
            onForgotPassword = { route = GlobalSignedOutRoute.Forgot },
            onCreateAccount = { route = GlobalSignedOutRoute.SignUp },
            modifier = modifier,
        )
        GlobalSignedOutRoute.SignUp -> GlobalSignUpScreen(
            fullName = fullName,
            email = authState.emailInput,
            password = authState.passwordInput,
            confirmPassword = confirmPassword,
            consent = consent,
            error = localError ?: authState.error,
            loading = false,
            onFullName = { fullName = it },
            onEmail = onEmailChange,
            onPassword = onPasswordChange,
            onConfirmPassword = { confirmPassword = it },
            onConsent = { consent = it },
            onSubmit = {
                localError = when {
                    fullName.isBlank() -> "Enter your name."
                    authState.emailInput.isBlank() -> "Enter your email."
                    authState.passwordInput.length < 8 -> "Password must be at least 8 characters."
                    authState.passwordInput != confirmPassword -> "Passwords do not match."
                    !consent -> "Please accept the terms to continue."
                    else -> null
                }
                if (localError == null) {
                    onSignUp(fullName, authState.emailInput, authState.passwordInput)
                    route = GlobalSignedOutRoute.Verify
                }
            },
            onGoogle = { (context as? Activity)?.let(onGoogleSignIn) },
            onSignIn = { route = GlobalSignedOutRoute.SignIn },
            modifier = modifier,
        )
        GlobalSignedOutRoute.Verify -> GlobalVerifyEmailScreen(
            email = authState.emailInput,
            onSimulateVerified = { route = GlobalSignedOutRoute.SignIn },
            onResend = { /* Firebase sendEmailVerification when user present */ },
            onChangeEmail = { route = GlobalSignedOutRoute.SignUp },
            modifier = modifier,
        )
        GlobalSignedOutRoute.Forgot -> GlobalForgotPasswordScreen(
            email = authState.emailInput,
            error = localError ?: authState.error,
            loading = false,
            onEmail = onEmailChange,
            onSubmit = {
                onSendPasswordReset(authState.emailInput)
                route = GlobalSignedOutRoute.ResetSent
            },
            onBack = { route = GlobalSignedOutRoute.SignIn },
            modifier = modifier,
        )
        GlobalSignedOutRoute.ResetSent -> GlobalResetSentScreen(
            onBackToSignIn = { route = GlobalSignedOutRoute.SignIn },
            onPreviewReset = { route = GlobalSignedOutRoute.ResetPassword },
            modifier = modifier,
        )
        GlobalSignedOutRoute.ResetPassword -> GlobalResetPasswordScreen(
            password = authState.passwordInput,
            confirmPassword = confirmPassword,
            error = localError,
            loading = false,
            onPassword = onPasswordChange,
            onConfirm = { confirmPassword = it },
            onSubmit = {
                localError = when {
                    authState.passwordInput.length < 8 -> "Password must be at least 8 characters."
                    authState.passwordInput != confirmPassword -> "Passwords do not match."
                    else -> null
                }
                if (localError == null) {
                    onConfirmNewPassword(authState.passwordInput)
                    route = GlobalSignedOutRoute.SignIn
                }
            },
            modifier = modifier,
        )
        GlobalSignedOutRoute.AuthInvalid -> GlobalAuthInvalidScreen(
            onRetry = { route = GlobalSignedOutRoute.SignIn },
            onForgot = { route = GlobalSignedOutRoute.Forgot },
            modifier = modifier,
        )
        GlobalSignedOutRoute.AuthLocked -> GlobalAuthLockedScreen(
            onBack = { route = GlobalSignedOutRoute.Welcome },
            modifier = modifier,
        )
        GlobalSignedOutRoute.AuthExpired -> GlobalAuthExpiredScreen(
            onSignIn = { route = GlobalSignedOutRoute.SignIn },
            modifier = modifier,
        )
    }
}

@Composable
fun GlobalPostAuthSetupHost(
    displayNameSeed: String,
    email: String,
    onFinished: (starting: AppContext) -> Unit,
    onSetupAppLockPin: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var route by rememberSaveable { mutableStateOf(GlobalPostAuthRoute.AuthSuccess) }
    var displayName by rememberSaveable { mutableStateOf(displayNameSeed) }
    var country by rememberSaveable { mutableStateOf("India") }
    var currency by rememberSaveable { mutableStateOf("INR") }
    var starting by rememberSaveable { mutableStateOf<AppContext?>(AppContext.Personal) }
    var pin by rememberSaveable { mutableStateOf("") }
    var pinError by rememberSaveable { mutableStateOf<String?>(null) }

    when (route) {
        GlobalPostAuthRoute.AuthSuccess -> GlobalAuthSuccessScreen(
            onContinue = { route = GlobalPostAuthRoute.OnboardingProfile },
            modifier = modifier,
        )
        GlobalPostAuthRoute.OnboardingProfile -> OnboardingProfileScreen(
            displayName = displayName,
            onDisplayName = { displayName = it },
            onContinue = { route = GlobalPostAuthRoute.OnboardingRegion },
            onSkip = { route = GlobalPostAuthRoute.OnboardingRegion },
            modifier = modifier,
        )
        GlobalPostAuthRoute.OnboardingRegion -> OnboardingRegionScreen(
            country = country,
            currency = currency,
            onCountry = { country = it },
            onCurrency = { currency = it },
            onContinue = { route = GlobalPostAuthRoute.OnboardingContext },
            modifier = modifier,
        )
        GlobalPostAuthRoute.OnboardingContext -> OnboardingContextScreen(
            selected = starting,
            onSelect = { starting = it },
            onContinue = { route = GlobalPostAuthRoute.OnboardingNotice },
            modifier = modifier,
        )
        GlobalPostAuthRoute.OnboardingNotice -> OnboardingNoticeScreen(
            onEnable = { route = GlobalPostAuthRoute.OnboardingSecurity },
            onNotNow = { route = GlobalPostAuthRoute.OnboardingSecurity },
            modifier = modifier,
        )
        GlobalPostAuthRoute.OnboardingSecurity -> OnboardingSecurityScreen(
            onSetupPin = { route = GlobalPostAuthRoute.OnboardingPin },
            onSkip = { route = GlobalPostAuthRoute.OnboardingDone },
            modifier = modifier,
        )
        GlobalPostAuthRoute.OnboardingPin -> GlobalDeviceLockScreen(
            pin = pin,
            onPin = { pin = it },
            onUnlock = {
                if (pin.length < 4) {
                    pinError = "Use at least 4 digits."
                } else {
                    onSetupAppLockPin(pin)
                    route = GlobalPostAuthRoute.OnboardingDone
                }
            },
            onUseBiometric = { route = GlobalPostAuthRoute.OnboardingDone },
            biometricAvailable = true,
            error = pinError,
            modifier = modifier,
        )
        GlobalPostAuthRoute.OnboardingDone -> OnboardingDoneScreen(
            startingContext = starting,
            onEnter = { onFinished(starting ?: AppContext.Personal) },
            modifier = modifier,
        )
        GlobalPostAuthRoute.Ready -> Unit
    }
}
