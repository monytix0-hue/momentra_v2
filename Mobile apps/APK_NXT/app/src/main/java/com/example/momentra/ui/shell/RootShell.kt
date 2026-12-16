package com.example.momentra.ui.shell

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Layers
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Timeline
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.R
import com.example.momentra.data.api.BootstrapIdentity
import com.example.momentra.data.preferences.LocalSecurityPreferences
import com.example.momentra.ui.global.GlobalDialogConfirmScreen
import com.example.momentra.ui.global.GlobalSettingsHost
import com.example.momentra.ui.global.GlobalSettingsPage
import com.example.momentra.ui.reference.Nxt01ReferenceHost
import com.example.momentra.ui.reference.PersonalPulseScreen
import com.example.momentra.ui.theme.MomentraTokens

@Composable
fun RootShell(
    identity: BootstrapIdentity?,
    onSignOut: () -> Unit,
    modifier: Modifier = Modifier,
    initialContext: AppContext = AppContext.Personal,
) {
    val appContext = LocalContext.current
    var context by rememberSaveable { mutableStateOf(initialContext) }
    var destination by rememberSaveable { mutableStateOf(ShellDestination.Pulse) }
    var headerAction by remember { mutableStateOf<String?>(null) }
    var showNxt01References by rememberSaveable { mutableStateOf(false) }
    var showSettings by rememberSaveable { mutableStateOf(false) }
    var settingsPage by rememberSaveable { mutableStateOf(GlobalSettingsPage.Hub) }
    var showSignOutConfirm by rememberSaveable { mutableStateOf(false) }
    val security = remember(appContext) { LocalSecurityPreferences(appContext) }
    var appLockEnabled by rememberSaveable { mutableStateOf(security.appLockEnabled) }
    var hideBalances by rememberSaveable { mutableStateOf(security.hideBalances) }
    // QR only when authorized + relevant — never on Personal (NR01: no QR/360/Refer).
    val showContextualQr = false

    val contextFill = when (context) {
        AppContext.Personal -> MomentraTokens.Personal
        AppContext.Group -> MomentraTokens.Group
        AppContext.Business -> MomentraTokens.Business
    }

    Scaffold(
        modifier = modifier
            .fillMaxSize()
            .background(MomentraTokens.Canvas),
        containerColor = MomentraTokens.Canvas,
        topBar = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MomentraTokens.Canvas)
                    .statusBarsPadding()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
            ) {
                // Single header row: trailing actions + centered logo (no redundant title row / collapse gap)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                ) {
                    Image(
                        painter = painterResource(R.drawable.momentra_logo),
                        contentDescription = "Momentra",
                        contentScale = ContentScale.Fit,
                        modifier = Modifier
                            .align(Alignment.Center)
                            .height(28.dp)
                            .width(160.dp),
                    )
                    if (context == AppContext.Personal) {
                        Row(
                            modifier = Modifier.align(Alignment.CenterEnd),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            TextButton(onClick = { headerAction = "New" }) {
                                Text("New", color = MomentraTokens.Text, fontSize = 14.sp)
                            }
                            IconButton(
                                onClick = { headerAction = "Alerts" },
                                modifier = Modifier
                                    .size(48.dp)
                                    .semantics { contentDescription = "Alerts" },
                            ) {
                                Icon(
                                    Icons.Filled.Notifications,
                                    contentDescription = "Alerts",
                                    tint = MomentraTokens.Text,
                                )
                            }
                            IconButton(
                                onClick = {
                                    headerAction = null
                                    settingsPage = GlobalSettingsPage.Hub
                                    showSettings = true
                                },
                                modifier = Modifier
                                    .size(48.dp)
                                    .semantics { contentDescription = "Profile" },
                            ) {
                                Icon(
                                    Icons.Filled.Person,
                                    contentDescription = "Profile",
                                    tint = MomentraTokens.Text,
                                )
                            }
                        }
                    } else if (showContextualQr) {
                        // Reserved: Group/Business invite QR when authorized (not NR01).
                    }
                }

                ContextSwitcher(
                    selected = context,
                    onSelect = { next ->
                        ShellSession.nextGeneration() // cancel stale context loads
                        context = next
                        destination = ShellDestination.Pulse
                        headerAction = null
                    },
                    modifier = Modifier.padding(top = 8.dp),
                )
            }
        },
        bottomBar = {
            ShellBottomNav(
                selected = destination,
                accent = contextFill,
                onSelect = {
                    ShellSession.nextGeneration()
                    destination = it
                    headerAction = null
                },
            )
        },
    ) { innerPadding ->
        if (showSignOutConfirm) {
            GlobalDialogConfirmScreen(
                onConfirm = onSignOut,
                onCancel = { showSignOutConfirm = false },
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
            )
            return@Scaffold
        }

        if (showSettings) {
            GlobalSettingsHost(
                page = settingsPage,
                displayName = identity?.displayName.orEmpty(),
                email = identity?.email.orEmpty(),
                appLockEnabled = appLockEnabled,
                hideBalances = hideBalances,
                onOpen = { settingsPage = it },
                onBack = { showSettings = false },
                onAppLock = {
                    appLockEnabled = it
                    security.appLockEnabled = it
                },
                onHideBalances = {
                    hideBalances = it
                    security.hideBalances = it
                },
                onSignOut = { showSignOutConfirm = true },
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
            )
            return@Scaffold
        }

        if (showNxt01References) {
            Nxt01ReferenceHost(
                onClose = { showNxt01References = false },
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
            )
            return@Scaffold
        }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            when {
                headerAction != null -> {
                    UnavailablePanel(
                        title = when (headerAction) {
                            "New" -> "Quick Add"
                            "Alerts" -> "Notifications & updates"
                            else -> headerAction.orEmpty()
                        },
                        body = when (headerAction) {
                            "New" ->
                                "Global Quick Add entry. Context-specific Quick Adds ship with Personal/Group/Business surfaces."
                            "Alerts" ->
                                "Locator: state-notifications · empty and populated notification trays are Global app states."
                            else ->
                                "This action is registered incomplete. No simulated content."
                        },
                        accent = contextFill,
                        footer = {
                            Column {
                                if (headerAction == "New") {
                                    TextButton(onClick = {
                                        headerAction = null
                                        showNxt01References = true
                                    }) {
                                        Text("Open NXT references (DEBUG)", color = MomentraTokens.GlobalPrimary)
                                    }
                                }
                                TextButton(onClick = { headerAction = null }) {
                                    Text("Close", color = MomentraTokens.Muted)
                                }
                                TextButton(onClick = { showSignOutConfirm = true }) {
                                    Text("Sign out", color = MomentraTokens.Muted)
                                }
                            }
                        },
                    )
                }

                context == AppContext.Business && identity?.businessRuntimeActive != true -> {
                    UnavailablePanel(
                        title = "Business unavailable",
                        body = "Business runtime is inactive. Capabilities fail closed. " +
                            "No fictitious company or sample records.",
                        accent = MomentraTokens.Business,
                    )
                }

                context == AppContext.Group -> {
                    UnavailablePanel(
                        title = "Group deferred",
                        body = "Group feature trees are deferred beyond NXT-02 Global. " +
                            "No fictitious active group. Invite QR only when authorized.",
                        accent = MomentraTokens.Group,
                    )
                }

                context == AppContext.Personal && destination == ShellDestination.Pulse -> {
                    PersonalPulseScreen(
                        modifier = Modifier.fillMaxSize(),
                    )
                }

                else -> {
                    UnavailablePanel(
                        title = "${destination.name} — not implemented",
                        body = "Personal ${destination.name} content ships after Global (NXT-03+). " +
                            "Honest unavailable state — not live data.",
                        accent = contextFill,
                    )
                }
            }
        }
    }
}

