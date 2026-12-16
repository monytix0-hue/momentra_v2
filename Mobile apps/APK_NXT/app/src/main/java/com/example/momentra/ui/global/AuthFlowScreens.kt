package com.example.momentra.ui.global

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.R
import com.example.momentra.ui.designsystem.DesignSystemTheme
import com.example.momentra.ui.designsystem.DesignSystemThemeId
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.designsystem.MomentraTertiaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

/** Master V1.7 Authentication views — composition from `views.welcome|signin|signup|…`. */

@Composable
fun GlobalWelcomeScreen(
    onDiscover: () -> Unit,
    onCreateAccount: () -> Unit,
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
) {
    DesignSystemTheme(DesignSystemThemeId.GLOBAL) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(MomentraTokens.Canvas)
                .safeDrawingPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Spacer(Modifier.height(24.dp))
            Image(
                painter = painterResource(R.drawable.momentra_logo),
                contentDescription = "Momentra",
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 280.dp)
                    .height(88.dp),
            )
            Spacer(Modifier.height(20.dp))
            Text(
                "Life happens in moments.",
                color = MomentraTokens.Text,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 28.sp,
            )
            Spacer(Modifier.height(8.dp))
            Text(
                "Plan, track money and create memories — all in the context of what matters to you.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
                modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(20.dp))
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                ContextMetric("Personal", "Life & money", MomentraTokens.Personal, Modifier.weight(1f))
                ContextMetric("Group", "Better together", MomentraTokens.Group, Modifier.weight(1f))
                ContextMetric("Business", "Work & growth", MomentraTokens.Business, Modifier.weight(1f))
            }
            Spacer(Modifier.height(28.dp))
            MomentraPrimaryButton(label = "Discover how Momentra works", onClick = onDiscover)
            Spacer(Modifier.height(10.dp))
            MomentraSecondaryButton(label = "Create your account", onClick = onCreateAccount)
            Spacer(Modifier.height(10.dp))
            MomentraTertiaryButton(label = "Sign in", onClick = onSignIn)
            Spacer(Modifier.height(16.dp))
            Text(
                "Product education is accessible before signup; no private data is displayed.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 11.sp,
            )
        }
    }
}

@Composable
private fun ContextMetric(
    title: String,
    subtitle: String,
    accent: androidx.compose.ui.graphics.Color,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(MomentraTokens.Card)
            .border(1.dp, MomentraTokens.Border.Default, RoundedCornerShape(16.dp))
            .padding(12.dp),
    ) {
        Text(title, color = accent, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
        Text(subtitle, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
    }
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
    AuthScaffold(
        eyebrow = "CREATE ACCOUNT",
        title = "Make room for more.",
        subtitle = "Create one account for every context.",
        modifier = modifier,
    ) {
        AuthField("Full name", fullName, onFullName, KeyboardType.Text)
        Spacer(Modifier.height(12.dp))
        AuthField("Email", email, onEmail, KeyboardType.Email)
        Spacer(Modifier.height(12.dp))
        AuthField("Password", password, onPassword, KeyboardType.Password, password = true)
        Spacer(Modifier.height(12.dp))
        AuthField("Confirm password", confirmPassword, onConfirmPassword, KeyboardType.Password, password = true)
        Spacer(Modifier.height(12.dp))
        Row(
            Modifier
                .fillMaxWidth()
                .semantics { contentDescription = "Consent checkbox" },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            androidx.compose.material3.Checkbox(
                checked = consent,
                onCheckedChange = onConsent,
            )
            Text(
                "I agree to the terms and privacy notice.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
            )
        }
        AuthError(error)
        Spacer(Modifier.height(16.dp))
        MomentraPrimaryButton(label = "Create account", onClick = onSubmit, loading = loading)
        Spacer(Modifier.height(10.dp))
        MomentraSecondaryButton(label = "Continue with Google", onClick = onGoogle)
        Spacer(Modifier.height(10.dp))
        MomentraTertiaryButton(label = "Already have an account? Sign in", onClick = onSignIn)
    }
}

@Composable
fun GlobalVerifyEmailScreen(
    email: String,
    onSimulateVerified: () -> Unit,
    onResend: () -> Unit,
    onChangeEmail: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthCentered(
        title = "Check your inbox",
        body = "A verification link would be sent to ${email.ifBlank { "your email" }}. " +
            "Resend is rate-limited; no duplicate spam.",
        primary = "I’ve verified my email" to onSimulateVerified,
        secondary = "Resend verification" to onResend,
        tertiary = "Change email" to onChangeEmail,
        modifier = modifier,
    )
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
    AuthScaffold(
        eyebrow = "RESET PASSWORD",
        title = "Forgot your password?",
        subtitle = "Enter the email associated with your account.",
        modifier = modifier,
    ) {
        AuthField("Email address", email, onEmail, KeyboardType.Email)
        AuthError(error)
        Spacer(Modifier.height(16.dp))
        MomentraPrimaryButton(label = "Send reset link", onClick = onSubmit, loading = loading)
        Spacer(Modifier.height(10.dp))
        MomentraTertiaryButton(label = "Back to sign in", onClick = onBack)
        Text(
            "Confirmation is generic to avoid account enumeration.",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
            modifier = Modifier.padding(top = 12.dp),
        )
    }
}

@Composable
fun GlobalResetSentScreen(
    onBackToSignIn: () -> Unit,
    onPreviewReset: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthCentered(
        title = "Check your email",
        body = "If an account exists, a reset link would arrive in the inbox. " +
            "This confirmation does not reveal whether the address is registered.",
        primary = "Back to sign in" to onBackToSignIn,
        secondary = "I have a reset link" to onPreviewReset,
        tertiary = null,
        modifier = modifier,
    )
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
    AuthScaffold(
        eyebrow = "NEW PASSWORD",
        title = "Set a new password",
        subtitle = "Production token validation and expiry are server-side.",
        modifier = modifier,
    ) {
        AuthField("New password", password, onPassword, KeyboardType.Password, password = true)
        Spacer(Modifier.height(12.dp))
        AuthField("Confirm password", confirmPassword, onConfirm, KeyboardType.Password, password = true)
        AuthError(error)
        Spacer(Modifier.height(16.dp))
        MomentraPrimaryButton(label = "Reset password", onClick = onSubmit, loading = loading)
    }
}

@Composable
fun GlobalAuthSuccessScreen(
    onContinue: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthCentered(
        title = "You’re signed in",
        body = "Continue to onboarding preferences or your workspace.",
        primary = "Continue" to onContinue,
        secondary = null,
        tertiary = null,
        modifier = modifier,
    )
}

@Composable
fun GlobalAuthInvalidScreen(
    onRetry: () -> Unit,
    onForgot: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthCentered(
        title = "Couldn’t sign in",
        body = "Check your email and password, then try again. " +
            "This message does not reveal whether a specific email exists.",
        primary = "Try again" to onRetry,
        secondary = "Reset password" to onForgot,
        tertiary = null,
        modifier = modifier,
    )
}

@Composable
fun GlobalAuthExpiredScreen(
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthCentered(
        title = "Session expired",
        body = "Sign in again to continue. Safe non-sensitive drafts may be preserved; private screens are cleared.",
        primary = "Sign in again" to onSignIn,
        secondary = null,
        tertiary = null,
        modifier = modifier,
    )
}

@Composable
fun GlobalAuthLockedScreen(
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    AuthCentered(
        title = "Account temporarily locked",
        body = "Too many failed attempts or a risk gate. Try again later. Do not bypass this lock.",
        primary = "Back" to onBack,
        secondary = null,
        tertiary = null,
        modifier = modifier,
    )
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
    AuthScaffold(
        eyebrow = "APP LOCK",
        title = "Welcome back",
        subtitle = "Enter your PIN to continue. Biometric unlock uses the device OS when configured.",
        modifier = modifier,
    ) {
        AuthField("PIN", pin, { if (it.length <= 6 && it.all(Char::isDigit)) onPin(it) }, KeyboardType.NumberPassword, password = true)
        AuthError(error)
        Spacer(Modifier.height(16.dp))
        MomentraPrimaryButton(label = "Unlock", onClick = onUnlock)
        if (biometricAvailable) {
            Spacer(Modifier.height(10.dp))
            MomentraSecondaryButton(label = "Use biometrics", onClick = onUseBiometric)
        }
        Text(
            "Locator: state-deviceLock · Global App States V1.4",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
            modifier = Modifier.padding(top = 12.dp),
        )
    }
}

@Composable
private fun AuthScaffold(
    eyebrow: String,
    title: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    DesignSystemTheme(DesignSystemThemeId.GLOBAL) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(MomentraTokens.Canvas)
                .safeDrawingPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 20.dp),
        ) {
            Text(eyebrow, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp, letterSpacing = 1.sp)
            Spacer(Modifier.height(8.dp))
            Text(title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 26.sp)
            Spacer(Modifier.height(8.dp))
            Text(subtitle, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            Spacer(Modifier.height(24.dp))
            content()
        }
    }
}

