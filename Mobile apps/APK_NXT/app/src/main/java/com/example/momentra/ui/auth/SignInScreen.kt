package com.example.momentra.ui.auth

import android.app.Activity
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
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
import androidx.compose.ui.platform.LocalContext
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
import com.example.momentra.BuildConfig
import com.example.momentra.R
import com.example.momentra.ui.designsystem.DesignSystemTheme
import com.example.momentra.ui.designsystem.DesignSystemThemeId
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.reference.Nxt01ReferenceHost
import com.example.momentra.ui.reference.Nxt02GlobalReferenceHost
import com.example.momentra.ui.reference.Nxt03PersonalReferenceHost
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

@Composable
fun SignInScreen(
    state: AuthUiState,
    onEmailChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onEmailSignIn: () -> Unit,
    onGoogleSignIn: (Activity) -> Unit,
    modifier: Modifier = Modifier,
    onForgotPassword: (() -> Unit)? = null,
    onCreateAccount: (() -> Unit)? = null,
) {
    val context = LocalContext.current
    var showNxt01References by remember { mutableStateOf(false) }
    var showNxt02Global by remember { mutableStateOf(false) }
    var showNxt03Personal by remember { mutableStateOf(false) }

    if (BuildConfig.DEBUG && showNxt03Personal) {
        Nxt03PersonalReferenceHost(
            onClose = { showNxt03Personal = false },
            modifier = modifier,
        )
        return
    }

    if (BuildConfig.DEBUG && showNxt02Global) {
        Nxt02GlobalReferenceHost(
            onClose = { showNxt02Global = false },
            modifier = modifier,
        )
        return
    }

    if (BuildConfig.DEBUG && showNxt01References) {
        Nxt01ReferenceHost(
            onClose = { showNxt01References = false },
            modifier = modifier,
        )
        return
    }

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
            Image(
                painter = painterResource(R.drawable.momentra_logo),
                contentDescription = "Momentra",
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxWidth()
                    .widthIn(max = 280.dp)
                    .height(72.dp)
                    .semantics { contentDescription = "Momentra" },
            )
            Text(
                text = "Good to see you.",
                color = MomentraTokens.Text,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 26.sp,
                modifier = Modifier.padding(top = 12.dp),
            )
            Text(
                text = "Sign in to continue your moments.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
                modifier = Modifier.padding(top = 6.dp, bottom = 24.dp),
            )

            PrototypeField(
                value = state.emailInput,
                onValueChange = onEmailChange,
                label = "Email",
                keyboardType = KeyboardType.Email,
            )
            Spacer(Modifier.height(12.dp))
            PrototypeField(
                value = state.passwordInput,
                onValueChange = onPasswordChange,
                label = "Password",
                keyboardType = KeyboardType.Password,
                password = true,
            )

            if (onForgotPassword != null) {
                TextButton(
                    onClick = onForgotPassword,
                    modifier = Modifier.align(Alignment.End),
                ) {
                    Text(
                        "Forgot password?",
                        color = MomentraTokens.Muted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                    )
                }
            }

            if (!state.error.isNullOrBlank()) {
                Text(
                    text = state.error,
                    color = MomentraTokens.GlobalPrimary,
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 8.dp),
                )
            }

            Spacer(Modifier.height(16.dp))
            MomentraPrimaryButton(label = "Sign in", onClick = onEmailSignIn)
            Spacer(Modifier.height(12.dp))
            MomentraSecondaryButton(
                label = "Continue with Google",
                onClick = { (context as? Activity)?.let(onGoogleSignIn) },
            )
            if (onCreateAccount != null) {
                Spacer(Modifier.height(10.dp))
                TextButton(onClick = onCreateAccount) {
                    Text(
                        "New here? Create account",
                        color = MomentraTokens.Muted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                    )
                }
            }

            if (BuildConfig.DEBUG) {
                Spacer(Modifier.height(16.dp))
                TextButton(onClick = { showNxt03Personal = true }) {
                    Text(
                        "NXT-03 Personal gallery (DEBUG · PREVIEW_FIXTURE)",
                        color = MomentraTokens.Muted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                    )
                }
                TextButton(onClick = { showNxt02Global = true }) {
                    Text(
                        "NXT-02 Global gallery (DEBUG · PREVIEW_FIXTURE)",
                        color = MomentraTokens.Muted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                    )
                }
                TextButton(onClick = { showNxt01References = true }) {
                    Text(
                        "NXT-01 references (DEBUG · PREVIEW_FIXTURE)",
                        color = MomentraTokens.Muted,
                        fontFamily = PlusJakartaSans,
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun PrototypeField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    keyboardType: KeyboardType,
    password: Boolean = false,
) {
    val shape = RoundedCornerShape(16.dp)
    Column(Modifier.fillMaxWidth()) {
        Text(
            label,
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 12.sp,
            modifier = Modifier.padding(bottom = 6.dp),
        )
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
                textStyle = TextStyle(
                    color = MomentraTokens.Text,
                    fontFamily = PlusJakartaSans,
                    fontSize = 16.sp,
                ),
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
