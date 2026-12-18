package com.example.momentra.ui.global

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

/** V1.1 authentication compositions. Production uses GlobalSignedOutHost. */

@Composable
fun GlobalWelcomeScreen(
    onDiscover: () -> Unit,
    onCreateAccount: () -> Unit,
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "welcome", preview = false, modifier = modifier)
}

@Composable
fun GlobalSignUpScreen(
    fullName: String,
    email: String,
    password: String,
    confirmPassword: String,
    consent: Boolean,
    error: String?,
    loading: Boolean,
    onFullName: (String) -> Unit,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onConfirmPassword: (String) -> Unit,
    onConsent: (Boolean) -> Unit,
    onSubmit: () -> Unit,
    onGoogle: () -> Unit,
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(
        initialId = "signup",
        preview = false,
        productionEmail = email,
        productionPassword = password,
        productionName = fullName,
        productionError = error,
        onSignUp = { _, _, _ -> onSubmit() },
        onGoogle = onGoogle,
        modifier = modifier,
    )
}

@Composable
fun GlobalVerifyEmailScreen(
    email: String,
    onSimulateVerified: () -> Unit,
    onResend: () -> Unit,
    onChangeEmail: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "verify", preview = false, productionEmail = email, modifier = modifier)
}

@Composable
fun GlobalForgotPasswordScreen(
    email: String,
    error: String?,
    loading: Boolean,
    onEmail: (String) -> Unit,
    onSubmit: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(
        initialId = "forgot",
        preview = false,
        productionEmail = email,
        productionError = error,
        onEmail = onEmail,
        onSendReset = { _ -> onSubmit() },
        modifier = modifier,
    )
}

@Composable
fun GlobalResetSentScreen(
    onBackToSignIn: () -> Unit,
    onPreviewReset: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "resetSent", preview = false, onClose = onBackToSignIn, modifier = modifier)
}

@Composable
fun GlobalResetPasswordScreen(
    password: String,
    confirmPassword: String,
    error: String?,
    loading: Boolean,
    onPassword: (String) -> Unit,
    onConfirm: (String) -> Unit,
    onSubmit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(
        initialId = "resetPassword",
        preview = false,
        productionPassword = password,
        productionError = error,
        onPassword = onPassword,
        onConfirmPassword = { _ -> onSubmit() },
        modifier = modifier,
    )
}

@Composable
fun GlobalAuthSuccessScreen(onContinue: () -> Unit, modifier: Modifier = Modifier) {
    GlobalV11Host(initialId = "authSuccess", preview = false, onClose = onContinue, modifier = modifier)
}

@Composable
fun GlobalAuthInvalidScreen(onRetry: () -> Unit, onForgot: () -> Unit, modifier: Modifier = Modifier) {
    GlobalV11Host(initialId = "authInvalid", preview = false, onClose = onRetry, modifier = modifier)
}

@Composable
fun GlobalAuthExpiredScreen(onSignIn: () -> Unit, modifier: Modifier = Modifier) {
    GlobalV11Host(initialId = "authExpired", preview = false, onClose = onSignIn, modifier = modifier)
}

@Composable
fun GlobalAuthLockedScreen(onBack: () -> Unit, modifier: Modifier = Modifier) {
    GlobalV11Host(initialId = "authLocked", preview = false, onClose = onBack, modifier = modifier)
}

@Composable
fun GlobalDeviceLockScreen(
    pin: String,
    onPin: (String) -> Unit,
    onUnlock: () -> Unit,
    onUseBiometric: () -> Unit,
    biometricAvailable: Boolean,
    error: String?,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(
        initialId = "state-deviceLock",
        preview = false,
        productionPin = pin,
        productionError = error,
        biometricAvailable = biometricAvailable,
        onUnlockPin = { onUnlock() },
        modifier = modifier,
    )
}

@Composable
fun GlobalSignInScreen(
    email: String,
    password: String,
    error: String?,
    loading: Boolean,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onSubmit: () -> Unit,
    onGoogle: () -> Unit,
    onForgot: () -> Unit,
    onCreateAccount: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(
        initialId = "signin",
        preview = false,
        productionEmail = email,
        productionPassword = password,
        productionError = error,
        onEmail = onEmail,
        onPassword = onPassword,
        onEmailSignIn = onSubmit,
        onGoogle = onGoogle,
        modifier = modifier,
    )
}
