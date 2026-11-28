package com.example.momentra.ui.shell.business.retail

import androidx.compose.ui.graphics.Color
import com.example.momentra.ui.shell.business.mto.MtoToastAction
import com.example.momentra.ui.shell.business.mto.MtoToastKind
import com.example.momentra.ui.shell.business.mto.MtoToastSpec
import com.example.momentra.ui.theme.RetailRose

/**
 * Harbor Mart RTL toaster / QA copy — Figma `71:17938` Saving, `71:18293` Saved,
 * `71:18665` Discard, `71:18674` Permission, `71:18682` Loading, `81:16608` Validation.
 *
 * Saved chip uses success emerald `#10B981` (Figma); modal accents stay Retail rose.
 */
object RetailQaStateCatalog {
    private val SavedAccent = Color(0xFF10B981)

    fun saving(entity: String = "retail"): MtoToastSpec = MtoToastSpec(
        kind = MtoToastKind.Saved,
        title = "Saving…",
        body = "Posting once · $entity",
        actionLabel = "Wait",
        accent = RetailRose.rose,
    )

    fun saved(entity: String = "Harbor Mart"): MtoToastSpec = MtoToastSpec(
        kind = MtoToastKind.Saved,
        title = "Saved · posted once",
        body = "Pulse · Moments · Life · Memory updated",
        actionLabel = "View",
        accent = SavedAccent,
        action = MtoToastAction.OpenPulse,
    )

    fun validation(message: String): MtoToastSpec = MtoToastSpec(
        kind = MtoToastKind.Saved,
        title = "Check this entry",
        body = message.ifBlank { "Fix the highlighted fields, then save again." },
        actionLabel = "Fix",
        accent = RetailRose.warning,
    )

    fun permissionDenied(detail: String? = null): MtoToastSpec = MtoToastSpec(
        kind = MtoToastKind.Saved,
        title = "Permission denied",
        body = detail?.takeIf { it.isNotBlank() } ?: "Your role cannot post this entry.",
        actionLabel = "Done",
        accent = RetailRose.negative,
    )

    const val DISCARD_TITLE = "Discard this entry?"
    const val DISCARD_BODY = "Nothing is posted. Unsaved fields will be lost."
    const val DISCARD_CONFIRM = "Discard"
    const val DISCARD_KEEP = "Keep editing"

    const val LOADING_TITLE = "Loading"
    const val LOADING_BODY = "Pulling the latest store board…"
}
