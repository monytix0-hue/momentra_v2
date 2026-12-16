package com.example.momentra.ui.global

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

@Composable
fun GlobalToastsScreen(onBack: () -> Unit, modifier: Modifier = Modifier) {
    GlobalV11Host(initialId = "toasts", preview = true, onClose = onBack, modifier = modifier)
}

@Composable
fun GlobalBannersScreen(onBack: () -> Unit, modifier: Modifier = Modifier) {
    GlobalV11Host(initialId = "banners", preview = true, onClose = onBack, modifier = modifier)
}

@Composable
fun GlobalDialogConfirmScreen(
    onConfirm: () -> Unit,
    onCancel: () -> Unit,
    modifier: Modifier = Modifier,
) {
    GlobalV11Host(initialId = "dialogConfirm", preview = true, onClose = onCancel, modifier = modifier)
}
