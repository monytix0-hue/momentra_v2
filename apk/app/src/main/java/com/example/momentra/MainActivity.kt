package com.example.momentra

import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.view.WindowManager
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.ProcessLifecycleOwner
import com.example.momentra.data.local.AppPreferences
import com.example.momentra.data.local.PendingJoinInvite
import com.example.momentra.data.local.PendingCompanyJoinInvite
import com.example.momentra.data.security.AppLockSession
import com.example.momentra.data.security.AppLockStore
import com.example.momentra.ui.AppRoot
import com.example.momentra.ui.shell.business.shared.CompanyJoinLink
import com.example.momentra.ui.shell.empty.group.GroupJoinLink
import com.example.momentra.ui.shell.perf.ShellPerf
import com.example.momentra.ui.theme.MomentraTheme

class MainActivity : FragmentActivity() {
    private val lockStore by lazy { AppLockStore(this) }
    private var coldLaunchMark: ShellPerf.Mark? = null

    override fun onResume() {
        super.onResume()
        if (lockStore.secureScreenEnabled()) {
            window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
        } else {
            window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
    }

    @OptIn(ExperimentalComposeUiApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        coldLaunchMark = ShellPerf.start(if (savedInstanceState == null) "cold_launch" else "warm_process_recreate")
        super.onCreate(savedInstanceState)
        handleJoinIntent(intent)
        handleDeepLinkIntent(intent)
        com.example.momentra.data.local.PendingDeepLink.hydrateFromDisk(this)
        ProcessLifecycleOwner.get().lifecycle.addObserver(
            LifecycleEventObserver { _, event ->
                when (event) {
                    Lifecycle.Event.ON_STOP -> AppLockSession.onBackground()
                    Lifecycle.Event.ON_START -> {
                        ShellPerf.instant("foreground_resume", mapOf("uptimeMs" to SystemClock.uptimeMillis()))
                        if (lockStore.isPinEnabled() &&
                            AppLockSession.shouldRelock(lockStore.autoLockSeconds())
                        ) {
                            AppLockSession.markLocked()
                        }
                    }
                    else -> Unit
                }
            },
        )
        enableEdgeToEdge()
        setContent {
            MomentraTheme {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .semantics {
                            testTagsAsResourceId = true
                        },
                ) {
                    AppRoot()
                }
            }
        }
        coldLaunchMark?.let { ShellPerf.end(it, mapOf("phase" to "setContent")) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleJoinIntent(intent)
        handleDeepLinkIntent(intent)
    }

    private fun handleJoinIntent(intent: Intent?) {
        val uri = intent?.data ?: return
        val raw = uri.toString()
        // Company `/c/` before group `/j/` so business invites never hit group redeem.
        CompanyJoinLink.parse(raw)?.let { code ->
            PendingCompanyJoinInvite.offer(AppPreferences(this), code)
            return
        }
        GroupJoinLink.parse(raw)?.let { code ->
            PendingJoinInvite.offer(AppPreferences(this), code)
        }
    }

    private fun handleDeepLinkIntent(intent: Intent?) {
        if (intent == null) return
        val fromExtra = intent.getStringExtra(
            com.example.momentra.data.device.MomentraFirebaseMessagingService.EXTRA_DEEP_LINK,
        )
        val fromFcmDeepLink = intent.getStringExtra("deepLink")
        val fromMomentId = intent.getStringExtra("momentId")
            ?.takeIf { it.isNotBlank() }
            ?.let { "momentra://moment/$it" }
        val link = listOf(fromExtra, fromFcmDeepLink, fromMomentId).firstOrNull { !it.isNullOrBlank() }
        val notifId = intent.getStringExtra(
            com.example.momentra.data.device.MomentraFirebaseMessagingService.EXTRA_USER_NOTIFICATION_ID,
        ) ?: intent.getStringExtra("userNotificationId")
            ?: intent.getStringExtra("user_notification_id")
        if (!link.isNullOrBlank()) {
            com.example.momentra.data.local.PendingDeepLink.offer(
                link,
                this,
                userNotificationId = notifId,
            )
            return
        }
        val data = intent.data?.toString() ?: return
        if (data.startsWith("momentra://moment", ignoreCase = true) ||
            data.startsWith("momentra://moments", ignoreCase = true) ||
            data.startsWith("momentra://inbox", ignoreCase = true)
        ) {
            com.example.momentra.data.local.PendingDeepLink.offer(data, this, userNotificationId = notifId)
        }
    }
}
