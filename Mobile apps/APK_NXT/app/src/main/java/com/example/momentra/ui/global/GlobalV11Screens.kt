package com.example.momentra.ui.global

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.momentra.BuildConfig
import com.example.momentra.R
import com.example.momentra.ui.reference.Nxt01ReferenceHost
import com.example.momentra.ui.reference.Nxt02GlobalReferenceHost
import com.example.momentra.ui.reference.Nxt03PersonalReferenceHost
import com.example.momentra.ui.theme.PlusJakartaSans
import kotlinx.coroutines.delay

data class GlobalV11SessionState(
    var screenId: String,
    var preview: Boolean,
    var email: String = "",
    var password: String = "",
    var name: String = "",
    var confirm: String = "",
    var consent: Boolean = false,
    var inviteCode: String = "",
    var guestName: String = "",
    var guestFood: String = "",
    var guestAnswer: String = "Coming",
    var onStep: Int = 0,
    var setupStep: Int = 0,
    var setupName: String = "",
    var setupPeople: String = "",
    var setupBudget: String = "",
    var lastTemplate: String = "trip",
    var draftSaved: Boolean = false,
    var country: String = "India",
    var currency: String = "INR",
    var timezone: String = "Asia/Kolkata",
    var language: String = "English",
    var startContext: String = "Group",
    var notifications: Boolean = true,
    var biometric: Boolean = false,
    var pinPref: Boolean = false,
    var hideBalances: Boolean = false,
    var large: Boolean = false,
    var motion: Boolean = false,
    var contrast: Boolean = false,
    var personalReminders: Boolean = true,
    var groupUpdates: Boolean = true,
    var businessAlerts: Boolean = true,
    var quietHours: Boolean = false,
    var analytics: Boolean = false,
    var progress: Float = 0f,
    var pin: String = "",
    var createdName: String? = null,
    var createdTemplate: String? = null,
    var localRecords: MutableList<Pair<String, String>> = mutableListOf(),
    var fieldError: String? = null,
    var toast: GlobalV11ToastSpec? = null,
    var sheetTitle: String? = null,
    var sheetKind: String? = null,
    var recordDesc: String = "",
    var recordAmount: String = "",
    var bannerReset: Int = 0,
)

class GlobalV11Nav(
    val go: (String) -> Unit,
    val back: () -> Unit,
    val refresh: () -> Unit,
)

@Composable
fun GlobalV11Host(
    initialId: String,
    preview: Boolean,
    onClose: (() -> Unit)? = null,
    modifier: Modifier = Modifier,
    productionEmail: String = "",
    productionPassword: String = "",
    productionName: String = "",
    productionPin: String = "",
    productionError: String? = null,
    onEmail: (String) -> Unit = {},
    onPassword: (String) -> Unit = {},
    onEmailSignIn: () -> Unit = {},
    onGoogle: () -> Unit = {},
    onSignUp: (String, String, String) -> Unit = { _, _, _ -> },
    onSendReset: (String) -> Unit = {},
    onConfirmPassword: (String) -> Unit = {},
    onUnlockPin: (String) -> Unit = {},
    biometricAvailable: Boolean = false,
    onFinishedSetup: ((String) -> Unit)? = null,
    onSignOut: (() -> Unit)? = null,
    onContextSwitch: ((String) -> Unit)? = null,
    settingsName: String = "",
    settingsEmail: String = "",
) {
    var showNxt02 by remember { mutableStateOf(false) }
    var showNxt03 by remember { mutableStateOf(false) }
    var showNxt01 by remember { mutableStateOf(false) }
    if (BuildConfig.DEBUG && showNxt02) {
        Nxt02GlobalReferenceHost(onClose = { showNxt02 = false }, modifier = modifier)
        return
    }
    if (BuildConfig.DEBUG && showNxt03) {
        Nxt03PersonalReferenceHost(onClose = { showNxt03 = false }, modifier = modifier)
        return
    }
    if (BuildConfig.DEBUG && showNxt01) {
        Nxt01ReferenceHost(onClose = { showNxt01 = false }, modifier = modifier)
        return
    }
    var tick by remember { mutableIntStateOf(0) }
    val session = remember(initialId, preview) {
        GlobalV11SessionState(
            screenId = initialId,
            preview = preview,
            email = productionEmail.ifBlank { settingsEmail },
            name = settingsName.ifBlank { productionName },
            password = productionPassword,
            pin = productionPin,
        )
    }
    tick
    val history = remember { mutableListOf<String>() }
    fun refresh() { tick++ }
    fun go(id: String) {
        if (GlobalScreenCatalog.byId(id) == null) return
        if (id != session.screenId) history.add(session.screenId)
        session.screenId = id
        session.toast = null
        session.sheetTitle = null
        refresh()
    }
    fun back() {
        val prev = history.removeLastOrNull()
        if (prev != null) {
            session.screenId = prev
            refresh()
        } else onClose?.invoke()
    }
    val nav = GlobalV11Nav(::go, ::back, ::refresh)
    val entry = GlobalScreenCatalog.byId(session.screenId) ?: GlobalScreenCatalog.screens.first()
    val groupNav = GlobalScreenCatalog.showsGroupNav(entry)
    val chrome = when {
        entry.screenId == "state-splash" -> GlobalV11Chrome.Splash
        entry.category == "Authentication" || entry.category == "Onboarding" -> GlobalV11Chrome.AuthLogo
        groupNav -> GlobalV11Chrome.Group
        else -> GlobalV11Chrome.Titled
    }

    LaunchedEffect(productionEmail, productionPassword, settingsName, settingsEmail, productionName) {
        if (productionEmail.isNotBlank()) session.email = productionEmail
        if (productionPassword.isNotBlank()) session.password = productionPassword
        if (settingsName.isNotBlank()) session.name = settingsName
        else if (productionName.isNotBlank()) session.name = productionName
        if (settingsEmail.isNotBlank()) session.email = settingsEmail
        refresh()
    }
    LaunchedEffect(productionError, preview) {
        if (preview || productionError.isNullOrBlank()) return@LaunchedEffect
        val e = productionError.lowercase()
        when {
            "lock" in e || "too many" in e || "too-many" in e -> go("authLocked")
            "expired" in e || "session" in e -> go("authExpired")
            session.screenId == "signin" || session.screenId == "signup" -> go("authInvalid")
        }
    }
    LaunchedEffect(session.screenId, preview) {
        if (!preview && session.screenId == "state-splash") {
            delay(900)
            go("welcome")
        }
    }
    LaunchedEffect(session.toast) {
        val spec = session.toast ?: return@LaunchedEffect
        if (spec.durationMs > 0) {
            delay(spec.durationMs.toLong())
            session.toast = null
            refresh()
        }
    }

    Box(modifier.fillMaxSize().background(GlobalV11Tokens.PhoneBg).safeDrawingPadding()) {
        Column(Modifier.fillMaxSize()) {
            when (chrome) {
                GlobalV11Chrome.Splash -> Unit
                GlobalV11Chrome.AuthLogo -> GlobalV11AuthHeader(
                    showBack = entry.screenId != "welcome",
                    onBack = { back() },
                    gallery = preview,
                    onGallery = onClose,
                )
                GlobalV11Chrome.Group -> {
                    val t = entry.template?.let { GlobalScreenCatalog.templateById[it] }
                    GlobalV11GroupHeader(
                        family = t?.family,
                        title = t?.let { session.createdName ?: "Your ${it.name}" } ?: "Your Group Moments",
                        onInvite = { go("inviteJoin") },
                        onAdd = { go("groupTemplates") },
                        onProfile = { go("settings-settings") },
                        onContext = { c ->
                            if (c == "Group") go("noGroups")
                            else onContextSwitch?.invoke(c) ?: go(if (c == "Personal") "state-loadPersonal" else "state-loadBusiness")
                        },
                    )
                }
                GlobalV11Chrome.Titled -> GlobalV11TitledHeader(
                    title = when {
                        entry.view == "settings" -> "App & account"
                        entry.category == "Feedback" -> "Feedback preview"
                        entry.category == "App states" -> "Momentra"
                        entry.category.startsWith("Group") -> "Group"
                        else -> "Momentra"
                    },
                    onBack = { back() },
                    gallery = preview,
                    onGallery = onClose,
                )
            }
            Box(Modifier.weight(1f).fillMaxWidth()) {
                GlobalV11Body(
                    entry = entry,
                    session = session,
                    nav = nav,
                    preview = preview,
                    productionError = productionError,
                    onEmail = { session.email = it; onEmail(it); refresh() },
                    onPassword = { session.password = it; onPassword(it); refresh() },
                    onEmailSignIn = onEmailSignIn,
                    onGoogle = onGoogle,
                    onSignUp = onSignUp,
                    onSendReset = onSendReset,
                    onConfirmPassword = onConfirmPassword,
                    onUnlockPin = onUnlockPin,
                    biometricAvailable = biometricAvailable,
                    onFinishedSetup = onFinishedSetup,
                    onSignOut = onSignOut,
                    onCloseGallery = onClose,
                )
            }
            if (BuildConfig.DEBUG && !preview && (entry.screenId == "signin" || entry.screenId == "welcome")) {
                Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp)) {
                    Text("NXT-02 Global gallery (DEBUG · PREVIEW_FIXTURE)", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.clickable { showNxt02 = true }.padding(vertical = 4.dp))
                    Text("NXT-03 Personal gallery (DEBUG · PREVIEW_FIXTURE)", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.clickable { showNxt03 = true }.padding(vertical = 4.dp))
                    Text("NXT-01 references (DEBUG · PREVIEW_FIXTURE)", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp, modifier = Modifier.clickable { showNxt01 = true }.padding(vertical = 4.dp))
                }
            }
            if (groupNav) {
                GlobalV11BottomNav(entry.tab ?: "Pulse") { tab ->
                    if (entry.template != null && entry.view == "groupEmpty") go(entry.template + "-" + tab)
                    else go(if (tab == "Pulse") "noGroups" else "noGroups-$tab")
                }
            }
        }
        GlobalV11ToastHost(session.toast, onAction = {
            val t = session.toast
            session.toast = null
            when (t?.id) {
                "warning" -> go("empty-budget")
                "error" -> go("state-saveFailed")
                "offline" -> go("state-offline")
                "queued" -> go("state-queued")
                "permission" -> go("settings-security")
                "validation" -> go("state-validation")
                "session" -> go("signin")
                "announcement" -> go("state-notifications")
                else -> {
                    session.toast = GlobalV11ToastTypes.first { it.id == "success" }.copy(title = "Change undone", copy = "The demo task was restored.", action = null)
                }
            }
            refresh()
        }, onDismiss = { session.toast = null; refresh() }, noNav = !groupNav)
        if (session.sheetTitle != null) {
            GlobalV11Sheet(session.sheetTitle!!, onClose = { session.sheetTitle = null; refresh() }) {
                GlobalV11SheetBody(session, nav, preview)
            }
        }
    }
}

