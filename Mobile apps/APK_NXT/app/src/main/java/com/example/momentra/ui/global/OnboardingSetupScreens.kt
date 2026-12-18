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
    GlobalV11Host(initialId = "onProfile", preview = false, productionName = displayName, modifier = modifier)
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
    GlobalV11Host(initialId = "onRegion", preview = false, modifier = modifier)
}

@Composable
fun OnboardingContextScreen(
    selected: AppContext?,
    onSelect: (AppContext) -> Unit,
    onContinue: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onContext", preview = false, modifier = modifier)
}

@Composable
fun OnboardingNoticeScreen(
    onEnable: () -> Unit,
    onNotNow: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onNotice", preview = false, modifier = modifier)
}

@Composable
fun OnboardingSecurityScreen(
    onSetupPin: () -> Unit,
    onSkip: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onSecurity", preview = false, modifier = modifier)
}

@Composable
fun OnboardingDoneScreen(
    startingContext: AppContext?,
    onEnter: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "onDone", preview = false, onClose = onEnter, modifier = modifier)
}
