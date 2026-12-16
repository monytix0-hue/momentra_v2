package com.example.momentra.ui.global

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.ui.designsystem.DesignSystemTheme
import com.example.momentra.ui.designsystem.DesignSystemThemeId
import com.example.momentra.ui.designsystem.MomentraAppStateKind
import com.example.momentra.ui.designsystem.MomentraAppStatePanel
import com.example.momentra.ui.designsystem.MomentraPrimaryButton
import com.example.momentra.ui.theme.MomentraTokens
import com.example.momentra.ui.theme.PlusJakartaSans

@Composable
fun GlobalAppStateScreen(
    stateId: String,
    onAction: () -> Unit,
    modifier: Modifier = Modifier,
) {
    DesignSystemTheme(DesignSystemThemeId.GLOBAL) {
        when (stateId) {
            "splash" -> SplashBrandScreen(modifier = modifier)
        "loadPersonal" -> GlobalAppStateBody(
            stateId = "loadPersonal",
            title = "Personal loading skeleton",
            subtitle = "Loading your day",
            rule = "Show stable card skeleton, no false amount.",
            actionLabel = "Finish loading",
            kind = MomentraAppStateKind.Skeleton,
            onAction = onAction,
            modifier = modifier,
        )
        "loadGroup" -> GlobalAppStateBody(
            stateId = "loadGroup",
            title = "Group loading skeleton",
            subtitle = "Opening your Moment",
            rule = "Resolve membership before presenting group data.",
            actionLabel = "Finish loading",
            kind = MomentraAppStateKind.Skeleton,
            onAction = onAction,
            modifier = modifier,
        )
        "loadBusiness" -> GlobalAppStateBody(
            stateId = "loadBusiness",
            title = "Business loading skeleton",
            subtitle = "Opening company workspace",
            rule = "Resolve company and Moment authorization first.",
            actionLabel = "Finish loading",
            kind = MomentraAppStateKind.Skeleton,
            onAction = onAction,
            modifier = modifier,
        )
        "refresh" -> GlobalAppStateBody(
            stateId = "refresh",
            title = "Pull to refresh",
            subtitle = "Refreshing your records",
            rule = "Keep available content visible while refreshing.",
            actionLabel = "Finish refresh",
            kind = MomentraAppStateKind.Refreshing,
            onAction = onAction,
            modifier = modifier,
        )
        "saving" -> GlobalAppStateBody(
            stateId = "saving",
            title = "Saving record",
            subtitle = "Saving your changes",
            rule = "Disable duplicate submit; show final status only after successful save.",
            actionLabel = "Finish save",
            kind = MomentraAppStateKind.Submitting,
            onAction = onAction,
            modifier = modifier,
        )
        "upload" -> GlobalAppStateBody(
            stateId = "upload",
            title = "Upload in progress",
            subtitle = "Preparing your attachment",
            rule = "Use determinate progress when byte count is known.",
            actionLabel = "Simulate upload",
            kind = MomentraAppStateKind.Submitting,
            onAction = onAction,
            modifier = modifier,
        )
        "offline" -> GlobalAppStateBody(
            stateId = "offline",
            title = "Offline mode",
            subtitle = "You\u2019re offline",
            rule = "Cached data may be stale; only safe queued operations are allowed.",
            actionLabel = "Retry connection",
            kind = MomentraAppStateKind.Offline,
            onAction = onAction,
            modifier = modifier,
        )
        "queued" -> GlobalAppStateBody(
            stateId = "queued",
            title = "Offline changes queued",
            subtitle = "Your change is queued",
            rule = "Do not mark a queued financial operation as posted.",
            actionLabel = "Simulate sync",
            kind = MomentraAppStateKind.PendingReconciliation,
            onAction = onAction,
            modifier = modifier,
        )
        "sync" -> GlobalAppStateBody(
            stateId = "sync",
            title = "Sync in progress",
            subtitle = "Reconnecting\u2026",
            rule = "Display queue count and retry status.",
            actionLabel = "Finish sync",
            kind = MomentraAppStateKind.Refreshing,
            onAction = onAction,
            modifier = modifier,
        )
        "syncConflict" -> GlobalAppStateBody(
            stateId = "syncConflict",
            title = "Conflicting changes",
            subtitle = "This record changed elsewhere",
            rule = "Never silently overwrite.",
            actionLabel = "Review versions",
            kind = MomentraAppStateKind.Conflict,
            onAction = onAction,
            modifier = modifier,
        )
        "partial" -> GlobalAppStateBody(
            stateId = "partial",
            title = "Partial data",
            subtitle = "Some details couldn\u2019t load",
            rule = "Keep successful sections and mark unavailable data.",
            actionLabel = "Retry missing details",
            kind = MomentraAppStateKind.Conflict,
            onAction = onAction,
            modifier = modifier,
        )
        "noResults" -> GlobalAppStateBody(
            stateId = "noResults",
            title = "Search no results",
            subtitle = "Nothing matched your search",
            rule = "Retain query and allow reset.",
            actionLabel = "Clear search",
            kind = MomentraAppStateKind.Empty,
            onAction = onAction,
            modifier = modifier,
        )
        "noNotifications" -> GlobalAppStateBody(
            stateId = "noNotifications",
            title = "No notifications",
            subtitle = "You\u2019re all caught up",
            rule = "No unread badge.",
            actionLabel = "Notification settings",
            kind = MomentraAppStateKind.Empty,
            onAction = onAction,
            modifier = modifier,
        )
        "notifications" -> GlobalAppStateBody(
            stateId = "notifications",
            title = "Notifications & updates",
            subtitle = "Your notifications",
            rule = "Group announcements, due reminders and account alerts use distinct treatments.",
            actionLabel = "Mark all read",
            kind = MomentraAppStateKind.Empty,
            onAction = onAction,
            modifier = modifier,
        )
        "permission" -> GlobalAppStateBody(
            stateId = "permission",
            title = "Permission not granted",
            subtitle = "Permission needed",
            rule = "Explain why and provide a fallback.",
            actionLabel = "Open permission settings",
            kind = MomentraAppStateKind.Forbidden,
            onAction = onAction,
            modifier = modifier,
        )
        "readOnly" -> GlobalAppStateBody(
            stateId = "readOnly",
            title = "Read-only access",
            subtitle = "You can view this Moment",
            rule = "Hide or disable edits according to permissions, not by UI alone.",
            actionLabel = "Back to group",
            kind = MomentraAppStateKind.Forbidden,
            onAction = onAction,
            modifier = modifier,
        )
        "restricted" -> GlobalAppStateBody(
            stateId = "restricted",
            title = "Access denied",
            subtitle = "You don\u2019t have access",
            rule = "Do not reveal restricted content.",
            actionLabel = "Back to your Moments",
            kind = MomentraAppStateKind.Forbidden,
            onAction = onAction,
            modifier = modifier,
        )
        "notFound" -> GlobalAppStateBody(
            stateId = "notFound",
            title = "Record unavailable",
            subtitle = "This record is no longer available",
            rule = "Deleted, archived or invalid identifiers.",
            actionLabel = "Go back",
            kind = MomentraAppStateKind.Empty,
            onAction = onAction,
            modifier = modifier,
        )
        "archived" -> GlobalAppStateBody(
            stateId = "archived",
            title = "Archived Moment",
            subtitle = "This Moment is archived",
            rule = "Read-only archive; restore only if authorized.",
            actionLabel = "View history",
            kind = MomentraAppStateKind.Empty,
            onAction = onAction,
            modifier = modifier,
        )
        "completed" -> GlobalAppStateBody(
            stateId = "completed",
            title = "Completed Moment",
            subtitle = "What a moment!",
            rule = "Recorded facts retained; no new activity by default.",
            actionLabel = "View Memory",
            kind = MomentraAppStateKind.Success,
            onAction = onAction,
            modifier = modifier,
        )
        "networkError" -> GlobalAppStateBody(
            stateId = "networkError",
            title = "Connection failed",
            subtitle = "Couldn\u2019t connect",
            rule = "Retry safely; retain form values.",
            actionLabel = "Retry",
            kind = MomentraAppStateKind.Offline,
            onAction = onAction,
            modifier = modifier,
        )
        "serverError" -> GlobalAppStateBody(
            stateId = "serverError",
            title = "Server error",
            subtitle = "Something didn\u2019t go as planned",
            rule = "Avoid exposing internal stack or raw response.",
            actionLabel = "Try again",
            kind = MomentraAppStateKind.Conflict,
            onAction = onAction,
            modifier = modifier,
        )
        "maintenance" -> GlobalAppStateBody(
            stateId = "maintenance",
            title = "Maintenance",
            subtitle = "We\u2019ll be back shortly",
            rule = "Display service status and retry, no invented ETA.",
            actionLabel = "Check again",
            kind = MomentraAppStateKind.PendingReconciliation,
            onAction = onAction,
            modifier = modifier,
        )
        "updateAvailable" -> GlobalAppStateBody(
            stateId = "updateAvailable",
            title = "Update available",
            subtitle = "A newer version is available",
            rule = "Optional update is dismissible; no external store link in demo.",
            actionLabel = "Later",
            kind = MomentraAppStateKind.Validation,
            onAction = onAction,
            modifier = modifier,
        )
        "updateRequired" -> GlobalAppStateBody(
            stateId = "updateRequired",
            title = "Update required",
            subtitle = "Update Momentra to continue",
            rule = "Blocking compatibility gate; preserve safe drafts.",
            actionLabel = "Preview update",
            kind = MomentraAppStateKind.Validation,
            onAction = onAction,
            modifier = modifier,
        )
        "saveFailed" -> GlobalAppStateBody(
            stateId = "saveFailed",
            title = "Save failed",
            subtitle = "Your changes weren\u2019t saved",
            rule = "Keep draft and idempotency key; no success toast.",
            actionLabel = "Retry save",
            kind = MomentraAppStateKind.Conflict,
            onAction = onAction,
            modifier = modifier,
        )
        "validation" -> GlobalAppStateBody(
            stateId = "validation",
            title = "Form validation",
            subtitle = "Let\u2019s fix a few details",
            rule = "Field-level errors, focus first invalid.",
            actionLabel = "Correct fields",
            kind = MomentraAppStateKind.Validation,
            onAction = onAction,
            modifier = modifier,
        )
        "discard" -> GlobalAppStateBody(
            stateId = "discard",
            title = "Unsaved changes",
            subtitle = "Discard your changes?",
            rule = "Confirm irreversible discard.",
            actionLabel = "Keep editing",
            kind = MomentraAppStateKind.Conflict,
            onAction = onAction,
            modifier = modifier,
        )
        "delete" -> GlobalAppStateBody(
            stateId = "delete",
            title = "Destructive confirmation",
            subtitle = "Delete this draft?",
            rule = "Separate confirm action; do not delete financial facts.",
            actionLabel = "Cancel",
            kind = MomentraAppStateKind.Conflict,
            onAction = onAction,
            modifier = modifier,
        )
        "deviceLock" -> GlobalAppStateBody(
            stateId = "deviceLock",
            title = "App locked",
            subtitle = "Welcome back",
            rule = "Real biometric or PIN is not implemented.",
            actionLabel = "Preview unlock",
            kind = MomentraAppStateKind.Forbidden,
            onAction = onAction,
            modifier = modifier,
        )
        "logout" -> GlobalAppStateBody(
            stateId = "logout",
            title = "Sign out",
            subtitle = "Sign out of Momentra?",
            rule = "Clear authenticated session; preserve safe preferences.",
            actionLabel = "Cancel",
            kind = MomentraAppStateKind.DestructiveConfirm,
            onAction = onAction,
            modifier = modifier,
        )
            else -> GlobalAppStateBody(
                stateId = stateId,
                title = "Unknown state",
                subtitle = "No prototype composition for this id.",
                rule = "Do not invent Global states.",
                actionLabel = "Back",
                kind = MomentraAppStateKind.Error,
                onAction = onAction,
                modifier = modifier,
            )
        }
    }
}

@Composable
private fun GlobalAppStateBody(
    stateId: String,
    title: String,
    subtitle: String,
    rule: String,
    actionLabel: String,
    kind: MomentraAppStateKind,
    onAction: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        Text(
            "APP STATUS",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
            letterSpacing = 1.sp,
        )
        Text(
            title,
            color = MomentraTokens.Text,
            fontFamily = PlusJakartaSans,
            fontWeight = FontWeight.Bold,
            fontSize = 24.sp,
        )
        MomentraAppStatePanel(kind = kind, title = subtitle, body = rule)
        MomentraPrimaryButton(label = actionLabel, onClick = onAction)
        Text(
            "Locator: state-$stateId · Global App States V1.4",
            color = MomentraTokens.Muted,
            fontFamily = PlusJakartaSans,
            fontSize = 11.sp,
        )
    }
}
