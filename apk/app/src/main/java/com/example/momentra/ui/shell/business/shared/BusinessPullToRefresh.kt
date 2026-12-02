package com.example.momentra.ui.shell.business.shared

import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier.Modifier

/**
 * Pull-to-refresh for Business Pulse / Moments / Life / Memory.
 * Bumps [OperatingChromeState.refresh] so [OperatingMomentPage] reloads the projection.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun BusinessPullToRefreshBox(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit,
) {
    PullToRefreshBox(
        isRefreshing = OperatingChromeState.pullRefreshing,
        onRefresh = {
            OperatingChromeState.pullRefreshing = true
            OperatingChromeState.momentId?.let { OperatingProjectionCache.invalidate(it) }
            OperatingChromeState.refresh += 1
        },
        modifier = modifier.fillMaxSize(),
        content = content,
    )
}
