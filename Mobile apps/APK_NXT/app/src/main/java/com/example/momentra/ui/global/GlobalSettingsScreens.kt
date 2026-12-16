package com.example.momentra.ui.global

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.DesignSystemTheme
import com.example.momentra.ui.designsystem.DesignSystemThemeId
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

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
    when (page) {
        GlobalSettingsPage.Hub -> GlobalSettingsHub(
            displayName = displayName,
            email = email,
            onOpen = onOpen,
            onBack = onBack,
            modifier = modifier,
        )
        GlobalSettingsPage.Profile -> SettingsDetail(
            title = "Profile & account",
            body = "Display name, email preview and account details.",
            onBack = { onOpen(GlobalSettingsPage.Hub) },
            modifier = modifier,
        ) {
            SettingsInfoRow("Display name", displayName.ifBlank { "—" })
            SettingsInfoRow("Email", email.ifBlank { "—" })
        }
        GlobalSettingsPage.Preferences -> SettingsDetail(
            title = "Language & regional settings",
            body = "Country, language, currency, timezone.",
            onBack = { onOpen(GlobalSettingsPage.Hub) },
            modifier = modifier,
        ) {
            SettingsInfoRow("Currency", "INR (device preference)")
            SettingsInfoRow("Country", "India (device preference)")
        }
        GlobalSettingsPage.Appearance -> SettingsDetail(
            title = "Appearance & accessibility",
            body = "Dark/system/light preview, text size, motion and balance visibility.",
            onBack = { onOpen(GlobalSettingsPage.Hub) },
            modifier = modifier,
        ) {
            SettingsToggle("Reduce motion", false) {}
            SettingsToggle("Larger text (preview)", false) {}
        }
        GlobalSettingsPage.Security -> SettingsDetail(
            title = "Privacy & security",
            body = "App lock, hide balances and sessions. PIN/biometric use OS integration.",
            onBack = { onOpen(GlobalSettingsPage.Hub) },
            modifier = modifier,
        ) {
            SettingsToggle("App lock", appLockEnabled, onAppLock)
            SettingsToggle("Hide balances on Pulse", hideBalances, onHideBalances)
            Spacer(Modifier.height(12.dp))
            MomentraSecondaryButton(label = "Sign out", onClick = onSignOut)
        }
        GlobalSettingsPage.Notifications -> SettingsDetail(
            title = "Notifications",
            body = "Reminders and announcements preferences.",
            onBack = { onOpen(GlobalSettingsPage.Hub) },
            modifier = modifier,
        ) {
            SettingsToggle("Moment reminders", true) {}
            SettingsToggle("Security alerts", true) {}
        }
        GlobalSettingsPage.Connections -> SettingsDetail(
            title = "Connected services",
            body = "Consent and integrations. No third-party connection is invented here.",
            onBack = { onOpen(GlobalSettingsPage.Hub) },
            modifier = modifier,
        ) {
            Text(
                "No connected services on this device.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
            )
        }
        GlobalSettingsPage.Data -> SettingsDetail(
            title = "Data & privacy",
            body = "Export and deletion flows require verified backend contracts.",
            onBack = { onOpen(GlobalSettingsPage.Hub) },
            modifier = modifier,
        ) {
            Text(
                "Data export and account deletion are gated until production contracts are wired.",
                color = MomentraTokens.Muted,
                fontFamily = PlusJakartaSans,
                fontSize = 14.sp,
            )
        }
        GlobalSettingsPage.Help -> SettingsDetail(
            title = "Help & support",
            body = "Documentation and support channels.",
            onBack = { onOpen(GlobalSettingsPage.Hub) },
            modifier = modifier,
        ) {
            SettingsInfoRow("Product", "Momentra")
            SettingsInfoRow("Surface", "Global settings · Master V1.7")
        }
    }
}

