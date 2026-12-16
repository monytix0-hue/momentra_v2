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
import androidx.compose.material3.IconButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import com.example.momentra.ui.designsystem.MomentraBottomNavBar
import com.example.momentra.ui.designsystem.MomentraCatalogueIcon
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
import com.example.momentra.ui.global.GlobalV11Host
import com.example.momentra.ui.personal.PersonalHost
import com.example.momentra.ui.reference.Nxt01ReferenceHost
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
    var headerAdd by rememberSaveable { mutableStateOf(false) }
    var showSettings by rememberSaveable { mutableStateOf(false) }
    var groupScreen by rememberSaveable { mutableStateOf("noGroups") }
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

    if (showSignOutConfirm) {
        GlobalV11Host(
            initialId = "state-logout",
            preview = false,
            onSignOut = onSignOut,
            onClose = { showSignOutConfirm = false },
            modifier = modifier,
        )
        return
    }

    if (showSettings) {
        GlobalV11Host(
            initialId = "settings-settings",
            preview = false,
            settingsName = identity?.displayName.orEmpty(),
            settingsEmail = identity?.email.orEmpty(),
            onClose = { showSettings = false },
            onSignOut = {
                showSettings = false
                showSignOutConfirm = true
            },
            modifier = modifier,
        )
        return
    }

    if (context == AppContext.Group) {
        GlobalV11Host(
            initialId = groupScreen,
            preview = false,
            settingsName = identity?.displayName.orEmpty(),
            settingsEmail = identity?.email.orEmpty(),
            onContextSwitch = { next ->
                context = when (next) {
                    "Personal" -> AppContext.Personal
                    "Business" -> AppContext.Business
                    else -> AppContext.Group
                }
            },
            modifier = modifier,
        )
        return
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
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .align(Alignment.Center)
                            .height(48.dp)
                            .width(160.dp),
                    )
                    if (context == AppContext.Personal) {
                        Row(
                            modifier = Modifier.align(Alignment.CenterEnd),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            IconButton(
                                onClick = {
                                    headerAction = null
                                    headerAdd = true
                                },
                                modifier = Modifier
                                    .size(48.dp)
                                    .semantics { contentDescription = "Create a Moment" },
                            ) {
                                MomentraCatalogueIcon(
                                    id = "navigation-add",
                                    contentDescription = "Create a Moment",
                                    tint = Color(0xFF76D9FA),
                                    size = 24.dp,
                                )
                            }
                            IconButton(
                                onClick = {
                                    headerAction = null
                                    showSettings = true
                                },
                                modifier = Modifier
                                    .size(48.dp)
                                    .semantics { contentDescription = "Profile" },
                            ) {
                                MomentraCatalogueIcon(
                                    id = "navigation-profile",
                                    contentDescription = "Profile",
                                    tint = MomentraTokens.Text,
                                    size = 24.dp,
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

                context == AppContext.Personal -> {
                    PersonalHost(
                        destination = destination,
                        hideBalances = hideBalances,
                        previewFixture = false,
                        openAddFromHeader = headerAdd,
                        onHeaderAddConsumed = { headerAdd = false },
                        modifier = Modifier.fillMaxSize(),
                    )
                }

                else -> {
                    UnavailablePanel(
                        title = "${destination.name} — unavailable",
                        body = "This context is not the Personal production surface.",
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
    MomentraBottomNavBar(
        items = listOf(
            Triple("navigation-pulse", "Pulse", selected == ShellDestination.Pulse),
            Triple("navigation-moments", "Moments", selected == ShellDestination.Moments),
            Triple("navigation-life", "Life", selected == ShellDestination.Life),
            Triple("navigation-memory", "Memory", selected == ShellDestination.Memory),
        ),
        accent = accent,
        onSelect = { id ->
            onSelect(
                when (id) {
                    "navigation-moments" -> ShellDestination.Moments
                    "navigation-life" -> ShellDestination.Life
                    "navigation-memory" -> ShellDestination.Memory
                    else -> ShellDestination.Pulse
                },
            )
        },
        modifier = Modifier.navigationBarsPadding(),
        centerAction = {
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
                    MomentraCatalogueIcon(
                        id = "navigation-add",
                        contentDescription = null,
                        tint = MomentraTokens.InkOnAccent,
                        size = 22.dp,
                    )
                }
            }
        },
    )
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