@Composable
private fun GlobalV11SheetBody(session: GlobalV11SessionState, nav: GlobalV11Nav, preview: Boolean) {
    when (session.sheetKind) {
        "provider" -> {
            GlobalV11Hero("secure", "ACCOUNT", "Provider sign-in", "This is a simulated provider consent screen.", dark = true)
            Spacer(Modifier.height(10.dp))
            GlobalV11Notice("info", "Demo only", "No Google or Apple account is accessed.")
            Spacer(Modifier.height(10.dp))
            if (preview) GlobalV11PrimaryButton("Continue in preview", onClick = { session.sheetTitle = null; nav.go("authSuccess") })
            GlobalV11PrimaryButton("Cancel", onClick = { session.sheetTitle = null; nav.refresh() }, kind = GlobalV11Btn.Ghost)
        }
        "discard" -> {
            GlobalV11Notice("warn", "This removes your demo draft", "Your existing Moments will not be affected.")
            Spacer(Modifier.height(10.dp))
            GlobalV11PrimaryButton("Keep draft", onClick = { session.sheetTitle = null; nav.refresh() }, kind = GlobalV11Btn.Secondary)
            Spacer(Modifier.height(8.dp))
            GlobalV11PrimaryButton("Discard draft", onClick = {
                session.draftSaved = false
                session.setupName = ""; session.setupPeople = ""; session.setupBudget = ""
                session.sheetTitle = null
                nav.go("noGroups")
                session.toast = GlobalV11ToastTypes.first { it.id == "deleted" }
                nav.refresh()
            }, kind = GlobalV11Btn.Danger)
        }
        "record" -> {
            GlobalV11Hero("plan", "QUICK ADD", session.sheetTitle ?: "Record", "Record once. Keep your group in sync.")
            Spacer(Modifier.height(10.dp))
            GlobalV11Field("Description", session.recordDesc, { session.recordDesc = it; nav.refresh() }, placeholder = "What are you adding?")
            Spacer(Modifier.height(8.dp))
            GlobalV11Field("Amount", session.recordAmount, { session.recordAmount = it; nav.refresh() }, keyboardType = KeyboardType.Number, placeholder = "0.00")
            Spacer(Modifier.height(10.dp))
            GlobalV11PrimaryButton("Save preview record", onClick = {
                if (session.recordDesc.isBlank()) return@GlobalV11PrimaryButton
                if (preview) {
                    session.localRecords.add(session.sheetTitle.orEmpty() to session.recordDesc)
                    session.sheetTitle = null
                    session.recordDesc = ""
                    session.toast = GlobalV11ToastTypes.first { it.id == "success" }
                } else {
                    session.sheetTitle = null
                    session.toast = GlobalV11ToastTypes.first { it.id == "info" }.copy(
                        title = "Preview only",
                        copy = "Group records stay local until the Group backend slice.",
                        action = null,
                    )
                }
                nav.refresh()
            })
        }
        "deleteAccount" -> {
            GlobalV11Notice("error", "Account deletion is irreversible in production", "This screen does not delete an actual account.")
            Spacer(Modifier.height(10.dp))
            GlobalV11PrimaryButton("Cancel", onClick = { session.sheetTitle = null; nav.refresh() }, kind = GlobalV11Btn.Secondary)
            Spacer(Modifier.height(8.dp))
            GlobalV11PrimaryButton("Preview confirmation", onClick = {
                session.sheetTitle = null
                session.toast = GlobalV11ToastTypes.first { it.id == "info" }.copy(title = "Deletion preview only", copy = "No account was deleted.", action = null)
                nav.refresh()
            }, kind = GlobalV11Btn.Danger)
        }
        else -> {
            GlobalV11Notice("info", session.sheetTitle ?: "Preview", "No external action executed.")
            Spacer(Modifier.height(10.dp))
            GlobalV11PrimaryButton("Close", onClick = { session.sheetTitle = null; nav.refresh() }, kind = GlobalV11Btn.Secondary)
        }
    }
}

private fun showToast(session: GlobalV11SessionState, id: String, nav: GlobalV11Nav, title: String? = null, copy: String? = null) {
    val spec = GlobalV11ToastTypes.firstOrNull { it.id == id } ?: GlobalV11ToastTypes.first()
    session.toast = spec.copy(title = title ?: spec.title, copy = copy ?: spec.copy)
    nav.refresh()
}

