package com.example.momentra.ui.global

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

/** V1.1 3-step introduction. NXT-01 gallery still hosts this entry. */
@Composable
fun OnboardingTourScreen(
    onFinished: () -> Unit,
    onSignIn: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(
        initialId = "onIntro",
        preview = true,
        onClose = onFinished,
        modifier = modifier,
    )
}
