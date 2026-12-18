package com.example.momentra.ui.global

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

/** V1.1 app-state compositions keyed by `state-*` IDs. */
@Composable
fun GlobalAppStateScreen(
    stateId: String,
    onAction: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val id = if (stateId.startsWith("state-")) stateId else "state-$stateId"
    val resolved = if (GlobalScreenCatalog.byId(id) != null) id else "state-offline"
    GlobalV11Host(initialId = resolved, preview = false, onClose = onAction, modifier = modifier)
}
