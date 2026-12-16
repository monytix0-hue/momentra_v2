package com.example.momentra.ui.global

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.DesignSystemTheme
import com.example.momentra.ui.designsystem.DesignSystemThemeId
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.designsystem.MomentraSecondaryButton
import com.example.momentra.ui.designsystem.MomentraTertiaryButton
import com.example.momentra.ui.shell.AppContext
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

/** Master V1.7 Onboarding setup steps after Discover tour (onProfile…onDone). */

@Composable
fun OnboardingProfileScreen(
    displayName: String,
    onDisplayName: (String) -> Unit,
    onContinue: () -> Unit,
    onSkip: () -> Unit,
    modifier: Modifier = Modifier,
) {
    SetupScaffold(
        step = "Make it yours",
        title = "What should we call you?",
        body = "Display name is stored with your account preferences.",
        modifier = modifier,
    ) {
        SetupField(label = "Display name", value = displayName, onValueChange = onDisplayName)
        Spacer(Modifier.height(20.dp))
        MomentraPrimaryButton(label = "Continue", onClick = onContinue)
        Spacer(Modifier.height(10.dp))
        MomentraTertiaryButton(label = "Skip for now", onClick = onSkip)
    }
}

@Composable
fun OnboardingRegionScreen(
    country: String,
    currency: String,
    onCountry: (String) -> Unit,
    onCurrency: (String) -> Unit,
    onContinue: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val currencies = listOf("INR", "USD", "EUR", "GBP", "AUD", "CAD", "JPY", "AED")
    val countries = listOf("India", "United States", "United Kingdom", "Australia", "Canada", "UAE", "Other")
    SetupScaffold(
        step = "Region & currency",
        title = "Set your regional defaults",
        body = "Country, language preview, currency and timezone labels. Changing currency resets demo labels only.",
        modifier = modifier,
    ) {
        Text("Country", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        Spacer(Modifier.height(8.dp))
        ChipRow(options = countries, selected = country, onSelect = onCountry)
        Spacer(Modifier.height(16.dp))
        Text("Currency", color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
        Spacer(Modifier.height(8.dp))
        ChipRow(options = currencies, selected = currency, onSelect = onCurrency)
        Spacer(Modifier.height(20.dp))
        MomentraPrimaryButton(label = "Continue", onClick = onContinue)
    }
}

@Composable
fun OnboardingContextScreen(
    selected: AppContext?,
    onSelect: (AppContext) -> Unit,
    onContinue: () -> Unit,
    modifier: Modifier = Modifier,
) {
    SetupScaffold(
        step = "Starting context",
        title = "Choose your starting context",
        body = "You can switch later from the shell. Business remains fail-closed until runtime is active.",
        modifier = modifier,
    ) {
        AppContext.entries.forEach { ctx ->
            val fill = when (ctx) {
                AppContext.Personal -> MomentraTokens.Personal
                AppContext.Group -> MomentraTokens.Group
                AppContext.Business -> MomentraTokens.Business
            }
            val active = selected == ctx
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(if (active) fill.copy(alpha = 0.18f) else MomentraTokens.Card)
                    .border(1.dp, if (active) fill else MomentraTokens.Border.Default, RoundedCornerShape(16.dp))
                    .clickable { onSelect(ctx) }
                    .padding(16.dp)
                    .semantics { contentDescription = "Start in ${ctx.name}" },
            ) {
                Text(ctx.name, color = fill, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                Text(
                    when (ctx) {
                        AppContext.Personal -> "Everyday life, money and wellbeing."
                        AppContext.Group -> "Shared experiences, living and pursuits."
                        AppContext.Business -> "Company workspaces when authorized."
                    },
                    color = MomentraTokens.Muted,
                    fontFamily = PlusJakartaSans,
                    fontSize = 13.sp,
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        MomentraPrimaryButton(
            label = "Continue",
            onClick = onContinue,
            enabled = selected != null,
        )
    }
}

@Composable
fun OnboardingNoticeScreen(
    onEnable: () -> Unit,
    onNotNow: () -> Unit,
    modifier: Modifier = Modifier,
) {
    SetupScaffold(
        step = "Notifications",
        title = "Stay informed",
        body = "OS permission belongs to the real app. This step records preference only — it does not invent grants.",
        modifier = modifier,
    ) {
        MomentraPrimaryButton(label = "Enable notifications", onClick = onEnable)
        Spacer(Modifier.height(10.dp))
        MomentraSecondaryButton(label = "Not now", onClick = onNotNow)
    }
}

@Composable
fun OnboardingSecurityScreen(
    onSetupPin: () -> Unit,
    onSkip: () -> Unit,
    modifier: Modifier = Modifier,
) {
    SetupScaffold(
        step = "Secure your space",
        title = "Protect sensitive screens",
        body = "PIN and biometric controls use device OS integration. Optional — you can configure later in Settings.",
        modifier = modifier,
    ) {
        MomentraPrimaryButton(label = "Set up PIN", onClick = onSetupPin)
        Spacer(Modifier.height(10.dp))
        MomentraTertiaryButton(label = "Skip for now", onClick = onSkip)
    }
}

@Composable
fun OnboardingDoneScreen(
    startingContext: AppContext?,
    onEnter: () -> Unit,
    modifier: Modifier = Modifier,
) {
    SetupScaffold(
        step = "You’re ready",
        title = "Enter Momentra",
        body = "Preferences are saved on this device. Enter ${startingContext?.name ?: "Personal"} to continue.",
        modifier = modifier,
    ) {
        MomentraPrimaryButton(label = "Enter ${startingContext?.name ?: "Personal"}", onClick = onEnter)
    }
}

@Composable
private fun SetupScaffold(
    step: String,
    title: String,
    body: String,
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
            Text(step.uppercase(), color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp, letterSpacing = 1.sp)
            Spacer(Modifier.height(8.dp))
            Text(title, color = MomentraTokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 26.sp)
            Spacer(Modifier.height(8.dp))
            Text(body, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp)
            Spacer(Modifier.height(24.dp))
            content()
        }
    }
}

@Composable
private fun SetupField(
    label: String,
    value: String,
    onValueChange: (String) -> Unit,
) {
    var local by remember { mutableStateOf(value) }
    LaunchedEffect(value) { local = value }
    Column(Modifier.fillMaxWidth()) {
        Text(label, color = MomentraTokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.padding(bottom = 6.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp)
                .clip(RoundedCornerShape(16.dp))
                .background(MomentraTokens.Card)
                .border(1.dp, MomentraTokens.Border.Default, RoundedCornerShape(16.dp))
                .padding(horizontal = 14.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            BasicTextField(
                value = local,
                onValueChange = { next ->
                    local = next
                    onValueChange(next)
                },
                singleLine = true,
                textStyle = TextStyle(
                    color = MomentraTokens.Text,
                    fontFamily = PlusJakartaSans,
                    fontSize = 16.sp,
                ),
                cursorBrush = SolidColor(MomentraTokens.GlobalPrimary),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun ChipRow(
    options: List<String>,
    selected: String,
    onSelect: (String) -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        options.chunked(3).forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                row.forEach { opt ->
                    val active = opt == selected
                    Text(
                        opt,
                        color = if (active) Color(0xFF142B28) else MomentraTokens.Text,
                        fontFamily = PlusJakartaSans,
                        fontSize = 13.sp,
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (active) MomentraTokens.GlobalPrimary else MomentraTokens.Card)
                            .border(1.dp, MomentraTokens.Border.Default, RoundedCornerShape(12.dp))
                            .clickable { onSelect(opt) }
                            .padding(horizontal = 10.dp, vertical = 12.dp)
                            .semantics { contentDescription = opt },
                    )
                }
                repeat(3 - row.size) { Spacer(Modifier.weight(1f)) }
            }
        }
    }
}
