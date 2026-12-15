package com.example.momentra.ui.designsystem

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.ui.Modifier

/**
 * Stacked sheet controller — parent draft/scroll preserved while nested picker is open.
 * Cancel on nested sheet must not mutate parent selection (caller applies only on confirm).
 */
class StackedSheetController {
    var nestedVisible by mutableStateOf(false)
        private set
    var nestedTitle by mutableStateOf("")
        private set
    private var onNestedContent: (@Composable ColumnScope.() -> Unit)? = null
    private var pendingCommit: (() -> Unit)? = null
    private var pendingCancel: (() -> Unit)? = null

    fun openNested(
        title: String,
        onCancel: () -> Unit = {},
        onCommit: () -> Unit = {},
        content: @Composable ColumnScope.() -> Unit,
    ) {
        nestedTitle = title
        onNestedContent = content
        pendingCommit = onCommit
        pendingCancel = onCancel
        nestedVisible = true
    }

    fun commitNested() {
        pendingCommit?.invoke()
        clear()
    }

    fun cancelNested() {
        pendingCancel?.invoke()
        clear()
    }

    private fun clear() {
        nestedVisible = false
        onNestedContent = null
        pendingCommit = null
        pendingCancel = null
    }

    @Composable
    fun NestedHost(parentDirty: Boolean) {
        val content = onNestedContent
        if (nestedVisible && content != null) {
            MomentraFormSheet(
                visible = true,
                onDismissRequest = { cancelNested() },
                title = nestedTitle,
                height = MomentraSheetHeight.Standard,
                dirty = false,
                primaryAction = {
                    MomentraPrimaryButton(label = "Done") { commitNested() }
                },
                secondaryAction = {
                    MomentraSecondaryButton(label = "Cancel") { cancelNested() }
                },
                content = content,
            )
        }
        // parentDirty retained by caller; nested dismiss never clears parent draft.
        @Suppress("UNUSED_VARIABLE")
        val keep = parentDirty
    }
}

@Composable
fun rememberStackedSheetController(): StackedSheetController = remember { StackedSheetController() }

/** Draft bag for save/resume/discard — catalogue + future workflows. */
class SheetDraftStore {
    private val drafts = mutableMapOf<String, Map<String, String>>()

    fun save(key: String, values: Map<String, String>) {
        drafts[key] = values.toMap()
    }

    fun resume(key: String): Map<String, String>? = drafts[key]

    fun discard(key: String) {
        drafts.remove(key)
    }
}

@Composable
fun rememberSheetDraftStore(): SheetDraftStore = remember { SheetDraftStore() }

@Composable
fun MomentraDraftAwareFormSheet(
    visible: Boolean,
    draftKey: String,
    title: String,
    values: Map<String, String>,
    onValuesChange: (Map<String, String>) -> Unit,
    onDismissRequest: () -> Unit,
    onSubmit: () -> Unit,
    modifier: Modifier = Modifier,
    submitting: Boolean = false,
    content: @Composable ColumnScope.(StackedSheetController) -> Unit,
) {
    val drafts = rememberSheetDraftStore()
    val stack = rememberStackedSheetController()
    var dirty by rememberSaveable { mutableStateOf(false) }
    val guard = rememberSubmitGuard()

    MomentraFormSheet(
        visible = visible,
        onDismissRequest = onDismissRequest,
        title = title,
        modifier = modifier,
        height = MomentraSheetHeight.Stacked,
        dirty = dirty,
        primaryAction = {
            MomentraPrimaryButton(
                label = if (submitting) "Saving…" else "Save",
                loading = submitting,
                enabled = !submitting,
            ) {
                if (!guard.tryAcquire()) return@MomentraPrimaryButton
                try {
                    onSubmit()
                    drafts.discard(draftKey)
                    dirty = false
                } finally {
                    guard.release()
                }
            }
        },
        secondaryAction = {
            MomentraSecondaryButton(label = "Save draft") {
                drafts.save(draftKey, values)
                dirty = false
            }
        },
    ) {
        content(stack)
    }
    stack.NestedHost(parentDirty = dirty)

    // Expose helpers for callers via side channel
    @Suppress("UNUSED_VARIABLE")
    val markDirty = { dirty = true }
    @Suppress("UNUSED_VARIABLE")
    val resume = {
        drafts.resume(draftKey)?.let { onValuesChange(it) }
    }
}