@Composable
private fun GlobalV11Body(
    entry: GlobalScreenEntry,
    session: GlobalV11SessionState,
    nav: GlobalV11Nav,
    preview: Boolean,
    productionError: String?,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onEmailSignIn: () -> Unit,
    onGoogle: () -> Unit,
    onSignUp: (String, String, String) -> Unit,
    onSendReset: (String) -> Unit,
    onConfirmPassword: (String) -> Unit,
    onUnlockPin: (String) -> Unit,
    biometricAvailable: Boolean,
    onFinishedSetup: ((String) -> Unit)?,
    onSignOut: (() -> Unit)?,
    onCloseGallery: (() -> Unit)?,
) {
    when (entry.view) {
        "welcome" -> WelcomeBody(nav, preview)
        "signin" -> SignInBody(session, nav, preview, productionError, onEmail, onPassword, onEmailSignIn, onGoogle)
        "signup" -> SignUpBody(session, nav, preview, productionError, onEmail, onPassword, onSignUp)
        "verify" -> GlobalV11Scroll { GlobalV11Centered("invite", "Check your inbox", "A production verification link would be sent to ${session.email.ifBlank { "your email" }}. ${if (preview) "No message has actually been sent." else "Check your inbox, then continue."}") {
            GlobalV11PrimaryButton(if (preview) "Simulate verified email" else "Continue", onClick = { nav.go("onIntro") })
            GlobalV11PrimaryButton(if (preview) "Resend preview link" else "Resend verification", onClick = { showToast(session, "info", nav, if (preview) "Verification preview" else "Verification requested", if (preview) "No email was sent." else "If the address can receive mail, a link was requested.") }, kind = GlobalV11Btn.Secondary)
            GlobalV11PrimaryButton("Change email", onClick = { nav.go("signup") }, kind = GlobalV11Btn.Ghost)
        } }
        "forgot" -> ForgotBody(session, nav, preview, productionError, onEmail, onSendReset)
        "resetSent" -> GlobalV11Scroll { GlobalV11Centered("invite", "Check your email", "If an account exists, a reset link would arrive in the inbox. ${if (preview) "This is a local simulation." else "This does not reveal whether the address is registered."}") {
            if (preview) GlobalV11PrimaryButton("Preview reset password", onClick = { nav.go("resetPassword") })
            GlobalV11PrimaryButton("Return to sign in", onClick = { nav.go("signin") }, kind = GlobalV11Btn.Secondary)
        } }
        "resetPassword" -> ResetBody(session, nav, preview, onPassword, onConfirmPassword)
        "authSuccess" -> GlobalV11Scroll { GlobalV11Centered("check", "You’re signed in.", if (preview) "Your preview account is ready. Continue to personalize Momentra." else "Continue to personalize Momentra.") {
            GlobalV11PrimaryButton("Continue to onboarding", onClick = { nav.go("onIntro") })
            if (preview) GlobalV11PrimaryButton("Open Group workspace", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
        } }
        "authInvalid" -> GlobalV11Scroll { GlobalV11Centered("secure", "Couldn’t sign you in", "Check your email and password or reset your password.") {
            GlobalV11PrimaryButton("Try again", onClick = { nav.go("signin") })
            GlobalV11PrimaryButton("Reset password", onClick = { nav.go("forgot") }, kind = GlobalV11Btn.Secondary)
        } }
        "authExpired" -> GlobalV11Scroll { GlobalV11Centered("secure", "Your session has expired", "For your privacy, sign in again before returning to your workspace.") {
            GlobalV11PrimaryButton("Sign in again", onClick = { nav.go("signin") })
        } }
        "authLocked" -> GlobalV11Scroll { GlobalV11Centered("secure", "Account temporarily locked", "Try again later or contact support. Your protected records are not visible.") {
            GlobalV11PrimaryButton("Contact support", onClick = { nav.go("settings-help") })
            GlobalV11PrimaryButton("Back to sign in", onClick = { nav.go("signin") }, kind = GlobalV11Btn.Secondary)
        } }
        "onIntro" -> IntroBody(session, nav)
        "onProfile" -> ProfileBody(session, nav)
        "onRegion" -> RegionBody(session, nav)
        "onContext" -> ContextBody(session, nav)
        "onNotice" -> NoticeBody(session, nav)
        "onSecurity" -> SecurityOnboardBody(session, nav)
        "onDone" -> GlobalV11Scroll { GlobalV11Centered("check", "Ready for your first moment.", "Your preferences are set. Start in ${session.startContext}.") {
            GlobalV11PrimaryButton("Open Momentra", onClick = { onFinishedSetup?.invoke(session.startContext) ?: nav.go(if (session.startContext == "Group") "noGroups" else if (session.startContext == "Personal") "state-loadPersonal" else "state-loadBusiness") })
        } }
        "noGroups" -> NoGroupsBody(entry, nav, preview, onCloseGallery)
        "groupTemplates" -> TemplatesBody(session, nav)
        "groupSetup" -> SetupBody(session, nav)
        "draft" -> GlobalV11Scroll { GlobalV11Centered("plan", "Continue your setup", "Your ${GlobalScreenCatalog.templateById[session.lastTemplate]?.name ?: "Group"} draft is not yet an active Moment.") {
            GlobalV11PrimaryButton("Resume setup", onClick = { nav.go("groupSetup") })
            GlobalV11PrimaryButton("Discard setup", onClick = { session.sheetTitle = "Discard setup?"; session.sheetKind = "discard"; nav.refresh() }, kind = GlobalV11Btn.Secondary)
        } }
        "inviteJoin" -> InviteJoinBody(session, nav, preview)
        "invitePreview" -> InvitePreviewBody(nav, preview)
        "invitePending" -> GlobalV11Scroll { GlobalV11Centered("clock", "Waiting for approval", "The organizer needs to approve your join request before you can access the Moment.") {
            if (preview) GlobalV11PrimaryButton("Simulate approval", onClick = { nav.go("joinSuccess") })
            GlobalV11PrimaryButton("Cancel request", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
        } }
        "inviteExpired" -> GlobalV11Scroll { GlobalV11Centered("invite", "This invitation has expired", "Ask the organizer for a new code or link.") {
            GlobalV11PrimaryButton("Try another code", onClick = { nav.go("inviteJoin") })
            GlobalV11PrimaryButton("Return to Group", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
        } }
        "inviteInvalid" -> GlobalV11Scroll { GlobalV11Centered("search", "We couldn’t find that invite", "Check the invitation code or ask the organizer for a new link.") {
            GlobalV11PrimaryButton("Try again", onClick = { nav.go("inviteJoin") })
            GlobalV11PrimaryButton("Back to Group", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
        } }
        "guestRSVP" -> GuestBody(session, nav)
        "guestConfirm" -> GlobalV11Scroll { GlobalV11Centered("check", "RSVP recorded", "Your response: ${session.guestAnswer}. This is a public guest preview, not a Momentra membership.") {
            GlobalV11PrimaryButton("View invitation", onClick = { nav.go("guestRSVP") })
        } }
        "joinSuccess" -> GlobalV11Scroll { GlobalV11Centered("check", "Welcome to the group.", if (preview) "Your preview membership is ready; role-based access will apply." else "Membership still requires organizer approval in production.") {
            GlobalV11PrimaryButton(if (preview) "Open trip" else "Return to Group", onClick = {
                if (preview) { session.createdTemplate = "trip"; session.createdName = "Weekend getaway"; nav.go("trip-Pulse") }
                else nav.go("noGroups")
            })
        } }
        "inviteRemoved" -> GlobalV11Scroll { GlobalV11Centered("secure", "You no longer have access", "This group membership was removed. Go back to your own moments.") {
            GlobalV11PrimaryButton("Return to Group", onClick = { nav.go("noGroups") })
        } }
        "groupEmpty" -> GroupEmptyBody(entry, session, nav)
        "recordEmpty" -> GlobalV11Scroll {
            GlobalV11Heading(entry.title, "GROUP · RECORDS")
            GlobalV11Centered(entry.art ?: "plan", entry.title, entry.copy.orEmpty()) {
                GlobalV11PrimaryButton(entry.cta ?: "Continue", onClick = { session.sheetTitle = entry.cta; session.sheetKind = "record"; nav.refresh() })
                GlobalV11PrimaryButton("Return to Group", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
            }
        }
        "appState" -> AppStateBody(entry, session, nav, preview, onUnlockPin, biometricAvailable, onSignOut)
        "toasts" -> ToastsBody(session, nav)
        "banners" -> BannersBody(session, nav)
        "dialogConfirm" -> DialogBody(nav)
        "settings" -> SettingsBody(entry, session, nav, preview, onSignOut, onCloseGallery)
        else -> Text("No composer for ${entry.screenId}", color = GlobalV11Tokens.Muted, modifier = Modifier.padding(24.dp))
    }
}

@Composable
private fun WelcomeBody(nav: GlobalV11Nav, preview: Boolean) {
    Column(
        Modifier.fillMaxSize().background(GlobalV11Tokens.PhoneBg).verticalScroll(rememberScrollState()).padding(horizontal = 22.dp, vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Image(painterResource(R.drawable.momentra_logo), "Momentra", Modifier.height(72.dp).widthIn(max = 172.dp), contentScale = ContentScale.Fit)
        GlobalV11Art("people", size = 185.dp)
        Text("Life is made of moments.", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 32.sp, textAlign = TextAlign.Center)
        Text("Keep your personal life, your people and your business moving together.", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp))
        Row(Modifier.fillMaxWidth().padding(vertical = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            WelcomeMetric("Personal", "Life & money", GlobalV11Tokens.Personal, Modifier.weight(1f))
            WelcomeMetric("Group", "Better together", GlobalV11Tokens.Group, Modifier.weight(1f))
            WelcomeMetric("Business", "Work & growth", GlobalV11Tokens.MintSoft, Modifier.weight(1f))
        }
        Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            GlobalV11PrimaryButton("Create your account", onClick = { nav.go("signup") })
            GlobalV11PrimaryButton("Sign in", onClick = { nav.go("signin") }, kind = GlobalV11Btn.Secondary)
            GlobalV11PrimaryButton("Explore preview", onClick = { nav.go("onIntro") }, kind = GlobalV11Btn.Ghost)
        }
        if (preview) {
            Text("Prototype only · no live sign-in.", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp, modifier = Modifier.padding(top = 10.dp))
        }
    }
}

@Composable
private fun WelcomeMetric(title: String, sub: String, color: Color, modifier: Modifier) {
    val icon = when (title) {
        "Group" -> "people"
        "Business" -> "moments"
        else -> "profile"
    }
    val shell = when (title) {
        "Personal" -> Color(0xFF1B4054)
        "Business" -> Color(0xFF1B3A34)
        else -> GlobalV11Tokens.IconShell
    }
    Column(modifier.clip(RoundedCornerShape(15.dp)).background(GlobalV11Tokens.Card).border(1.dp, Color(0xFF34495F), RoundedCornerShape(15.dp)).padding(12.dp)) {
        Box(Modifier.size(32.dp).clip(RoundedCornerShape(10.dp)).background(shell), contentAlignment = Alignment.Center) {
            GlobalV11Glyph(icon, color = color, size = 18.dp)
        }
        Spacer(Modifier.height(8.dp))
        Text(title, color = color, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 13.sp)
        Text(sub, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
    }
}

@Composable
private fun SignInBody(
    session: GlobalV11SessionState,
    nav: GlobalV11Nav,
    preview: Boolean,
    productionError: String?,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onEmailSignIn: () -> Unit,
    onGoogle: () -> Unit,
) {
    GlobalV11Scroll(Modifier.padding(horizontal = 6.dp)) {
        GlobalV11AuthTitle("secure", "Good to see you.", "Sign in to continue your moments.")
        GlobalV11Field("Email", session.email, onEmail, placeholder = "you@example.com", keyboardType = KeyboardType.Email)
        Spacer(Modifier.height(12.dp))
        GlobalV11Field("Password", session.password, onPassword, placeholder = "Your password", password = true, keyboardType = KeyboardType.Password)
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
            Text("Forgot password?", color = GlobalV11Tokens.Light, fontFamily = PlusJakartaSans, fontSize = 13.sp, modifier = Modifier.clickable { nav.go("forgot") }.padding(vertical = 8.dp))
        }
        if (!productionError.isNullOrBlank()) Text(productionError, color = GlobalV11Tokens.Error, fontFamily = PlusJakartaSans, fontSize = 13.sp)
        GlobalV11PrimaryButton("Sign in", onClick = {
            if (preview) nav.go("authSuccess") else onEmailSignIn()
        })
        ProviderRow(session, nav, preview, onGoogle)
        Spacer(Modifier.height(8.dp))
        GlobalV11PrimaryButton("New here? Create account", onClick = { nav.go("signup") }, kind = GlobalV11Btn.Ghost)
        if (preview) GlobalV11PrimaryButton("Try demo sign-in", onClick = { nav.go("authSuccess") }, kind = GlobalV11Btn.Secondary)
    }
}

@Composable
private fun ProviderRow(session: GlobalV11SessionState, nav: GlobalV11Nav, preview: Boolean, onGoogle: () -> Unit) {
    Text("or continue with", color = Color(0xFF9EB4C6), fontFamily = PlusJakartaSans, fontSize = 11.sp, modifier = Modifier.fillMaxWidth().padding(vertical = 10.dp), textAlign = TextAlign.Center)
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
        Box(Modifier.weight(1f)) {
            GlobalV11PrimaryButton("Google", onClick = {
                if (preview) { session.sheetTitle = "Continue with Google"; session.sheetKind = "provider"; nav.refresh() } else onGoogle()
            }, kind = GlobalV11Btn.Secondary, icon = null)
            Text("G", color = GlobalV11Tokens.Personal, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.align(Alignment.CenterStart).padding(start = 16.dp))
        }
        Box(Modifier.weight(1f)) {
            GlobalV11PrimaryButton("Apple", onClick = {
                session.sheetTitle = "Continue with Apple"
                session.sheetKind = "provider"
                nav.refresh()
            }, kind = GlobalV11Btn.Secondary, icon = null)
            Text("●", color = Color(0xFFE5EDF8), fontSize = 12.sp, modifier = Modifier.align(Alignment.CenterStart).padding(start = 18.dp))
        }
    }
}

@Composable
private fun SignUpBody(
    session: GlobalV11SessionState,
    nav: GlobalV11Nav,
    preview: Boolean,
    productionError: String?,
    onEmail: (String) -> Unit,
    onPassword: (String) -> Unit,
    onSignUp: (String, String, String) -> Unit,
) {
    GlobalV11Scroll(Modifier.padding(horizontal = 6.dp)) {
        GlobalV11AuthTitle("people", "Make room for more.", "Create one account for every context.")
        GlobalV11Field("Full name", session.name, { session.name = it; nav.refresh() }, placeholder = "Your name")
        Spacer(Modifier.height(10.dp))
        GlobalV11Field("Email", session.email, onEmail, placeholder = "you@example.com", keyboardType = KeyboardType.Email)
        Spacer(Modifier.height(10.dp))
        GlobalV11Field("Password", session.password, onPassword, placeholder = "At least 8 characters", password = true)
        Spacer(Modifier.height(10.dp))
        GlobalV11Field("Confirm password", session.confirm, { session.confirm = it; nav.refresh() }, placeholder = "Re-enter password", password = true)
        Spacer(Modifier.height(10.dp))
        Row(Modifier.fillMaxWidth().clickable { session.consent = !session.consent; nav.refresh() }, horizontalArrangement = Arrangement.spacedBy(9.dp)) {
            Text(if (session.consent) "☑" else "☐", color = GlobalV11Tokens.Gold)
            Text("I agree to the terms and privacy notice (${if (preview) "preview" else "required"}).", color = Color(0xFFBDD0E1), fontFamily = PlusJakartaSans, fontSize = 12.sp)
        }
        if (!productionError.isNullOrBlank()) Text(productionError, color = GlobalV11Tokens.Error, fontSize = 12.sp)
        Spacer(Modifier.height(10.dp))
        GlobalV11PrimaryButton("Create account", onClick = {
            if (session.name.isBlank() || session.password.length < 8 || session.password != session.confirm || !session.consent) {
                showToast(session, "validation", nav, "Check the highlighted fields", "Your input stays on this screen.")
                return@GlobalV11PrimaryButton
            }
            if (preview) nav.go("verify") else {
                onSignUp(session.name, session.email, session.password)
                nav.go("verify")
            }
        })
        ProviderRow(session, nav, preview, onGoogle = {})
        GlobalV11PrimaryButton("Already have an account? Sign in", onClick = { nav.go("signin") }, kind = GlobalV11Btn.Ghost)
    }
}

@Composable
private fun ForgotBody(
    session: GlobalV11SessionState,
    nav: GlobalV11Nav,
    preview: Boolean,
    productionError: String?,
    onEmail: (String) -> Unit,
    onSendReset: (String) -> Unit,
) {
    GlobalV11Scroll(Modifier.padding(horizontal = 6.dp)) {
        GlobalV11AuthTitle("invite", "Forgot your password?", "Enter the email associated with your account.")
        GlobalV11Field("Email address", session.email, onEmail, placeholder = "you@example.com", keyboardType = KeyboardType.Email)
        if (!productionError.isNullOrBlank()) Text(productionError, color = GlobalV11Tokens.Error, fontSize = 12.sp, modifier = Modifier.padding(top = 8.dp))
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton(if (preview) "Send reset link (preview)" else "Send reset link", onClick = {
            if (preview) nav.go("resetSent") else { onSendReset(session.email); nav.go("resetSent") }
        })
        GlobalV11PrimaryButton("Back to sign in", onClick = { nav.go("signin") }, kind = GlobalV11Btn.Ghost)
    }
}

@Composable
private fun ResetBody(
    session: GlobalV11SessionState,
    nav: GlobalV11Nav,
    preview: Boolean,
    onPassword: (String) -> Unit,
    onConfirmPassword: (String) -> Unit,
) {
    GlobalV11Scroll(Modifier.padding(horizontal = 6.dp)) {
        GlobalV11AuthTitle("secure", "Set a new password", "Use a strong password. This screen simulates a valid reset link.")
        GlobalV11Field("Password", session.password, onPassword, password = true, placeholder = "At least 8 characters")
        Spacer(Modifier.height(10.dp))
        GlobalV11Field("Confirm password", session.confirm, { session.confirm = it; nav.refresh() }, password = true, placeholder = "Re-enter password")
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton("Reset password", onClick = {
            if (session.password.length < 8 || session.password != session.confirm) {
                showToast(session, "validation", nav); return@GlobalV11PrimaryButton
            }
            if (!preview) onConfirmPassword(session.password)
            nav.go("signin")
            showToast(session, "success", nav, "Password reset preview", "No real password changed.")
        })
    }
}

@Composable
private fun IntroBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    val data = listOf(
        Triple("money", "Personal", "Take care of your money, wellbeing and everyday plans."),
        Triple("people", "Group", "Bring people, costs, plans and memories together."),
        Triple("goal", "Business", "Run your business in moments, from work to results."),
    )[session.onStep.coerceIn(0, 2)]
    val color = listOf(GlobalV11Tokens.Personal, GlobalV11Tokens.Group, GlobalV11Tokens.MintSoft)[session.onStep.coerceIn(0, 2)]
    GlobalV11Scroll {
        GlobalV11Stepper(3, session.onStep + 1)
        Box(Modifier.fillMaxWidth().height(225.dp).clip(RoundedCornerShape(22.dp)).background(GlobalV11Tokens.AuthIllustrationBrush), contentAlignment = Alignment.Center) {
            GlobalV11Art(data.first, size = 164.dp)
        }
        Text(data.second.uppercase(), color = color, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 10.sp, modifier = Modifier.padding(top = 12.dp))
        Text("One life. More moments.", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 28.sp, modifier = Modifier.padding(top = 7.dp))
        Text(data.third, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 14.sp, modifier = Modifier.padding(top = 8.dp, bottom = 16.dp))
        GlobalV11PrimaryButton(if (session.onStep == 2) "Get started" else "Continue", onClick = {
            if (session.onStep == 2) nav.go("onProfile") else { session.onStep++; nav.refresh() }
        })
        Spacer(Modifier.height(8.dp))
        GlobalV11PrimaryButton("Skip introduction", onClick = { nav.go("onProfile") }, kind = GlobalV11Btn.Ghost)
    }
}

@Composable
private fun ProfileBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Stepper(6, 1)
        GlobalV11AuthTitle("people", "What should we call you?", "Set up your profile. You can update it later.")
        GlobalV11Field("Display name", session.name, { session.name = it; nav.refresh() }, placeholder = "Your name")
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton("Continue", onClick = {
            if (session.name.isBlank()) showToast(session, "validation", nav, "Enter your name", "Display name is required.")
            else nav.go("onRegion")
        })
    }
}

@Composable
private fun RegionBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Stepper(6, 2)
        GlobalV11AuthTitle("goal", "Make it local.", "Choose your region and display preferences.")
        GlobalV11SelectRow("Country", session.country, listOf("India", "United States", "United Kingdom", "Germany", "Australia", "Other")) { session.country = it; nav.refresh() }
        GlobalV11SelectRow("Base currency", session.currency, listOf("INR", "USD", "EUR", "GBP", "AUD", "CAD", "AED", "SGD")) { session.currency = it; nav.refresh() }
        GlobalV11SelectRow("Time zone", session.timezone, listOf("Asia/Kolkata", "UTC", "America/New_York", "Europe/London", "Europe/Berlin", "Australia/Sydney")) { session.timezone = it; nav.refresh() }
        GlobalV11SelectRow("Language", session.language, listOf("English", "Hindi", "Telugu", "German")) { session.language = it; nav.refresh() }
        GlobalV11PrimaryButton("Continue", onClick = { nav.go("onContext") })
    }
}

