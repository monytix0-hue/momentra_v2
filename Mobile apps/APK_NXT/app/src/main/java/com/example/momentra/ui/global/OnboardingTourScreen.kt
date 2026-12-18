package com.example.momentra.ui.global

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

/** V1.1 3-step introduction. */
@Composable
fun OnboardingTourScreen(
    onFinished: () -> Unit,
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(
        initialId = "onIntro",
        preview = false,
        onClose = onFinished,
        modifier = modifier,
    )
}
