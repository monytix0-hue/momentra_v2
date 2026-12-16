package com.example.momentra.ui.global

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.example.momentra.ui.shell.AppContext

@Composable
fun OnboardingProfileScreen(
    displayName: String,
    onDisplayName: (String) -> Unit,
    onContinue: () -> Unit,
    onSkip: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onProfile", preview = true, productionName = displayName, modifier = modifier)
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
    GlobalV11Host(initialId = "onRegion", preview = true, modifier = modifier)
}

@Composable
fun OnboardingContextScreen(
    selected: AppContext?,
    onSelect: (AppContext) -> Unit,
    onContinue: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onContext", preview = true, modifier = modifier)
}

@Composable
fun OnboardingNoticeScreen(
    onEnable: () -> Unit,
    onNotNow: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onNotice", preview = true, modifier = modifier)
}

@Composable
fun OnboardingSecurityScreen(
    onSetupPin: () -> Unit,
    onSkip: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onSecurity", preview = true, modifier = modifier)
}

@Composable
fun OnboardingDoneScreen(
    startingContext: AppContext?,
    onEnter: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onDone", preview = true, onClose = onEnter, modifier = modifier)
}