@Composable
private fun ContextBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Stepper(6, 3)
        GlobalV11AuthTitle("people", "Where would you like to start?", "Switch contexts anytime from the top bar.")
        listOf(
            Triple("Personal", "money", "Life, money and wellbeing"),
            Triple("Group", "people", "Plans, expenses and memories with people"),
            Triple("Business", "goal", "Company, operations and growth"),
        ).forEach { (name, art, copy) ->
            val color = when (name) {
                "Personal" -> GlobalV11Tokens.Personal
                "Business" -> GlobalV11Tokens.Business
                else -> GlobalV11Tokens.Group
            }
            Row(
                Modifier.fillMaxWidth().padding(vertical = 4.dp).clip(RoundedCornerShape(15.dp)).background(GlobalV11Tokens.Card)
                    .border(1.dp, GlobalV11Tokens.Line, RoundedCornerShape(15.dp))
                    .clickable { session.startContext = name; nav.go("onNotice") }
                    .padding(13.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                GlobalV11Art(art, size = 58.dp)
                Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text(name, color = color, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text(copy, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp)
                }
                Text("›", color = GlobalV11Tokens.Muted)
            }
        }
    }
}

@Composable
private fun NoticeBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Stepper(6, 4)
        GlobalV11AuthTitle("bell", "Stay in the loop.", "Get useful reminders, invitations and important updates.")
        GlobalV11Notice("info", "You’re in control", "Set notification preferences for each context.")
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton("Enable notification preview", onClick = { session.notifications = true; nav.go("onSecurity") })
        Spacer(Modifier.height(8.dp))
        GlobalV11PrimaryButton("Not now", onClick = { session.notifications = false; nav.go("onSecurity") }, kind = GlobalV11Btn.Secondary)
    }
}

@Composable
private fun SecurityOnboardBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Stepper(6, 5)
        GlobalV11AuthTitle("secure", "Your moments stay yours.", "Use the device’s secure authentication when supported.")
        GlobalV11RowList {
            GlobalV11ToggleRow("Biometric unlock preview", "Face or fingerprint on supported devices", session.biometric) { session.biometric = !session.biometric; nav.refresh() }
            GlobalV11ToggleRow("App lock PIN preview", "Additional local protection", session.pinPref) { session.pinPref = !session.pinPref; nav.refresh() }
        }
        Text("These switches preview preferences only; no actual device security is enabled.", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp, modifier = Modifier.padding(vertical = 10.dp))
        GlobalV11PrimaryButton("Continue", onClick = { nav.go("onDone") })
        Spacer(Modifier.height(8.dp))
        GlobalV11PrimaryButton("Set up later", onClick = { nav.go("onDone") }, kind = GlobalV11Btn.Ghost)
    }
}

@Composable
private fun NoGroupsBody(entry: GlobalScreenEntry, nav: GlobalV11Nav, preview: Boolean, onCloseGallery: (() -> Unit)?) {
    val tab = entry.tab ?: "Pulse"
    val data = when (tab) {
        "Moments" -> listOf("plan", "No Group Moments yet.", "Create a shared Moment or join one with an invitation.", "Your moments will appear here.")
        "Add" -> listOf("purchase", "Choose a Moment first.", "Quick Adds need an active Group Moment. Create one or join a shared group before recording expenses, tasks or contributions.", "Quick Adds will be available after joining.")
        "Life" -> listOf("clock", "Nothing to coordinate yet.", "Your group tasks, announcements, upcoming plans and activity will appear once you join or create a Moment.", "No upcoming group activities.")
        "Memory" -> listOf("memory", "Your shared story starts here.", "Create or join a Moment to collect memories, milestones and stories together.", "No shared memories yet.")
        else -> listOf("people", "Make something happen together.", "Create a trip, plan a celebration, live together or pursue a shared goal.", "Your next moment starts here.")
    }
    GlobalV11Scroll {
        GlobalV11Heading(
            if (tab == "Pulse") "Better together." else tab,
            "GROUP · ${if (tab == "Pulse") "YOUR PEOPLE, YOUR PLANS" else tab.uppercase()}",
            onSettings = { nav.go("settings-settings") },
        )
        GlobalV11Hero(data[0], "NO GROUP MOMENTS", data[1], data[2])
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton("Create a Group Moment", onClick = { nav.go("groupTemplates") })
        Spacer(Modifier.height(8.dp))
        GlobalV11PrimaryButton("Join with invite code / QR", onClick = { nav.go("inviteJoin") }, kind = GlobalV11Btn.Secondary)
        Text(
            when (tab) {
                "Add" -> "What you’ll be able to add"
                "Moments" -> "Choose how to start"
                "Memory" -> "Your shared memories"
                "Life" -> "Your Group life"
                else -> "Find your kind of moment"
            },
            color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.padding(top = 18.dp, bottom = 9.dp),
        )
        if (tab == "Pulse" || tab == "Moments") {
            listOf(
                listOf("Shared Experiences", "trip", "Trips, weddings, celebrations and offsites"),
                listOf("Shared Living", "living", "Flatmates, family, co-living and custom"),
                listOf("Shared Pursuits", "goal", "Shared purchases and goals"),
                listOf("Community", "people", "Activities and people who matter"),
            ).chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    row.forEach { x ->
                        Column(
                            Modifier.weight(1f).clip(RoundedCornerShape(15.dp)).background(Color(0xFF17283B))
                                .border(1.dp, Color(0xFF33465E), RoundedCornerShape(15.dp))
                                .clickable { nav.go("groupTemplates") }.padding(12.dp),
                        ) {
                            GlobalV11Art(x[1], size = 68.dp, modifier = Modifier.align(Alignment.End))
                            Text(x[0], color = Color(0xFFF1F4FC), fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Text(x[2], color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                        }
                    }
                }
                Spacer(Modifier.height(9.dp))
            }
        } else if (tab == "Add") {
            GlobalV11RowList {
                listOf("Expense", "Contribution", "Plan", "Memory").forEach { x ->
                    Row(Modifier.fillMaxWidth().alpha(0.65f).padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text(x, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                        Text("Requires an active Group Moment", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                    }
                }
            }
        } else {
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(Color(0xFF142337)).border(1.dp, Color(0xFF5D4636), RoundedCornerShape(18.dp)).padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                GlobalV11Art(data[0], size = 132.dp)
                Text(data[3], color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 17.sp, textAlign = TextAlign.Center)
                Text("Nothing is missing—this is your first step.", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 12.sp, textAlign = TextAlign.Center)
            }
        }
        if (preview) {
            Spacer(Modifier.height(12.dp))
            GlobalV11PrimaryButton("Explore all screen states", onClick = { onCloseGallery?.invoke() }, kind = GlobalV11Btn.Ghost)
        }
    }
}

@Composable
private fun TemplatesBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Heading("What are you planning?", "GROUP · NEW MOMENT")
        GlobalV11Hero("people", "YOUR PEOPLE", "Start together", "Choose a template to get the right tools.")
        listOf("Shared Experiences", "Shared Living", "Shared Pursuits", "Community").forEach { family ->
            Text(family, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.padding(top = 18.dp, bottom = 9.dp))
            GlobalScreenCatalog.templates.filter { it.family == family }.chunked(2).forEach { row ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    row.forEach { t ->
                        Column(
                            Modifier.weight(1f).clip(RoundedCornerShape(15.dp)).background(Color(0xFF17283B))
                                .border(1.dp, Color(0xFF33465E), RoundedCornerShape(15.dp))
                                .clickable {
                                    session.lastTemplate = t.id
                                    session.setupStep = 0
                                    session.setupName = ""; session.setupPeople = ""; session.setupBudget = ""
                                    session.draftSaved = false
                                    nav.go("groupSetup")
                                }.padding(12.dp),
                        ) {
                            GlobalV11Art(t.art, size = 68.dp, modifier = Modifier.align(Alignment.End))
                            Text(t.name, color = Color(0xFFF1F4FC), fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Text(t.desc, color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 11.sp)
                        }
                    }
                    if (row.size == 1) Spacer(Modifier.weight(1f))
                }
                Spacer(Modifier.height(9.dp))
            }
        }
    }
}

