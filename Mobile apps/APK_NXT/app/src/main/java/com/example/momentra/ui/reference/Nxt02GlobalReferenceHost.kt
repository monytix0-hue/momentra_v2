package com.example.momentra.ui.reference

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.global.GlobalAppStateScreen
import com.example.momentra.ui.global.GlobalAuthExpiredScreen
import com.example.momentra.ui.global.GlobalAuthInvalidScreen
import com.example.momentra.ui.global.GlobalAuthLockedScreen
import com.example.momentra.ui.global.GlobalAuthSuccessScreen
import com.example.momentra.ui.global.GlobalBannersScreen
import com.example.momentra.ui.global.GlobalDialogConfirmScreen
import com.example.momentra.ui.global.GlobalForgotPasswordScreen
import com.example.momentra.ui.global.GlobalResetPasswordScreen
import com.example.momentra.ui.global.GlobalResetSentScreen
import com.example.momentra.ui.global.GlobalScreenCatalog
import com.example.momentra.ui.global.GlobalSettingsHost
import com.example.momentra.ui.global.GlobalSettingsPage
import com.example.momentra.ui.global.GlobalSignUpScreen
import com.example.momentra.ui.global.GlobalToastsScreen
import com.example.momentra.ui.global.GlobalVerifyEmailScreen
import com.example.momentra.ui.global.GlobalWelcomeScreen
import com.example.momentra.ui.global.OnboardingContextScreen
import com.example.momentra.ui.global.OnboardingDoneScreen
import com.example.momentra.ui.global.OnboardingNoticeScreen
import com.example.momentra.ui.global.OnboardingProfileScreen
import com.example.momentra.ui.global.OnboardingRegionScreen
import com.example.momentra.ui.global.OnboardingSecurityScreen
import com.example.momentra.ui.global.OnboardingTourScreen
import com.example.momentra.ui.global.SplashBrandScreen
import com.example.momentra.ui.shell.AppContext
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

/** DEBUG-only gallery of all Global catalogue screens for visual verification. */
@Composable
fun Nxt02GlobalReferenceHost(
    onClose: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var selected by rememberSaveable { mutableStateOf<String?>(null) }
    if (selected == null) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(MomentraTokens.Canvas)
                .safeDrawingPadding()
                .padding(16.dp),
        ) {
            Text(
                "NXT-02 Global references",
                color = MomentraTokens.Text,
                fontFamily = PlusJakartaSans,
                fontWeight = FontWeight.Bold,
                fontSize = 22.sp,
            )
            Text(
                "${GlobalScreenCatalog.screens.size} Master Global screens · DEBUG · PREVIEW_FIXTURE",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 13.sp,
                modifier = Modifier.padding(bottom = 12.dp),
            )
            LazyColumn(modifier = Modifier.weight(1f)) {
                items(GlobalScreenCatalog.screens, key = { it.screenId }) { entry ->
                    Column(
                        Modifier
                            .fillMaxWidth()
                            .clickable { selected = entry.screenId }
                            .padding(vertical = 10.dp),
                    ) {
                        Text(entry.title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                        Text(
                            "${entry.category} · ${entry.screenId}",
                            color = MomentraTokens.Muted,
                            fontFamily = PlusJakartaSans,
                            fontSize = 12.sp,
                        )
                    }
                }
            }
            MomentraSecondaryButton(label = "Close", onClick = onClose)
        }
    } else {
        Column(modifier.fillMaxSize()) {
            TextButton(onClick = { selected = null }) {
                Text("← Gallery", color = MomentraTokens.GlobalPrimary, fontFamily = PlusJakartaSans)
            }
            GlobalReferenceScreen(screenId = selected!!, onBack = { selected = null }, modifier = Modifier.weight(1f))
        }
    }
}

