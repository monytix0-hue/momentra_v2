package com.example.momentra.ui.global

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

enum class GlobalSettingsPage {
    Hub,
    Profile,
    Preferences,
    Appearance,
    Security,
    Notifications,
    Connections,
    Data,
    Help,
}

@Composable
fun GlobalSettingsHost(
    page: GlobalSettingsPage,
    displayName: String,
    email: String,
    appLockEnabled: Boolean,
    hideBalances: Boolean,
    onOpen: (GlobalSettingsPage) -> Unit,
    onBack: () -> Unit,
    onAppLock: (Boolean) -> Unit,
    onHideBalances: (Boolean) -> Unit,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val id = when (page) {
        GlobalSettingsPage.Hub -> "settings-settings"
        GlobalSettingsPage.Profile -> "settings-profile"
        GlobalSettingsPage.Preferences -> "settings-preferences"
        GlobalSettingsPage.Appearance -> "settings-appearance"
        GlobalSettingsPage.Security -> "settings-security"
        GlobalSettingsPage.Notifications -> "settings-notificationSettings"
        GlobalSettingsPage.Connections -> "settings-connections"
        GlobalSettingsPage.Data -> "settings-data"
        GlobalSettingsPage.Help -> "settings-help"
    }
    GlobalV11Host(
        initialId = id,
        preview = false,
        onClose = onBack,
        onSignOut = onSignOut,
        settingsName = displayName,
        settingsEmail = email,
        modifier = modifier,
    )
}