@Composable
private fun SetupBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    val t = GlobalScreenCatalog.templateById[session.lastTemplate] ?: GlobalScreenCatalog.templates.first()
    GlobalV11Scroll {
        GlobalV11Stepper(3, session.setupStep + 1)
        GlobalV11Hero(
            t.art,
            "STEP ${session.setupStep + 1} OF 3 · ${t.name}",
            listOf("Give it a name", "Bring your people", "Review your Moment")[session.setupStep],
            listOf("Create a shared space.", "Invite people now or later.", "Start with the basics; adjust anytime.")[session.setupStep],
        )
        Spacer(Modifier.height(12.dp))
        when (session.setupStep) {
            0 -> GlobalV11Field("Moment name", session.setupName, { session.setupName = it; nav.refresh() }, placeholder = "e.g. My ${t.name}")
            1 -> {
                GlobalV11Field("People (optional)", session.setupPeople, { session.setupPeople = it; nav.refresh() }, placeholder = "Names separated by commas")
                Spacer(Modifier.height(10.dp))
                GlobalV11Field("Budget / target (optional)", session.setupBudget, { session.setupBudget = it; nav.refresh() }, keyboardType = KeyboardType.Number, placeholder = "Not set")
            }
            else -> Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).border(1.dp, Color(0xFF334A60), RoundedCornerShape(16.dp)).padding(13.dp)) {
                Text("NAME", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                Text(session.setupName.ifBlank { "Untitled" }, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text(t.name, color = GlobalV11Tokens.Muted, fontSize = 12.sp)
                Text("People: ${session.setupPeople.ifBlank { "Invite later" }}", color = GlobalV11Tokens.Text, modifier = Modifier.padding(top = 10.dp))
                Text("Budget: ${session.setupBudget.ifBlank { "Not set" }}", color = GlobalV11Tokens.Text)
            }
        }
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton(if (session.setupStep == 2) "Create preview Moment" else "Continue", onClick = {
            if (session.setupStep == 0 && session.setupName.isBlank()) {
                showToast(session, "validation", nav, "Name required", "Enter a name for your Moment.")
                return@GlobalV11PrimaryButton
            }
            if (session.setupStep < 2) { session.setupStep++; nav.refresh() }
            else {
                session.createdTemplate = session.lastTemplate
                session.createdName = session.setupName
                session.draftSaved = false
                nav.go("${session.lastTemplate}-Pulse")
                showToast(session, "success", nav, "Moment created", "Your preview Moment is ready.")
            }
        })
        Spacer(Modifier.height(8.dp))
        GlobalV11PrimaryButton("Save setup draft", onClick = { session.draftSaved = true; nav.go("groupDraft"); showToast(session, "success", nav, "Draft saved", "Resume or discard it from the draft screen.") }, kind = GlobalV11Btn.Secondary)
        Spacer(Modifier.height(8.dp))
        if (session.setupStep > 0) GlobalV11PrimaryButton("Back", onClick = { session.setupStep--; nav.refresh() }, kind = GlobalV11Btn.Ghost)
        else GlobalV11PrimaryButton("Choose another template", onClick = { nav.go("groupTemplates") }, kind = GlobalV11Btn.Ghost)
    }
}

@Composable
private fun InviteJoinBody(session: GlobalV11SessionState, nav: GlobalV11Nav, preview: Boolean) {
    GlobalV11Scroll {
        GlobalV11AuthTitle("invite", "Join your people", "Use an invite code, link or QR from a group organizer.")
        GlobalV11Field("Invite code or link", session.inviteCode, { session.inviteCode = it; nav.refresh() }, placeholder = if (preview) "Try DEMO2026 or EXPIRED" else "Enter invite code")
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton("Preview invitation", onClick = {
            val v = session.inviteCode.trim()
            when {
                v.isEmpty() -> showToast(session, "validation", nav, "Enter an invitation code.", "Code is required.")
                v.contains("expired", ignoreCase = true) -> nav.go("inviteExpired")
                preview && (v.equals("GOA2026", true) || v.equals("DEMO2026", true) || v.startsWith("http")) -> nav.go("invitePreview")
                !preview && v.isNotBlank() -> nav.go("invitePreview")
                else -> nav.go("inviteInvalid")
            }
        })
        Spacer(Modifier.height(8.dp))
        if (preview) GlobalV11PrimaryButton("Scan QR (preview)", onClick = { session.inviteCode = "DEMO2026"; nav.go("invitePreview") }, kind = GlobalV11Btn.Secondary)
        Spacer(Modifier.height(10.dp))
        GlobalV11Notice("info", "Your access is private", "Joining a group requires a valid invitation or organizer approval.")
    }
}

@Composable
private fun InvitePreviewBody(nav: GlobalV11Nav, preview: Boolean) {
    GlobalV11Scroll {
        GlobalV11Heading("You’re invited", "GROUP INVITATION")
        GlobalV11Hero("trip", if (preview) "DEMO INVITATION" else "INVITATION", "Weekend getaway", "Invited by the organizer · Member")
        Column(Modifier.fillMaxWidth().padding(top = 12.dp).clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp)) {
            Text("What you can access", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.SemiBold)
            Text("Shared trip plans and records allowed for the member role.", color = GlobalV11Tokens.Muted, fontSize = 13.sp)
        }
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton("Join this Moment", onClick = { nav.go("joinSuccess") })
        Spacer(Modifier.height(8.dp))
        GlobalV11PrimaryButton("Request approval instead", onClick = { nav.go("invitePending") }, kind = GlobalV11Btn.Secondary)
        Spacer(Modifier.height(8.dp))
        GlobalV11PrimaryButton("Decline", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Ghost)
    }
}

@Composable
private fun GuestBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Heading("You’re invited!", "PUBLIC RSVP")
        GlobalV11Hero("party", "CELEBRATION", "A celebration together", "Saturday · Invitation preview")
        Spacer(Modifier.height(12.dp))
        GlobalV11Field("Guest name", session.guestName, { session.guestName = it; nav.refresh() }, placeholder = "Your name")
        Spacer(Modifier.height(10.dp))
        GlobalV11SelectRow("Your RSVP", session.guestAnswer, listOf("Coming", "Maybe", "Not coming")) { session.guestAnswer = it; nav.refresh() }
        GlobalV11Field("Dietary preference (optional)", session.guestFood, { session.guestFood = it; nav.refresh() }, placeholder = "Any requirements?")
        Spacer(Modifier.height(12.dp))
        GlobalV11PrimaryButton("Submit RSVP", onClick = {
            if (session.guestName.isBlank()) showToast(session, "validation", nav, "Enter your name", "Guest name is required.")
            else nav.go("guestConfirm")
        })
        Spacer(Modifier.height(10.dp))
        GlobalV11Notice("info", "No login required", "This public link only records RSVP. It does not grant access to the group.")
    }
}