@Composable
private fun ContextSwitcher(
    selected: AppContext,
    onSelect: (AppContext) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(MomentraTokens.Sheet)
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        AppContext.entries.forEach { ctx ->
            val fill = when (ctx) {
                AppContext.Personal -> MomentraTokens.Personal
                AppContext.Group -> MomentraTokens.Group
                AppContext.Business -> MomentraTokens.Business
            }
            val active = ctx == selected
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(40.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(if (active) fill else Color.Transparent)
                    .clickable { onSelect(ctx) }
                    .semantics { contentDescription = "Context ${ctx.name}" },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = ctx.name,
                    color = if (active) MomentraTokens.InkOnAccent else MomentraTokens.Muted,
                    fontSize = 13.sp,
                    fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                )
            }
        }
    }
}

@Composable
private fun ShellBottomNav(
    selected: ShellDestination,
    accent: Color,
    onSelect: (ShellDestination) -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(MomentraTokens.Sheet)
            .navigationBarsPadding()
            .padding(horizontal = 8.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // Catalogue semantics: activity, stack, plus, heart, history
        NavItem("Pulse", Icons.Filled.Timeline, selected == ShellDestination.Pulse, accent) {
            onSelect(ShellDestination.Pulse)
        }
        NavItem("Moments", Icons.Filled.Layers, selected == ShellDestination.Moments, accent) {
            onSelect(ShellDestination.Moments)
        }
        Box(
            modifier = Modifier
                .size(48.dp)
                .semantics { contentDescription = "Add" }
                .clickable { onSelect(ShellDestination.Add) },
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(accent),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Filled.Add, contentDescription = null, tint = MomentraTokens.InkOnAccent)
            }
        }
        NavItem("Life", Icons.Filled.FavoriteBorder, selected == ShellDestination.Life, accent) {
            onSelect(ShellDestination.Life)
        }
        NavItem("Memory", Icons.Filled.History, selected == ShellDestination.Memory, accent) {
            onSelect(ShellDestination.Memory)
        }
    }
}

@Composable
private fun NavItem(
    label: String,
    icon: ImageVector,
    selected: Boolean,
    accent: Color,
    onClick: () -> Unit,
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .size(width = 64.dp, height = 48.dp)
            .clickable(onClick = onClick)
            .semantics { contentDescription = label },
        verticalArrangement = Arrangement.Center,
    ) {
        Icon(
            icon,
            contentDescription = null,
            tint = if (selected) accent else MomentraTokens.Muted,
            modifier = Modifier.size(22.dp),
        )
        Text(
            text = label,
            color = if (selected) MomentraTokens.Text else MomentraTokens.Muted,
            fontSize = 11.sp,
        )
    }
}

@Composable
fun UnavailablePanel(
    title: String,
    body: String,
    accent: Color,
    footer: (@Composable () -> Unit)? = null,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(MomentraTokens.Card)
            .padding(20.dp),
    ) {
        Box(
            modifier = Modifier
                .size(width = 40.dp, height = 4.dp)
                .clip(RoundedCornerShape(2.dp))
                .background(accent),
        )
        Spacer(Modifier.height(16.dp))
        Text(title, color = MomentraTokens.Text, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(8.dp))
        Text(body, color = MomentraTokens.Muted, fontSize = 14.sp, lineHeight = 20.sp)
        if (footer != null) {
            Spacer(Modifier.height(16.dp))
            footer()
        }
    }
}