@Composable
private fun GlobalSettingsHub(
    displayName: String,
    email: String,
    onOpen: (GlobalSettingsPage) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    DesignSystemTheme(DesignSystemThemeId.GLOBAL) {
        Column(
            modifier = modifier
                .fillMaxSize()
                .background(MomentraTokens.Canvas)
                .safeDrawingPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 16.dp),
        ) {
            Text("SETTINGS", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp, letterSpacing = 1.sp)
            Text("Global · App & account", color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
            Spacer(Modifier.height(16.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(MomentraTokens.Card)
                    .border(1.dp, MomentraTokens.Border.Default, RoundedCornerShape(16.dp))
                    .clickable { onOpen(GlobalSettingsPage.Profile) }
                    .padding(16.dp)
                    .semantics { contentDescription = "Profile & account" },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(MomentraTokens.GlobalPrimary),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        displayName.split(" ").mapNotNull { it.firstOrNull()?.uppercase() }.take(2).joinToString("").ifBlank { "M" },
                        color = MomentraTokens.Canvas,
                        fontFamily = PlusJakartaSans,
                        fontWeight = FontWeight.Bold,
                    )
                }
                Spacer(Modifier.size(12.dp))
                Column(Modifier.weight(1f)) {
                    Text(displayName.ifBlank { "Your profile" }, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
                    Text(email.ifBlank { "Account email" }, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp)
                }
                Text("›", color = MomentraTokens.Muted, fontSize = 20.sp)
            }
            Spacer(Modifier.height(18.dp))
            SectionLabel("Your account")
            SettingsRow("Profile & account", "Personal details and sign-in") { onOpen(GlobalSettingsPage.Profile) }
            SettingsRow("Language & region", "Currency, country and time zone") { onOpen(GlobalSettingsPage.Preferences) }
            SettingsRow("Appearance & accessibility", "Display, text size and motion") { onOpen(GlobalSettingsPage.Appearance) }
            Spacer(Modifier.height(14.dp))
            SectionLabel("Privacy & communication")
            SettingsRow("Privacy & security", "App lock, hide balances and sessions") { onOpen(GlobalSettingsPage.Security) }
            SettingsRow("Notifications", "Reminders and announcements") { onOpen(GlobalSettingsPage.Notifications) }
            SettingsRow("Connected services", "Consent and integrations") { onOpen(GlobalSettingsPage.Connections) }
            Spacer(Modifier.height(14.dp))
            SectionLabel("Data & help")
            SettingsRow("Data & privacy", "Export and deletion") { onOpen(GlobalSettingsPage.Data) }
            SettingsRow("Help & support", "Guides and contact") { onOpen(GlobalSettingsPage.Help) }
            Spacer(Modifier.height(20.dp))
            MomentraPrimaryButton(label = "Close settings", onClick = onBack)
        }
    }
}

@Composable
private fun SettingsDetail(
    title: String,
    body: String,
    onBack: () -> Unit,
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
                .padding(horizontal = 20.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Text(title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 24.sp)
            Text(body, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            content()
            Spacer(Modifier.height(8.dp))
            MomentraSecondaryButton(label = "Back", onClick = onBack)
        }
    }
}

@Composable
private fun SectionLabel(text: String) {
    Text(
        text.uppercase(),
        color = MomentraTokens.Muted,
        fontFamily = PlusJakartaSans,
        fontSize = 11.sp,
        letterSpacing = 1.sp,
        modifier = Modifier.padding(bottom = 8.dp),
    )
}

@Composable
private fun SettingsRow(title: String, subtitle: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(bottom = 8.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(MomentraTokens.Card)
            .border(1.dp, MomentraTokens.Border.Default, RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 14.dp)
            .semantics { contentDescription = title },
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
            Text(subtitle, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        Text("›", color = MomentraTokens.Muted, fontSize = 18.sp)
    }
}

@Composable
private fun SettingsInfoRow(label: String, value: String) {
    Column(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(MomentraTokens.Card)
            .padding(14.dp),
    ) {
        Text(label, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        Text(value, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 15.sp)
    }
}

@Composable
private fun SettingsToggle(label: String, checked: Boolean, onChecked: (Boolean) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(MomentraTokens.Card)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontSize = 15.sp, modifier = Modifier.weight(1f))
        Switch(checked = checked, onCheckedChange = onChecked)
    }
}