@Composable
private fun GroupEmptyBody(entry: GlobalScreenEntry, session: GlobalV11SessionState, nav: GlobalV11Nav) {
    val t = GlobalScreenCatalog.templateById[entry.template] ?: return
    val name = if (session.createdTemplate == t.id) session.createdName ?: "Your ${t.name}" else "Your ${t.name}"
    val tab = entry.tab ?: "Pulse"
    GlobalV11Scroll {
        when (tab) {
            "Pulse" -> {
                GlobalV11Heading(name, "${t.name.uppercase()} · GET STARTED", onSettings = { nav.go("settings-settings") })
                GlobalV11Hero(t.art, "FIRST STEPS", t.pulse, t.first)
                Spacer(Modifier.height(12.dp))
                GlobalV11PrimaryButton(t.action, onClick = { session.sheetTitle = t.action; session.sheetKind = "record"; nav.refresh() })
                Spacer(Modifier.height(12.dp))
                t.metrics.chunked(2).forEach { row ->
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                        row.forEachIndexed { idx, m ->
                            val i = t.metrics.indexOf(m)
                            Column(Modifier.weight(1f).clip(RoundedCornerShape(15.dp)).background(GlobalV11Tokens.Card).border(1.dp, Color(0xFF34495F), RoundedCornerShape(15.dp)).padding(12.dp)) {
                                Text(m, color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                                Text(if (i == 0) session.setupBudget.takeIf { it.isNotBlank() }?.let { "₹$it" } ?: "Not set" else if (i == 1) "0" else "—", color = GlobalV11Tokens.Light, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                                Text(if (i == 0) "Set a target when ready" else if (i == 1) "Invite people" else "No records yet", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                            }
                        }
                        if (row.size == 1) Spacer(Modifier.weight(1f))
                    }
                    Spacer(Modifier.height(9.dp))
                }
                Text("Next steps", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.padding(vertical = 9.dp))
                GlobalV11RowList {
                    GlobalV11ListRow("Invite people", "Share access with the people involved") { nav.go("inviteJoin") }
                    GlobalV11ListRow("Add your first plan", "Get organized with a task or activity") { session.sheetTitle = "Add task"; session.sheetKind = "record"; nav.refresh() }
                    GlobalV11ListRow("Add budget or target", "Optional; configure anytime") { session.sheetTitle = "Set budget"; session.sheetKind = "record"; nav.refresh() }
                }
            }
            "Moments", "Add" -> {
                GlobalV11Heading(if (tab == "Add") "Make your next move." else "All parts of your moment.", "${t.name.uppercase()} · ${tab.uppercase()}", onSettings = { nav.go("settings-settings") })
                GlobalV11Hero(t.art, "YOUR MOMENT", if (tab == "Add") "What would you like to add?" else "Start building your moment.", if (tab == "Add") "Choose a record type to start." else "Open a module to add your first record.")
                Text(if (tab == "Add") "Quick Adds" else "Manage your Moment", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 16.sp, modifier = Modifier.padding(top = 18.dp, bottom = 9.dp))
                GlobalV11RowList {
                    t.modules.forEach { (title, _, cta) ->
                        GlobalV11ListRow(if (tab == "Add") cta else title, if (tab == "Add") "Create a preview record" else "No records yet") {
                            session.sheetTitle = cta; session.sheetKind = "record"; nav.refresh()
                        }
                    }
                }
            }
            "Life" -> {
                GlobalV11Heading("Life together.", "${t.name.uppercase()} · LIFE", onSettings = { nav.go("settings-settings") })
                GlobalV11Centered("clock", "Nothing on the timeline yet", "Plans, reminders, announcements and recent activity will appear here as you start your Moment.") {
                    GlobalV11PrimaryButton("Add a task", onClick = { session.sheetTitle = "Add task"; session.sheetKind = "record"; nav.refresh() })
                }
                if (session.localRecords.isNotEmpty()) {
                    Text("Preview activity", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 9.dp))
                    GlobalV11RowList {
                        session.localRecords.forEach { (action, desc) ->
                            GlobalV11ListRow(desc, action) { showToast(session, "info", nav, "Local preview record", "No backend record was created.") }
                        }
                    }
                }
                Text("Upcoming", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 9.dp))
                Text("No scheduled activities.", color = GlobalV11Tokens.Muted, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp))
            }
            else -> {
                GlobalV11Heading("Your story.", "GROUP · MEMORY", onSettings = { nav.go("settings-settings") })
                GlobalV11Centered("memory", "No memories yet", "Add a photo note, milestone or shared memory when the moment happens.") {
                    GlobalV11PrimaryButton("Add a memory", onClick = { session.sheetTitle = "Add memory"; session.sheetKind = "record"; nav.refresh() })
                }
                if (t.family == "Shared Living") {
                    Text("Week and month comparisons", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 9.dp))
                    GlobalV11Notice("info", "Not enough history", "Complete two comparable periods before showing changes.")
                }
                Text("Saved stories", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 9.dp))
                Text("Stories will become available from recorded activity.", color = GlobalV11Tokens.Muted, modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp))
            }
        }
    }
}