@Composable
private fun GlobalReferenceScreen(
    screenId: String,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    when {
        screenId == "welcome" -> GlobalWelcomeScreen(onDiscover = onBack, onCreateAccount = onBack, onSignIn = onBack, modifier = modifier)
        screenId == "signin" -> Text("Use production Sign-in path", color = MomentraTokens.Muted, modifier = modifier.padding(24.dp))
        screenId == "signup" -> GlobalSignUpScreen(
            fullName = "Preview User",
            email = "preview@example.com",
            password = "",
            confirmPassword = "",
            consent = true,
            error = null,
            loading = false,
            onFullName = {},
            onEmail = {},
            onPassword = {},
            onConfirmPassword = {},
            onConsent = {},
            onSubmit = onBack,
            onGoogle = onBack,
            onSignIn = onBack,
            modifier = modifier,
        )
        screenId == "verify" -> GlobalVerifyEmailScreen("preview@example.com", onBack, onBack, onBack, modifier)
        screenId == "forgot" -> GlobalForgotPasswordScreen("preview@example.com", null, false, {}, onBack, onBack, modifier)
        screenId == "resetSent" -> GlobalResetSentScreen(onBack, onBack, modifier)
        screenId == "resetPassword" -> GlobalResetPasswordScreen("", "", null, false, {}, {}, onBack, modifier)
        screenId == "authSuccess" -> GlobalAuthSuccessScreen(onBack, modifier)
        screenId == "authInvalid" -> GlobalAuthInvalidScreen(onBack, onBack, modifier)
        screenId == "authExpired" -> GlobalAuthExpiredScreen(onBack, modifier)
        screenId == "authLocked" -> GlobalAuthLockedScreen(onBack, modifier)
        screenId.startsWith("onIntro") || screenId == "onIntro" -> OnboardingTourScreen(onFinished = onBack, onSignIn = onBack, modifier = modifier)
        screenId == "onProfile" -> OnboardingProfileScreen("Preview", {}, onBack, onBack, modifier)
        screenId == "onRegion" -> OnboardingRegionScreen("India", "INR", {}, {}, onBack, modifier)
        screenId == "onContext" -> OnboardingContextScreen(AppContext.Personal, {}, onBack, modifier)
        screenId == "onNotice" -> OnboardingNoticeScreen(onBack, onBack, modifier)
        screenId == "onSecurity" -> OnboardingSecurityScreen(onBack, onBack, modifier)
        screenId == "onDone" -> OnboardingDoneScreen(AppContext.Personal, onBack, modifier)
        screenId == "toasts" -> GlobalToastsScreen(onBack, modifier)
        screenId == "banners" -> GlobalBannersScreen(onBack, modifier)
        screenId == "dialogConfirm" -> GlobalDialogConfirmScreen(onBack, onBack, modifier)
        screenId.startsWith("settings-") || screenId == "settings-settings" -> {
            val page = when (screenId.removePrefix("settings-")) {
                "settings", "" -> GlobalSettingsPage.Hub
                "profile" -> GlobalSettingsPage.Profile
                "preferences" -> GlobalSettingsPage.Preferences
                "appearance" -> GlobalSettingsPage.Appearance
                "security" -> GlobalSettingsPage.Security
                "notificationSettings" -> GlobalSettingsPage.Notifications
                "connections" -> GlobalSettingsPage.Connections
                "data" -> GlobalSettingsPage.Data
                "help" -> GlobalSettingsPage.Help
                else -> GlobalSettingsPage.Hub
            }
            GlobalSettingsHost(
                page = page,
                displayName = "Preview User",
                email = "preview@example.com",
                appLockEnabled = false,
                hideBalances = false,
                onOpen = {},
                onBack = onBack,
                onAppLock = {},
                onHideBalances = {},
                onSignOut = onBack,
                modifier = modifier,
            )
        }
        screenId.startsWith("state-") -> GlobalAppStateScreen(
            stateId = screenId.removePrefix("state-"),
            onAction = onBack,
            modifier = modifier,
        )
        screenId == "master-index" -> SplashBrandScreen(modifier)
        else -> Text("No composer for $screenId", color = MomentraTokens.Muted, modifier = modifier.padding(24.dp))
    }
}