@Composable
private fun AuthCentered(
    title: String,
    body: String,
    primary: Pair<String, () -> Unit>,
    secondary: Pair<String, () -> Unit>?,
    tertiary: Pair<String, () -> Unit>?,
    modifier: Modifier = Modifier,
) {
    DesignSystemTheme(DesignSystemThemeId.GLOBAL) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(MomentraTokens.Canvas)
                .safeDrawingPadding()
                .padding(horizontal = 24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 26.sp)
            Spacer(Modifier.height(10.dp))
            Text(body, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            Spacer(Modifier.height(24.dp))
            MomentraPrimaryButton(label = primary.first, onClick = primary.second)
            if (secondary != null) {
                Spacer(Modifier.height(10.dp))
                MomentraSecondaryButton(label = secondary.first, onClick = secondary.second)
            }
            if (tertiary != null) {
                Spacer(Modifier.height(10.dp))
                MomentraTertiaryButton(label = tertiary.first, onClick = tertiary.second)
            }
        }
    }
}

@Composable
private fun AuthField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
    keyboardType: KeyboardType,
    password: Boolean = false,
) {
    val shape = RoundedCornerShape(16.dp)
    Column(Modifier.fillMaxWidth()) {
        Text(label, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.padding(bottom = 6.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .clip(shape)
                .background(MomentraTokens.Card)
                .border(1.dp, MomentraTokens.Border.Default, shape)
                .padding(horizontal = 14.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = true,
                visualTransformation = if (password) PasswordVisualTransformation() else VisualTransformation.None,
                keyboardOptions = KeyboardOptions(keyboardType = keyboardType),
                cursorBrush = SolidColor(MomentraTokens.GlobalPrimary),
                textStyle = TextStyle(color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 16.sp),
                modifier = Modifier
                    .fillMaxWidth()
                    .semantics { contentDescription = label },
                decorationBox = { inner ->
                    if (value.isEmpty()) {
                        Text(label, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 16.sp)
                    }
                    inner()
                },
            )
        }
    }
}

@Composable
private fun AuthError(error: String?) {
    if (!error.isNullOrBlank()) {
        Text(
            error,
            color = MomentraTokens.GlobalPrimary,
            fontFamily = PlusJakartaSans,
            fontSize = 13.sp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 12.dp),
        )
    }
}