@Composable
private fun AppStateBody(
    entry: GlobalScreenEntry,
    session: GlobalV11SessionState,
    nav: GlobalV11Nav,
    preview: Boolean,
    onUnlockPin: (String) -> Unit,
    biometricAvailable: Boolean,
    onSignOut: (() -> Unit)?,
) {
    val key = entry.state ?: return
    when (key) {
        "splash" -> Column(Modifier.fillMaxSize().background(GlobalV11Tokens.PhoneBg), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            Image(painterResource(R.drawable.momentra_logo), "Momentra", Modifier.height(160.dp).widthIn(max = 240.dp), contentScale = ContentScale.Fit)
            Spacer(Modifier.height(16.dp))
            GlobalV11Spinner()
            Text("Opening your workspace securely…", color = GlobalV11Tokens.Muted, fontFamily = PlusJakartaSans, fontSize = 13.sp, modifier = Modifier.padding(top = 12.dp))
            if (preview) GlobalV11PrimaryButton("Continue to welcome", onClick = { nav.go("welcome") }, kind = GlobalV11Btn.Ghost, modifier = Modifier.padding(24.dp))
        }
        "loadPersonal", "loadGroup", "loadBusiness" -> GlobalV11Scroll {
            GlobalV11Heading("Pulse", "${(entry.ctx ?: "Group").uppercase()} · LOADING")
            GlobalV11Skeleton()
            Spacer(Modifier.height(12.dp))
            GlobalV11PrimaryButton("Finish loading", onClick = { nav.go(if (entry.ctx == "Group" || entry.ctx == null) "noGroups" else "noGroups") }, kind = GlobalV11Btn.Secondary)
        }
        "refresh", "saving", "upload", "sync", "queued" -> GlobalV11Scroll {
            GlobalV11Heading(entry.title, "APP STATUS")
            if (key == "refresh") {
                GlobalV11Notice("info", "Refreshing…", "Last visible records remain available.")
                Column(Modifier.fillMaxWidth().padding(top = 12.dp).clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp)) {
                    Text("CACHED GROUP SUMMARY", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                    Text("Your Group Moments", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text("Showing last available view.", color = GlobalV11Tokens.Muted, fontSize = 13.sp)
                }
            } else {
                GlobalV11Centered(if (key == "upload") "document" else if (key == "queued") "clock" else "plan", entry.copy.orEmpty(), when (key) {
                    "saving" -> "Don’t close this screen until the local preview finishes."
                    "upload" -> "A determinate bar comes from actual file progress in production."
                    "sync" -> "Checking changes that were queued while offline."
                    else -> "This change is not posted yet. It will be checked when connectivity returns."
                }) {
                    if (key == "saving" || key == "sync") GlobalV11Spinner()
                    if (key == "upload" || key == "sync") GlobalV11Progress(session.progress, "${(session.progress * 100).toInt()}%")
                    if (key == "queued") {
                        Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp)) {
                            Text("1 change awaiting sync", color = GlobalV11Tokens.Text, fontWeight = FontWeight.Bold)
                            Text("No confirmed record yet", color = GlobalV11Tokens.Muted, fontSize = 12.sp)
                        }
                    }
                    GlobalV11PrimaryButton(entry.cta.orEmpty(), onClick = {
                        when (key) {
                            "upload", "sync" -> { session.progress = 1f; showToast(session, if (key == "sync") "syncSuccess" else "upload", nav); nav.refresh() }
                            "queued" -> nav.go("state-sync")
                            else -> { nav.go("noGroups"); showToast(session, "success", nav, "Preview complete", "No backend action was performed.") }
                        }
                    })
                    GlobalV11PrimaryButton("Cancel preview", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
                }
            }
            if (key == "refresh") {
                Spacer(Modifier.height(12.dp))
                GlobalV11PrimaryButton(entry.cta.orEmpty(), onClick = { nav.go("noGroups"); showToast(session, "success", nav, "Preview complete", "No backend action was performed.") })
                GlobalV11PrimaryButton("Cancel preview", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
            }
        }
        "notifications" -> GlobalV11Scroll {
            GlobalV11Heading("Notifications", "APP · UPDATES")
            GlobalV11Notice("purple", "IMPORTANT ANNOUNCEMENT · NEW", "Workshop tracks are ready · Team Offsite", dismissible = true)
            Text("Today", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 9.dp))
            GlobalV11RowList {
                GlobalV11ListRow("Team Offsite · Announcement", "Check your agenda before departure.") { session.sheetTitle = "Workshop tracks are ready"; session.sheetKind = "generic"; nav.refresh() }
                GlobalV11ListRow("Flat 4B · Bill reminder", "Rent due tomorrow.") { nav.go("empty-plan") }
                GlobalV11ListRow("Trip · Invitation", "You have an invitation pending.") { nav.go("invitePreview") }
                GlobalV11ListRow("Account · Security", "Review your sign-in preferences.") { nav.go("settings-security") }
            }
            Spacer(Modifier.height(12.dp))
            GlobalV11PrimaryButton("Mark all read", onClick = { nav.go("state-noNotifications"); showToast(session, "success", nav, "Notifications marked read", "Demo only.") })
            Spacer(Modifier.height(8.dp))
            GlobalV11PrimaryButton("Notification settings", onClick = { nav.go("settings-notificationSettings") }, kind = GlobalV11Btn.Secondary)
        }
        "validation" -> GlobalV11Scroll {
            GlobalV11Heading("Add expense", "FORM VALIDATION")
            GlobalV11Notice("error", "Review required information", "Correct the description and amount before saving.")
            Spacer(Modifier.height(10.dp))
            GlobalV11Field("Description", session.recordDesc, { session.recordDesc = it; nav.refresh() }, placeholder = "What was it for?", error = "Enter an expense description.")
            Spacer(Modifier.height(10.dp))
            GlobalV11Field("Amount", if (session.recordAmount.isBlank()) "0" else session.recordAmount, { session.recordAmount = it; nav.refresh() }, keyboardType = KeyboardType.Number, error = "Amount must be greater than zero.")
            Spacer(Modifier.height(12.dp))
            GlobalV11PrimaryButton("Save", onClick = { showToast(session, "validation", nav) })
        }
        "syncConflict" -> GlobalV11Scroll {
            GlobalV11Heading("Review conflict", "CHANGES NEED REVIEW")
            GlobalV11Notice("warn", "Two versions detected", "Compare your draft with the updated record; choose deliberately.")
            Spacer(Modifier.height(8.dp))
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp)) {
                Text("YOUR DRAFT", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                Text("Dinner expense · ₹1,250", color = GlobalV11Tokens.Text, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text("Local pending change", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
            }
            Spacer(Modifier.height(8.dp))
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp)) {
                Text("LATEST VERSION", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                Text("Dinner expense · ₹1,500", color = GlobalV11Tokens.Text, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text("Other member updated the amount", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
            }
            Spacer(Modifier.height(12.dp))
            GlobalV11PrimaryButton("Review latest version", onClick = { showToast(session, "info", nav, "Latest version selected", "Demo record only.") })
            Spacer(Modifier.height(8.dp))
            GlobalV11PrimaryButton("Keep draft for review", onClick = { showToast(session, "warning", nav, "Draft retained", "No record overwritten.") }, kind = GlobalV11Btn.Secondary)
        }
        "partial" -> GlobalV11Scroll {
            GlobalV11Heading("Some details are unavailable", "APP · PARTIAL DATA")
            GlobalV11Notice("warn", "Could not load every section", "Showing available demo details. Money values remain unavailable.")
            Column(Modifier.fillMaxWidth().padding(top = 8.dp).clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp)) {
                Text("AVAILABLE", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                Text("Your plans", color = GlobalV11Tokens.Text, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text("2 demo tasks", color = GlobalV11Tokens.Text)
            }
            Column(Modifier.fillMaxWidth().padding(top = 8.dp).clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp)) {
                Text("UNAVAILABLE", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                Text("Money summary", color = GlobalV11Tokens.Text, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                Text("Retry to load the balance; no amount is assumed.", color = GlobalV11Tokens.Muted)
            }
            Spacer(Modifier.height(12.dp))
            GlobalV11PrimaryButton("Retry missing details", onClick = { nav.go("state-loadGroup") })
            Spacer(Modifier.height(8.dp))
            GlobalV11PrimaryButton("Back", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
        }
        "discard", "delete", "logout" -> GlobalV11Scroll {
            GlobalV11Heading(entry.title, "CONFIRMATION")
            GlobalV11Hero("document", "CONFIRM", entry.copy.orEmpty(), when (key) {
                "logout" -> "Your protected workspace will close."
                "delete" -> "This removes only the preview draft."
                else -> "Your unsaved changes will be lost."
            }, dark = true)
            Spacer(Modifier.height(12.dp))
            GlobalV11PrimaryButton(entry.cta.orEmpty(), onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Secondary)
            Spacer(Modifier.height(8.dp))
            GlobalV11PrimaryButton(
                when (key) { "logout" -> if (preview) "Sign out in preview" else "Sign out"; "delete" -> "Delete demo draft"; else -> "Discard draft" },
                onClick = {
                    if (key == "logout") {
                        if (!preview) onSignOut?.invoke()
                        nav.go("welcome")
                        showToast(session, "info", nav, "Signed out", if (preview) "No live session changed." else "Signed out of Momentra.")
                    } else {
                        nav.go("noGroups")
                        showToast(session, "deleted", nav)
                    }
                },
                kind = GlobalV11Btn.Danger,
            )
        }
        "saveFailed" -> GlobalV11Scroll {
            GlobalV11Heading("Couldn’t save", "APP · RETRY")
            GlobalV11Notice("error", "Your changes weren’t saved", "The draft stays here so you can try again without re-entering it.")
            Spacer(Modifier.height(10.dp))
            GlobalV11Field("Description", session.recordDesc.ifBlank { "Shared groceries" }, { session.recordDesc = it; nav.refresh() })
            Spacer(Modifier.height(10.dp))
            GlobalV11Field("Amount", session.recordAmount.ifBlank { "850" }, { session.recordAmount = it; nav.refresh() }, keyboardType = KeyboardType.Number)
            Spacer(Modifier.height(12.dp))
            GlobalV11PrimaryButton("Retry save", onClick = { showToast(session, "error", nav) })
            Spacer(Modifier.height(8.dp))
            GlobalV11PrimaryButton("Keep draft", onClick = { nav.go("groupDraft") }, kind = GlobalV11Btn.Secondary)
        }
        "deviceLock" -> GlobalV11Scroll {
            GlobalV11Centered("secure", "Welcome back", if (preview) "Preview your PIN or biometric unlock screen. No actual device authorization is requested." else "Enter your PIN to continue.") {
                if (!preview) {
                    GlobalV11Field("PIN", session.pin, { session.pin = it; nav.refresh() }, password = true, keyboardType = KeyboardType.NumberPassword)
                    GlobalV11PrimaryButton("Unlock", onClick = { onUnlockPin(session.pin) })
                    if (biometricAvailable) GlobalV11PrimaryButton("Use biometric", onClick = { onUnlockPin(session.pin) }, kind = GlobalV11Btn.Secondary)
                } else {
                    GlobalV11PrimaryButton("Simulate unlock", onClick = { nav.go("authSuccess") })
                    GlobalV11PrimaryButton("Sign in with email", onClick = { nav.go("signin") }, kind = GlobalV11Btn.Secondary)
                }
            }
        }
        else -> {
            val copy = mapOf(
                "offline" to "Your last available view may be out of date. Changes can be queued only if supported.",
                "noResults" to "Try a different query or clear your filters.",
                "noNotifications" to "You’ll see invitations, activity updates and reminders here.",
                "permission" to "We need permission only when you choose a feature that requires it. Manual entry is still available.",
                "readOnly" to "Your role can view this Moment but cannot add or modify records here.",
                "restricted" to "Ask your organizer or workspace administrator for access.",
                "notFound" to "This record may have been moved, deleted or no longer be visible to you.",
                "archived" to "Your history is available, but adding new activity is disabled.",
                "completed" to "Your completed Moment is ready to revisit in Memory.",
                "networkError" to "Check your connection. Your input will remain available.",
                "serverError" to "Try again. Your draft is retained where possible.",
                "maintenance" to "The service is temporarily unavailable. Check again later.",
                "updateAvailable" to "Update when convenient. You can continue with this compatible version.",
                "updateRequired" to "A compatible version is needed to continue safely.",
            )[key] ?: entry.functionalRule
            val art = when (entry.art) { "warning" -> "secure"; "logo" -> "people"; else -> entry.art ?: "people" }
            GlobalV11Scroll {
                GlobalV11Centered(art, entry.copy.orEmpty(), copy) {
                    GlobalV11PrimaryButton(entry.cta.orEmpty(), onClick = {
                        when (key) {
                            "offline" -> nav.go("state-sync")
                            "noResults" -> nav.go("noGroups")
                            "noNotifications" -> nav.go("settings-notificationSettings")
                            "permission" -> nav.go("settings-security")
                            "readOnly", "restricted", "updateAvailable" -> nav.go("noGroups")
                            "notFound" -> nav.back()
                            "archived", "completed" -> nav.go("noGroups-Memory")
                            "networkError", "serverError" -> nav.go("state-loadGroup")
                            "maintenance" -> showToast(session, "info", nav, "Still unavailable", "This is a maintenance preview.")
                            "updateRequired" -> showToast(session, "info", nav, "Update preview", "No store link opened.")
                            else -> nav.go("noGroups")
                        }
                    })
                    GlobalV11PrimaryButton("Return to preview", onClick = { nav.go("noGroups") }, kind = GlobalV11Btn.Ghost)
                }
            }
        }
    }
}

@Composable
private fun ToastsBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Heading("In-the-moment feedback", "GLOBAL · TOASTS")
        GlobalV11Notice("info", "Tap any state", "Each toast appears on the phone and uses its own duration, tone and action.")
        Spacer(Modifier.height(10.dp))
        GlobalV11ToastTypes.chunked(2).forEach { row ->
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                row.forEach { spec ->
                    Column(
                        Modifier.weight(1f).clip(RoundedCornerShape(12.dp)).background(Color(0xFF18283A))
                            .border(1.dp, Color(0xFF334A60), RoundedCornerShape(12.dp))
                            .clickable { session.toast = spec; nav.refresh() }.padding(10.dp),
                    ) {
                        Text(spec.label, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        Text(spec.title, color = GlobalV11Tokens.Muted, fontSize = 10.sp)
                    }
                }
                if (row.size == 1) Spacer(Modifier.weight(1f))
            }
            Spacer(Modifier.height(8.dp))
        }
        Text("Actions", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 9.dp))
        GlobalV11PrimaryButton("Dismiss active toast", onClick = { session.toast = null; nav.refresh() }, kind = GlobalV11Btn.Secondary)
    }
}

@Composable
private fun BannersBody(session: GlobalV11SessionState, nav: GlobalV11Nav) {
    var dismissed by remember(session.bannerReset) { mutableStateOf(setOf<String>()) }
    GlobalV11Scroll {
        GlobalV11Heading("Notices & updates", "GLOBAL · BANNERS")
        listOf(
            Triple("purple", "IMPORTANT ANNOUNCEMENT · NEW", "Workshop tracks are ready. Check the agenda."),
            Triple("info", "Information", "You can add a guest without creating a member account."),
            Triple("warn", "Budget nearly used", "Review planned and recorded commitments."),
            Triple("error", "Save failed", "Your draft is retained. Retry when ready."),
            Triple("info", "Offline mode", "Displaying your last available view."),
            Triple("purple", "Pending approval", "Your join request is waiting for the organizer."),
        ).forEach { (type, title, copy) ->
            if (title !in dismissed) {
                GlobalV11Notice(type, title, copy, dismissible = true) { dismissed = dismissed + title }
                Spacer(Modifier.height(8.dp))
            }
        }
        GlobalV11PrimaryButton("Reset banner examples", onClick = { session.bannerReset++; nav.refresh() }, kind = GlobalV11Btn.Secondary)
    }
}

@Composable
private fun DialogBody(nav: GlobalV11Nav) {
    GlobalV11Scroll {
        GlobalV11Heading("Confirm important actions", "GLOBAL · FEEDBACK")
        GlobalV11RowList {
            GlobalV11ListRow("Discard unsaved draft", "Confirmation required", icon = "trash") { nav.go("state-discard") }
            GlobalV11ListRow("Delete draft", "Destructive confirmation", tone = "red", icon = "trash") { nav.go("state-delete") }
            GlobalV11ListRow("Sign out", "Protected account access", icon = "logout") { nav.go("state-logout") }
            GlobalV11ListRow("Undo task completion", "Reversible action", tone = "mint", icon = "check") { }
        }
    }
}

@Composable
private fun SettingsBody(
    entry: GlobalScreenEntry,
    session: GlobalV11SessionState,
    nav: GlobalV11Nav,
    preview: Boolean,
    onSignOut: (() -> Unit)?,
    onCloseGallery: (() -> Unit)?,
) {
    val k = entry.setting ?: "settings"
    GlobalV11Scroll {
        when (k) {
            "settings" -> {
                val initials = session.name.split(Regex("\\s+")).mapNotNull { it.firstOrNull()?.uppercaseChar() }.take(2).joinToString("").ifBlank { "M" }
                GlobalV11Heading("Settings", "GLOBAL · APP & ACCOUNT")
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.UserCardBrush)
                        .border(1.dp, Color(0xFF7B5133), RoundedCornerShape(16.dp))
                        .clickable { nav.go("settings-profile") }.padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(Modifier.size(54.dp).clip(CircleShape).background(GlobalV11Tokens.Gold), contentAlignment = Alignment.Center) {
                        Text(initials, color = GlobalV11Tokens.Ink, fontWeight = FontWeight.Bold, fontSize = 19.sp)
                    }
                    Column(Modifier.weight(1f).padding(horizontal = 13.dp)) {
                        Text(session.name.ifBlank { "Your profile" }, color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                        Text(session.email.ifBlank { "—" }, color = GlobalV11Tokens.Muted, fontSize = 12.sp)
                    }
                    Text("›", color = GlobalV11Tokens.Muted)
                }
                Text("YOUR ACCOUNT", color = GlobalV11Tokens.SettingLabel, fontFamily = PlusJakartaSans, fontSize = 11.sp, letterSpacing = 1.2.sp, modifier = Modifier.padding(top = 19.dp, bottom = 7.dp))
                GlobalV11RowList {
                    GlobalV11ListRow("Profile & account", "Personal details and sign-in") { nav.go("settings-profile") }
                    GlobalV11ListRow("Language & region", "Currency, country and time zone") { nav.go("settings-preferences") }
                    GlobalV11ListRow("Appearance & accessibility", "Display, text size and motion") { nav.go("settings-appearance") }
                }
                Text("PRIVACY & COMMUNICATION", color = GlobalV11Tokens.SettingLabel, fontFamily = PlusJakartaSans, fontSize = 11.sp, letterSpacing = 1.2.sp, modifier = Modifier.padding(top = 19.dp, bottom = 7.dp))
                GlobalV11RowList {
                    GlobalV11ListRow("Privacy & security", "App lock, hide balances and sessions") { nav.go("settings-security") }
                    GlobalV11ListRow("Notifications", "Reminders and announcements") { nav.go("settings-notificationSettings") }
                    GlobalV11ListRow("Connected services", "Consent and integrations") { nav.go("settings-connections") }
                    GlobalV11ListRow("Data & privacy", "Export and account data") { nav.go("settings-data") }
                }
                Text("WORKSPACE & SUPPORT", color = GlobalV11Tokens.SettingLabel, fontFamily = PlusJakartaSans, fontSize = 11.sp, letterSpacing = 1.2.sp, modifier = Modifier.padding(top = 19.dp, bottom = 7.dp))
                GlobalV11RowList {
                    GlobalV11ListRow("Context / workspace settings", "Open the settings for your active context", tone = "mint", icon = "settings") { session.sheetTitle = "Workspace settings"; session.sheetKind = "generic"; nav.refresh() }
                    GlobalV11ListRow("Help & support", "FAQs and product information", icon = "help") { nav.go("settings-help") }
                    if (preview) {
                        GlobalV11ListRow("Welcome & onboarding", "Preview login and first-time setup", tone = "mint", icon = "profile") { nav.go("welcome") }
                        GlobalV11ListRow("Group empty states", "Preview an account with no Group Moments", tone = "mint", icon = "people") { nav.go("noGroups") }
                        GlobalV11ListRow("App states & toasts", "Browse the complete screen library", tone = "mint", icon = "moments") { onCloseGallery?.invoke() }
                    }
                    GlobalV11ListRow("Sign out", "Close the current session", tone = "red", icon = "logout") { nav.go("state-logout") }
                }
                Spacer(Modifier.height(12.dp))
                if (!preview) GlobalV11PrimaryButton("Return to workspace", onClick = { onCloseGallery?.invoke() ?: nav.back() }, kind = GlobalV11Btn.Secondary)
                Text("Momentra · Global V1.1", color = GlobalV11Tokens.Muted, fontSize = 11.sp, modifier = Modifier.padding(top = 8.dp))
            }
            "profile" -> {
                GlobalV11Heading("Profile & account", "GLOBAL · SETTINGS")
                GlobalV11Field("Display name", session.name, { session.name = it; nav.refresh() })
                Spacer(Modifier.height(10.dp))
                GlobalV11Field("Email", session.email, { session.email = it; nav.refresh() }, keyboardType = KeyboardType.Email)
                Spacer(Modifier.height(12.dp))
                GlobalV11PrimaryButton("Save profile", onClick = { nav.go("settings-settings"); showToast(session, "success", nav, "Preferences saved", "Local preview settings updated.") })
                Text("Sign in", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 9.dp))
                GlobalV11RowList {
                    GlobalV11ListRow("Change password", "Password reset") { nav.go("forgot") }
                    GlobalV11ListRow("Manage session", "Session expiration") { nav.go("authExpired") }
                }
            }
            "preferences" -> {
                GlobalV11Heading("Language & region", "GLOBAL · SETTINGS")
                GlobalV11SelectRow("Country", session.country, listOf("India", "United States", "United Kingdom", "Germany", "Australia", "Other")) { session.country = it; nav.refresh() }
                GlobalV11SelectRow("Currency", session.currency, listOf("INR", "USD", "EUR", "GBP", "AUD", "CAD", "AED", "SGD")) { session.currency = it; nav.refresh() }
                GlobalV11SelectRow("Time zone", session.timezone, listOf("Asia/Kolkata", "UTC", "America/New_York", "Europe/London", "Europe/Berlin", "Australia/Sydney")) { session.timezone = it; nav.refresh() }
                GlobalV11SelectRow("Language", session.language, listOf("English", "Hindi", "Telugu", "German")) { session.language = it; nav.refresh() }
                GlobalV11Notice("info", "Currency preference", "Existing records keep their original currency; this preview does not convert balances.")
                Spacer(Modifier.height(12.dp))
                GlobalV11PrimaryButton("Save preferences", onClick = { nav.go("settings-settings"); showToast(session, "success", nav, "Preferences saved", "Local preview settings updated.") })
            }
            "appearance" -> {
                GlobalV11Heading("Appearance & accessibility", "GLOBAL · SETTINGS")
                Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(GlobalV11Tokens.Card).padding(13.dp)) {
                    Text("GLOBAL COLORS", color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                    Row(Modifier.padding(top = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("Personal" to GlobalV11Tokens.Personal, "Group" to GlobalV11Tokens.Group, "Business" to GlobalV11Tokens.Business, "Global" to GlobalV11Tokens.Gold).forEach { (n, c) ->
                            Column(Modifier.weight(1f), horizontalAlignment = Alignment.CenterHorizontally) {
                                Box(Modifier.fillMaxWidth().height(42.dp).clip(RoundedCornerShape(10.dp)).background(c))
                                Text(n, color = GlobalV11Tokens.Muted, fontSize = 11.sp)
                            }
                        }
                    }
                }
                Text("Accessibility", color = GlobalV11Tokens.Text, fontFamily = PlusJakartaSans, fontWeight = FontWeight.Bold, modifier = Modifier.padding(vertical = 9.dp))
                GlobalV11RowList {
                    GlobalV11ToggleRow("Larger text", "Increase preview content text", session.large) { session.large = !session.large; nav.refresh() }
                    GlobalV11ToggleRow("Reduce motion", "Disable transitions and skeleton animation", session.motion) { session.motion = !session.motion; nav.refresh() }
                    GlobalV11ToggleRow("Higher contrast", "Brighten supporting copy", session.contrast) { session.contrast = !session.contrast; nav.refresh() }
                }
            }
            "security" -> {
                GlobalV11Heading("Privacy & security", "GLOBAL · SETTINGS")
                GlobalV11Notice("info", if (preview) "Preview only" else "Device security", if (preview) "Real device lock, session and biometric checks need backend and OS support." else "PIN unlock uses the local device PIN when app lock is enabled.")
                Spacer(Modifier.height(10.dp))
                GlobalV11RowList {
                    GlobalV11ToggleRow("Hide balances", "Mask balances in production", session.hideBalances) { session.hideBalances = !session.hideBalances; nav.refresh() }
                    GlobalV11ToggleRow("Biometric unlock", if (preview) "Preference preview" else "Uses OS biometric when available", session.biometric) { session.biometric = !session.biometric; nav.refresh() }
                    GlobalV11ToggleRow("App lock PIN", if (preview) "Preference preview" else "Local PIN lock", session.pinPref) { session.pinPref = !session.pinPref; nav.refresh() }
                    GlobalV11ListRow("Preview locked screen", "See secure unlock state", tone = "mint", icon = "lock") { nav.go("state-deviceLock") }
                    GlobalV11ListRow("Session expired state", "See re-authentication recovery", tone = "mint", icon = "clock") { nav.go("authExpired") }
                }
            }
            "notificationSettings" -> {
                GlobalV11Heading("Notifications", "GLOBAL · SETTINGS")
                GlobalV11RowList {
                    GlobalV11ToggleRow("Notifications", "Manage app notifications", session.notifications) { session.notifications = !session.notifications; nav.refresh() }
                    GlobalV11ToggleRow("Personal reminders", "Bills, tasks and wellbeing", session.personalReminders) { session.personalReminders = !session.personalReminders; nav.refresh() }
                    GlobalV11ToggleRow("Group announcements", "Invites, reminders and updates", session.groupUpdates) { session.groupUpdates = !session.groupUpdates; nav.refresh() }
                    GlobalV11ToggleRow("Business alerts", "Approvals, payment and operations", session.businessAlerts) { session.businessAlerts = !session.businessAlerts; nav.refresh() }
                    GlobalV11ToggleRow("Quiet hours", "Suppress non-critical reminders", session.quietHours) { session.quietHours = !session.quietHours; nav.refresh() }
                }
                Spacer(Modifier.height(12.dp))
                GlobalV11PrimaryButton("Preview notifications", onClick = { nav.go("state-notifications") }, kind = GlobalV11Btn.Secondary)
            }
            "connections" -> {
                GlobalV11Heading("Connected services", "GLOBAL · SETTINGS")
                GlobalV11Hero("secure", "YOUR CONSENT", "Connect only when ready.", "Manual entry is the v1 baseline. Integrations are future preview.", dark = true)
                Spacer(Modifier.height(12.dp))
                GlobalV11RowList {
                    listOf("Google Calendar", "Gmail", "Device fitness", "Payment provider").forEach { x ->
                        GlobalV11ListRow(x, "Not connected · integration preview") { session.sheetTitle = x; session.sheetKind = "generic"; nav.refresh() }
                    }
                }
            }
            "data" -> {
                GlobalV11Heading("Data & privacy", "GLOBAL · SETTINGS")
                GlobalV11RowList {
                    GlobalV11ListRow("Export preview preferences", "Download local preferences JSON") { showToast(session, "success", nav, "Preview export generated", "Contains only your local demo preferences.") }
                    GlobalV11ToggleRow("Optional analytics preference", "No analytics data is transmitted here", session.analytics) { session.analytics = !session.analytics; nav.refresh() }
                    GlobalV11ListRow("Privacy notice", "Preview data use and ownership") { session.sheetTitle = "Privacy notice"; session.sheetKind = "generic"; nav.refresh() }
                    GlobalV11ListRow("Delete account preview", "Review destructive confirmation") { session.sheetTitle = "Delete account preview"; session.sheetKind = "deleteAccount"; nav.refresh() }
                }
            }
            else -> {
                GlobalV11Heading("Help & support", "GLOBAL · SETTINGS")
                GlobalV11Hero("people", "WE’RE HERE", "How can we help?", "Explore the prototype or find the right settings.", dark = true)
                Spacer(Modifier.height(12.dp))
                GlobalV11RowList {
                    GlobalV11ListRow("How Group works", "Create or join a Moment") { nav.go("noGroups") }
                    GlobalV11ListRow("Troubleshooting states", "Preview connection and error recovery") { nav.go("state-networkError") }
                    GlobalV11ListRow("Contact support", "Preview only; no external message") { session.sheetTitle = "Contact support"; session.sheetKind = "generic"; nav.refresh() }
                    GlobalV11ListRow("Terms & privacy", "Preview policy information") { nav.go("settings-data") }
                }
            }
        }
    }
}
