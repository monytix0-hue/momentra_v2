package com.example.momentra.ui.global

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

/** V1.1 welcome / splash compositions. Production uses GlobalSignedOutHost. */
@Composable
fun WelcomeScreen(
    onDiscover: () -> Unit,
    onCreateAccount: () -> Unit,
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
    onOpenCatalogue: (() -> Unit)? = null,
) {
    GlobalV11Host(initialId = "welcome", preview = false, onClose = onOpenCatalogue, modifier = modifier)
}

@Composable
fun SplashBrandScreen(modifier: Modifier = Modifier) {
    GlobalV11Host(initialId = "state-splash", preview = false, modifier = modifier)
}
